/**
 * Renders the Modern Postmodel editorial HTML receipt from scanAll() output.
 * Self-contained single HTML file: embeds Host Grotesk woff2 + crisp vector hills backdrop.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getTier, getFunnyStats } from "./tiers.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadFontB64() {
  const fp = path.join(__dirname, "..", "assets", "host-grotesk.woff2");
  if (fs.existsSync(fp)) return fs.readFileSync(fp).toString("base64");
  return "";
}

const fmtUsd = (n, d = 0) =>
  "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtNum = (n) => Number(n || 0).toLocaleString("en-US");
const fmtTokens = (n) => {
  if (n >= 1e12) return (n / 1e12).toFixed(2) + "T";
  if (n >= 1e9) return (n / 1e9).toFixed(1) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
  return fmtNum(n);
};

export function renderHtml(data) {
  const fontB64 = loadFontB64();
  const fontFace = fontB64
    ? `@font-face { font-family: "Host Grotesk"; src: url(data:font/woff2;base64,${fontB64}) format("woff2"); font-weight: 300 800; font-display: swap; }`
    : "";

  const t = data.totals;
  const g = data.git;
  const tier = getTier(t.apiCostUsd);
  const funny = getFunnyStats(t, g);
  const roi = t.subPaidUsd > 0 ? t.apiCostUsd / t.subPaidUsd : 0;
  const saved = Math.max(0, t.apiCostUsd - t.subPaidUsd);
  const peakMonth = data.monthly.reduce((a, b) => (b.costUsd > (a?.costUsd || 0) ? b : a), null);
  const commits = g.totalCommits || 1;
  const dataJson = JSON.stringify(data);

  const sourceRows = data.sources
    .map(
      (s) => `
      <tr>
        <td><strong>${s.label}</strong></td>
        <td><span class="sub-tag num">${s.window}</span></td>
        <td class="num"><strong>${fmtUsd(s.costUsd, 0)}</strong></td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>tokenbill · ${data.year} AI Usage Receipt</title>
<style>
  ${fontFace}
  :root {
    --font-sans: "Host Grotesk", "Inter", -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
    --surface: #FFFFFF; --surface-soft: #F8F7F4; --hill-mist: #F2F4F1; --hill-dusk: #1A2320;
    --ink: #171717; --ink-2: #3F3F46; --muted: #74747B; --border: #E8E4DC;
    --on-dark: #FBF8F3; --on-dark-muted: #9BA199;
    --sun-edge: #D65420; --sun-light: #F4A042; --sun-pale: #FFE4AA;
    --ok: #1E6B3A; --ok-bg: #E9F1E4; --ask: #8A5A00; --ask-bg: #FBF3DC;
    --shadow-stage: 0 1px 2px rgba(0,0,0,0.04), 0 12px 36px -16px rgba(0,0,0,0.12);
    --shadow-float: 0 0 0 1px rgba(0,0,0,0.06), 0 18px 44px -10px rgba(0,0,0,0.24);
    --shadow-pill: 0 0 0 1px rgba(0,0,0,0.06), 0 14px 32px -8px rgba(0,0,0,0.28);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: var(--font-sans); background: var(--surface-soft); color: var(--ink); font-size: 14px; line-height: 21px; -webkit-font-smoothing: antialiased; padding: 24px 16px 40px; }
  .num { font-variant-numeric: tabular-nums; }
  .page { max-width: 1060px; margin: 0 auto; display: flex; flex-direction: column; gap: 24px; }
  .hero-header { text-align: center; padding: 10px 12px 4px; }
  .hero-kicker { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 500; color: var(--muted); background: var(--surface); border: 1px solid var(--border); padding: 5px 12px; border-radius: 999px; margin-bottom: 14px; }
  .sun-mark { width: 15px; height: 7.5px; border-radius: 15px 15px 0 0; background: linear-gradient(180deg, var(--sun-edge) 0%, var(--sun-light) 55%, var(--sun-pale) 100%); display: inline-block; flex-shrink: 0; }
  h1 { font-size: clamp(32px, 5vw, 52px); line-height: 1.06; font-weight: 600; letter-spacing: -0.042em; margin-bottom: 12px; }
  h1 .muted-line { display: block; color: var(--muted); }
  .hero-sub { font-size: 15px; line-height: 23px; color: var(--muted); max-width: 560px; margin: 0 auto; }
  .hero-sub strong { color: var(--ink); font-weight: 600; }

  .stage-light { background: var(--surface); border: 1px solid var(--border); border-radius: 24px; padding: 20px; box-shadow: var(--shadow-stage); display: grid; grid-template-columns: 0.92fr 1.25fr; gap: 24px; }
  @media (max-width: 680px) { .stage-light { grid-template-columns: 1fr; padding: 16px; } }
  .editorial-col { padding: 10px 6px 8px; display: flex; flex-direction: column; justify-content: space-between; gap: 18px; min-width: 0; }
  .eyebrow-small { font-size: 12px; font-weight: 500; color: var(--muted); margin-bottom: 8px; }
  .two-tone-head { font-size: 25px; line-height: 30px; font-weight: 600; letter-spacing: -0.032em; margin-bottom: 18px; }
  .two-tone-head span { display: block; color: var(--muted); }
  .proof-list { display: flex; flex-direction: column; gap: 14px; }
  .proof-item { display: flex; align-items: flex-start; gap: 10px; }
  .proof-icon { width: 24px; height: 24px; border-radius: 7px; background: var(--hill-mist); display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; flex-shrink: 0; }
  .proof-title { font-size: 13.5px; font-weight: 600; line-height: 18px; }
  .proof-desc { font-size: 12.5px; color: var(--muted); line-height: 18px; margin-top: 2px; }
  .pill { font-size: 11.5px; font-weight: 500; padding: 4px 10px; border-radius: 999px; background: var(--hill-mist); color: var(--ink-2); display: inline-block; }
  .pill.outline { background: var(--surface); border: 1px solid var(--ink); color: var(--ink); }

  .hills-canvas { position: relative; border-radius: 18px; overflow: hidden; padding: 20px 18px 22px; display: flex; flex-direction: column; justify-content: space-between; gap: 14px; min-width: 0; background: linear-gradient(175deg, #DDE6DA 0%, #6A8E58 46%, #2B5330 76%, #163B2A 100%); }
  .hills-svg { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; }
  .floating-sheet { position: relative; z-index: 2; background: var(--surface); border-radius: 14px; padding: 16px 18px; box-shadow: var(--shadow-float); }
  .sheet-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
  .sheet-brand { display: flex; align-items: center; gap: 9px; }
  .pm-avatar { width: 26px; height: 26px; border-radius: 8px; background: #C7E8A9; color: #163B2A; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; }
  .sheet-title { font-size: 13px; font-weight: 600; line-height: 16px; }
  .sheet-sub { font-size: 11px; color: var(--muted); }
  .badge-ok { font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: 7px; background: var(--ok-bg); color: var(--ok); }
  .badge-amber { font-size: 11px; font-weight: 500; padding: 3px 8px; border-radius: 7px; background: var(--ask-bg); color: var(--ask); }
  .receipt-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  .receipt-table th { text-align: left; font-size: 11px; font-weight: 500; color: var(--muted); padding: 0 0 7px; }
  .receipt-table th:last-child, .receipt-table td:last-child { text-align: right; }
  .receipt-table td { padding: 7px 0; }
  .sub-tag { font-size: 11px; color: var(--muted); background: var(--hill-mist); padding: 2px 7px; border-radius: 6px; }
  .amber-band { margin-top: 8px; background: var(--ask-bg); color: var(--ask); border-radius: 10px; padding: 9px 11px; display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 12px; }
  .floating-duo { position: relative; z-index: 2; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .micro-card { background: var(--surface); border-radius: 14px; padding: 12px 14px; box-shadow: var(--shadow-pill); }
  .micro-label { font-size: 11px; color: var(--muted); margin-bottom: 3px; }
  .micro-big { font-size: 24px; line-height: 28px; font-weight: 600; letter-spacing: -0.03em; }
  .micro-big.ok { color: var(--ok); }
  .micro-foot { font-size: 11.5px; color: var(--muted); margin-top: 3px; }
  .sun-pill-inline { display: inline-flex; align-items: center; gap: 6px; margin-top: 6px; padding: 5px 10px; border-radius: 9px; background: var(--ink); color: var(--surface); font-size: 11.5px; font-weight: 500; }
  .chip-sun { width: 13px; height: 6.5px; border-radius: 13px 13px 0 0; background: linear-gradient(180deg, var(--sun-light), var(--sun-pale)); display: inline-block; }

  .stage-chart { background: var(--surface); border: 1px solid var(--border); border-radius: 24px; padding: 22px 24px 20px; box-shadow: var(--shadow-stage); }
  .chart-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 10px; margin-bottom: 16px; }
  .chart-head h2 { font-size: 19px; font-weight: 600; letter-spacing: -0.025em; }
  .chart-meta { font-size: 12px; color: var(--muted); }

  .stage-dusk { background: var(--hill-dusk); color: var(--on-dark); border-radius: 24px; padding: 28px 26px; display: grid; grid-template-columns: 0.88fr 1.25fr; gap: 24px; align-items: center; }
  @media (max-width: 680px) { .stage-dusk { grid-template-columns: 1fr; padding: 22px 18px; } }
  .dusk-title { font-size: 28px; line-height: 33px; font-weight: 600; letter-spacing: -0.035em; margin-bottom: 16px; }
  .dusk-title span { display: block; color: var(--on-dark-muted); }
  .dusk-note { font-size: 12.5px; line-height: 19px; color: var(--on-dark-muted); margin-bottom: 12px; }
  .dusk-note strong { color: var(--on-dark); display: block; margin-bottom: 2px; }
  .audit-card { background: var(--surface); color: var(--ink); border-radius: 17px; padding: 16px 18px; box-shadow: var(--shadow-float); }
  .audit-row { display: grid; grid-template-columns: 1.2fr 0.75fr 0.65fr; align-items: center; gap: 8px; padding: 7px 0; font-size: 12.5px; }
  .audit-row.head { font-size: 11px; color: var(--muted); }
  .audit-bar-wrap { height: 6px; background: var(--hill-mist); border-radius: 999px; overflow: hidden; }
  .audit-bar { height: 100%; border-radius: 999px; background: var(--ink); }
  .audit-bar.sun { background: linear-gradient(90deg, var(--sun-light), var(--sun-edge)); }
  .footer-mark { text-align: center; font-size: 11.5px; color: var(--muted); }
</style>
</head>
<body>
<main class="page">
  <header class="hero-header">
    <div class="hero-kicker"><span class="sun-mark" aria-hidden="true"></span><span class="num">Tier ${tier.tier}/7 · ${tier.name} · ${data.year}</span></div>
    <h1>Flat AI subscriptions.<span class="muted-line num">${fmtUsd(t.apiCostUsd, 0)} in API compute.</span></h1>
    <p class="hero-sub"><em>"${tier.roast}"</em> — <strong class="num">${fmtTokens(t.totalTokens)}</strong> tokens (~${fmtNum(funny.novels)} novels) across <strong class="num">${fmtNum(t.turns)}</strong> turns.</p>
  </header>

  <section class="stage-light">
    <div class="editorial-col">
      <div>
        <div class="eyebrow-small">Verified local transcripts · ${data.year}</div>
        <div class="two-tone-head">You paid <span style="display:inline;color:var(--ink);" class="num">${fmtUsd(t.subPaidUsd, 0)}</span>.<span>You extracted ${roi.toFixed(1)}×.</span></div>
        <div class="proof-list">
          <div class="proof-item"><span class="proof-icon">↗</span><div><div class="proof-title num">${peakMonth ? fmtUsd(peakMonth.costUsd, 0) + " peak month (" + peakMonth.month + ")" : "Local CLI logs"}</div><div class="proof-desc num">${fmtTokens(t.totalTokens)} tokens processed locally.</div></div></div>
          <div class="proof-item"><span class="proof-icon">⌥</span><div><div class="proof-title num">${fmtNum(g.totalCommits)} Git commits in ${data.year}</div><div class="proof-desc num">Across ${g.activeRepos} repos${g.peakDay ? " · " + g.peakDay.commits + " peak day" : ""}.</div></div></div>
          <div class="proof-item"><span class="proof-icon">☾</span><div><div class="proof-title num">${fmtNum(g.lateNightCommits)} after-midnight commits</div><div class="proof-desc num">00:00–05:00 · ${g.longestStreak}-day commit streak.</div></div></div>
        </div>
      </div>
      <div><span class="pill outline">npx tokenbill</span> <span class="pill">0 prompts read · 0 bytes uploaded</span></div>
    </div>

    <div class="hills-canvas">
      <svg class="hills-svg" viewBox="0 0 600 420" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="sunGlow" cx="78%" cy="16%" r="48%">
            <stop offset="0%" stop-color="#FFE4AA" stop-opacity="0.72" />
            <stop offset="100%" stop-color="#FFE4AA" stop-opacity="0" />
          </radialGradient>
        </defs>
        <rect width="600" height="420" fill="url(#sunGlow)" />
        <path d="M0 190 Q170 135 340 185 T600 165 L600 420 L0 420 Z" fill="#467042" opacity="0.72" />
        <path d="M0 245 Q210 190 420 250 T600 230 L600 420 L0 420 Z" fill="#2A512E" opacity="0.86" />
        <path d="M0 315 Q260 275 600 325 L600 420 L0 420 Z" fill="#163B2A" />
      </svg>

      <div class="floating-sheet">
        <div class="sheet-top">
          <div class="sheet-brand"><span class="pm-avatar">T</span><div><div class="sheet-title">${data.year} usage receipt</div><div class="sheet-sub">Computed locally · 0 cloud uploads</div></div></div>
          <span class="badge-ok">Verified</span>
        </div>
        <table class="receipt-table">
          <thead><tr><th>Source</th><th>Window</th><th>API value</th></tr></thead>
          <tbody>${sourceRows}</tbody>
        </table>
        <div class="amber-band"><span>Prompt cache savings (not billed)</span><strong class="num">${fmtUsd(t.cacheSavingsUsd, 0)}</strong></div>
      </div>

      <div class="floating-duo">
        <div class="micro-card"><div class="micro-label">Effective cost / commit</div><div class="micro-big num">${fmtUsd(t.subPaidUsd / commits, 2)}</div><div class="micro-foot num">API rate: ${fmtUsd(t.apiCostUsd / commits, 2)}</div></div>
        <div class="micro-card"><div class="micro-label">Net value extracted</div><div class="micro-big ok num">+${fmtUsd(saved, 0)}</div><div class="sun-pill-inline"><span class="chip-sun"></span><span class="num">${roi.toFixed(1)}× return</span></div></div>
      </div>
    </div>
  </section>

  <section class="stage-chart">
    <div class="chart-head"><h2>${data.year} monthly escalation</h2><span class="chart-meta">Ink = verified · Sun = peak month</span></div>
    <div id="monthly-chart"></div>
  </section>

  <section class="stage-dusk">
    <div>
      <div class="dusk-title">Where the compute went.<span>Get yours in 2 seconds.</span></div>
      <div class="dusk-note"><strong>Run locally with zero uploads</strong><code>npx tokenbill</code> reads only numeric token counts and git commit headers on your machine.</div>
      <div class="dusk-note"><strong>Open source &amp; verifiable</strong>MIT licensed. Inspect every line before running.</div>
    </div>
    <div class="audit-card">
      <div class="sheet-top"><div class="sheet-brand"><span class="pm-avatar">M</span><div><div class="sheet-title">Top models by API value</div><div class="sheet-sub num">${fmtTokens(t.totalTokens)} total tokens</div></div></div><span class="badge-amber">CLI logs</span></div>
      <div class="audit-row head"><span>Model</span><span>Share</span><span style="text-align:right;">API value</span></div>
      <div id="models-table"></div>
    </div>
  </section>

  <footer class="footer-mark">Generated locally with <strong>npx tokenbill</strong> · Design system by Postmodel · 0 bytes uploaded</footer>
</main>
<script>
const DATA = ${dataJson};
const months = DATA.monthly || [];
const maxV = Math.max(...months.map(m => m.costUsd), 1);
const peakM = months.reduce((a, b) => (b.costUsd > (a?.costUsd || 0) ? b : a), null)?.month;
const W = 940, H = 185, padL = 46, padR = 16, padT = 16, padB = 26;
const step = (W - padL - padR) / Math.max(months.length, 1);
const barW = Math.min(54, step - 12);
const names = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
let grid = "", bars = "", labels = "";
for (let i = 0; i <= 3; i++) {
  const v = (maxV * i) / 3, y = H - padB - (i / 3) * (H - padT - padB);
  grid += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="#ECE9E2" />';
  grid += '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" fill="#74747B" font-size="11" text-anchor="end">$' + Math.round(v / 1000) + 'k</text>';
}
months.forEach((m, idx) => {
  const x = padL + idx * step + (step - barW) / 2;
  const bh = Math.max(4, (m.costUsd / maxV) * (H - padT - padB));
  const y = H - padB - bh;
  const isP = m.month === peakM;
  bars += '<rect x="' + x + '" y="' + y + '" width="' + barW + '" height="' + bh + '" rx="6" fill="' + (isP ? 'url(#pmSun)' : '#171717') + '" opacity="' + (isP ? 1 : 0.86) + '" />';
  labels += '<text x="' + (x + barW / 2) + '" y="' + (H - 6) + '" fill="#74747B" font-size="11" text-anchor="middle">' + (names[Number(m.month.slice(5,7)) - 1] || m.month) + '</text>';
});
document.getElementById("monthly-chart").innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block;"><defs><linearGradient id="pmSun" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F4A042"/><stop offset="100%" stop-color="#D65420"/></linearGradient></defs>' + grid + bars + labels + '</svg>';

const maxM = Math.max(...(DATA.topModels || []).map(m => m.costUsd), 1);
document.getElementById("models-table").innerHTML = (DATA.topModels || []).map((m, i) => {
  const pct = Math.max(4, (m.costUsd / maxM) * 100);
  return '<div class="audit-row"><span style="font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + m.model + '</span><div class="audit-bar-wrap"><div class="audit-bar' + (i === 0 ? ' sun' : '') + '" style="width:' + pct + '%;"></div></div><span class="num" style="text-align:right;font-weight:600;">$' + Math.round(m.costUsd).toLocaleString("en-US") + '</span></div>';
}).join("");
</script>
</body>
</html>`;
}
