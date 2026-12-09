<div align="center">

<br />

# tokenbill

**See what your flat AI subscriptions would have cost on API billing.**<br />
One command. Two seconds. Zero prompts read. Zero bytes uploaded.

<p>
  <img src="https://img.shields.io/badge/dependencies-0-171717?style=flat-square" alt="Zero dependencies" />
  <img src="https://img.shields.io/badge/uploads-0%20bytes-1E6B3A?style=flat-square" alt="Zero uploads" />
  <img src="https://img.shields.io/badge/node-%3E%3D18-74747B?style=flat-square" alt="Node 18+" />
  <img src="https://img.shields.io/badge/license-MIT-74747B?style=flat-square" alt="MIT License" />
</p>

<br />

```bash
npx tokenbill
```

<sub>Or run directly from GitHub without installing anything: <code>npx github:snoopydoppy/tokenbill</code></sub>

<br />

<img src="./assets/preview.png" alt="tokenbill 2026 AI usage receipt preview" width="820" />

</div>

---

## Why

Flat-rate AI subscriptions (Claude Pro/Max, ChatGPT/Codex, Cursor, etc.) hide how much raw API compute you're actually burning. `tokenbill` scans your local agent logs and Git history, prices every token against published API rates (accounting for prompt caching), and opens a clean, shareable year-in-review receipt in your browser.

```text
  tokenbill · 2026 AI usage receipt
  ─────────────────────────────────────────────
  API-equivalent value : $174,834
  Uncached retail value: $1,524,554
  Flat subscriptions   : $9,130 (19.1x return)
  Total tokens         : 352.0B across 1,887,963 turns
  Git commits (2026)   : 14,520 (714 after midnight)
  Privacy              : 0 prompts read · 0 bytes uploaded
  Saved receipt        : ~/tokenbill-2026.html
```

---

## Quickstart

**1. Run with default subscription ($200/mo):**
```bash
npx tokenbill
```

**2. Pass your actual total monthly subscription spend (e.g. 3× Claude + 1× Codex):**
```bash
npx tokenbill --subs 800
```

**3. Merge an older Mac or Linux workstation over SSH / Tailscale:**
```bash
npx tokenbill --subs 800 --ssh my-old-mac
```

---

## Privacy & Security

`tokenbill` has **zero runtime dependencies** and makes **zero network requests**. You can audit the entire codebase in 3 minutes (`bin/tokenbill.mjs`, `src/scanner.mjs`, `src/rates.mjs`, `src/render.mjs`).

| What `tokenbill` reads | What `tokenbill` NEVER touches |
|---|---|
| Numeric token counts (`input`, `output`, `cache_read`, `cache_write`) | Prompt text or chat messages |
| Model names & daily timestamps | Source code or file contents |
| Local Git commit timestamps & counts (deduplicated across worktrees) | API keys, OAuth tokens, or browser cookies |
| Your local `~/.claude/stats-cache.json` & Codex usage caches | Any external server (0 bytes uploaded) |

---

## Options

| Flag | Default | Description |
|---|---|---|
| `--subs <usd>` | `200` | Total monthly USD spent across your AI subscriptions |
| `--months <n>` | Active months | Number of months paid |
| `--year <yyyy>` | Current year | Year to summarize |
| `--ssh <host>` | — | Merge `~/.claude/stats-cache.json` from a second machine over SSH |
| `--out <path>` | `~/tokenbill-<year>.html` | Custom output HTML path |
| `--no-git` | `false` | Skip local Git repository commit scan |
| `--no-open` | `false` | Generate the HTML receipt without opening your browser |
| `--json` | `false` | Print raw JSON summary to stdout |

---

<div align="center">
  <sub>MIT Licensed · Designed with <a href="https://postmodel.ai">Postmodel</a> design tokens · Built for builders who definitely got their money's worth.</sub>
</div>
