import { eq } from "drizzle-orm";
import type { NextFunction, Request, Response } from "express";
import { getDb } from "../db/client";
import { sessions, users, type User } from "../db/schema";
import { ENV } from "./env";
import { generateToken, hashToken } from "./security";

export const SESSION_COOKIE = "mirah_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type SafeUser = Pick<User, "id" | "email" | "displayName" | "instagram" | "role" | "locale" | "createdAt">;
export function toSafeUser(u: User): SafeUser {
  return { id: u.id, email: u.email, displayName: u.displayName, instagram: u.instagram ?? null, role: u.role, locale: u.locale, createdAt: u.createdAt };
}

function parseCookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  const header = req.headers.cookie;
  if (!header) return out;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k) out[k] = decodeURIComponent(v.join("="));
  }
  return out;
}

export async function createSession(res: Response, userId: string) {
  const db = await getDb();
  const token = generateToken(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessions).values({ userId, tokenHash: hashToken(token), expiresAt });
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: ENV.isProduction,
    path: "/",
    maxAge: SESSION_TTL_MS,
  });
}

export async function destroySession(req: Request, res: Response) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (token) {
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}

export async function getSessionUser(req: Request): Promise<User | null> {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const db = await getDb();
  const rows = await db
    .select({ user: users, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.tokenHash, hashToken(token)));
  const match = rows.find((r) => r.expiresAt > new Date());
  if (!match) return null;
  const user = match.user;
  if (user.status !== "active") return null;
  return user;
}

export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "يرجى تسجيل الدخول" } });
  (req as Request & { user: User }).user = user;
  next();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "يرجى تسجيل الدخول" } });
  if (user.role !== "admin") return res.status(403).json({ error: { code: "FORBIDDEN", message: "صلاحيات غير كافية" } });
  (req as Request & { user: User }).user = user;
  next();
}

export function currentUser(req: Request): User {
  return (req as Request & { user: User }).user;
}

/** CSRF defence for cookie-authenticated mutations: same-origin + custom header required from our client. */
export function csrfGuard(req: Request, res: Response, next: NextFunction) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  if (req.headers["x-mirah-client"] !== "1") {
    return res.status(403).json({ error: { code: "CSRF", message: "طلب غير صالح" } });
  }
  const origin = req.headers.origin;
  if (origin) {
    try {
      const url = new URL(origin);
      const hostHeader = req.headers["x-forwarded-host"] ?? req.headers.host;
      const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
      if (url.host !== host && !(url.hostname === "localhost" && host?.startsWith("localhost"))) {
        return res.status(403).json({ error: { code: "CSRF", message: "طلب غير صالح" } });
      }
    } catch {
      return res.status(403).json({ error: { code: "CSRF", message: "طلب غير صالح" } });
    }
  }
  next();
}
