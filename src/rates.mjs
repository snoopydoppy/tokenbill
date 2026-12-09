/**
 * Bundled 2026 model pricing table (USD per token) + local rate loader.
 * Falls back cleanly by model family so unknown versions still price accurately.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const FALLBACK_RATES = {
  "claude-opus-5-5": { in: 4e-6, out: 20e-6, cr: 0.2e-6, cw: 5e-6 },
  "claude-opus-5": { in: 5e-6, out: 25e-6, cr: 0.5e-6, cw: 6.25e-6 },
  "claude-opus-4-8": { in: 5e-6, out: 25e-6, cr: 0.5e-6, cw: 6.25e-6 },
  "claude-opus-4-7": { in: 5e-6, out: 25e-6, cr: 0.5e-6, cw: 6.25e-6 },
  "claude-opus-4-6": { in: 5e-6, out: 25e-6, cr: 0.5e-6, cw: 6.25e-6 },
  "claude-opus-4-5": { in: 5e-6, out: 25e-6, cr: 0.5e-6, cw: 6.25e-6 },
  "claude-sonnet-5-5": { in: 2e-6, out: 10e-6, cr: 0.1e-6, cw: 2.5e-6 },
  "claude-sonnet-5": { in: 2e-6, out: 10e-6, cr: 0.2e-6, cw: 2.5e-6 },
  "claude-sonnet-4-6": { in: 3e-6, out: 15e-6, cr: 0.3e-6, cw: 3.75e-6 },
  "claude-fable-5-2": { in: 8e-6, out: 40e-6, cr: 0.2e-6, cw: 10e-6 },
  "claude-fable-5-1": { in: 10e-6, out: 50e-6, cr: 0.25e-6, cw: 12.5e-6 },
  "claude-fable-5": { in: 10e-6, out: 50e-6, cr: 1e-6, cw: 12.5e-6 },
  "claude-haiku-5-5": { in: 0.1e-6, out: 0.5e-6, cr: 0.01e-6, cw: 0.125e-6 },
  "claude-haiku-4-5": { in: 0.8e-6, out: 4e-6, cr: 0.08e-6, cw: 1e-6 },
};

export function loadRates() {
  const t3Path = path.join(os.homedir(), ".t3", "userdata", "usage-model-rates.json");
  let doc = {};
  try {
    if (fs.existsSync(t3Path)) {
      doc = JSON.parse(fs.readFileSync(t3Path, "utf8")).document || {};
    }
  } catch {
    doc = {};
  }
  return doc;
}

export function getRate(modelName, ratesDoc) {
  if (!modelName) return { in: 3e-6, out: 15e-6, cr: 0.3e-6, cw: 3.75e-6 };
  const ml = modelName.toLowerCase();

  for (const key of [modelName, `anthropic/${modelName}`, `openai/${modelName}`, ml]) {
    const r = ratesDoc[key];
    if (r && r.input_cost_per_token != null) {
      const inR = Number(r.input_cost_per_token) || 0;
      return {
        in: inR,
        out: Number(r.output_cost_per_token) || inR * 5,
        cr: Number(r.cache_read_input_token_cost ?? inR * 0.1),
        cw: Number(r.cache_creation_input_token_cost ?? inR * 1.25),
      };
    }
  }

  for (const [k, v] of Object.entries(FALLBACK_RATES)) {
    if (ml.startsWith(k)) return v;
  }
  if (ml.includes("opus")) return { in: 5e-6, out: 25e-6, cr: 0.5e-6, cw: 6.25e-6 };
  if (ml.includes("fable")) return { in: 8e-6, out: 40e-6, cr: 0.5e-6, cw: 10e-6 };
  if (ml.includes("haiku")) return { in: 0.8e-6, out: 4e-6, cr: 0.08e-6, cw: 1e-6 };
  if (ml.includes("gpt") || ml.includes("codex") || ml.includes("o3") || ml.includes("o4")) {
    return { in: 2.5e-6, out: 10e-6, cr: 0.25e-6, cw: 2.5e-6 };
  }
  return { in: 3e-6, out: 15e-6, cr: 0.3e-6, cw: 3.75e-6 };
}

export function priceTokens(modelName, usage, ratesDoc) {
  const inp = Number(usage.inputTokens ?? usage.input_tokens ?? 0);
  const out = Number(usage.outputTokens ?? usage.output_tokens ?? 0);
  const cr = Number(usage.cacheReadInputTokens ?? usage.cache_read_input_tokens ?? 0);
  const cw = Number(usage.cacheCreationInputTokens ?? usage.cache_creation_input_tokens ?? 0);
  const r = getRate(modelName, ratesDoc);
  const costUsd = inp * r.in + out * r.out + cr * r.cr + cw * r.cw;
  const cacheSavingsUsd = cr * Math.max(0, r.in - r.cr);
  return {
    inputTokens: inp,
    outputTokens: out,
    cacheReadTokens: cr,
    cacheWriteTokens: cw,
    totalTokens: inp + out + cr + cw,
    costUsd,
    cacheSavingsUsd,
  };
}
