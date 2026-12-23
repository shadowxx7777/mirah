import { and, eq } from "drizzle-orm";
import { AXIS_KEYS, validateScoreMap, type ScoreMap } from "@shared/axes";
import { buildInsights, computeComparisons, round1, type AxisComparison } from "@shared/reportLogic";
import type { StoredQuestion } from "@shared/surveyTemplates";
import type { Db } from "../db/client";
import { responseAnswers, responses, responseScores, surveys } from "../db/schema";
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
  answers: Record<string, number | string | boolean> = {},
) {
  const [survey] = await db.select().from(surveys).where(eq(surveys.token, surveyToken));
  if (!survey) throw err.notFound();
  if (survey.status !== "active") throw err.conflict("SURVEY_CLOSED", "هذا الاستطلاع مغلق حالياً");

  const kind = survey.kind ?? "personality";
  const storedQuestions = ((survey.questions ?? []) as StoredQuestion[]);
  if (kind === "personality") {
    if (!validateScoreMap(scores)) {
      throw err.badRequest("VALIDATION", "يرجى تقييم كل المحاور العشرة بدرجات من 1 إلى 5");
    }
  } else {
    // Validate answers against this survey's questions.
    for (const q of storedQuestions) {
      const v = answers[q.id];
      const missing = v === undefined || v === null || (typeof v === "string" && v.trim() === "");
      if (missing) {
        if (q.required) throw err.badRequest("VALIDATION", "يرجى الإجابة على كل الأسئلة المطلوبة");
        continue;
      }
      if (q.type === "rating" && !(typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5)) {
        throw err.badRequest("VALIDATION", "درجة التقييم يجب أن تكون بين 1 و5");
      }
      if (q.type === "choice" && !(typeof v === "string" && (q.options ?? []).some((o) => o.id === v))) {
        throw err.badRequest("VALIDATION", "إجابة اختيار غير صالحة");
      }
      if (q.type === "yesno" && typeof v !== "boolean") {
        throw err.badRequest("VALIDATION", "إجابة نعم/لا غير صالحة");
      }
      if (q.type === "text" && typeof v !== "string") {
        throw err.badRequest("VALIDATION", "نص الإجابة غير صالح");
      }
    }
  }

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

  if (kind === "personality") {
    for (const axis of AXIS_KEYS) {
      await db.insert(responseScores).values({ responseId: inserted.id, axis, score: scores[axis] ?? 3 });
    }
  } else {
    for (const q of storedQuestions) {
      const v = answers[q.id];
      if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) continue;
      const value = q.type === "text" && typeof v === "string" ? v.trim().slice(0, 2000) : v;
      await db.insert(responseAnswers).values({ responseId: inserted.id, questionId: q.id, value });
    }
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

  // Anonymous individual ratings: shown WITHOUT a name/id/date, shuffled —
  // always visible to the owner (product decision: answers are never hidden;
  // only aggregate averages/comparisons remain behind the minimum threshold).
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

  if (responseCount < settings.minRespondents) {
    // Averages/comparisons stay hidden below the threshold, but individual
    // answers (named by consent, anonymous without any name) are visible.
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
      anonymousResponses,
    };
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
    namedResponses,
    anonymousResponses,
  };
}

// ---------- Results for general / skills / custom surveys ----------

export interface QuestionResult {
  id: string;
  type: string;
  ar: string;
  en: string;
  required: boolean;
  options?: { id: string; ar: string; en: string }[];
  avg: number | null;
  count: number;
  counts: Record<string, number>;
  texts: string[];
}

export interface SurveyResults {
  surveyId: string;
  title: string;
  kind: string;
  responseCount: number;
  minRespondents: number;
  belowThreshold: boolean;
  questions: QuestionResult[];
  namedResponses: {
    id: string;
    name: string;
    comment: string | null;
    answers: Record<string, number | string | boolean>;
    createdAt: string;
  }[];
  // Individual answers from raters who hid their identity: no name/id/date, shuffled, always visible.
  anonymousAnswers: {
    comment: string | null;
    answers: Record<string, number | string | boolean>;
  }[];
}

