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

export const createSurveySchema = z.object({
  title: z.string().trim().max(120).optional().default(""),
  selfRatings: scoresSchema,
});

export const updateSelfRatingsSchema = z.object({ selfRatings: scoresSchema });

export const submitResponseSchema = z.object({
  scores: scoresSchema,
  comment: z.string().trim().max(500).optional().default(""),
  respondentToken: z.string().min(8).max(200),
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
  minRespondents: z.number().int().min(1).max(1000),
  premiumPriceSyp: z.number().int().min(0).max(100_000_000),
  premiumGrantSurveys: z.number().int().min(0).max(10000),
  shamcashInstructions: z.string().max(2000),
  supportEmail: z.string().trim().max(320).optional().default(""),
});

export const AXIS_KEYS_EXPORT = AXIS_KEYS;
