/** Inner Circle rules, shared by the server and the dashboard form. */

export const METRICS = {
  shows: { label: "shows", rule: "Went to {n} shows" },
  presaves: { label: "release sign-ups", rule: "Signed up for {n} releases" },
  listens: { label: "early listens", rule: "Heard {n} early listens" },
  licenseDays: {
    label: "days as a license holder",
    rule: "Held a license for {n} days",
  },
} as const;

export type Metric = keyof typeof METRICS;
export const METRIC_KEYS = Object.keys(METRICS) as Metric[];
export type FanStats = Record<Metric, number>;
export type Rule = { metric: string; min: number };

export const ruleLabel = (r: Rule) => {
  const m = METRICS[r.metric as Metric];
  if (!m) return `${r.min} ${r.metric}`;
  // "Held a license for 365 days" reads better as "a year".
  if (r.metric === "licenseDays" && r.min % 365 === 0) {
    const y = r.min / 365;
    return `Held a license for ${y === 1 ? "a year" : `${y} years`}`;
  }
  return m.rule.replace("{n}", String(r.min));
};

export const emptyStats = (): FanStats => ({
  shows: 0,
  presaves: 0,
  listens: 0,
  licenseDays: 0,
});

/** No rules means every license holder is in. */
export function qualifies(
  tier: { match: string; rules: Rule[] },
  stats: FanStats
) {
  if (!tier.rules.length) return true;
  const met = tier.rules.map((r) => (stats[r.metric as Metric] ?? 0) >= r.min);
  return tier.match === "all" ? met.every(Boolean) : met.some(Boolean);
}

/** Each rule with how far the fan has got, for "2 of 3 shows". */
export const progress = (tier: { rules: Rule[] }, stats: FanStats) =>
  tier.rules.map((r) => {
    const have = stats[r.metric as Metric] ?? 0;
    return {
      metric: r.metric,
      min: r.min,
      have: Math.min(have, r.min),
      done: have >= r.min,
      label: ruleLabel(r),
    };
  });

export type PerkState = "upcoming" | "open" | "ended";
export function perkState(
  p: { availableAt: Date | null; endsAt: Date | null },
  now = new Date()
): PerkState {
  if (p.availableAt && p.availableAt > now) return "upcoming";
  if (p.endsAt && p.endsAt <= now) return "ended";
  return "open";
}
