import { eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { nameSchema } from "@shared/schemas";
import { getDb } from "../db/client";
import { creditGrants, surveys, users } from "../db/schema";
import { currentUser, destroySession, requireUser, toSafeUser } from "../_core/auth";
import { err } from "../_core/errors";
import { verifyPassword } from "../_core/security";
import { computeQuota, countResponses } from "../services/surveyService";
import { asyncHandler, parseBody } from "./helpers";

export const profileRouter = Router();
profileRouter.use(requireUser);

const instagramSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/^@/, ""))
  .refine((v) => v === "" || /^[A-Za-z0-9._]{1,30}$/.test(v), { message: "Invalid Instagram username" });

profileRouter.patch("/profile", asyncHandler(async (req, res) => {
  const input = parseBody(
    z.object({
      displayName: nameSchema.optional(),
      locale: z.enum(["ar", "en"]).optional(),
      instagram: instagramSchema.optional(),
    }),
    req.body,
  );
  const patch: { displayName?: string; locale?: string; instagram?: string | null } = { ...input };
  if (input.instagram !== undefined) patch.instagram = input.instagram === "" ? null : input.instagram;
  const db = await getDb();
  const user = currentUser(req);
  const [updated] = await db
    .update(users)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(users.id, user.id))
    .returning();
  res.json({ user: toSafeUser(updated) });
}));

/** Owner exports their own data (surveys, self-ratings, counts) — never respondent data. */
profileRouter.get("/profile/export", asyncHandler(async (req, res) => {
  const db = await getDb();
  const user = currentUser(req);
  const rows = await db.select().from(surveys).where(eq(surveys.ownerId, user.id));
  const grants = await db.select().from(creditGrants).where(eq(creditGrants.userId, user.id));
  const surveysOut = [];
  for (const s of rows) {
    surveysOut.push({
      id: s.id, title: s.title, token: s.token, status: s.status,
      selfRatings: s.selfRatings, responseCount: await countResponses(db, s.id), createdAt: s.createdAt,
    });
  }
  res.json({
    exportedAt: new Date().toISOString(),
    user: toSafeUser(user),
    quota: await computeQuota(db, user.id),
    surveys: surveysOut,
    creditGrants: grants.map((g) => ({ surveysGranted: g.surveysGranted, source: g.source, createdAt: g.createdAt })),
  });
}));

/** Account deletion: requires password re-confirmation; cascades delete surveys/responses/credits. Payments are anonymised (user links set NULL by FK). */
profileRouter.post("/account/delete", asyncHandler(async (req, res) => {
  const input = parseBody(z.object({ password: z.string().min(1).max(128) }), req.body);
  const db = await getDb();
  const user = currentUser(req);
  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) throw err.invalidCredentials();
  await destroySession(req, res);
  await db.delete(users).where(eq(users.id, user.id));
  res.json({ success: true });
}));
