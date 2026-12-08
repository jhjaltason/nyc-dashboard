# Malloy Assignment 6: Decision Brief and Reflection
Jón Hjaltason

Live dashboard: https://jhjaltason.github.io/nyc-dashboard/model_eval.html
Repository: https://github.com/jhjaltason/nyc-dashboard

## Part 1: Executive Decision Brief

### Business context and models compared
The decision maker is a real estate agent in New York who has to give a seller a first price estimate for their home.

This dashboard helps a real estate agent decide how to price a home by comparing a simple citywide estimate (Model A) with an estimate based on similar homes (Model B), using MAE, MAPE and the share of guesses within 20% of the real price.

Both models learn from sales in 2016 to 2022 and are tested on home sales in 2023 to 2025, so they never see the prices they are guessing. I only use real sales of $10,000 or more, since lower prices are mostly transfers between family members.

- **Model A:** guesses the median price of all New York homes for every home.
- **Model B:** guesses the median price of similar homes in the same neighborhood, adjusted for house size when it is known and for price growth up to 2022.

### Performance metrics and why
All metrics are measures in my Malloy model with a description of how they are calculated:
- **MAE:** how many dollars a guess is off on average.
- **% within 20%:** the share of homes where the guess is close to the real price. I see this as the most useful one for an agent, because a guess only helps if it is close.
- **MAPE:** how many percent a guess is off on average. It gets inflated by cheap sales, where a small miss becomes a big percent.
- **Bias:** whether a model guesses too high or too low on average.

I rejected **RMSE**, which is like the average error but punishes big misses much harder. When the AI used it before my new model, it came out at $13.8 million, because a few sales over $100 million dominated it. It says more about a few extreme deals than about normal homes.

### Model evaluation results
For 133,705 home sales in 2023 to 2025, Model B is better on every metric:
- **MAE:** A $916,692, B $725,184
- **Within 20%:** A 25%, B 39%
- **MAPE:** A 75%, B 66%
- **Bias:** A $717,000 too low, B $344,000 too low

By borough, Model B helps most in Brooklyn, where the average miss drops from about $750,000 to $480,000. Manhattan is still where both models miss the most, around $1.6 million per home, because prices vary a lot even within the same neighborhood.

My first version of Model B only used the average for the same borough and building type. It reached 26% within 20%. Switching to medians, neighborhoods, size and price growth brought it up to 39%.

### Recommendation
I recommend that agents use Model B as a first estimate for homes outside Manhattan. It gets close for 39 out of 100 homes, compared to 25 for Model A, and misses by about $190,000 less per home. It should only be a starting point, since the data does not include things like condition, floor or renovation. Size is also missing for most condos and co-ops, and both models still guess too low, so prices rose more after 2022 than expected. After rollout I would track % within 20% and bias every quarter and update the model with new sales.

## Part 2: Technical and Design Reflection

### Before and after the semantic model
I added definitions so the AI does not have to guess: what a real sale is, that accuracy is only measured on 2023 to 2025, and a measure for each metric.

I asked the AI the same question before and after: how far off would an agent be using the citywide average? Before, it made up its own calculation, picked a 25% limit and tested on all years, including the ones the model learned from. After, it used my measures, my 20% limit and only the test years.

### Vega-Lite vs React vs Plotly
Vega-Lite was the quickest to build, but the chart came out small and compact. React takes the most work since everything is built by hand, but you control the whole design. Plotly needed an extra package and made the page bigger, but it was the easiest to read and had the best mouse-over, with the gap between the models, the number of sales and zoom. For a chart people should explore on their own, I would pick Plotly.

### Dashboard design and A/B feedback
My mother, who owns her home, tested it. My father did not answer in time. She trusted Model B because it compares homes with the same criteria in the same area. Instead of comparing the two chart versions, she found my old overview dashboard through the menu and preferred it because it was more visual and showed one thing at a time. She also only had time to skim the main page. Based on that, I made the main dashboard shorter and moved the chart up under the answer.

On my own, using Chapter 24, I narrowed the dashboard to homes only, since my first version mixed in offices and land and showed errors over $2 million. I turned the title into a question, put the answer in plain words at the top and moved the technical terms to the bottom.
