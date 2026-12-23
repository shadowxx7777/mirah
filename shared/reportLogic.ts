import { AXIS_KEYS, type AxisKey, type ScoreMap } from "./axes";

export type AxisCategory = "blind-spot" | "hidden-strength" | "common-ground" | "slight-gap";

export interface AxisComparison {
  axis: AxisKey;
  self: number;
  others: number;
  gap: number; // others - self
  category: AxisCategory;
}

export const GAP = {
  blindSpot: -1.0,
  hiddenStrength: 1.0,
  agreement: 0.5,
} as const;

export function classifyGap(gap: number): AxisCategory {
  if (gap <= GAP.blindSpot) return "blind-spot";
  if (gap >= GAP.hiddenStrength) return "hidden-strength";
  if (Math.abs(gap) <= GAP.agreement) return "common-ground";
  return "slight-gap";
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Pure aggregation: given the owner's self scores and a list of respondents'
 * score maps (aggregates only — never individual identities), compute the
 * per-axis comparison. Callers must enforce minimum-respondents before
 * exposing the result.
 */
export function computeComparisons(
  self: ScoreMap,
  responses: ScoreMap[],
): AxisComparison[] {
  return AXIS_KEYS.map((axis) => {
    const selfScore = self[axis] ?? 0;
    const othersScores = responses
      .map((r) => r[axis])
      .filter((v): v is number => typeof v === "number");
    const others =
      othersScores.length > 0
        ? othersScores.reduce((a, b) => a + b, 0) / othersScores.length
        : 0;
    const gap = others - selfScore;
    return {
      axis,
      self: selfScore,
      others: round1(others),
      gap: round1(gap),
      category: classifyGap(gap),
    };
  });
}

export interface InsightCode {
  kind:
    | "top-strength-others"
    | "hidden-strength"
    | "blind-spot"
    | "common-ground"
    | "overall-agreement"
    | "growth-focus";
  axis?: AxisKey;
  value?: number;
}

/**
 * Rule-based, non-clinical insights derived only from aggregates.
 * MIRAH has NO AI/LLM integration: these are transparent, predefined rules
 * (see GAP thresholds above) applied locally to statistical aggregates.
 * No external service is ever called to generate judgments about a person.
 */
export function buildInsights(comparisons: AxisComparison[]): InsightCode[] {
  const insights: InsightCode[] = [];
  if (comparisons.length === 0) return insights;
  const byOthers = [...comparisons].sort((a, b) => b.others - a.others);
  insights.push({ kind: "top-strength-others", axis: byOthers[0].axis, value: byOthers[0].others });

  for (const c of comparisons) {
    if (c.category === "hidden-strength") insights.push({ kind: "hidden-strength", axis: c.axis, value: c.gap });
    if (c.category === "blind-spot") insights.push({ kind: "blind-spot", axis: c.axis, value: c.gap });
  }
  const common = comparisons.filter((c) => c.category === "common-ground");
  if (common.length > 0) {
    insights.push({ kind: "common-ground", axis: common.sort((a, b) => b.others - a.others)[0].axis });
  }
  const meanOthers = comparisons.reduce((s, c) => s + c.others, 0) / comparisons.length;
  const meanSelf = comparisons.reduce((s, c) => s + c.self, 0) / comparisons.length;
  if (Math.abs(meanOthers - meanSelf) <= 0.5) insights.push({ kind: "overall-agreement", value: round1(meanOthers) });
  const worstGap = [...comparisons].sort((a, b) => a.gap - b.gap)[0];
  if (worstGap.gap < 0) insights.push({ kind: "growth-focus", axis: worstGap.axis, value: worstGap.gap });
  return insights.slice(0, 6);
}
