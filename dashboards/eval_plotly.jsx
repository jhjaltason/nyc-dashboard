// MAE by borough, build 3 of 3: Plotly (npm package plotly.js-dist-min,
// listed in package.json; `npm run dev` / `npm run bundle` install it first).
// Same query (eval_plotly = mae_by_borough + the three menus) as eval_vega and
// eval_react; only the drawing differs.
import React, { useEffect, useRef } from "react";
import Plotly from "plotly.js-dist-min";
import { Controls, useQuery } from "@malloyyo/dashboard";

const GRAY = "#9ca3af"; // Model A: neutral
const ACCENT = "#2563eb"; // Model B: the one accent color

const money = (v) => {
  const a = Math.abs(v);
  const s = a >= 1e6 ? `$${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `$${Math.round(a / 1e3)}K` : `$${Math.round(a)}`;
  return v < 0 ? `−${s}` : s;
};

function title(rows) {
  if (!rows.length) return "No test sales match these menus";
  const losers = rows.filter((r) => !(r.mae_gap > 0)).map((r) => r.borough_name);
  if (rows.length === 1)
    return `In ${rows[0].borough_name}, Model B's error is ${money(Math.abs(rows[0].mae_gap))} ${rows[0].mae_gap > 0 ? "lower" : "higher"} than Model A's`;
  if (!losers.length) return `Model B has lower error in all ${rows.length} boroughs; it helps most in ${rows[0].borough_name}`;
  if (losers.length === rows.length) return "Model A has lower error in every borough";
  return `Model B has lower error in ${rows.length - losers.length} of ${rows.length} boroughs, but struggles in ${losers.join(", ")}`;
}

function Chart({ rows }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current) return undefined;
    const y = rows.map((r) => r.borough_name); // already sorted by the gap
    // customdata = [gap, n, mae_a, mae_b] for the hover text
    const custom = rows.map((r) => [r.mae_gap, r.test_sale_count, r.mae_a, r.mae_b]);
    const hover =
      "<b>%{y}</b><br>" +
      "MAE, Model A: $%{customdata[2]:,.0f}<br>" +
      "MAE, Model B: $%{customdata[3]:,.0f}<br>" +
      "Gap, A − B: $%{customdata[0]:,.0f} (above 0 = Model B better)<br>" +
      "n = %{customdata[1]:,} test sales<extra>%{fullData.name}</extra>";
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
      trace("Model A (citywide average)", "mae_a", GRAY),
      trace("Model B (borough + building type average)", "mae_b", ACCENT),
    ];
    const layout = {
      barmode: "group",
      height: Math.max(220, rows.length * 56 + 110),
      margin: { l: 110, r: 20, t: 40, b: 50 },
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      font: { family: "system-ui, -apple-system, sans-serif", size: 12, color: "#6b7280" },
      legend: { orientation: "h", x: 0, y: 1.12, traceorder: "normal" },
      xaxis: {
        title: { text: "Mean absolute error per sale (lower is better)" },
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
      <p style={{ color: "var(--dash-muted)", fontSize: 12 }}>
        2023–2025 real sales. Sorted by the gap (MAE A − MAE B), biggest gain for Model B on top. Hover a bar for the
        gap and n.
      </p>
      <div style={{ opacity: loading ? 0.5 : 1 }}>{rows.length > 0 && <Chart rows={rows} />}</div>
    </div>
  );
}
