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
  granted: number;
  allowance: number;
  remaining: number;
}

export async function computeQuota(db: Db, userId: string): Promise<Quota> {
  const settings = await getSettings(db);
  const [usedRow] = await db.select({ c: count() }).from(surveys).where(eq(surveys.ownerId, userId));
  const [grantRow] = await db
    .select({ s: sum(creditGrants.surveysGranted) })
    .from(creditGrants)
    .where(eq(creditGrants.userId, userId));
  const used = Number(usedRow?.c ?? 0);
  const granted = Number(grantRow?.s ?? 0);
  const allowance = settings.freeSurveyLimit + granted;
  return { used, freeLimit: settings.freeSurveyLimit, granted, allowance, remaining: Math.max(0, allowance - used) };
}

export async function createSurvey(db: Db, ownerId: string, title: string, selfRatings: ScoreMap) {
  const quota = await computeQuota(db, ownerId);
  if (quota.remaining <= 0) {
    throw err.conflict("QUOTA_EXCEEDED", "استنفدت رصيد الاستطلاعات المتاح. يمكنك شراء رصيد إضافي من صفحة الدفع");
  }
  const [survey] = await db
    .insert(surveys)
    .values({
      ownerId,
      token: generateToken(24),
      title: title.trim(),
      selfRatings,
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
