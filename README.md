# NYC Property Sales Dashboard

Malloy dashboards about property sales in New York City from 2016 to 2025, and an evaluation of two simple models that guess a property's sale price.

**Live site:** https://jhjaltason.github.io/nyc-dashboard/

## The decision (Assignment 6)

**Should we guess a NYC property's price with Model B (the average for its borough and building type) instead of Model A (the citywide average)?**

Short answer: **yes, in most of the city, but not in Manhattan.** Model B's average error is 8% lower, and it gets 24.3% of prices within 20%, compared with 8.9% for Model A. But in Manhattan, and for elevator condos and walk-up rentals, Model B does worse than Model A.

## The two models

| | How it guesses a price |
|---|---|
| **Model A** | The average real sale price for all of NYC in the training years. Every sale gets the same guess. |
| **Model B** | The average real sale price for the same **borough and building type** in the training years. If that group had fewer than 30 training sales, Model B uses Model A's guess instead. |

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

MAPE is very high for both models (278% and 211%). Both guess an average price, so a cheap sale just over $10,000 can be off by thousands of percent. MAE and "% within 20%" are less affected by this.

| With no menu picked | Model A | Model B |
|---|---|---|
| MAE | $2,320,653 | $2,132,874 |
| MAPE | 278.1% | 211.0% |
| % within 20% | 8.9% | 24.3% |

## The dashboards

| Dashboard | What it shows |
|---|---|
| **Model Evaluation** (`model_eval`) | The main Assignment 6 dashboard. KPI tiles for MAE, MAPE and % within 20%, each with the gap and n. Below them, MAE for Model A vs Model B by borough and by the top 10 building types. |
| **MAE by borough — Vega-Lite** (`eval_vega`) | The borough chart drawn with Vega-Lite. |
| **MAE by borough — plain React** (`eval_react`) | The same chart drawn with plain React (hand-made SVG). |
| **MAE by borough — Plotly** (`eval_plotly`) | The same chart drawn with Plotly. |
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
| **Building type** | Pick one or more building types (for example one family homes) | How do prices, sales and model errors change for different kinds of buildings? | All |
| **Sale year** | A slider for the years 2016 to 2025 | How did the market change over a certain period? | Overview |
| **Test year** | A slider for the test years 2023 to 2025 | Is a model better in some test years than in others? | Evaluation dashboards |

## The three questions (overview dashboard)

1. How have real sales and prices changed over time?
2. Which neighborhoods have the most real sales?
3. How do the five boroughs compare?

## How I checked the numbers

- **Overview:** with no menu picked, the dashboard shows **568,541 real sales** in total. This matches my query in the semantic model.
- **Model evaluation:** with no menu picked, the dashboard shows **153,529 test sales**, and MAE is $2,320,653 for Model A and $2,132,874 for Model B. I checked these, and a filtered example (Manhattan, two building types, 2024 to 2025: n = 10,786), with a separate DuckDB query on `docs/nyc_eval.parquet`. They match exactly.

## Running it yourself

```
npm run dev      # installs Plotly, then previews the dashboards locally
npm run lint     # malloyyo lint
npm run bundle   # installs Plotly, then builds the site into docs/
python3 scripts/build_eval.py   # rebuilds docs/nyc_eval.parquet
```
