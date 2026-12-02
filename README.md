# NYC Property Sales Dashboard

A Malloy dashboard about property sales in New York City from 2016 to 2025.

## The dataset

- **Name:** NYC Citywide Annualized Calendar Sales Update, from the NYC Department of Finance
- **Source:** https://data.cityofnewyork.us/d/w2pb-icbu
- **Hosted at:** https://huggingface.co/datasets/Jonhjaltason/nyc-property-sales
- **One row = one property sale.**

A real sale is a sale of $10,000 or more. Lower prices are mostly transfers, for example between family members.

I chose **Option B (data at a public URL)**. The data was already on Hugging Face from an earlier assignment, so I did not need to copy it into this project.

## The menus

| Menu | What it does | Question it helps answer |
|------|--------------|--------------------------|
| **Borough** | Pick one borough (for example Manhattan or Queens) | How do sales in one borough differ from the whole city? |
| **Building type** | Pick one or more building types (for example one family homes) | How do prices and sales change for different kinds of buildings? |
| **Sale year** | A slider for the years 2016 to 2025 | How did the market change over a certain period? |

## The three questions

1. How have real sales and prices changed over time?
2. Which neighborhoods have the most real sales?
3. How do the five boroughs compare?

## How I checked the numbers

With no menu picked, the dashboard shows **568,541 real sales** in total. This matches my query in the semantic model