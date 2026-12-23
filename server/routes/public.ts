import { Router } from "express";
import { submitResponseSchema } from "@shared/schemas";
import { getDb } from "../db/client";
import { ApiError } from "../_core/errors";
import { hashIp, responseRateLimiter } from "../_core/security";
import { submitResponse } from "../services/responseService";
import { getOwnerDisplayName, getSurveyByToken } from "../services/surveyService";
import { asyncHandler, clientIp, parseBody } from "./helpers";

export const publicRouter = Router();

publicRouter.get("/surveys/:token", asyncHandler(async (req, res) => {
  const db = await getDb();
  const survey = await getSurveyByToken(db, req.params.token);
  const ownerName = await getOwnerDisplayName(db, survey.ownerId);
  res.json({
    title: survey.title,
    ownerFirstName: ownerName.split(" ")[0] ?? ownerName,
    status: survey.status,
    kind: survey.kind ?? "personality",
    questions: survey.questions ?? [],
  });
}));

publicRouter.post("/surveys/:token/responses", asyncHandler(async (req, res) => {
  const ip = clientIp(req);
  if (!responseRateLimiter.check(`resp:${ip}`)) {
    throw new ApiError(429, "RATE_LIMITED", "محاولات كثيرة. حاول لاحقاً");
  }
  const input = parseBody(submitResponseSchema, req.body);
  // Honeypot tripped → pretend success, store nothing.
  if (input.website && input.website.trim().length > 0) {
    return res.json({ success: true });
  }
  const db = await getDb();
  await submitResponse(db, req.params.token, input.scores as never, input.comment, input.respondentToken, hashIp(ip), {
    revealName: input.revealName,
    raterName: input.raterName,
  }, input.answers ?? {});
  res.status(201).json({ success: true });
}));
