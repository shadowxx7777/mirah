import { and, eq } from "drizzle-orm";
import { AXIS_KEYS, type ScoreMap } from "@shared/axes";
import { buildInsights, computeComparisons, type AxisComparison } from "@shared/reportLogic";
import type { Db } from "../db/client";
import { responses, responseScores, surveys } from "../db/schema";
import { err } from "../_core/errors";
import { containsProfanity } from "../_core/profanity";
import { hashToken } from "../_core/security";
import { getSettings } from "./settingsService";
import { countResponses, getOwnedSurvey } from "./surveyService";

export async function submitResponse(
  db: Db,
  surveyToken: string,
  scores: ScoreMap,
  comment: string,
  respondentToken: string,
  ipHash: string,
) {
  const [survey] = await db.select().from(surveys).where(eq(surveys.token, surveyToken));
  if (!survey) throw err.notFound();
  if (survey.status !== "active") throw err.conflict("SURVEY_CLOSED", "هذا الاستطلاع مغلق حالياً");

  const respondentHash = hashToken(respondentToken);
  const [dup] = await db
    .select({ id: responses.id })
    .from(responses)
    .where(and(eq(responses.surveyId, survey.id), eq(responses.respondentHash, respondentHash)));
  if (dup) {
    throw err.conflict("ALREADY_SUBMITTED", "لقد أرسلت تقييمك لهذا الاستطلاع من هذا الجهاز مسبقاً");
  }

  const cleanComment = comment.trim().slice(0, 500);
  const commentStatus = cleanComment && containsProfanity(cleanComment) ? "held" : "clean";

  const [inserted] = await db
    .insert(responses)
    .values({ surveyId: survey.id, comment: cleanComment, commentStatus, respondentHash, ipHash })
    .returning({ id: responses.id });

  for (const axis of AXIS_KEYS) {
    await db.insert(responseScores).values({ responseId: inserted.id, axis, score: scores[axis] ?? 3 });
  }
  return { success: true };
}

export interface ReportResult {
  surveyId: string;
  title: string;
  responseCount: number;
  minRespondents: number;
  belowThreshold: boolean;
  comparisons: AxisComparison[];
  insights: ReturnType<typeof buildInsights>;
  comments: { id: string; text: string }[];
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Builds the MIRAH REPORT from aggregates only.
 * - Below the admin minimum-respondents threshold: NO scores are exposed at all.
 * - Comments: clean ones only, no dates, shuffled order, capped.
 * - Respondent identifiers, IPs and timestamps are never selected here.
 */
export async function buildReport(db: Db, surveyId: string, ownerId: string): Promise<ReportResult> {
  const survey = await getOwnedSurvey(db, surveyId, ownerId);
  const settings = await getSettings(db);
  const responseCount = await countResponses(db, survey.id);
  const selfRatings = (survey.selfRatings ?? {}) as ScoreMap;

  if (responseCount < settings.minRespondents) {
    return {
      surveyId: survey.id,
      title: survey.title,
      responseCount,
      minRespondents: settings.minRespondents,
      belowThreshold: true,
      comparisons: [],
      insights: [],
      comments: [],
    };
  }

  // Aggregate scores per axis (single query, no per-response rows exposed).
  const scoreRows = await db
    .select({ responseId: responseScores.responseId, axis: responseScores.axis, score: responseScores.score })
    .from(responseScores)
    .innerJoin(responses, eq(responseScores.responseId, responses.id))
    .where(eq(responses.surveyId, survey.id));

  const byResponse = new Map<string, ScoreMap>();
  for (const r of scoreRows) {
    const m = byResponse.get(r.responseId) ?? {};
    m[r.axis as keyof ScoreMap] = r.score;
    byResponse.set(r.responseId, m);
  }
  const comparisons = computeComparisons(selfRatings, [...byResponse.values()]);

  const commentRows = await db
    .select({ id: responses.id, comment: responses.comment, commentStatus: responses.commentStatus })
    .from(responses)
    .where(eq(responses.surveyId, survey.id));
  const cleanComments = commentRows
    .filter((c) => c.comment.trim().length > 0 && c.commentStatus === "clean")
    .map((c) => ({ id: c.id, text: c.comment.trim() }));
  // NOTE: timestamps and respondent data are deliberately never fetched for the owner.

  return {
    surveyId: survey.id,
    title: survey.title,
    responseCount,
    minRespondents: settings.minRespondents,
    belowThreshold: false,
    comparisons,
    insights: buildInsights(comparisons),
    comments: shuffle(cleanComments).slice(0, 50),
  };
}
