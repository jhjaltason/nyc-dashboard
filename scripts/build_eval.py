"""Build docs/nyc_eval.parquet: NYC property sales with two price predictions.

Training years: 2016-2022. Test years: 2023-2025.
A real sale is a sale of $10,000 or more. Only real training-year sales are
used to build the models (never 2023-2025), and only real sales get a
prediction (pred_a / pred_b are NULL for transfers under $10,000, which are
kept so the overview dashboard can still count all sales).

A home is one, two or three family home, a residential condo (building type
04, 12, 13, 15, 17) or a co-op (09, 10): the same rule as is_home in
nyc.malloy. Type of home: one family, two family, three family, condo, co-op.
For a non-home sale, the "type" is its cleaned building type.

Model A (baseline, kept simple)
  Home sale:     the 2016-2022 MEDIAN price of homes in all of NYC.
  Non-home sale: the 2016-2022 MEDIAN price of all real sales.

Model B ("similar homes in the same neighborhood, adjusted for size and
price growth")
  1. Base price, first rule that has >= 30 training sales:
       - one/two/three family home with gross square feet > 0:
           median price per square foot for the same neighborhood + type,
           else for the same borough + type,  times the home's square feet;
       - any other sale:
           median price for the same neighborhood + type,
           else for the same borough + type;
       - else Model A's price.
  2. Price growth: multiply by (median price in 2022 / median price in
     2016-2022), computed on training years only: from home sales for a
     home, from all real sales for a non-home sale.
  pred_b_method records which rule priced each sale.

Run from the repo root:  python3 scripts/build_eval.py
"""

import os

import duckdb

SOURCE_URL = (
    "https://huggingface.co/datasets/Jonhjaltason/nyc-property-sales"
    "/resolve/main/nyc_zstd.parquet"
)
OUT_PATH = "docs/nyc_eval.parquet"
MIN_SEGMENT_SALES = 30
# Building type codes that count as a home. Keep in step with is_home in
# nyc.malloy: 01-03 family homes, 04/12/13/15/17 condos, 09/10 co-ops.
HOME_CODES = ("01", "02", "03", "04", "09", "10", "12", "13", "15", "17")
home_pattern = "^(" + "|".join(HOME_CODES) + ") "

con = duckdb.connect()

# 1. Read the raw rows. 2016 uses two spaces after the category code, so
#    build a cleaned building type (runs of spaces collapsed into one).
#    gross_square_feet is text like "1,284"; 0 or blank means unknown (NULL).
con.execute(f"""
CREATE TABLE raw AS
SELECT
  bbl,
  borough,
  neighborhood,
  building_class_category,  -- raw text, as published (the Malloy model cleans it too)
  trim(regexp_replace(building_class_category, '\\s+', ' ', 'g')) AS building_type_clean,
  address,
  zip_code,
  year_built,
  total_units,
  CASE WHEN try_cast(replace(gross_square_feet, ',', '') AS DOUBLE) > 0
       THEN try_cast(replace(gross_square_feet, ',', '') AS DOUBLE) END AS gross_square_feet,
  sale_price,
  sale_date,
  year(sale_date) AS sale_year,
  CASE WHEN year(sale_date) <= 2022 THEN 'train' ELSE 'test' END AS split
FROM read_parquet('{SOURCE_URL}')
""")

con.execute(f"""
CREATE TABLE sales AS
SELECT *,
  regexp_matches(building_type_clean, '{home_pattern}') AS is_home,
  CASE
    WHEN building_type_clean LIKE '01 %' THEN 'One family homes'
    WHEN building_type_clean LIKE '02 %' THEN 'Two family homes'
    WHEN building_type_clean LIKE '03 %' THEN 'Three family homes'
    WHEN regexp_matches(building_type_clean, '^(04|12|13|15|17) ') THEN 'Condos'
    WHEN regexp_matches(building_type_clean, '^(09|10) ') THEN 'Co-ops'
    ELSE building_type_clean            -- non-home: its own building type
  END AS seg_type,
  sale_price >= 10000 AND split = 'train' AS is_train
FROM raw
""")
con.execute("""
ALTER TABLE sales ADD COLUMN use_sqft BOOLEAN;
UPDATE sales SET use_sqft = seg_type IN ('One family homes', 'Two family homes', 'Three family homes')
                            AND coalesce(gross_square_feet > 0, FALSE);  -- never NULL
""")

# 2. Model A: two NYC-wide training medians.
med_home, med_all = con.execute("""
SELECT median(sale_price) FILTER (WHERE is_home), median(sale_price)
FROM sales WHERE is_train
""").fetchone()

