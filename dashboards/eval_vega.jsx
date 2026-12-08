// MAE by borough, build 1 of 3: Vega-Lite through the runtime's <VegaChart>.
// Same query (eval_vega = mae_by_borough + the three menus) as eval_react and
// eval_plotly; only the drawing differs.
import React from "react";
import { Controls, VegaChart, useQuery } from "@malloyyo/dashboard";

const GRAY = "#9ca3af"; // Model A: neutral
const ACCENT = "#2563eb"; // Model B: the one accent color
const MODEL_A = "Model A (citywide average)";
const MODEL_B = "Model B (borough + building type average)";

const money = (v) => {
  const a = Math.abs(v);
  const s = a >= 1e6 ? `$${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `$${Math.round(a / 1e3)}K` : `$${Math.round(a)}`;
  return v < 0 ? `−${s}` : s;
};

// Action title from the data (rows arrive sorted by the gap, biggest first).
function title(rows) {
  if (!rows.length) return "No test sales match these menus";
  const losers = rows.filter((r) => !(r.mae_gap > 0)).map((r) => r.borough_name);
  if (rows.length === 1)
    return `In ${rows[0].borough_name}, Model B's error is ${money(Math.abs(rows[0].mae_gap))} ${rows[0].mae_gap > 0 ? "lower" : "higher"} than Model A's`;
  if (!losers.length) return `Model B has lower error in all ${rows.length} boroughs; it helps most in ${rows[0].borough_name}`;
  if (losers.length === rows.length) return "Model A has lower error in every borough";
  return `Model B has lower error in ${rows.length - losers.length} of ${rows.length} boroughs, but struggles in ${losers.join(", ")}`;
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
        title: "Mean absolute error per sale (lower is better)",
        scale: { zero: true },
        axis: { format: "$.2s", tickCount: 5 },
      },
      color: {
        field: "model",
        title: null,
        scale: { domain: [MODEL_A, MODEL_B], range: [GRAY, ACCENT] },
        legend: { orient: "top", direction: "horizontal", labelLimit: 300 },
      },
      tooltip: [
        { field: "borough_name", title: "Borough" },
        { field: "model", title: "Bar" },
        { field: "mae_a", title: "MAE, Model A", format: "$,.0f" },
        { field: "mae_b", title: "MAE, Model B", format: "$,.0f" },
        { field: "mae_gap", title: "Gap, A − B (above 0 = Model B better)", format: "$,.0f" },
        { field: "test_sale_count", title: "n (test sales)", format: "," },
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
      <p style={{ color: "var(--dash-muted)", fontSize: 12 }}>
        2023–2025 real sales. Sorted by the gap (MAE A − MAE B), biggest gain for Model B on top. Hover a bar for the
        gap and n.
      </p>
      <VegaChart spec={spec(rows.length)} data={rows} style={{ opacity: loading ? 0.5 : 1 }} />
    </div>
  );
}
