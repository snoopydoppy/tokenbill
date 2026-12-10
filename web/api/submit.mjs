/**
 * Serverless API handler for POST /api/submit (Vercel / Cloudflare compatible).
 * Accepts ONLY aggregate numeric stats from `npx tokenbill --share`.
 */
import crypto from "node:crypto";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
  const apiCostUsd = Number(body.apiCostUsd || 0);
  const subPaidUsd = Number(body.subPaidUsd || 0);
  const totalTokens = Math.max(0, Math.round(Number(body.totalTokens || 0)));
  const gitCommits = Math.max(0, Math.round(Number(body.gitCommits || 0)));
  const tier = Math.min(7, Math.max(1, Math.round(Number(body.tier || 1))));
  const tierName = String(body.tierName || "AI Tourist").slice(0, 40);
  const handle = String(body.handle || "anonymous").replace(/[^a-zA-Z0-9._@-]/g, "").slice(0, 32) || "anonymous";
  const year = Math.round(Number(body.year || 2026));

  // Basic sanity bounds to prevent leaderboard spam
  if (!Number.isFinite(apiCostUsd) || apiCostUsd < 0 || apiCostUsd > 5_000_000) {
    return res.status(400).json({ error: "Invalid apiCostUsd" });
  }

  const id = crypto.randomBytes(4).toString("hex");
  const roi = subPaidUsd > 0 ? Number((apiCostUsd / subPaidUsd).toFixed(2)) : 0;

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ error: "Server not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)" });
  }

  const insertRes = await fetch(`${supabaseUrl}/rest/v1/tokenbill_receipts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      id,
      handle,
      year,
      api_cost_usd: apiCostUsd,
      sub_paid_usd: subPaidUsd,
      roi,
      total_tokens: totalTokens,
      git_commits: gitCommits,
      tier,
      tier_name: tierName,
    }),
  });

  if (!insertRes.ok) {
    const errText = await insertRes.text();
    return res.status(502).json({ error: "Database insert failed", detail: errText });
  }

  // Compute rank (count of rows with higher api_cost_usd)
  const rankRes = await fetch(
    `${supabaseUrl}/rest/v1/tokenbill_receipts?select=id&year=eq.${year}&api_cost_usd=gt.${apiCostUsd}`,
    {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, Prefer: "count=exact" },
    }
  );
  const contentRange = rankRes.headers.get("content-range") || "0-0/0";
  const higherCount = Number(contentRange.split("/")[1] || 0);
  const rank = higherCount + 1;

  const baseUrl = process.env.TOKENBILL_BASE_URL || "https://postmodel.ai/tokenbill";
  return res.status(200).json({
    id,
    rank,
    url: `${baseUrl}/r/${id}`,
  });
}
