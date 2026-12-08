// Model Evaluation Dashboard — the page for dashboards/model_eval.malloy.
// All numbers come from the ONE query `model_eval` (scorecard + two nests).
// Style rules (Chapter 24): action titles written from the data, Model A in
// neutral gray, Model B in one accent color, bars start at zero and are sorted.
import React from "react";
import { Controls, VegaChart, useQuery } from "@malloyyo/dashboard";

const GRAY = "#9ca3af"; // Model A: neutral
const ACCENT = "#2563eb"; // Model B: the one accent color
const MODEL_A = "Model A (citywide average)";
const MODEL_B = "Model B (borough + building type average)";

// ---------- formatting ----------
const money = (v) => {
  if (v == null || isNaN(v)) return "–";
  const a = Math.abs(v);
  const s = a >= 1e6 ? `$${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `$${Math.round(a / 1e3)}K` : `$${Math.round(a)}`;
  return v < 0 ? `−${s}` : s;
};
const pct = (v) => (v == null || isNaN(v) ? "–" : `${(v * 100).toFixed(1)}%`);
const pts = (v) => (v == null || isNaN(v) ? "–" : `${(Math.abs(v) * 100).toFixed(1)} pts`);
const int = (v) => (v == null ? "–" : Number(v).toLocaleString("en-US"));
// Readable building type names: "01 ONE FAMILY DWELLINGS" -> "One family homes".
// Common types get a hand-written name; any other type falls back to the
// cleaned-up original ("22 STORE BUILDINGS" -> "Store buildings").
const TYPE_NAMES = {
  "01": "One family homes",
  "02": "Two family homes",
  "03": "Three family homes",
  "04": "Tax class 1 condos",
  "07": "Walk-up rental apartments",
  "08": "Elevator rental apartments",
  "09": "Walk-up co-op apartments",
  "10": "Elevator co-op apartments",
  "12": "Walk-up condo apartments",
  "13": "Elevator condo apartments",
  "14": "Rental buildings with 4–10 units",
  "15": "Condos in small buildings (2–10 units)",
  "17": "Condo co-ops",
  "21": "Office buildings",
  "22": "Store buildings",
  "29": "Commercial garages",
  "44": "Condo parking spaces",
  "47": "Condo non-business storage",
};
const typeLabel = (t) => {
  const s = String(t ?? "");
  const code = (s.match(/^(\d+)/) || [])[1];
  if (code && TYPE_NAMES[code]) return TYPE_NAMES[code];
  const rest = s.replace(/^\d+\s+/, "").toLowerCase().replace(/\s+-\s+/g, ", ");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
};
const lower1 = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const listWords = (xs) =>
  xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

// ---------- action titles, written from the data ----------
function headline(r) {
  const wins = [r.mae_gap > 0, r.mape_gap > 0, r.pct_within_20_gap > 0].filter(Boolean).length;
  const maeChange = r.mae_a ? (r.mae_gap / r.mae_a) * 100 : 0;
  const within = `${pct(r.pct_within_20_b)} of its guesses land within 20% of the real price, vs ${pct(r.pct_within_20_a)} for Model A`;
  if (wins === 3)
    return `Model B is the better model: its average error is ${Math.abs(maeChange).toFixed(0)}% lower, and ${within}`;
  if (wins === 0) return `Model A is the better model here: it beats Model B on all three measures`;
  return `Mixed result: Model B wins on ${wins} of 3 measures — ${within}`;
}

function breakdownTitle(rows, label, plural) {
  if (!rows.length) return `No test sales match these menus`;
  const losers = rows.filter((r) => !(r.mae_gap > 0)).map((r) => label(r));
  const best = label(rows[0]); // rows arrive sorted by gap, biggest first
  if (rows.length === 1)
    return rows[0].mae_gap > 0
      ? `In ${best}, Model B's error is ${money(rows[0].mae_gap)} lower than Model A's`
      : `In ${best}, Model B's error is ${money(-rows[0].mae_gap)} higher than Model A's`;
  if (!losers.length) return `Model B has lower error in all ${rows.length} ${plural}; it helps most in ${best}`;
  if (losers.length === rows.length) return `Model A has lower error in every one of these ${plural}`;
  return `Model B has lower error in ${rows.length - losers.length} of ${rows.length} ${plural}, but struggles in ${listWords(losers)}`;
}

// ---------- chart: paired bars, A gray vs B accent, sorted by the gap ----------
function maeSpec(field, title, nRows) {
  return {
    height: Math.max(90, nRows * 38),
    background: "transparent",
    transform: [
      { fold: ["mae_a", "mae_b"], as: ["model_key", "mae"] },
      { calculate: `datum.model_key === 'mae_a' ? '${MODEL_A}' : '${MODEL_B}'`, as: "model" },
    ],
    mark: { type: "bar", cornerRadiusEnd: 2 },
    encoding: {
      y: {
        field,
        type: "nominal",
        title: null,
        sort: { field: "mae_gap", op: "max", order: "descending" },
        axis: { labelLimit: 230 },
      },
      yOffset: { field: "model", sort: [MODEL_A, MODEL_B] },
      x: {
        field: "mae",
        type: "quantitative",
        title: "Mean absolute error per sale (lower is better)",
        scale: { zero: true },
        axis: { format: "$.2s", grid: true, tickCount: 5 },
      },
      color: {
        field: "model",
        title: null,
        scale: { domain: [MODEL_A, MODEL_B], range: [GRAY, ACCENT] },
        legend: { orient: "top", direction: "horizontal", labelLimit: 300 },
      },
      tooltip: [
        { field, title },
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

// ---------- pieces ----------
const card = {
  border: "1px solid var(--dash-border)",
  borderRadius: "var(--dash-radius, 8px)",
  background: "var(--dash-bg)",
  padding: 16,
};
const muted = { color: "var(--dash-muted)" };

function Kpi({ title, tech, hint, a, b, fmt, gapText, n }) {
  return (
    <div style={card}>
      <div style={{ fontWeight: 600, fontSize: 16 }}>{title}</div>
      <div style={{ ...muted, fontSize: 11 }}>{tech}</div>
      <div style={{ ...muted, fontSize: 12, marginBottom: 10, marginTop: 4 }}>{hint}</div>
      <div style={{ display: "flex", gap: 20, alignItems: "baseline" }}>
        <div>
          <div style={{ ...muted, fontSize: 12 }}>
            <Swatch c={GRAY} /> Model A
          </div>
          <div style={{ fontSize: 22, color: "var(--dash-muted)" }}>{fmt(a)}</div>
        </div>
        <div>
          <div style={{ ...muted, fontSize: 12 }}>
            <Swatch c={ACCENT} /> Model B
          </div>
          <div style={{ fontSize: 26, fontWeight: 700, color: ACCENT }}>{fmt(b)}</div>
        </div>
      </div>
      <div style={{ marginTop: 10, fontSize: 13 }}>{gapText}</div>
      <div style={{ ...muted, fontSize: 12, marginTop: 4 }}>Based on {int(n)} sales (n)</div>
    </div>
  );
}

const Swatch = ({ c }) => (
  <span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 2, background: c, marginRight: 4 }} />
);

function ChartCard({ title, rows, field, label }) {
  return (
    <div style={card}>
      <h2 style={{ fontSize: 16, margin: "0 0 4px" }}>{title}</h2>
      <div style={{ ...muted, fontSize: 12, marginBottom: 8 }}>
        How far off each guess is, in dollars (shorter bar = better). Sorted by how much Model B helps, biggest
        gain on top. Hover a bar to see the gap between the models and how many sales it is based on.
      </div>
      <VegaChart spec={maeSpec(field, label, rows.length)} data={rows} />
    </div>
  );
}

export default function Dashboard({ dashboard, givens }) {
  const { rows, loading, error } = useQuery({ query: "model_eval", givens });
  const r = rows?.[0];
  const boroughs = r?.mae_by_borough ?? [];
  // Top 10 building types by test sales, then sorted by the gap for the chart.
  // Each row also gets a readable name (type_label) for the chart and title.
  const types = [...(r?.mae_by_building_type ?? [])]
    .map((x) => ({ ...x, type_label: typeLabel(x.building_class_category) }))
    .sort((x, y) => y.mae_gap - x.mae_gap);

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: 24 }}>
      <div style={{ ...muted, fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 }}>
        {dashboard?.title ?? "Model Evaluation"}
      </div>
      <p style={{ fontSize: 16, lineHeight: 1.5, margin: "8px 0 12px", maxWidth: 820 }}>
        Can a simple formula guess what a home in New York sells for? We test two ways of guessing on 153,529 real
        sales from 2023 to 2025. <b style={{ color: "var(--dash-muted)" }}>Model A</b> guesses the same price for every
        home: the New York average. <b style={{ color: ACCENT }}>Model B</b> guesses the average for similar homes in
        the same borough.
      </p>
      <h1 style={{ fontSize: 22, margin: "4px 0 6px", lineHeight: 1.25 }}>
        {r && r.test_sale_count ? headline(r) : loading ? "Loading…" : "No test sales match these menus"}
      </h1>
      <p style={{ ...muted, margin: "0 0 16px", fontSize: 12 }}>
        Both models learned from sales in 2016–2022 and are tested on sales in 2023–2025. Only real sales of $10,000
        or more count. Use the menus to look at one borough, some building types or some years.
      </p>

      <Controls />

      {error && <pre style={{ color: "var(--dash-danger, crimson)", whiteSpace: "pre-wrap" }}>{error}</pre>}

      {r && r.test_sale_count > 0 && (
        <div style={{ opacity: loading ? 0.5 : 1, transition: "opacity .15s" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 16,
              margin: "16px 0",
            }}
          >
            <Kpi
              title="How far off, in dollars"
              tech="Mean absolute error (MAE)"
              hint="Average dollars off per sale · lower is better"
              a={r.mae_a}
              b={r.mae_b}
              fmt={money}
              n={r.test_sale_count}
              gapText={
                r.mae_gap > 0
                  ? `Model B is ${money(r.mae_gap)} closer per sale (${((r.mae_gap / r.mae_a) * 100).toFixed(1)}% less error)`
                  : `Model B is ${money(-r.mae_gap)} further off per sale`
              }
            />
            <Kpi
              title="How far off, in percent"
              tech="Mean absolute percentage error (MAPE)"
              hint="Average % off the real price · lower is better"
              a={r.mape_a}
              b={r.mape_b}
              fmt={pct}
              n={r.test_sale_count}
              gapText={
                r.mape_gap > 0 ? `Model B is ${pts(r.mape_gap)} lower` : `Model B is ${pts(r.mape_gap)} higher`
              }
            />
            <Kpi
              title="Close guesses (within 20%)"
              tech="% of guesses within 20% of the real price"
              hint="Share of sales priced within ±20% · higher is better"
              a={r.pct_within_20_a}
              b={r.pct_within_20_b}
              fmt={pct}
              n={r.test_sale_count}
              gapText={
                r.pct_within_20_gap > 0
                  ? `Model B gets ${pts(r.pct_within_20_gap)} more sales within 20%`
                  : `Model B gets ${pts(r.pct_within_20_gap)} fewer sales within 20%`
              }
            />
          </div>

          <p
            style={{
              margin: "0 0 16px",
              padding: "10px 14px",
              borderLeft: `3px solid ${ACCENT}`,
              background: "var(--dash-controls-bg, transparent)",
              fontSize: 14,
              lineHeight: 1.5,
            }}
          >
            <b>Bottom line:</b> Model B is better, but both models miss by a lot because a few very expensive sales in
            Manhattan pull the average up. Use Model B only as a rough starting point for normal homes outside Manhattan.
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(440px, 1fr))", gap: 16 }}>
            <ChartCard
              title={breakdownTitle(boroughs, (x) => x.borough_name, "boroughs")}
              rows={boroughs}
              field="borough_name"
              label="Borough"
            />
            <ChartCard
              title={breakdownTitle(types, (x) => lower1(x.type_label), "most common building types")}
              rows={types}
              field="type_label"
              label="Building type"
            />
          </div>

          <p style={{ ...muted, fontSize: 12, marginTop: 16 }}>
            Why "how far off, in percent" is so high for both models: both guess an average price, so a cheap sale
            (just over $10,000) can be off by thousands of percent, and those few sales pull the average up. "How far
            off, in dollars" and "close guesses" are less affected by this.
          </p>
        </div>
      )}
    </div>
  );
}
