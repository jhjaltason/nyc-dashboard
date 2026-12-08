# NYC Property Sales Dashboard

Malloy dashboards about property sales in New York City from 2016 to 2025, and an evaluation of two simple models that guess a property's sale price.

**Live site:** https://jhjaltason.github.io/nyc-dashboard/

## The decision (Assignment 6)

**Should we guess a New York home's price with Model B (similar homes in the same neighborhood, adjusted for size and price growth) instead of Model A (the New York median home price)?**

Short answer: **for homes, yes: Model B is better in every borough, but it is still a rough guess.** The main dashboard looks at homes only (one, two and three family homes, condos and co-ops), because that is what a real estate agent prices. For 133,705 home sales in 2023–2025, Model B is off by about $725,000 per home and Model A by about $917,000. Model B lands within 20% of the real price for 39 out of 100 homes, Model A for 25 out of 100. In dollars, Model B helps most in Brooklyn and Manhattan and least in Staten Island.

## The two models

| | How it guesses a price |
|---|---|
| **Model A** (simple baseline) | One NYC-wide **median** price from the training years. For a **home**, the median price of homes ($685,000); for any other sale (offices, stores, parking, …), the median of all real sales ($711,000). Every home gets the same guess. |
| **Model B** (similar homes in the same neighborhood, adjusted for size and price growth) | 1. The training **median** price for the same **neighborhood and type of home**. If that group had fewer than 30 training sales, the same **borough** and type; if that also had fewer than 30, Model A's price. 2. For one, two and three family homes with known gross square feet: instead the median **price per square foot** for the same neighborhood (else borough) and type, times the home's square feet, with the same 30-sale rules. 3. Times the **price growth** in the training years: median 2022 price / median 2016–2022 price (×1.166 for homes). The `pred_b_method` column says which rule priced each sale. |

- **Training years:** 2016 to 2022. Both models are built only from real sales in these years.
- **Test years:** 2023 to 2025. Every accuracy number is measured on real sales in these years only (n = 153,529 test sales).
- `scripts/build_eval.py` builds both models and writes `docs/nyc_eval.parquet`: every sale, with the two guesses (`pred_a`, `pred_b`), the rule Model B used (`pred_b_method`), gross square feet, and a `train` / `test` label. Nothing from 2023–2025 is used to build either model.

## The measures

| Measure | What it means | Better is |
|---|---|---|
| **MAE** (mean absolute error) | How many dollars the guess is off per sale, on average | Lower |
| **MAPE** (mean absolute percentage error) | How many percent the guess is off per sale, on average | Lower |
| **% within 20%** | Share of sales where the guess is within 20% of the real price | Higher |
| **Bias** | Average of guess minus real price. Above 0 means the model guesses too high | Closer to 0 |
| **Gap** | Model A's error minus Model B's (for % within 20%: B minus A). Above 0 means Model B is better | Higher |
| **n** | The number of test sales behind a number | |

MAPE is higher than you might expect (for homes: 75% and 66%) because a cheap sale just over $10,000 guessed at a typical price can be off by thousands of percent. MAE and "% within 20%" are less affected by this.

| With no menu picked | Homes: Model A | Homes: Model B | All property: Model A | All property: Model B |
|---|---|---|---|---|
| MAE | $916,692 | $725,184 | $1,895,965 | $1,675,683 |
| MAPE | 74.6% | 66.4% | 88.1% | 104.1% |
| % within 20% | 24.8% | 38.6% | 23.1% | 36.2% |
| n | 133,705 | 133,705 | 153,529 | 153,529 |

## The dashboards

| Dashboard | What it shows |
|---|---|
| **Can a simple formula guess what a New York home sells for?** (`model_eval`) | The main Assignment 6 dashboard, first on the home page. Homes only. Two plain sentences, one answer box with live numbers, five typical real home sales with both guesses, one chart "Where Model B works best and worst" by borough, and a "What the numbers mean" box (with the all-property numbers in a small note). |
| **Where Model B works best and worst (homes) — Vega-Lite** (`eval_vega`) | The borough chart drawn with Vega-Lite. |
| **… — plain React** (`eval_react`) | The same chart drawn with plain React (hand-made SVG). |
| **… — Plotly** (`eval_plotly`) | The same chart drawn with Plotly. |
| **NYC Property Sales Overview** (`overview`) | The Assignment 5 dashboard: sales, prices, neighborhoods and boroughs, 2016 to 2025. |

The three `eval_*` dashboards run the exact same query with the same menus. Only the chart library is different. Hovering a bar shows the gap between Model A and B and the number of test sales n.

How the evaluation dashboard follows Chapter 24:

- **Decide:** it answers one question: Model A or Model B?
- **Stack:** the overall answer (KPI tiles) is on top, and the breakdowns are below.
- **Match:** two numbers per group are shown as paired bars that start at zero and are sorted by the gap.
- **Clarify:** the titles state the takeaway and are written from the data, so they stay true when a menu changes. Model A is gray and Model B is the one accent color.
- **Verify:** the numbers were re-checked straight from the parquet file with DuckDB.

## The dataset

- **Name:** NYC Citywide Annualized Calendar Sales Update, from the NYC Department of Finance
- **Source:** https://data.cityofnewyork.us/d/w2pb-icbu
- **Hosted at:** https://huggingface.co/datasets/Jonhjaltason/nyc-property-sales
- **One row = one property sale.**

A real sale is a sale of $10,000 or more. Lower prices are mostly transfers, for example between family members.

For Assignment 5 I chose **Option B (data at a public URL)**: the model read the file straight from Hugging Face. For Assignment 6, `scripts/build_eval.py` reads that same Hugging Face file, adds the two model guesses, and saves the result as `docs/nyc_eval.parquet`. The model now reads that file.

## The menus

| Menu | What it does | Question it helps answer | Dashboards |
|------|--------------|--------------------------|---|
| **Borough** | Pick one borough (for example Manhattan or Queens) | How do sales, or model errors, in one borough differ from the whole city? | All |
| **Building type** | Pick one or more building types (for example one family homes) | How do prices and sales change for different kinds of buildings? | Overview |
| **Type of home** | Pick one or more: one family, two family, three family homes, condos, co-ops | Does a model guess some kinds of homes better? | Evaluation dashboards |
| **Year sold** | A slider: 2016 to 2025 on the overview, 2023 to 2025 (the test years) on the evaluation dashboards | How did the market change, or is a model better in some years? | All |

## The three questions (overview dashboard)

1. How have real sales and prices changed over time?
2. Which neighborhoods have the most real sales?
3. How do the five boroughs compare?

## How I checked the numbers

- **Overview:** with no menu picked, the dashboard shows **568,541 real sales** in total. This matches my query in the semantic model.
- **Model evaluation (homes):** with no menu picked, the dashboard shows **133,705 home sales**, and MAE is $916,692 for Model A and $725,184 for Model B; within 20%: 24.8% vs 38.6%. The all-property note shows 153,529 sales, $1,895,965 and $1,675,683. I checked these with a separate DuckDB query on `docs/nyc_eval.parquet`. They match exactly. I also recomputed one Model B guess for each rule by hand from the training sales, and they match to the cent.
- **Example sales:** for each borough, I took its most common type of home and the 2023–2025 sale whose price equals that group's median price, so the examples are typical, not extreme.

## Running it yourself

```
npm run dev      # installs Plotly, then previews the dashboards locally
npm run lint     # malloyyo lint
npm run bundle   # installs Plotly, then builds the site into docs/
python3 scripts/build_eval.py   # rebuilds docs/nyc_eval.parquet
```
