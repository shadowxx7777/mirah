import { desc, eq, inArray } from "drizzle-orm";
import { AXIS_KEYS, type AxisKey, type ScoreMap } from "@shared/axes";
import { buildInsights, computeComparisons, round1, type AxisComparison } from "@shared/reportLogic";
import type { Db } from "../db/client";
import { responses, responseScores, surveys } from "../db/schema";
import { getSettings } from "./settingsService";

export interface PerSurveySummary {
  id: string;
  title: string;
  status: string;
  kind: string;
  responseCount: number;
  namedCount: number;
  /** Mean of others' axis averages for THIS survey, only when it meets the threshold. */
  othersAvg: number | null;
}

export interface OverallSummary {
  totalSurveys: number;
  activeSurveys: number;
  totalResponses: number;
  namedCount: number;
  anonymousCount: number;
  minRespondents: number;
  belowThreshold: boolean;
  comparisons: AxisComparison[];
  insights: ReturnType<typeof buildInsights>;
  perSurvey: PerSurveySummary[];
}

/**
 * Aggregates ALL of the owner's surveys into one overall view.
 * Privacy: overall scores are hidden until total responses reach the admin
 * minimum; per-survey averages obey that survey's own threshold.
 * Rule-based only (shared/reportLogic) — no external analysis.
 */
export async function buildOverallSummary(db: Db, ownerId: string): Promise<OverallSummary> {
  const settings = await getSettings(db);
  const mine = await db
    .select()
    .from(surveys)
    .where(eq(surveys.ownerId, ownerId))
    .orderBy(desc(surveys.createdAt));

  const surveyIds = mine.map((s) => s.id);
  const byResponse = new Map<string, ScoreMap>();
  const responseSurvey = new Map<string, string>();
  const responseNamed = new Map<string, boolean>();

  if (surveyIds.length > 0) {
    const scoreRows = await db
      .select({
        responseId: responseScores.responseId,
        axis: responseScores.axis,
        score: responseScores.score,
        surveyId: responses.surveyId,
        isNamed: responses.isNamed,
      })
      .from(responseScores)
      .innerJoin(responses, eq(responseScores.responseId, responses.id))
      .where(inArray(responses.surveyId, surveyIds));
    for (const r of scoreRows) {
      const m = byResponse.get(r.responseId) ?? {};
      m[r.axis as AxisKey] = r.score;
      byResponse.set(r.responseId, m);
      responseSurvey.set(r.responseId, r.surveyId);
      responseNamed.set(r.responseId, r.isNamed);
    }
  }

  const allResponses = [...byResponse.values()];
  void allResponses;
  // Totals count ALL responses (incl. general/skills/custom which have answers, not axis scores).
  const respRows =
    surveyIds.length > 0
      ? await db
          .select({ id: responses.id, surveyId: responses.surveyId, isNamed: responses.isNamed })
          .from(responses)
          .where(inArray(responses.surveyId, surveyIds))
      : [];
  const totalResponses = respRows.length;
  const namedCount = respRows.filter((r) => r.isNamed).length;
  const countBySurvey = new Map<string, number>();
  const namedBySurvey = new Map<string, number>();
  for (const r of respRows) {
    countBySurvey.set(r.surveyId, (countBySurvey.get(r.surveyId) ?? 0) + 1);
    if (r.isNamed) namedBySurvey.set(r.surveyId, (namedBySurvey.get(r.surveyId) ?? 0) + 1);
  }
  // Axis comparisons only make sense for personality surveys.
  const personalityIds = new Set(mine.filter((s) => (s.kind ?? "personality") === "personality").map((s) => s.id));
  const personalityResponses = [...responseSurvey.entries()]
    .filter(([, sid]) => personalityIds.has(sid))
    .map(([respId]) => byResponse.get(respId))
    .filter((v): v is ScoreMap => Boolean(v));

  // Per-survey grouping
  const perSurveyResponses = new Map<string, ScoreMap[]>();
  const perSurveyNamed = new Map<string, number>();
  for (const [respId, surveyId] of responseSurvey) {
    const arr = perSurveyResponses.get(surveyId) ?? [];
    arr.push(byResponse.get(respId) ?? {});
    perSurveyResponses.set(surveyId, arr);
    if (responseNamed.get(respId)) perSurveyNamed.set(surveyId, (perSurveyNamed.get(surveyId) ?? 0) + 1);
  }

  const perSurvey: PerSurveySummary[] = mine.map((s) => {
    const resps = perSurveyResponses.get(s.id) ?? [];
    let othersAvg: number | null = null;
    if ((s.kind ?? "personality") === "personality" && resps.length >= settings.minRespondents) {
      const comps = computeComparisons((s.selfRatings ?? {}) as ScoreMap, resps);
      othersAvg = round1(comps.reduce((sum, c) => sum + c.others, 0) / comps.length);
    }
    return {
      id: s.id,
      title: s.title,
      status: s.status,
      kind: s.kind ?? "personality",
      responseCount: countBySurvey.get(s.id) ?? resps.length,
      namedCount: namedBySurvey.get(s.id) ?? perSurveyNamed.get(s.id) ?? 0,
      othersAvg,
    };
  });

  const belowThreshold = personalityResponses.length < settings.minRespondents;
  let comparisons: AxisComparison[] = [];
  let insights: ReturnType<typeof buildInsights> = [];
  if (!belowThreshold && personalityIds.size > 0) {
    // Overall self-image: average of the owner's self-ratings across personality surveys.
    const selfAvg: ScoreMap = {};
    for (const axis of AXIS_KEYS) {
      const vals = mine
        .filter((s) => personalityIds.has(s.id))
        .map((s) => ((s.selfRatings ?? {}) as ScoreMap)[axis])
        .filter((v): v is number => typeof v === "number");
      selfAvg[axis] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    }
    comparisons = computeComparisons(selfAvg, personalityResponses);
    insights = buildInsights(comparisons);
  }
  void allResponses;

  return {
    totalSurveys: mine.length,
    activeSurveys: mine.filter((s) => s.status === "active").length,
    totalResponses,
    namedCount,
    anonymousCount: totalResponses - namedCount,
    minRespondents: settings.minRespondents,
    belowThreshold,
    comparisons,
    insights,
    perSurvey,
  };
}
