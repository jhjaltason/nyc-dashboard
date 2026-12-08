// "Can a simple formula guess what a New York home sells for?"
// The page for dashboards/model_eval.malloy, written for someone who has never
// seen the data. Homes only. Top to bottom: question → two sentences → answer
// box → five example sales → one chart → what the numbers mean.
// Colors: Model A gray, Model B one blue accent. Nothing else.
import React from "react";
import { Controls, VegaChart, useQuery } from "@malloyyo/dashboard";

const GRAY = "#9ca3af"; // Model A
const ACCENT = "#2563eb"; // Model B
const LABEL_A = "Model A: New York median price";
const LABEL_B = "Model B: similar homes in the same neighborhood, adjusted for size and price growth";

// ---------- plain number formatting ----------
// "about $949,000" / "about $1.43 million"
const roughMoney = (v) => {
  if (v == null || isNaN(v)) return "–";
  const a = Math.abs(v);
  const s = a >= 1e6 ? `$${(a / 1e6).toFixed(2)} million` : `$${(Math.round(a / 1000) * 1000).toLocaleString("en-US")}`;
  return v < 0 ? `−${s}` : s;
};
const dollars = (v) => (v == null || isNaN(v) ? "–" : `$${Math.round(Math.abs(v)).toLocaleString("en-US")}`);
const outOf100 = (v) => Math.round((v ?? 0) * 100);
const pct = (v) => (v == null || isNaN(v) ? "–" : `${Math.round(v * 100)}%`);
const int = (v) => (v == null ? "–" : Number(v).toLocaleString("en-US"));
const place = (b) => (b === "Bronx" ? "the Bronx" : b); // "in the Bronx"
const listWords = (xs) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const year = (d) => String(d ?? "").slice(0, 4);

// ---------- the chart's action title, written from the data ----------
// Rows arrive sorted by the gap (how much closer Model B is), biggest first.
export function whereTitle(rows) {
  if (!rows.length) return "No home sales match these menus";
  if (rows.length === 1) {
    const r = rows[0];
    return r.mae_gap > 0
      ? `In ${place(r.borough_name)}, Model B is about ${roughMoney(r.mae_gap)} closer per home than Model A`
      : `In ${place(r.borough_name)}, Model B is about ${roughMoney(-r.mae_gap)} further off per home than Model A`;
  }
  const last = rows[rows.length - 1];
  const best = rows
    .slice(0, -1)
    .filter((r) => r.mae_gap > 0)
    .slice(0, 2)
    .map((r) => place(r.borough_name));
  if (!best.length) return "Model B is no better than Model A in any borough here";
  const worst =
    last.mae_gap <= 0
      ? `does worse than Model A in ${place(last.borough_name)}`
      : last.mae_gap < 0.05 * last.mae_a
        ? `is hardly better than Model A in ${place(last.borough_name)}`
        : `helps least in ${place(last.borough_name)}`;
  return `Model B works best in ${listWords(best)}, and ${worst}`;
}

