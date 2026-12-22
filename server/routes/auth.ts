import { Router } from "express";
import { z } from "zod";
import { loginSchema, passwordSchema, registerSchema } from "@shared/schemas";
import { getDb } from "../db/client";
import { createSession, currentUser, destroySession, getSessionUser, requireUser, toSafeUser } from "../_core/auth";
import { ApiError } from "../_core/errors";
import { authRateLimiter, forgotRateLimiter } from "../_core/security";
import * as authService from "../services/authService";
import { asyncHandler, clientIp, parseBody } from "./helpers";
import { hashToken } from "../_core/security";

export const authRouter = Router();

authRouter.post("/register", asyncHandler(async (req, res) => {
  if (!authRateLimiter.check(`register:${clientIp(req)}`)) throw new ApiError(429, "RATE_LIMITED", "محاولات كثيرة، حاول لاحقاً");
  const input = parseBody(registerSchema, req.body);
  const db = await getDb();
  const user = await authService.registerUser(db, input);
  await createSession(res, user.id);
  res.status(201).json({ user: toSafeUser(user) });
}));

authRouter.post("/login", asyncHandler(async (req, res) => {
  const input = parseBody(loginSchema, req.body);
  const key = `login:${clientIp(req)}:${input.email}`;
  if (!authRateLimiter.check(key)) throw new ApiError(429, "RATE_LIMITED", "محاولات دخول كثيرة، حاول بعد قليل");
  const db = await getDb();
  const user = await authService.loginUser(db, input.email, input.password);
  authRateLimiter.reset(key);
  await createSession(res, user.id);
  res.json({ user: toSafeUser(user) });
}));

authRouter.post("/logout", asyncHandler(async (req, res) => {
  await destroySession(req, res);
  res.json({ success: true });
}));

authRouter.get("/me", asyncHandler(async (req, res) => {
  const user = await getSessionUser(req);
  res.json({ user: user ? toSafeUser(user) : null });
}));

authRouter.post("/forgot-password", asyncHandler(async (req, res) => {
  const { email } = parseBody(z.object({ email: z.string().email().max(320) }), req.body);
  if (!forgotRateLimiter.check(`forgot:${clientIp(req)}`)) throw new ApiError(429, "RATE_LIMITED", "محاولات كثيرة، حاول لاحقاً");
  const db = await getDb();
  await authService.requestPasswordReset(db, email);
  // Generic response regardless of account existence.
  res.json({ success: true, message: "إذا كان البريد مسجلاً، ستصلك رسالة استعادة" });
}));

authRouter.post("/reset-password", asyncHandler(async (req, res) => {
  const input = parseBody(z.object({ token: z.string().min(10).max(500), password: passwordSchema }), req.body);
  const db = await getDb();
  await authService.resetPassword(db, input.token, input.password);
  res.json({ success: true });
}));

authRouter.post("/change-password", requireUser, asyncHandler(async (req, res) => {
  const input = parseBody(z.object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema }), req.body);
  const user = currentUser(req);
  const cookieToken = (req.headers.cookie ?? "").match(/mirah_session=([^;]+)/)?.[1] ?? "";
  const keepHash = cookieToken ? hashToken(decodeURIComponent(cookieToken)) : undefined;
  const db = await getDb();
  await authService.changePassword(db, user.id, input.currentPassword, input.newPassword, keepHash);
  res.json({ success: true });
}));
