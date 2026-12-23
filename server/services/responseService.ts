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
  identity: { revealName?: boolean; raterName?: string } = {},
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

  // Identity is stored ONLY when the rater explicitly opts in with a name.
  const trimmedName = (identity.raterName ?? "").trim().slice(0, 60);
  const isNamed = Boolean(identity.revealName && trimmedName.length >= 2);
  const raterName = isNamed ? trimmedName : null;

  const [inserted] = await db
    .insert(responses)
    .values({ surveyId: survey.id, comment: cleanComment, commentStatus, respondentHash, ipHash, raterName, isNamed })
    .returning({ id: responses.id });

  for (const axis of AXIS_KEYS) {
    await db.insert(responseScores).values({ responseId: inserted.id, axis, score: scores[axis] ?? 3 });
  }
  return { success: true };
}

export interface NamedResponse {
  id: string;
  name: string;
  comment: string | null; // null when held/removed/empty
  scores: ScoreMap;
  createdAt: string;
}

export interface AnonymousResponse {
  // Individual rating shown WITHOUT any identity: no name, no id, no date,
  // shuffled order. `comment` is null when held/removed/empty.
  comment: string | null;
  scores: ScoreMap;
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
  // Only raters who explicitly opted in to show their name. Anonymous
  // respondents NEVER appear here (no name is stored for them at all).
  namedResponses: NamedResponse[];
  // Raters who hid their identity: their individual ratings are shown
  // without a name (see AnonymousResponse) once the minimum threshold is met.
  anonymousResponses: AnonymousResponse[];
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

  // Scores grouped per response (used for aggregates AND consented named views).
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

  // Named responses: only raters who opted in. Their comment shows only if clean.
  const namedRows = await db
    .select({
      id: responses.id,
      raterName: responses.raterName,
      comment: responses.comment,
      commentStatus: responses.commentStatus,
      createdAt: responses.createdAt,
    })
    .from(responses)
    .where(and(eq(responses.surveyId, survey.id), eq(responses.isNamed, true)));
  const namedResponses: NamedResponse[] = namedRows
    .filter((n) => n.raterName)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((n) => ({
      id: n.id,
      name: n.raterName as string,
      comment: n.commentStatus === "clean" && n.comment.trim().length > 0 ? n.comment.trim() : null,
      scores: byResponse.get(n.id) ?? {},
      createdAt: n.createdAt.toISOString(),
    }));

  if (responseCount < settings.minRespondents) {
    // Aggregates stay hidden, but consented named ratings are visible to the owner.
    // Anonymous individual ratings stay hidden below the threshold (small-group protection).
    return {
      surveyId: survey.id,
      title: survey.title,
      responseCount,
      minRespondents: settings.minRespondents,
      belowThreshold: true,
      comparisons: [],
      insights: [],
      comments: [],
      namedResponses,
      anonymousResponses: [],
    };
  }

  // Anonymous individual ratings: shown without name/id/date, shuffled.
  const anonRows = await db
    .select({
      id: responses.id,
      comment: responses.comment,
      commentStatus: responses.commentStatus,
    })
    .from(responses)
    .where(and(eq(responses.surveyId, survey.id), eq(responses.isNamed, false)));
  const anonymousResponses: AnonymousResponse[] = shuffle(
    anonRows.map((r) => ({
      comment: r.commentStatus === "clean" && r.comment.trim().length > 0 ? r.comment.trim() : null,
      scores: byResponse.get(r.id) ?? {},
    })),
  );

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
    namedResponses,
    anonymousResponses,
  };
}
