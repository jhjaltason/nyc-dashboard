// Where Model B works best and worst (homes, by borough), build 3 of 3: Plotly (npm package plotly.js-dist-min,
// listed in package.json; `npm run dev` / `npm run bundle` install it first).
// Same query (eval_plotly = mae_by_borough + the three menus) as eval_vega and
// eval_react; only the drawing differs.
import React, { useEffect, useRef } from "react";
import Plotly from "plotly.js-dist-min";
import { Controls, useQuery } from "@malloyyo/dashboard";

const GRAY = "#9ca3af"; // Model A: neutral
const ACCENT = "#2563eb"; // Model B: the one accent color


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

function Chart({ rows }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current) return undefined;
    const y = rows.map((r) => r.borough_name); // already sorted by the gap
    // customdata = [gap, n, mae_a, mae_b, gap in words] for the hover text
    const gapWords = (g) =>
      `Model B is $${Math.round(Math.abs(g)).toLocaleString("en-US")} ${g > 0 ? "closer" : "further off"}`;
    const custom = rows.map((r) => [r.mae_gap, r.test_sale_count, r.mae_a, r.mae_b, gapWords(r.mae_gap)]);
    const hover =
      "<b>%{y}</b><br>" +
      "Model A is off by: $%{customdata[2]:,.0f} per home<br>" +
      "Model B is off by: $%{customdata[3]:,.0f} per home<br>" +
      "Gap: %{customdata[4]}<br>" +
      "Home sales (n): %{customdata[1]:,}<extra>%{fullData.name}</extra>";
    const trace = (name, field, color) => ({
      type: "bar",
      orientation: "h",
      name,
      y,
      x: rows.map((r) => r[field]),
      customdata: custom,
      hovertemplate: hover,
      marker: { color },
    });
    const data = [
      trace("Model A: New York median price", "mae_a", GRAY),
      trace("Model B: similar homes in the same neighborhood, adjusted for size and price growth", "mae_b", ACCENT),
    ];
    const layout = {
      barmode: "group",
      height: Math.max(220, rows.length * 56 + 110),
      margin: { l: 110, r: 20, t: 70, b: 50 },
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      font: { family: "system-ui, -apple-system, sans-serif", size: 12, color: "#6b7280" },
      legend: { orientation: "v", x: 0, y: 1.02, yanchor: "bottom", traceorder: "normal" },
      xaxis: {
        title: { text: "How far off the guess is, per home, on average (shorter is better)" },
        rangemode: "tozero", // bars start at zero
        tickformat: "$.2s",
        gridcolor: "#e5e7eb",
        zeroline: true,
        zerolinecolor: "#9ca3af",
      },
      // Keep the query's order (biggest gain for Model B) top to bottom.
      yaxis: { categoryorder: "array", categoryarray: y, autorange: "reversed" },
    };
    Plotly.react(ref.current, data, layout, { displayModeBar: false, responsive: true });
    return undefined;
  }, [rows]);

  // Free Plotly's listeners when the chart goes away.
  useEffect(() => {
    const el = ref.current;
    return () => el && Plotly.purge(el);
  }, []);

  return <div ref={ref} style={{ width: "100%" }} />;
}

export default function Dashboard({ dashboard, givens }) {
  const { rows, loading, error } = useQuery({ query: "eval_plotly", givens });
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
      <div style={{ opacity: loading ? 0.5 : 1 }}>{rows.length > 0 && <Chart rows={rows} />}</div>
    </div>
  );
}
