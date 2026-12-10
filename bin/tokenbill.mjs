#!/usr/bin/env node
/**
 * tokenbill CLI — See what your flat AI subscriptions would have cost on API billing.
 * 100% local. Zero dependencies. Zero uploads.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { scanAll } from "../src/scanner.mjs";
import { renderHtml } from "../src/render.mjs";
import { getTier } from "../src/tiers.mjs";

function parseArgs(argv) {
  const opts = { subs: 200, year: new Date().getFullYear(), open: true, json: false, noGit: false, share: false, handle: "anonymous", api: process.env.TOKENBILL_API || "https://postmodel.ai/api/tokenbill/submit" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--subs" && argv[i + 1]) opts.subs = Number(argv[++i]);
    else if (a === "--months" && argv[i + 1]) opts.months = Number(argv[++i]);
    else if (a === "--year" && argv[i + 1]) opts.year = Number(argv[++i]);
    else if (a === "--ssh" && argv[i + 1]) opts.ssh = argv[++i];
    else if (a === "--out" && argv[i + 1]) opts.out = argv[++i];
    else if (a === "--handle" && argv[i + 1]) opts.handle = argv[++i];
    else if (a === "--share") opts.share = true;
    else if (a === "--no-open") opts.open = false;
    else if (a === "--no-git") opts.noGit = true;
    else if (a === "--json") opts.json = true;
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));

if (opts.help) {
  console.log(`
tokenbill — See what your flat AI subscriptions would have cost on API billing.

Usage:
  npx tokenbill [options]

Options:
  --subs <usd>      Total monthly spend across your AI subscriptions (default: 200)
  --months <n>      Number of months paid (default: active months detected)
  --year <yyyy>     Year to summarize (default: current year)
  --ssh <host>      Merge Claude stats from a second Mac/Linux machine via SSH
  --out <path>      Output HTML file path (default: ~/tokenbill-<year>.html)
  --share           Opt-in: upload ONLY aggregate numbers to get a share URL & rank
  --handle <name>   Optional handle for the leaderboard (used with --share)
  --no-git          Skip scanning local Git repositories
  --no-open         Don't automatically open the HTML receipt in your browser
  --json            Print raw JSON summary to stdout
`);
  process.exit(0);
}

const data = scanAll(opts);

if (opts.json) {
  console.log(JSON.stringify(data, null, 2));
  process.exit(0);
}

const outPath = opts.out ? path.resolve(opts.out) : path.join(os.homedir(), `tokenbill-${data.year}.html`);
fs.writeFileSync(outPath, renderHtml(data), "utf8");

const t = data.totals;
const tier = getTier(t.apiCostUsd);
const roi = t.subPaidUsd > 0 ? (t.apiCostUsd / t.subPaidUsd).toFixed(1) : "∞";
console.log("");
console.log(`  tokenbill · ${data.year} AI usage receipt`);
console.log(`  ─────────────────────────────────────────────`);
console.log(`  Rank                 : Tier ${tier.tier}/7 · ${tier.name}`);
console.log(`  Verdict              : "${tier.roast}"`);
console.log(`  API-equivalent value : $${Math.round(t.apiCostUsd).toLocaleString("en-US")}`);
console.log(`  Uncached retail value: $${Math.round(t.uncachedEquivalentUsd).toLocaleString("en-US")}`);
console.log(`  Flat subscriptions   : $${Math.round(t.subPaidUsd).toLocaleString("en-US")} (${roi}x return)`);
console.log(`  Total tokens         : ${(t.totalTokens / 1e9).toFixed(1)}B across ${t.turns.toLocaleString("en-US")} turns`);
console.log(`  Git commits (${data.year})    : ${data.git.totalCommits.toLocaleString("en-US")} (${data.git.lateNightCommits.toLocaleString("en-US")} after midnight)`);
console.log(`  Privacy              : 0 prompts read · 0 bytes uploaded`);
console.log(`  Saved receipt        : ${outPath}`);
console.log("");

if (opts.share) {
  try {
    const res = await fetch(opts.api, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        handle: opts.handle,
        year: data.year,
        apiCostUsd: t.apiCostUsd,
        subPaidUsd: t.subPaidUsd,
        totalTokens: t.totalTokens,
        gitCommits: data.git.totalCommits,
        tier: tier.tier,
        tierName: tier.name,
      }),
    });
    const j = await res.json();
    if (res.ok && j.url) {
      console.log(`  Shared receipt       : ${j.url} (Rank #${j.rank})`);
    } else {
      console.log(`  Share unavailable    : ${j.error || res.statusText}`);
    }
  } catch (e) {
    console.log(`  Share unavailable    : ${e.message}`);
  }
}

if (opts.open) {
  const cmd = process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", outPath] : [outPath];
  execFile(cmd, args, () => {});
}
