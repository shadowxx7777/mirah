import { z } from "zod";
import { AXIS_KEYS, validateScoreMap } from "./axes";

export const emailSchema = z.string().trim().toLowerCase().email().max(320);
export const passwordSchema = z.string().min(8).max(128);
export const nameSchema = z.string().trim().min(2).max(80);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: nameSchema,
  locale: z.enum(["ar", "en"]).optional().default("ar"),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const scoresSchema = z
  .record(z.string(), z.number().int().min(1).max(5))
  .refine((v) => validateScoreMap(v), { message: "scores must cover all 10 axes with values 1-5" });

export const customQuestionSchema = z.object({
  text: z.string().trim().min(1).max(300),
  type: z.enum(["rating", "text", "choice", "yesno"]),
  options: z.array(z.string().trim().min(1).max(120)).max(10).optional().default([]),
  required: z.boolean().optional().default(true),
});

export const createSurveySchema = z
  .object({
    title: z.string().trim().max(120).optional().default(""),
    kind: z.enum(["personality", "general", "skills", "custom"]).optional().default("personality"),
    selfRatings: scoresSchema.optional(),
    questions: z.array(customQuestionSchema).max(50).optional().default([]),
  })
  .refine((v) => v.kind !== "personality" || v.selfRatings !== undefined, {
    message: "personality surveys require selfRatings",
    path: ["selfRatings"],
  })
  .refine((v) => v.kind !== "custom" || v.questions.length >= 1, {
    message: "custom surveys require at least 1 question",
    path: ["questions"],
  })
  .refine((v) => v.kind !== "custom" || v.questions.every((q) => q.type !== "choice" || (q.options?.length ?? 0) >= 2), {
    message: "choice questions require at least 2 options",
    path: ["questions"],
  });

export const updateSelfRatingsSchema = z.object({ selfRatings: scoresSchema });

export const submitResponseSchema = z.object({
  // Required (all 10 axes) only for personality surveys; enforced in service by kind.
  scores: z.record(z.string(), z.number().int().min(1).max(5)).optional().default({}),
  comment: z.string().trim().max(500).optional().default(""),
  respondentToken: z.string().min(8).max(200),
  // Optional identity disclosure: only stored/shown if the rater explicitly opts in.
  revealName: z.boolean().optional().default(false),
  raterName: z.string().trim().max(60).optional().default(""),
  // Answers for non-personality (general/skills/custom) surveys: questionId -> value
  answers: z
    .record(z.string(), z.union([z.number(), z.string().max(2000), z.boolean()]))
    .optional()
    .default({}),
  // honeypot: real users leave this empty
  website: z.string().max(200).optional().default(""),
});

export const createPaymentSchema = z.object({
  reference: z
    .string()
    .trim()
    .min(6)
    .max(64)
    .regex(/^[A-Za-z0-9\-_/]+$/, "Invalid payment reference format"),
});

export const settingsSchema = z.object({
  freeSurveyLimit: z.number().int().min(0).max(10000),
  freeWindowDays: z.number().int().min(1).max(365).optional().default(15),
  minRespondents: z.number().int().min(1).max(1000),
  premiumPriceSyp: z.number().int().min(0).max(100_000_000),
  premiumGrantSurveys: z.number().int().min(0).max(10000),
  shamcashInstructions: z.string().max(2000),
  shamcashAccountCode: z.string().trim().max(128).optional().default(""),
  supportEmail: z.string().trim().max(320).optional().default(""),
});

export const AXIS_KEYS_EXPORT = AXIS_KEYS;