function chartSpec(nRows) {
  return {
    height: Math.max(90, nRows * 40),
    background: "transparent",
    transform: [
      { fold: ["mae_a", "mae_b"], as: ["model_key", "mae"] },
      { calculate: `datum.model_key === 'mae_a' ? '${LABEL_A}' : '${LABEL_B}'`, as: "model" },
    ],
    mark: { type: "bar", cornerRadiusEnd: 2 },
    encoding: {
      y: { field: "borough_name", type: "nominal", title: null, sort: { field: "mae_gap", op: "max", order: "descending" } },
      yOffset: { field: "model", sort: [LABEL_A, LABEL_B] },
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
        scale: { domain: [LABEL_A, LABEL_B], range: [GRAY, ACCENT] },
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

// ---------- styles ----------
const muted = { color: "var(--dash-muted)" };
const box = {
  border: "1px solid var(--dash-border)",
  borderRadius: "var(--dash-radius, 8px)",
  background: "var(--dash-bg)",
  padding: "16px 18px",
  margin: "16px 0",
};
const th = { textAlign: "left", fontWeight: 600, padding: "6px 10px", borderBottom: "1px solid var(--dash-border)", fontSize: 13 };
const td = { padding: "8px 10px", borderBottom: "1px solid var(--dash-border)", fontSize: 14, verticalAlign: "top" };
const num = { textAlign: "right", whiteSpace: "nowrap" };

// "$1.12 million too high" under each guess, so the table explains itself.
function Miss({ guess, real }) {
  const d = guess - real;
  const s = `${roughMoney(Math.abs(d))} too ${d > 0 ? "high" : "low"}`;
  return <div style={{ ...muted, fontSize: 12 }}>{s}</div>;
}

function Examples() {
  const { rows } = useQuery({ query: "example_homes" });
  if (!rows.length) return null;
  return (
    <div style={box}>
      <h2 style={{ fontSize: 17, margin: "0 0 4px" }}>Five real home sales, and what each model guessed</h2>
      <div style={{ ...muted, fontSize: 12, marginBottom: 10 }}>
        Typical homes, not extreme ones: each sold for the middle (median) price of the most common type of home in
        its borough. These examples stay the same when you change the menus.
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%" }}>
          <thead>
            <tr>
              <th style={th}>Borough</th>
              <th style={th}>Type of home</th>
              <th style={th}>Year sold</th>
              <th style={{ ...th, ...num }}>Real price</th>
              <th style={{ ...th, ...num, color: "var(--dash-muted)" }}>Model A guess</th>
              <th style={{ ...th, ...num, color: ACCENT }}>Model B guess</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.borough_name}>
                <td style={td}>{r.borough_name}</td>
                <td style={td}>{r.home_type}</td>
                <td style={td}>{year(r.sale_date)}</td>
                <td style={{ ...td, ...num, fontWeight: 600 }}>{dollars(r.real_price)}</td>
                <td style={{ ...td, ...num, color: "var(--dash-muted)" }}>
                  {dollars(r.model_a_guess)}
                  <Miss guess={r.model_a_guess} real={r.real_price} />
                </td>
                <td style={{ ...td, ...num, color: ACCENT }}>
                  {dollars(r.model_b_guess)}
                  <Miss guess={r.model_b_guess} real={r.real_price} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Meaning({ r, all }) {
  const item = { margin: "0 0 8px", fontSize: 13, lineHeight: 1.45 };
  return (
    <div style={{ ...box, fontSize: 13 }}>
      <h2 style={{ fontSize: 15, margin: "0 0 10px" }}>What the numbers mean</h2>
      <p style={item}>
        <b>MAE</b> (mean absolute error) = how many dollars a guess is off, on average. For these homes: Model A{" "}
        {dollars(r.mae_a)}, Model B {dollars(r.mae_b)}.
      </p>
      <p style={item}>
        <b>MAPE</b> (mean absolute percentage error) = how many percent a guess is off, on average: Model A{" "}
        {pct(r.mape_a)}, Model B {pct(r.mape_b)}. It is higher than you might expect because a cheap sale guessed at
        a typical price can be off by thousands of percent.
      </p>
      <p style={item}>
        <b>Within 20%</b> = the share of close guesses, within 20% of the real price: Model A {pct(r.pct_within_20_a)},
        Model B {pct(r.pct_within_20_b)}.
      </p>
      <p style={item}>
        <b>Bias</b> = whether a model guesses too high or too low on average: Model A is {roughMoney(Math.abs(r.bias_a))}{" "}
        too {r.bias_a > 0 ? "high" : "low"}, Model B {roughMoney(Math.abs(r.bias_b))} too {r.bias_b > 0 ? "high" : "low"}.
      </p>
      <p style={{ ...item, margin: 0 }}>
        <b>n</b> = how many sales a number is based on.
      </p>
      {all && all.test_sale_count > 0 && (
        <p style={{ ...muted, fontSize: 12, margin: "12px 0 0", paddingTop: 10, borderTop: "1px solid var(--dash-border)" }}>
          All property, not just homes (adds offices, stores, parking spaces and more; the Type of home menu does not
          apply): Model A is off by {roughMoney(all.mae_a)} and Model B by {roughMoney(all.mae_b)} per sale; close
          guesses {pct(all.pct_within_20_a)} vs {pct(all.pct_within_20_b)}; n = {int(all.test_sale_count)} sales.
        </p>
      )}
    </div>
  );
}

export default function Dashboard({ dashboard, givens }) {
  const { rows, loading, error } = useQuery({ query: "model_eval", givens });
  const { rows: allRows } = useQuery({ query: "all_properties", givens });
  const r = rows?.[0];
  const boroughs = r?.mae_by_borough ?? [];

  return (
    <div style={{ maxWidth: 980, margin: "0 auto", padding: 24 }}>
      {/* a. the question */}
      <h1 style={{ fontSize: 28, lineHeight: 1.2, margin: "0 0 10px" }}>
        {dashboard?.title ?? "Can a simple formula guess what a New York home sells for?"}
      </h1>
      {/* b. two plain sentences */}
      <p style={{ fontSize: 16, lineHeight: 1.55, margin: "0 0 16px", maxWidth: 760 }}>
        We tested two ways of guessing a home's price on real sales from 2023 to 2025.{" "}
        <b style={{ color: "var(--dash-muted)" }}>Model A</b> guesses the same price for every home: the New York
        median home price.{" "}
        <b style={{ color: ACCENT }}>Model B</b> guesses from similar homes in the same neighborhood, adjusted for size and
        price growth.
      </p>

      <Controls />

      {error && <pre style={{ color: "var(--dash-danger, crimson)", whiteSpace: "pre-wrap" }}>{error}</pre>}

      {r && !(r.test_sale_count > 0) && !loading && <p style={muted}>No home sales match these menus.</p>}

      {r && r.test_sale_count > 0 && (
        <div style={{ opacity: loading ? 0.5 : 1, transition: "opacity .15s" }}>
          {/* c. the answer, with live numbers */}
          <div style={{ ...box, borderLeft: `4px solid ${ACCENT}`, padding: "18px 20px" }}>
            <div style={{ ...muted, fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
              The answer
            </div>
            <p style={{ fontSize: 21, lineHeight: 1.45, margin: 0 }}>
              <b style={{ color: ACCENT }}>Model B</b> is off by about <b style={{ color: ACCENT }}>{roughMoney(r.mae_b)}</b>{" "}
              per home, <b style={{ color: "var(--dash-muted)" }}>Model A</b> by about{" "}
              <b style={{ color: "var(--dash-muted)" }}>{roughMoney(r.mae_a)}</b>.
            </p>
            <p style={{ fontSize: 21, lineHeight: 1.45, margin: "6px 0 0" }}>
              Model B lands within 20% of the real price for{" "}
              <b style={{ color: ACCENT }}>{outOf100(r.pct_within_20_b)} out of 100</b> homes, Model A for{" "}
              <b style={{ color: "var(--dash-muted)" }}>{outOf100(r.pct_within_20_a)} out of 100</b>.
            </p>
            <div style={{ ...muted, fontSize: 13, marginTop: 10 }}>
              Based on {int(r.test_sale_count)} home sales (n) from 2023–2025 that match the menus.
            </div>
          </div>

          {/* d. five real examples */}
          <Examples />

          {/* e. one chart, with an action title */}
          <div style={box}>
            <div style={{ ...muted, fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 }}>
              Where Model B works best and worst
            </div>
            <h2 style={{ fontSize: 18, margin: "4px 0 4px" }}>{whereTitle(boroughs)}</h2>
            <div style={{ ...muted, fontSize: 12, marginBottom: 8 }}>
              How far off each model is per home, by borough. Shorter bars are better. The borough where Model B helps
              most is on top. Hover a bar to see the gap and the number of home sales.
            </div>
            <VegaChart spec={chartSpec(boroughs.length)} data={boroughs} />
          </div>

          {/* f. what the numbers mean */}
          <Meaning r={r} all={allRows?.[0]} />
        </div>
      )}
    </div>
  );
}
