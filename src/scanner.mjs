/**
 * 100% local, zero-dependency AI usage & git commit scanner.
 * Reads ONLY numeric token counts, model names, timestamps, and git commit headers.
 * Never reads prompt text, source code, cookies, or credentials.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { loadRates, priceTokens } from "./rates.mjs";

const HOME = os.homedir();

function safeReadJson(p) {
  try {
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {}
  return null;
}

function ingestClaudeStatsCache(sc, sourceLabel, ratesDoc, state, opts = {}) {
  if (!sc || !sc.modelUsage) return null;
  let totalCost = 0;
  let totalSav = 0;
  let totalToks = 0;
  const ratioByModel = {};

  for (const [model, u] of Object.entries(sc.modelUsage)) {
    const p = priceTokens(model, u, ratesDoc);
    totalCost += p.costUsd;
    totalSav += p.cacheSavingsUsd;
    totalToks += p.totalTokens;

    state.byModel[model] ??= { model, costUsd: 0, totalTokens: 0 };
    state.byModel[model].costUsd += p.costUsd;
    state.byModel[model].totalTokens += p.totalTokens;

    const denom = Math.max(1, p.outputTokens + p.inputTokens);
    ratioByModel[model] = [p.costUsd / denom, p.cacheSavingsUsd / denom, p.totalTokens / denom];
  }

  state.turns += Number(sc.totalMessages || 0);
  state.sessions += Number(sc.totalSessions || 0);

  const rawDays = {};
  let rawSum = 0;
  for (const row of sc.dailyModelTokens || []) {
    const day = row.date;
    if (!day || !day.startsWith(`${opts.year}-`)) continue;
    if (opts.minDay && day < opts.minDay) continue;
    if (opts.maxDay && day > opts.maxDay) continue;
    let dc = 0, ds = 0, dt = 0;
    for (const [m, tval] of Object.entries(row.tokensByModel || {})) {
      const [cr, sr, tr] = ratioByModel[m] || [0.0001, 0.001, 100];
      dc += tval * cr;
      ds += tval * sr;
      dt += tval * tr;
    }
    rawDays[day] = [dc, ds, dt];
    rawSum += dc;
  }

  const scale = rawSum > 0 ? totalCost / rawSum : 1;
  const days = Object.keys(rawDays).sort();
  for (const day of days) {
    const [dc, ds, dt] = rawDays[day];
    const moKey = day.slice(0, 7);
    state.byMonth[moKey] ??= { month: moKey, costUsd: 0, verifiedCostUsd: 0, estimatedCostUsd: 0, totalTokens: 0 };
    state.byMonth[moKey].costUsd += dc * scale;
    state.byMonth[moKey].verifiedCostUsd += dc * scale;
    state.byMonth[moKey].totalTokens += Math.round(dt * scale);
    state.activeDays.add(day);
  }

  const windowStr = days.length ? `${days[0].slice(5, 7)}–${days[days.length - 1].slice(5, 7)}` : String(opts.year);
  state.sources.push({
    label: sourceLabel,
    window: windowStr,
    costUsd: totalCost,
    tokens: totalToks,
  });
  state.verifiedCostUsd += totalCost;
  state.cacheSavingsUsd += totalSav;
  state.totalTokens += totalToks;

  return { since: days[0] || null, until: days[days.length - 1] || null, costUsd: totalCost, tokens: totalToks };
}

function fetchRemoteStats(sshHost) {
  try {
    const raw = execFileSync(
      "ssh",
      ["-o", "BatchMode=yes", "-o", "ConnectTimeout=8", sshHost, "cat ~/.claude/stats-cache.json 2>/dev/null || true"],
      { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 }
    );
    if (!raw.trim()) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function scanCodexSessionsDirect(year, ratesDoc, state) {
  const base = path.join(HOME, ".codex", "sessions", String(year));
  if (!fs.existsSync(base)) return false;
  const files = [];
  const walk = (dir) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith(".jsonl")) files.push(full);
    }
  };
  walk(base);
  if (!files.length) return false;

  let totalCost = 0, totalSav = 0, totalToks = 0;
  const days = new Set();
  for (const fp of files) {
    let model = "gpt-5-codex";
    let lastTotal = null;
    let fileDay = null;
    try {
      const lines = fs.readFileSync(fp, "utf8").split("\n");
      for (const line of lines) {
        if (!line) continue;
        if (line.includes('"turn_context"')) {
          try {
            const d = JSON.parse(line);
            if (d.payload?.model) model = d.payload.model;
          } catch {}
        } else if (line.includes('"token_count"')) {
          try {
            const d = JSON.parse(line);
            const u = d.payload?.info?.total_token_usage;
            if (u) {
              lastTotal = u;
              if (d.timestamp) fileDay = String(d.timestamp).slice(0, 10);
            }
          } catch {}
        }
      }
    } catch { continue; }
    if (!lastTotal) continue;
    const day = fileDay && fileDay.startsWith(`${year}-`) ? fileDay : `${year}-01-01`;
    const inp = Math.max(0, Number(lastTotal.input_tokens || 0) - Number(lastTotal.cached_input_tokens || 0));
    const p = priceTokens(model, {
      inputTokens: inp,
      outputTokens: Number(lastTotal.output_tokens || 0),
      cacheReadInputTokens: Number(lastTotal.cached_input_tokens || 0),
      cacheCreationInputTokens: 0,
    }, ratesDoc);
    totalCost += p.costUsd;
    totalSav += p.cacheSavingsUsd;
    totalToks += p.totalTokens;
    days.add(day);
    state.activeDays.add(day);
    state.byModel[model] ??= { model, costUsd: 0, totalTokens: 0 };
    state.byModel[model].costUsd += p.costUsd;
    state.byModel[model].totalTokens += p.totalTokens;
    const moKey = day.slice(0, 7);
    state.byMonth[moKey] ??= { month: moKey, costUsd: 0, verifiedCostUsd: 0, estimatedCostUsd: 0, totalTokens: 0 };
    state.byMonth[moKey].costUsd += p.costUsd;
    state.byMonth[moKey].verifiedCostUsd += p.costUsd;
    state.byMonth[moKey].totalTokens += p.totalTokens;
  }

  if (totalCost > 0.5) {
    const sorted = [...days].sort();
    state.sources.push({
      label: "ChatGPT / Codex",
      window: sorted.length ? `${sorted[0].slice(5, 7)}–${sorted[sorted.length - 1].slice(5, 7)}` : String(year),
      costUsd: totalCost,
      tokens: totalToks,
    });
    state.verifiedCostUsd += totalCost;
    state.cacheSavingsUsd += totalSav;
    state.totalTokens += totalToks;
    return true;
  }
  return false;
}

function ingestT3Cache(state, year, skipClaude) {
  const p = path.join(HOME, ".t3", "userdata", "usage-summary-cache-v1.json");
  const data = safeReadJson(p);
  if (!data?.entries?.length) return;
  const best = data.entries.reduce((a, b) =>
    (b.summary?.buckets?.length || 0) > (a.summary?.buckets?.length || 0) ? b : a
  );
  const byProv = {};
  for (const b of best.summary?.buckets || []) {
    const day = b.day || "";
    if (!day.startsWith(`${year}-`)) continue;
    const prov = b.provider || "other";
    if (skipClaude && prov === "claude") continue;
    const t = b.totals || {};
    const toks = Number(t.uncachedInputTokens || 0) + Number(t.cachedInputTokens || 0) + Number(t.cacheCreationTokens || 0) + Number(t.outputTokens || 0);
    const cost = Number(b.costUsd || 0);
    const sav = Number(b.cacheSavingsUsd || 0);

    byProv[prov] ??= { cost: 0, toks: 0, days: new Set() };
    byProv[prov].cost += cost;
    byProv[prov].toks += toks;
    byProv[prov].days.add(day);

    const model = b.model || "unknown";
    state.byModel[model] ??= { model, costUsd: 0, totalTokens: 0 };
    state.byModel[model].costUsd += cost;
    state.byModel[model].totalTokens += toks;

    const moKey = day.slice(0, 7);
    state.byMonth[moKey] ??= { month: moKey, costUsd: 0, verifiedCostUsd: 0, estimatedCostUsd: 0, totalTokens: 0 };
    state.byMonth[moKey].costUsd += cost;
    state.byMonth[moKey].verifiedCostUsd += cost;
    state.byMonth[moKey].totalTokens += toks;

    state.verifiedCostUsd += cost;
    state.cacheSavingsUsd += sav;
    state.totalTokens += toks;
    state.turns += Number(b.records || 0);
    state.activeDays.add(day);
  }

  for (const [prov, v] of Object.entries(byProv)) {
    if (v.cost < 1) continue;
    const label = prov === "codex" ? "ChatGPT / Codex" : prov === "antigravity" ? "Antigravity" : prov;
    const sorted = [...v.days].sort();
    state.sources.push({
      label,
      window: sorted.length ? `${sorted[0].slice(5, 7)}–${sorted[sorted.length - 1].slice(5, 7)}` : String(year),
      costUsd: v.cost,
      tokens: v.toks,
    });
  }
}

function scanGitCommits(year) {
  let gitEmail = "";
  let gitName = "";
  try { gitEmail = execFileSync("git", ["config", "--global", "user.email"], { encoding: "utf8" }).trim().toLowerCase(); } catch {}
  try { gitName = execFileSync("git", ["config", "--global", "user.name"], { encoding: "utf8" }).trim().toLowerCase(); } catch {}

  const tokens = [gitEmail, gitName].filter(Boolean);
  const roots = ["code", "projects", "dev", "src", "repos", "workspace", "Documents", "Desktop"];
  const found = [];

  for (const r of roots) {
    const base = path.join(HOME, r);
    if (!fs.existsSync(base)) continue;
    const walk = (dir, depth) => {
      if (depth > 3) return;
      let entries;
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      if (entries.some((e) => e.name === ".git")) {
        found.push(dir);
        return;
      }
      for (const e of entries) {
        if (e.isDirectory() && !e.name.startsWith(".") && e.name !== "node_modules") {
          walk(path.join(dir, e.name), depth + 1);
        }
      }
    };
    walk(base, 0);
  }

  // Deduplicate worktrees via git-common-dir
  const canonical = new Map();
  for (const repo of found) {
    try {
      const cd = execFileSync("git", ["-C", repo, "rev-parse", "--git-common-dir"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      const abs = fs.realpathSync(path.resolve(repo, cd));
      if (!canonical.has(abs)) canonical.set(abs, repo);
    } catch {}
  }

  const seen = new Set();
  const byHour = Array(24).fill(0);
  const byDay = {};
  let lateNight = 0;
  let activeRepos = 0;

  for (const repo of canonical.values()) {
    let out = "";
    try {
      out = execFileSync("git", ["-C", repo, "log", "--all", `--since=${year}-01-01`, "--format=%H|%ae|%an|%aI"], {
        encoding: "utf8",
        maxBuffer: 25 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      });
    } catch { continue; }
    let repoCount = 0;
    for (const line of out.split("\n")) {
      if (!line) continue;
      const [sha, email = "", name = "", iso = ""] = line.split("|");
      if (!sha || seen.has(sha)) continue;
      if (tokens.length && !tokens.some((t) => email.toLowerCase().includes(t) || name.toLowerCase().includes(t))) continue;
      seen.add(sha);
      repoCount++;
      const day = iso.slice(0, 10);
      byDay[day] = (byDay[day] || 0) + 1;
      const hr = Number(iso.slice(11, 13));
      if (!Number.isNaN(hr) && hr >= 0 && hr < 24) {
        byHour[hr]++;
        if (hr <= 4) lateNight++;
      }
    }
    if (repoCount > 0) activeRepos++;
  }

  const peakDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0] || null;
  const days = Object.keys(byDay).sort();
  let maxStreak = 0, cur = 0, prev = null;
  for (const d of days) {
    const dt = new Date(d + "T00:00:00Z");
    cur = prev && (dt - prev) === 86400000 ? cur + 1 : 1;
    if (cur > maxStreak) maxStreak = cur;
    prev = dt;
  }

  return {
    totalCommits: seen.size,
    activeRepos,
    lateNightCommits: lateNight,
    longestStreak: maxStreak,
    peakDay: peakDay ? { day: peakDay[0], commits: peakDay[1] } : null,
    byHour,
  };
}

export function scanAll(options = {}) {
  const year = Number(options.year || new Date().getFullYear());
  const ratesDoc = loadRates();
  const state = {
    year,
    verifiedCostUsd: 0,
    estimatedCostUsd: 0,
    cacheSavingsUsd: 0,
    totalTokens: 0,
    turns: 0,
    sessions: 0,
    activeDays: new Set(),
    sources: [],
    byModel: {},
    byMonth: {},
  };

  let remoteCutoff = null;
  if (options.ssh) {
    const remoteSc = fetchRemoteStats(options.ssh);
    if (remoteSc) {
      const r = ingestClaudeStatsCache(remoteSc, `Claude · ${options.ssh}`, ratesDoc, state, { year });
      if (r?.until) remoteCutoff = r.until;
    }
  }

  const localSc = safeReadJson(path.join(HOME, ".claude", "stats-cache.json"));
  const hasLocalClaude = Boolean(localSc?.modelUsage);
  if (hasLocalClaude) {
    const minDay = remoteCutoff ? new Date(new Date(remoteCutoff).getTime() + 86400000).toISOString().slice(0, 10) : null;
    ingestClaudeStatsCache(localSc, "Claude · This machine", ratesDoc, state, { year, minDay });
  }

  const hadT3 = fs.existsSync(path.join(HOME, ".t3", "userdata", "usage-summary-cache-v1.json"));
  if (hadT3) {
    ingestT3Cache(state, year, hasLocalClaude);
  } else {
    scanCodexSessionsDirect(year, ratesDoc, state);
  }

  const git = options.noGit ? { totalCommits: 0, activeRepos: 0, lateNightCommits: 0, longestStreak: 0, peakDay: null, byHour: Array(24).fill(0) } : scanGitCommits(year);

  const monthly = Object.values(state.byMonth).sort((a, b) => a.month.localeCompare(b.month));
  const topModels = Object.values(state.byModel).sort((a, b) => b.costUsd - a.costUsd).slice(0, 6);
  const totalApiUsd = state.verifiedCostUsd + state.estimatedCostUsd;
  const subMonthly = Number(options.subs ?? 200);
  const subMonths = Number(options.months ?? Math.max(1, monthly.length));
  const subPaidUsd = subMonthly * subMonths;

  return {
    year,
    totals: {
      apiCostUsd: Math.round(totalApiUsd * 100) / 100,
      verifiedCostUsd: Math.round(state.verifiedCostUsd * 100) / 100,
      cacheSavingsUsd: Math.round(state.cacheSavingsUsd * 100) / 100,
      uncachedEquivalentUsd: Math.round((totalApiUsd + state.cacheSavingsUsd) * 100) / 100,
      totalTokens: state.totalTokens,
      turns: state.turns,
      activeDays: state.activeDays.size,
      subPaidUsd,
      subMonthly,
      subMonths,
    },
    sources: state.sources,
    monthly,
    topModels,
    git,
  };
}