export async function buildResults(db: Db, surveyId: string, ownerId: string): Promise<SurveyResults> {
  const survey = await getOwnedSurvey(db, surveyId, ownerId);
  const settings = await getSettings(db);
  const kind = survey.kind ?? "personality";
  const storedQuestions = ((survey.questions ?? []) as StoredQuestion[]);
  const responseCount = await countResponses(db, survey.id);
  const belowThreshold = responseCount < settings.minRespondents;

  const respRows = await db
    .select({
      id: responses.id,
      raterName: responses.raterName,
      isNamed: responses.isNamed,
      comment: responses.comment,
      commentStatus: responses.commentStatus,
      createdAt: responses.createdAt,
    })
    .from(responses)
    .where(eq(responses.surveyId, survey.id));

  const answerRows = await db
    .select({ responseId: responseAnswers.responseId, questionId: responseAnswers.questionId, value: responseAnswers.value })
    .from(responseAnswers)
    .innerJoin(responses, eq(responseAnswers.responseId, responses.id))
    .where(eq(responses.surveyId, survey.id));

  const answersByResponse = new Map<string, Record<string, number | string | boolean>>();
  for (const a of answerRows) {
    const m = answersByResponse.get(a.responseId) ?? {};
    m[a.questionId] = a.value as number | string | boolean;
    answersByResponse.set(a.responseId, m);
  }

  const questions: QuestionResult[] = storedQuestions.map((q) => {
    const values = respRows
      .map((r) => answersByResponse.get(r.id)?.[q.id])
      .filter((v) => v !== undefined && v !== null && !(typeof v === "string" && v.trim() === ""));
    let avg: number | null = null;
    const counts: Record<string, number> = {};
    const texts: string[] = [];
    // Text answers are individual answers: always visible (no names attached).
    if (q.type === "text") {
      texts.push(...shuffle(values.filter((v): v is string => typeof v === "string")).slice(0, 100));
    }
    if (!belowThreshold) {
      if (q.type === "rating") {
        const nums = values.filter((v): v is number => typeof v === "number");
        avg = nums.length ? round1(nums.reduce((s, x) => s + x, 0) / nums.length) : null;
        for (const n of nums) counts[String(n)] = (counts[String(n)] ?? 0) + 1;
      } else if (q.type === "choice") {
        for (const o of q.options ?? []) counts[o.id] = 0;
        for (const v of values) if (typeof v === "string") counts[v] = (counts[v] ?? 0) + 1;
      } else if (q.type === "yesno") {
        counts["yes"] = values.filter((v) => v === true).length;
        counts["no"] = values.filter((v) => v === false).length;
      }
    }
    return {
      id: q.id,
      type: q.type,
      ar: q.ar,
      en: q.en,
      required: q.required,
      ...(q.options ? { options: q.options } : {}),
      avg,
      count: values.length,
      counts,
      texts,
    };
  });

  const namedResponses = respRows
    .filter((r) => r.isNamed && r.raterName)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((r) => ({
      id: r.id,
      name: r.raterName as string,
      comment: r.commentStatus === "clean" && r.comment.trim().length > 0 ? r.comment.trim() : null,
      answers: answersByResponse.get(r.id) ?? {},
      createdAt: r.createdAt.toISOString(),
    }));

  const anonymousAnswers = shuffle(
    respRows
      .filter((r) => !r.isNamed)
      .map((r) => ({
        comment: r.commentStatus === "clean" && r.comment.trim().length > 0 ? r.comment.trim() : null,
        answers: answersByResponse.get(r.id) ?? {},
      })),
  );

  return {
    surveyId: survey.id,
    title: survey.title,
    kind,
    responseCount,
    minRespondents: settings.minRespondents,
    belowThreshold,
    questions,
    namedResponses,
    anonymousAnswers,
  };
}
