/**
 * 7-Tier Tokenbill Rank & Funny Equivalencies ("Spotify Wrapped for AI builders").
 * 100% deterministic locally — zero backend required.
 */
export const TIERS = [
  { tier: 1, min: 0, name: "AI Tourist", roast: "Still says 'please' and 'thank you' to the model." },
  { tier: 2, min: 500, name: "Break-Even Builder", roast: "Your subscription is still profitable for them." },
  { tier: 3, min: 2500, name: "Heavy Prompter", roast: "Officially costing them money every month." },
  { tier: 4, min: 10000, name: "Rate-Limit Refugee", roast: "Knows every 5-hour reset window by heart." },
  { tier: 5, min: 35000, name: "Human Data Center", roast: "Single-handedly keeping an H100 rack warm." },
  { tier: 6, min: 100000, name: "CFO's Nightmare", roast: "Burned a senior engineer's salary on flat subscriptions." },
  { tier: 7, min: 250000, name: "Sovereign AI", roast: "Their billing team has a Slack channel named after you." },
];

export function getTier(apiCostUsd) {
  let picked = TIERS[0];
  for (const t of TIERS) {
    if (apiCostUsd >= t.min) picked = t;
  }
  return picked;
}

export function getFunnyStats(totals, git) {
  const novels = Math.max(1, Math.round((totals.totalTokens || 0) / 100000));
  const wikis = Math.max(1, Math.round((totals.totalTokens || 0) / 1e9));
  const macbooks = Math.max(1, Math.round((totals.apiCostUsd || 0) / 3500));
  const lattes = Math.max(1, Math.round((totals.uncachedEquivalentUsd || 0) / 10));
  return { novels, wikis, macbooks, lattes };
}
