// Where Model B works best and worst (homes, by borough), build 1 of 3: Vega-Lite through the runtime's <VegaChart>.
// Same query (eval_vega = mae_by_borough + the three menus) as eval_react and
// eval_plotly; only the drawing differs.
import React from "react";
import { Controls, VegaChart, useQuery } from "@malloyyo/dashboard";

const GRAY = "#9ca3af"; // Model A: neutral
const ACCENT = "#2563eb"; // Model B: the one accent color
const MODEL_A = "Model A: New York median price";
const MODEL_B = "Model B: similar homes in the same neighborhood, adjusted for size and price growth";


// Action title from the data, the same words as the main dashboard's chart.
// Rows arrive sorted by the gap (how much closer Model B is), biggest first.
const roughMoney = (v) => {
  const a = Math.abs(v);
  return a >= 1e6 ? `$${(a / 1e6).toFixed(2)} million` : `$${(Math.round(a / 1000) * 1000).toLocaleString("en-US")}`;
};
const place = (b) => (b === "Bronx" ? "the Bronx" : b); // "in the Bronx"
const listWords = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
function title(rows) {
  if (!rows.length) return "No home sales match these menus";
  if (rows.length === 1) {
    const r = rows[0];
    return r.mae_gap > 0
      ? `In ${place(r.borough_name)}, Model B is about ${roughMoney(r.mae_gap)} closer per home than Model A`
      : `In ${place(r.borough_name)}, Model B is about ${roughMoney(-r.mae_gap)} further off per home than Model A`;
  }
  const last = rows[rows.length - 1];
  const best = rows.slice(0, -1).filter((r) => r.mae_gap > 0).slice(0, 2).map((r) => place(r.borough_name));
  if (!best.length) return "Model B is no better than Model A in any borough here";
  const worst =
    last.mae_gap <= 0
      ? `does worse than Model A in ${place(last.borough_name)}`
      : last.mae_gap < 0.05 * last.mae_a
        ? `is hardly better than Model A in ${place(last.borough_name)}`
        : `helps least in ${place(last.borough_name)}`;
  return `Model B works best in ${listWords(best)}, and ${worst}`;
}

function spec(nRows) {
  return {
    height: Math.max(90, nRows * 40),
    background: "transparent",
    // The query returns one wide row per borough (mae_a, mae_b); fold makes
    // one row per bar so A and B sit side by side.
    transform: [
      { fold: ["mae_a", "mae_b"], as: ["model_key", "mae"] },
      { calculate: `datum.model_key === 'mae_a' ? '${MODEL_A}' : '${MODEL_B}'`, as: "model" },
    ],
    mark: { type: "bar", cornerRadiusEnd: 2 },
    encoding: {
      y: {
        field: "borough_name",
        type: "nominal",
        title: null,
        sort: { field: "mae_gap", op: "max", order: "descending" },
      },
      yOffset: { field: "model", sort: [MODEL_A, MODEL_B] },
      x: {
        field: "mae",
        type: "quantitative",
        title: "How far off the guess is, per home, on average (shorter is better)",
        scale: { zero: true },
        axis: { format: "$.2s", tickCount: 5 },
      },
      color: {
        field: "model",
        title: null,
        scale: { domain: [MODEL_A, MODEL_B], range: [GRAY, ACCENT] },
        legend: { orient: "top", direction: "vertical", labelLimit: 600 },
      },
      tooltip: [
        { field: "borough_name", title: "Borough" },
        { field: "mae_a", title: "Model A is off by (per home)", format: "$,.0f" },
        { field: "mae_b", title: "Model B is off by (per home)", format: "$,.0f" },
        { field: "mae_gap", title: "Gap: how much closer Model B is", format: "$,.0f" },
        { field: "test_sale_count", title: "Home sales (n)", format: "," },
      ],
    },
    config: {
      view: { stroke: null },
      axis: { labelColor: "#6b7280", titleColor: "#6b7280", gridColor: "#e5e7eb", domainColor: "#d1d5db", tickColor: "#d1d5db" },
      legend: { labelColor: "#6b7280" },
    },
  };
}

export default function Dashboard({ dashboard, givens }) {
  const { rows, loading, error } = useQuery({ query: "eval_vega", givens });
  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <div style={{ color: "var(--dash-muted)", fontSize: 12 }}>{dashboard?.title}</div>
      <h1 style={{ fontSize: 22, margin: "4px 0 12px" }}>{loading && !rows.length ? "Loading…" : title(rows)}</h1>
      <Controls />
      {error && <pre style={{ color: "var(--dash-danger, crimson)", whiteSpace: "pre-wrap" }}>{error}</pre>}
      <p style={{ color: "var(--dash-muted)", fontSize: 13, lineHeight: 1.5 }}>
        Homes only, real sales from 2023 to 2025. Model A guesses the same price for every home: the New York median
        home price. Model B guesses from similar homes in the same neighborhood, adjusted for size and price growth.
        Bars show how far off each model is per home, on average (shorter is better); the borough where Model B helps
        most is on top. Hover for the gap and the number of home sales (n).
      </p>
      <VegaChart spec={spec(rows.length)} data={rows} style={{ opacity: loading ? 0.5 : 1 }} />
    </div>
  );
}
