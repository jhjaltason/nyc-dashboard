# NYC Property Sales Dashboard

Malloy dashboards about property sales in New York City from 2016 to 2025, and an evaluation of two simple models that guess a property's sale price.

**Live site:** https://jhjaltason.github.io/nyc-dashboard/

## The decision (Assignment 6)

**Should we guess a New York home's price with Model B (the average for similar homes in the same borough) instead of Model A (the New York average for homes)?**

Short answer: **for homes, Model B is better, but still rough, and not in Manhattan.** The main dashboard looks at homes only (one, two and three family homes, condos and co-ops), because that is what a real estate agent prices. For 133,705 home sales in 2023–2025, Model B is off by about $949,000 per home and Model A by about $1.02 million. Model B lands within 20% of the real price for 26 out of 100 homes, Model A for 15 out of 100. Model B works best in Staten Island and the Bronx, and does worse than Model A in Manhattan.

## The two models

| | How it guesses a price |
|---|---|
| **Model A** | One NYC-wide average from the training years. For a **home**, the average price of homes only ($1,232,714); for any other sale (offices, stores, parking, …), the average of all real sales ($1,901,664). Every home gets the same guess. |
| **Model B** | The average real sale price for the same **borough and building type** in the training years. If that group had fewer than 30 training sales, Model B uses the all-property NYC average ($1,901,664) instead. |

- **Training years:** 2016 to 2022. Both models are built only from real sales in these years.
- **Test years:** 2023 to 2025. Every accuracy number is measured on real sales in these years only (n = 153,529 test sales).
- `scripts/build_eval.py` builds both models and writes `docs/nyc_eval.parquet`: every sale, with the two guesses (`pred_a`, `pred_b`) and a `train` / `test` label.

## The measures

| Measure | What it means | Better is |
|---|---|---|
| **MAE** (mean absolute error) | How many dollars the guess is off per sale, on average | Lower |
| **MAPE** (mean absolute percentage error) | How many percent the guess is off per sale, on average | Lower |
| **% within 20%** | Share of sales where the guess is within 20% of the real price | Higher |
| **Bias** | Average of guess minus real price. Above 0 means the model guesses too high | Closer to 0 |
| **Gap** | Model A's error minus Model B's (for % within 20%: B minus A). Above 0 means Model B is better | Higher |
| **n** | The number of test sales behind a number | |

MAPE is very high for both models (for homes: 144% and 115%). Both guess an average price, so a cheap sale just over $10,000 can be off by thousands of percent. MAE and "% within 20%" are less affected by this.

| With no menu picked | Homes: Model A | Homes: Model B | All property: Model A | All property: Model B |
|---|---|---|---|---|
| MAE | $1,019,105 | $948,711 | $1,963,943 | $2,132,874 |
| MAPE | 143.8% | 115.1% | 182.1% | 211.0% |
| % within 20% | 14.8% | 25.9% | 14.5% | 24.3% |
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
- **Model evaluation (homes):** with no menu picked, the dashboard shows **133,705 home sales**, and MAE is $1,019,105 for Model A and $948,711 for Model B; within 20%: 14.8% vs 25.9%. The all-property note shows 153,529 sales, $1,963,943 and $2,132,874. I checked these with a separate DuckDB query on `docs/nyc_eval.parquet`. They match exactly.
- **Example sales:** for each borough, I took its most common type of home and the 2023–2025 sale whose price equals that group's median price, so the examples are typical, not extreme.

## Running it yourself

```
npm run dev      # installs Plotly, then previews the dashboards locally
npm run lint     # malloyyo lint
npm run bundle   # installs Plotly, then builds the site into docs/
python3 scripts/build_eval.py   # rebuilds docs/nyc_eval.parquet
```
