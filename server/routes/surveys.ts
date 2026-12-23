import { count, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { createSurveySchema, updateSelfRatingsSchema } from "@shared/schemas";
import { getDb } from "../db/client";
import { contentFlags, responses, surveys } from "../db/schema";
import { currentUser, requireUser } from "../_core/auth";
import { err } from "../_core/errors";
import { generateToken } from "../_core/security";
import { buildReport, buildResults } from "../services/responseService";
import { buildOverallSummary } from "../services/summaryService";
import { computeQuota, countResponses, createSurvey, getOwnedSurvey } from "../services/surveyService";
import { asyncHandler, parseBody } from "./helpers";

export const surveysRouter = Router();
surveysRouter.use(requireUser);

function publicSurvey(s: typeof surveys.$inferSelect, responseCount: number) {
  return {
    id: s.id,
    token: s.token,
    title: s.title,
    status: s.status,
    kind: s.kind ?? "personality",
    questions: s.questions ?? [],
    selfRatings: s.selfRatings,
    responseCount,
    createdAt: s.createdAt,
  };
}

surveysRouter.get("/quota", asyncHandler(async (req, res) => {
  const db = await getDb();
  res.json(await computeQuota(db, currentUser(req).id));
}));

// Overall summary across ALL the owner's surveys (must stay above /:id routes).
surveysRouter.get("/summary", asyncHandler(async (req, res) => {
  const db = await getDb();
  res.json(await buildOverallSummary(db, currentUser(req).id));
}));

surveysRouter.post("/", asyncHandler(async (req, res) => {
  const input = parseBody(createSurveySchema, req.body);
  const db = await getDb();
  const survey = await createSurvey(db, currentUser(req).id, {
    title: input.title,
    kind: input.kind,
    selfRatings: input.selfRatings as never,
    customQuestions: input.questions,
  });
  res.status(201).json(publicSurvey(survey, 0));
}));

surveysRouter.get("/", asyncHandler(async (req, res) => {
  const db = await getDb();
  const rows = await db.select().from(surveys).where(eq(surveys.ownerId, currentUser(req).id)).orderBy(desc(surveys.createdAt));
  const out = [];
  for (const s of rows) out.push(publicSurvey(s, await countResponses(db, s.id)));
  res.json({ surveys: out });
}));

surveysRouter.get("/:id", asyncHandler(async (req, res) => {
  const db = await getDb();
  const survey = await getOwnedSurvey(db, req.params.id, currentUser(req).id);
  res.json(publicSurvey(survey, await countResponses(db, survey.id)));
}));

surveysRouter.patch("/:id/self-ratings", asyncHandler(async (req, res) => {
  const input = parseBody(updateSelfRatingsSchema, req.body);
  const db = await getDb();
  const survey = await getOwnedSurvey(db, req.params.id, currentUser(req).id);
  const [updated] = await db
    .update(surveys)
    .set({ selfRatings: input.selfRatings, updatedAt: new Date() })
    .where(eq(surveys.id, survey.id))
    .returning();
  res.json(publicSurvey(updated, await countResponses(db, updated.id)));
}));

surveysRouter.patch("/:id/status", asyncHandler(async (req, res) => {
  const input = parseBody(z.object({ status: z.enum(["active", "closed"]) }), req.body);
  const db = await getDb();
  const survey = await getOwnedSurvey(db, req.params.id, currentUser(req).id);
  const [updated] = await db.update(surveys).set({ status: input.status, updatedAt: new Date() }).where(eq(surveys.id, survey.id)).returning();
  res.json(publicSurvey(updated, await countResponses(db, updated.id)));
}));

surveysRouter.post("/:id/regenerate-token", asyncHandler(async (req, res) => {
  const db = await getDb();
  const survey = await getOwnedSurvey(db, req.params.id, currentUser(req).id);
  const [updated] = await db.update(surveys).set({ token: generateToken(24), updatedAt: new Date() }).where(eq(surveys.id, survey.id)).returning();
  res.json(publicSurvey(updated, await countResponses(db, updated.id)));
}));

surveysRouter.delete("/:id", asyncHandler(async (req, res) => {
  const db = await getDb();
  const survey = await getOwnedSurvey(db, req.params.id, currentUser(req).id);
  await db.delete(surveys).where(eq(surveys.id, survey.id));
  res.json({ success: true });
}));

// ---- MIRAH REPORT (owner only, aggregates only, threshold enforced server-side) ----
surveysRouter.get("/:id/report", asyncHandler(async (req, res) => {
  const db = await getDb();
  const report = await buildReport(db, req.params.id, currentUser(req).id);
  res.json(report);
}));

// Results for general / skills / custom surveys (per-question analytics).
surveysRouter.get("/:id/results", asyncHandler(async (req, res) => {
  const db = await getDb();
  const results = await buildResults(db, req.params.id, currentUser(req).id);
  res.json(results);
}));

// Owner flags a comment shown in their report (comment gets hidden pending admin review).
surveysRouter.post("/comments/:responseId/flag", asyncHandler(async (req, res) => {
  const input = parseBody(z.object({ reason: z.string().trim().max(300).optional().default("") }), req.body ?? {});
  const db = await getDb();
  const [resp] = await db.select().from(responses).where(eq(responses.id, req.params.responseId));
  if (!resp) throw err.notFound();
  const survey = await getOwnedSurvey(db, resp.surveyId, currentUser(req).id);
  void survey;
  await db.insert(contentFlags).values({ responseId: resp.id, reason: input.reason || "بلاغ من صاحب التقرير" });
  await db.update(responses).set({ commentStatus: "held" }).where(eq(responses.id, resp.id));
  res.json({ success: true });
}));

// silence unused import lint in some configs
void count;
