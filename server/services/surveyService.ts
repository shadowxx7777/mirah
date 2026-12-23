import { count, eq, sum } from "drizzle-orm";
import { AXIS_KEYS, type ScoreMap } from "@shared/axes";
import type { Db } from "../db/client";
import { creditGrants, surveys, users } from "../db/schema";
import { err } from "../_core/errors";
import { generateToken } from "../_core/security";
import { getSettings } from "./settingsService";

export interface Quota {
  used: number;
  freeLimit: number;
  freeWindowDays: number;
  windowStart: string;
  windowEnd: string;
  freeUsedInWindow: number;
  freeRemainingInWindow: number;
  granted: number;
  paidUsed: number;
  paidBalance: number;
  allowance: number;
  remaining: number;
}

/**
 * Free quota is windowed: `freeSurveyLimit` free surveys per `freeWindowDays`
 * window anchored at account creation (e.g. 10 every 15 days).
 * Paid credits are a separate, non-expiring balance. Each survey records how
 * it was funded (quotaSource) so deleting a survey refunds the right pool.
 */
export async function computeQuota(db: Db, userId: string): Promise<Quota> {
  const settings = await getSettings(db);
  const [user] = await db.select({ createdAt: users.createdAt }).from(users).where(eq(users.id, userId));
  const anchor = user?.createdAt ?? new Date();
  const windowMs = Math.max(1, settings.freeWindowDays) * 24 * 60 * 60 * 1000;
  const now = Date.now();
  const windowIndex = Math.floor((now - anchor.getTime()) / windowMs);
  const windowStart = new Date(anchor.getTime() + windowIndex * windowMs);
  const windowEnd = new Date(windowStart.getTime() + windowMs);

  const mine = await db
    .select({ createdAt: surveys.createdAt, quotaSource: surveys.quotaSource })
    .from(surveys)
    .where(eq(surveys.ownerId, userId));
  const used = mine.length;
  const freeUsedInWindow = mine.filter(
    (s) => s.quotaSource === "free" && s.createdAt >= windowStart && s.createdAt < windowEnd,
  ).length;
  const paidUsed = mine.filter((s) => s.quotaSource === "paid").length;

  const [grantRow] = await db
    .select({ s: sum(creditGrants.surveysGranted) })
    .from(creditGrants)
    .where(eq(creditGrants.userId, userId));
  const granted = Number(grantRow?.s ?? 0);
  const paidBalance = Math.max(0, granted - paidUsed);
  const freeRemainingInWindow = Math.max(0, settings.freeSurveyLimit - freeUsedInWindow);

  return {
    used,
    freeLimit: settings.freeSurveyLimit,
    freeWindowDays: settings.freeWindowDays,
    windowStart: windowStart.toISOString(),
    windowEnd: windowEnd.toISOString(),
    freeUsedInWindow,
    freeRemainingInWindow,
    granted,
    paidUsed,
    paidBalance,
    allowance: settings.freeSurveyLimit + granted,
    remaining: freeRemainingInWindow + paidBalance,
  };
}

export interface CreateSurveyInput {
  title: string;
  kind: string;
  selfRatings?: ScoreMap;
  customQuestions?: { text: string; type: "rating" | "text" | "choice" | "yesno"; options?: string[]; required?: boolean }[];
}

export async function createSurvey(db: Db, ownerId: string, input: CreateSurveyInput) {
  const quota = await computeQuota(db, ownerId);
  if (quota.remaining <= 0) {
    throw err.conflict("QUOTA_EXCEEDED", "استنفدت رصيدك المجاني لهذه الفترة والرصيد المدفوع. يمكنك شراء رصيد إضافي من صفحة الدفع");
  }
  const kind = input.kind || "personality";
  let questions: unknown[] = [];
  let selfRatings: ScoreMap = input.selfRatings ?? {};
  if (kind === "general" || kind === "skills") {
    const { expandTemplate } = await import("@shared/surveyTemplates");
    questions = expandTemplate(kind);
    selfRatings = {};
  } else if (kind === "custom") {
    const { expandCustom } = await import("@shared/surveyTemplates");
    questions = expandCustom(input.customQuestions ?? []);
    selfRatings = {};
  }
  const quotaSource = quota.freeRemainingInWindow > 0 ? "free" : "paid";
  const [survey] = await db
    .insert(surveys)
    .values({
      ownerId,
      token: generateToken(24),
      title: input.title.trim(),
      selfRatings,
      kind,
      questions,
      quotaSource,
    })
    .returning();
  return survey;
}

export async function getOwnedSurvey(db: Db, surveyId: string, ownerId: string) {
  const [survey] = await db.select().from(surveys).where(eq(surveys.id, surveyId));
  if (!survey || survey.ownerId !== ownerId) throw err.notFound();
  return survey;
}

export async function getSurveyByToken(db: Db, token: string) {
  const [survey] = await db.select().from(surveys).where(eq(surveys.token, token));
  if (!survey) throw err.notFound();
  return survey;
}

export async function getOwnerDisplayName(db: Db, ownerId: string): Promise<string> {
  const [u] = await db.select({ displayName: users.displayName }).from(users).where(eq(users.id, ownerId));
  return u?.displayName ?? "";
}

export async function countResponses(db: Db, surveyId: string): Promise<number> {
  const { responses } = await import("../db/schema");
  const [row] = await db.select({ c: count() }).from(responses).where(eq(responses.surveyId, surveyId));
  return Number(row?.c ?? 0);
}

export { AXIS_KEYS };
