// MAE by borough, build 2 of 3: plain React (useQuery + hand-drawn SVG, no
// chart library). Same query (eval_react = mae_by_borough + the three menus)
// as eval_vega and eval_plotly; only the drawing differs.
import React, { useState } from "react";
import { Controls, useQuery } from "@malloyyo/dashboard";

const GRAY = "#9ca3af"; // Model A: neutral
const ACCENT = "#2563eb"; // Model B: the one accent color

const money = (v) => {
  const a = Math.abs(v);
  const s = a >= 1e6 ? `$${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `$${Math.round(a / 1e3)}K` : `$${Math.round(a)}`;
  return v < 0 ? `−${s}` : s;
};
const dollars = (v) => `${v < 0 ? "−" : ""}$${Math.round(Math.abs(v)).toLocaleString("en-US")}`;

function title(rows) {
  if (!rows.length) return "No test sales match these menus";
  const losers = rows.filter((r) => !(r.mae_gap > 0)).map((r) => r.borough_name);
  if (rows.length === 1)
    return `In ${rows[0].borough_name}, Model B's error is ${money(Math.abs(rows[0].mae_gap))} ${rows[0].mae_gap > 0 ? "lower" : "higher"} than Model A's`;
  if (!losers.length) return `Model B has lower error in all ${rows.length} boroughs; it helps most in ${rows[0].borough_name}`;
  if (losers.length === rows.length) return "Model A has lower error in every borough";
  return `Model B has lower error in ${rows.length - losers.length} of ${rows.length} boroughs, but struggles in ${losers.join(", ")}`;
}

// "Nice" axis maximum and ticks so the bars start at zero on a round scale.
function niceTicks(max) {
  if (!(max > 0)) return [0];
  const step0 = max / 4;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0);
  const ticks = [];
  for (let t = 0; t <= max + step * 0.001; t += step) ticks.push(t);
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

function Chart({ rows }) {
  const [hover, setHover] = useState(null); // { row, x, y }
  const W = 820;
  const LEFT = 110;
  const RIGHT = 70;
  const ROW = 46;
  const BAR = 15;
  const TOP = 8;
  const H = TOP + rows.length * ROW + 40;
  const ticks = niceTicks(Math.max(...rows.map((r) => Math.max(r.mae_a, r.mae_b))));
  const xMax = ticks[ticks.length - 1];
  const x = (v) => LEFT + (v / xMax) * (W - LEFT - RIGHT);

  return (
    <div style={{ position: "relative" }} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="MAE by borough, Model A vs Model B">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={TOP} y2={H - 32} stroke="#e5e7eb" />
            <text x={x(t)} y={H - 18} fontSize="11" textAnchor="middle" fill="#6b7280">
              {money(t)}
            </text>
          </g>
        ))}
        <text x={(LEFT + W - RIGHT) / 2} y={H - 2} fontSize="11" textAnchor="middle" fill="#6b7280">
          Mean absolute error per sale (lower is better)
        </text>
        {rows.map((r, i) => {
          const y0 = TOP + i * ROW + (ROW - 2 * BAR) / 2;
          const bars = [
            { v: r.mae_a, c: GRAY, y: y0 },
            { v: r.mae_b, c: ACCENT, y: y0 + BAR },
          ];
          return (
            <g
              key={r.borough_name}
              onMouseMove={(e) => {
                const box = e.currentTarget.ownerSVGElement.getBoundingClientRect();
                setHover({ row: r, x: e.clientX - box.left, y: e.clientY - box.top });
              }}
              style={{ cursor: "default" }}
            >
              {/* full-width hit area so the whole row shows the tooltip */}
              <rect x={0} y={TOP + i * ROW} width={W} height={ROW} fill="transparent" />
              <text x={LEFT - 8} y={y0 + BAR + 4} fontSize="12" textAnchor="end" fill="currentColor">
                {r.borough_name}
              </text>
              {bars.map((b, j) => (
                <g key={j}>
                  <rect x={x(0)} y={b.y} width={Math.max(0, x(b.v) - x(0))} height={BAR - 2} fill={b.c} rx="2" />
                  <text x={x(b.v) + 4} y={b.y + BAR - 5} fontSize="10" fill="#6b7280">
                    {money(b.v)}
                  </text>
                </g>
              ))}
            </g>
          );
        })}
        <line x1={x(0)} x2={x(0)} y1={TOP} y2={H - 32} stroke="#9ca3af" />
      </svg>
      {hover && (
        <div
          style={{
            position: "absolute",
            left: Math.min(hover.x + 14, 560),
            top: hover.y + 14,
            pointerEvents: "none",
            background: "var(--dash-bg, #fff)",
            color: "var(--dash-fg, #111)",
            border: "1px solid var(--dash-border, #e5e7eb)",
            borderRadius: 6,
            padding: "8px 10px",
            fontSize: 12,
            boxShadow: "0 4px 14px rgba(0,0,0,.15)",
            whiteSpace: "nowrap",
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: 4 }}>{hover.row.borough_name}</div>
          <div>MAE, Model A: {dollars(hover.row.mae_a)}</div>
          <div style={{ color: ACCENT }}>MAE, Model B: {dollars(hover.row.mae_b)}</div>
          <div style={{ marginTop: 4 }}>
            Gap, A − B: <b>{dollars(hover.row.mae_gap)}</b>{" "}
            {hover.row.mae_gap > 0 ? "(Model B better)" : "(Model A better)"}
          </div>
          <div>n = {Number(hover.row.test_sale_count).toLocaleString("en-US")} test sales</div>
        </div>
      )}
    </div>
  );
}

export default function Dashboard({ dashboard, givens }) {
  const { rows, loading, error } = useQuery({ query: "eval_react", givens });
  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <div style={{ color: "var(--dash-muted)", fontSize: 12 }}>{dashboard?.title}</div>
      <h1 style={{ fontSize: 22, margin: "4px 0 12px" }}>{loading && !rows.length ? "Loading…" : title(rows)}</h1>
      <Controls />
      {error && <pre style={{ color: "var(--dash-danger, crimson)", whiteSpace: "pre-wrap" }}>{error}</pre>}
      <p style={{ color: "var(--dash-muted)", fontSize: 12 }}>
        <span style={{ display: "inline-block", width: 9, height: 9, background: GRAY, marginRight: 4 }} />
        Model A (citywide average) &nbsp;
        <span style={{ display: "inline-block", width: 9, height: 9, background: ACCENT, marginRight: 4 }} />
        Model B (borough + building type average) · 2023–2025 real sales · sorted by the gap (MAE A − MAE B), biggest
        gain for Model B on top · hover a row for the gap and n
      </p>
      <div style={{ opacity: loading ? 0.5 : 1 }}>{rows.length > 0 && <Chart rows={rows} />}</div>
    </div>
  );
}