# 3. Price growth factors, training years only: median 2022 / median 2016-2022.
g_home, g_all = con.execute(f"""
SELECT median(sale_price) FILTER (WHERE is_home AND sale_year = 2022) / {med_home},
       median(sale_price) FILTER (WHERE sale_year = 2022) / {med_all}
FROM sales WHERE is_train
""").fetchone()

# 4. Model B segment medians (only groups with >= 30 training sales).
for name, keys, value, where in [
    ("nb_price", "borough, neighborhood, seg_type", "sale_price", "TRUE"),
    ("bo_price", "borough, seg_type", "sale_price", "TRUE"),
    ("nb_ppsf", "borough, neighborhood, seg_type", "sale_price / gross_square_feet", "use_sqft"),
    ("bo_ppsf", "borough, seg_type", "sale_price / gross_square_feet", "use_sqft"),
]:
    con.execute(f"""
    CREATE TABLE {name} AS
    SELECT {keys}, median({value}) AS {name}
    FROM sales WHERE is_train AND {where}
    GROUP BY ALL HAVING count(*) >= {MIN_SEGMENT_SALES}
    """)

# 5. Attach the predictions (real sales only) and write the file.
os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
con.execute(f"""
COPY (
  WITH j AS (
    SELECT s.*,
      CASE WHEN s.is_home THEN {med_home}::DOUBLE ELSE {med_all}::DOUBLE END AS model_a,
      CASE WHEN s.is_home THEN {g_home}::DOUBLE ELSE {g_all}::DOUBLE END AS growth,
      CASE
        WHEN s.use_sqft AND np.nb_ppsf IS NOT NULL THEN 'neighborhood price per sq ft'
        WHEN s.use_sqft AND bp.bo_ppsf IS NOT NULL THEN 'borough price per sq ft'
        WHEN NOT s.use_sqft AND n.nb_price IS NOT NULL THEN 'neighborhood median price'
        WHEN NOT s.use_sqft AND b.bo_price IS NOT NULL THEN 'borough median price'
        ELSE 'Model A price'
      END AS method,
      CASE
        WHEN s.use_sqft THEN coalesce(np.nb_ppsf * s.gross_square_feet, bp.bo_ppsf * s.gross_square_feet)
        ELSE coalesce(n.nb_price, b.bo_price)
      END AS seg_value
    FROM sales s
    LEFT JOIN nb_price n USING (borough, neighborhood, seg_type)
    LEFT JOIN bo_price b USING (borough, seg_type)
    LEFT JOIN nb_ppsf np USING (borough, neighborhood, seg_type)
    LEFT JOIN bo_ppsf bp USING (borough, seg_type)
  )
  SELECT
    * EXCLUDE (building_type_clean, sale_year, is_home, seg_type, is_train, use_sqft,
               model_a, growth, method, seg_value),
    CASE WHEN sale_price >= 10000 THEN model_a END AS pred_a,
    CASE WHEN sale_price >= 10000 THEN coalesce(seg_value, model_a) * growth END AS pred_b,
    CASE WHEN sale_price >= 10000 THEN method END AS pred_b_method
  FROM j
  ORDER BY sale_date, bbl, sale_price, address
) TO '{OUT_PATH}' (FORMAT parquet, COMPRESSION zstd)
""")

rows = con.execute(f"SELECT count(*) FROM read_parquet('{OUT_PATH}')").fetchone()[0]
size_mb = os.path.getsize(OUT_PATH) / 1_000_000
print(f"Model A, homes (NYC median home price 2016-2022):   ${med_home:,.0f}")
print(f"Model A, other sales (NYC median, all property):     ${med_all:,.0f}")
print(f"Price growth factor, homes (2022 median / 2016-2022 median): {g_home:.4f}")
print(f"Price growth factor, other sales:                            {g_all:.4f}")
for name in ["nb_price", "bo_price", "nb_ppsf", "bo_ppsf"]:
    print(f"  groups with >= {MIN_SEGMENT_SALES} training sales in {name}: "
          f"{con.execute(f'SELECT count(*) FROM {name}').fetchone()[0]}")
print(con.execute(f"""
SELECT pred_b_method, count(*) FROM read_parquet('{OUT_PATH}')
WHERE pred_b_method IS NOT NULL GROUP BY 1 ORDER BY 2 DESC
""").fetchall())
print(f"Wrote {rows:,} rows to {OUT_PATH} ({size_mb:.1f} MB)")
assert size_mb < 100, "parquet file must stay under 100 MB"
