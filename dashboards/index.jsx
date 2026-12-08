// Home page of the bundled site. malloyyo uses dashboards/index.jsx as the
// landing page and hands it the list of dashboards. Without it, the list is
// alphabetical by file name, which put the eval_* pages first. Here the main
// dashboard (model_eval) always comes first, as the big link.
// This page is NOT inside the dashboard iframe, so it uses the site's own CSS
// variables (--fg, --muted, --card, --line, --accent) from assets/site.css.
import React from "react";

const ORDER = ["model_eval", "overview", "eval_vega", "eval_react", "eval_plotly"];
const BLURB = {
  model_eval:
    "Start here. We tested two simple ways of guessing a home's price on real sales from 2023 to 2025. How close do they get?",
  overview: "How many properties sold, and for how much, by year, neighborhood and borough, 2016–2025.",
  eval_vega: "The 'where Model B works best and worst' chart, drawn with Vega-Lite.",
  eval_react: "The same chart, drawn with plain React.",
  eval_plotly: "The same chart, drawn with Plotly.",
};

export default function Landing({ dashboards }) {
  const rank = (d) => {
    const i = ORDER.indexOf(d.name);
    return i < 0 ? ORDER.length : i;
  };
  const list = [...dashboards].sort((a, b) => rank(a) - rank(b));
  const [main, ...rest] = list;
  const card = {
    display: "block",
    textDecoration: "none",
    color: "var(--fg)",
    background: "var(--card)",
    border: "1px solid var(--line)",
    borderRadius: 10,
    padding: "14px 18px",
    marginBottom: 10,
  };
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "32px 20px", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <h1 style={{ fontSize: 28, margin: "0 0 6px", color: "var(--fg)" }}>NYC Property Sales</h1>
      <p style={{ color: "var(--muted)", margin: "0 0 24px" }}>
        Dashboards about New York City property sales, from NYC Department of Finance data.
      </p>
      {main && (
        <a href={main.href} style={{ ...card, borderLeft: "4px solid var(--accent)", padding: "20px 22px", marginBottom: 24 }}>
          <div style={{ fontSize: 12, color: "var(--muted)", textTransform: "uppercase", letterSpacing: 0.5 }}>
            Main dashboard
          </div>
          <div style={{ fontSize: 21, fontWeight: 700, margin: "4px 0 6px", color: "var(--accent)" }}>{main.title}</div>
          <div style={{ color: "var(--muted)", fontSize: 15 }}>{BLURB[main.name] ?? main.description}</div>
        </a>
      )}
      {rest.map((d) => (
        <a key={d.name} href={d.href} style={card}>
          <div style={{ fontWeight: 600 }}>{d.title}</div>
          <div style={{ color: "var(--muted)", fontSize: 14, marginTop: 2 }}>{BLURB[d.name] ?? d.description}</div>
        </a>
      ))}
    </main>
  );
}
