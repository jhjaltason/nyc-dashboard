"""Build docs/nyc_eval.parquet: NYC property sales with two price predictions.

Model A: one NYC-wide average real sale price from the training years.
         - For a HOME sale: the average of HOME sales only (one, two and
           three family homes, residential condos 04/12/13/15/17 and co-ops
           09/10: the same rule as is_home in nyc.malloy).
         - For any other sale (offices, stores, parking, ...): the average of
           ALL real sales.
Model B: the average real sale price for the same borough and building type
         in the training years. If that segment had fewer than 30 training
         sales, Model B uses the all-property NYC average instead. (Model B
         is unchanged by the homes-only Model A: its fallback is still the
         all-property average.)

Training years: 2016-2022. Test years: 2023-2025.
A real sale is a sale of $10,000 or more. Only real sales are used to train
the models, and only real sales get a prediction (pred_a / pred_b are NULL
for transfers under $10,000, which are kept so the overview dashboard can
still count all sales).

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

con = duckdb.connect()

# 1. Read the raw rows. 2016 uses two spaces after the category code, so
#    build a cleaned building type (runs of spaces collapsed into one) to
#    group Model B's segments by.
con.execute(f"""
CREATE TABLE sales AS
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
  sale_price,
  sale_date,
  year(sale_date) AS sale_year,
  CASE WHEN year(sale_date) <= 2022 THEN 'train' ELSE 'test' END AS split
FROM read_parquet('{SOURCE_URL}')
""")
# A home: the cleaned building type starts with one of HOME_CODES then a space.
home_pattern = "^(" + "|".join(HOME_CODES) + ") "
con.execute(f"""
ALTER TABLE sales ADD COLUMN is_home BOOLEAN;
UPDATE sales SET is_home = regexp_matches(building_type_clean, '{home_pattern}');
""")

# 2. Two NYC-wide training averages: all real sales, and home sales only.
#    Model A uses the home average for homes and the all-property average for
#    everything else. Model B falls back to the all-property average.
city_avg = con.execute("""
SELECT avg(sale_price) FROM sales
WHERE split = 'train' AND sale_price >= 10000
""").fetchone()[0]
home_avg = con.execute("""
SELECT avg(sale_price) FROM sales
WHERE split = 'train' AND sale_price >= 10000 AND is_home
""").fetchone()[0]

# 3. Model B: training average per borough + building type, kept only when
#    the segment has at least 30 training sales.
con.execute(f"""
CREATE TABLE segments AS
SELECT borough, building_type_clean, avg(sale_price) AS seg_avg
FROM sales
WHERE split = 'train' AND sale_price >= 10000
GROUP BY ALL
HAVING count(*) >= {MIN_SEGMENT_SALES}
""")

# 4. Attach the predictions (real sales only) and write the file.
os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
con.execute(f"""
COPY (
  SELECT
    s.* EXCLUDE (building_type_clean, sale_year, is_home),
    CASE WHEN s.sale_price >= 10000 THEN
      CASE WHEN s.is_home THEN {home_avg}::DOUBLE ELSE {city_avg}::DOUBLE END
    END AS pred_a,
    CASE WHEN s.sale_price >= 10000 THEN coalesce(g.seg_avg, {city_avg}::DOUBLE) END AS pred_b
  FROM sales s
  LEFT JOIN segments g USING (borough, building_type_clean)
  ORDER BY s.sale_date
) TO '{OUT_PATH}' (FORMAT parquet, COMPRESSION zstd)
""")

rows = con.execute(f"SELECT count(*) FROM read_parquet('{OUT_PATH}')").fetchone()[0]
size_mb = os.path.getsize(OUT_PATH) / 1_000_000
print(f"Model A for homes (home-only training average): ${home_avg:,.0f}")
print(f"Model A for other sales / Model B fallback (all-property average): ${city_avg:,.0f}")
print(f"Segments with >= {MIN_SEGMENT_SALES} training sales: "
      f"{con.execute('SELECT count(*) FROM segments').fetchone()[0]}")
print(f"Wrote {rows:,} rows to {OUT_PATH} ({size_mb:.1f} MB)")
assert size_mb < 100, "parquet file must stay under 100 MB"
