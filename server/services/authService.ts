import { and, eq, gt, isNull } from "drizzle-orm";
import type { Db } from "../db/client";
import { passwordResetTokens, sessions, users } from "../db/schema";
import { err } from "../_core/errors";
import { generateToken, hashPassword, hashToken, verifyPassword } from "../_core/security";
import { sendPasswordResetEmail } from "./mailer";

export async function registerUser(
  db: Db,
  input: { email: string; password: string; displayName: string; locale: string },
) {
  const email = input.email.trim().toLowerCase();
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (existing) throw err.conflict("EMAIL_TAKEN", "هذا البريد مسجل مسبقاً");
  const passwordHash = await hashPassword(input.password);
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash, displayName: input.displayName.trim(), locale: input.locale })
    .returning();
  return user;
}

export async function loginUser(db: Db, emailRaw: string, password: string) {
  const email = emailRaw.trim().toLowerCase();
  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (!user) throw err.invalidCredentials();
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) throw err.invalidCredentials();
  if (user.status !== "active") throw err.forbidden();
  await db.update(users).set({ lastLoginAt: new Date(), updatedAt: new Date() }).where(eq(users.id, user.id));
  return user;
}

export async function requestPasswordReset(db: Db, emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  const [user] = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.email, email));
  // Always behave identically to avoid account enumeration; only send if user exists.
  if (!user) return;
  const token = generateToken(32);
  await db.insert(passwordResetTokens).values({
    userId: user.id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });
  await sendPasswordResetEmail(user.email, token).catch((e) => {
    console.error("[mailer] failed to send reset email", e);
  });
}

export async function resetPassword(db: Db, token: string, newPassword: string) {
  const [row] = await db
    .select()
    .from(passwordResetTokens)
    .where(and(eq(passwordResetTokens.tokenHash, hashToken(token)), isNull(passwordResetTokens.usedAt), gt(passwordResetTokens.expiresAt, new Date())));
  if (!row) throw err.badRequest("INVALID_TOKEN", "رابط الاستعادة غير صالح أو منتهٍ");
  const passwordHash = await hashPassword(newPassword);
  await db.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, row.id));
  await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, row.userId));
  await db.delete(sessions).where(eq(sessions.userId, row.userId));
}

export async function changePassword(db: Db, userId: string, currentPassword: string, newPassword: string, keepTokenHash?: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) throw err.notFound();
  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) throw err.badRequest("WRONG_PASSWORD", "كلمة المرور الحالية غير صحيحة");
  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId));
  if (keepTokenHash) {
    // Invalidate every other session, keep the current one.
    const all = await db.select({ tokenHash: sessions.tokenHash }).from(sessions).where(eq(sessions.userId, userId));
    for (const s of all) {
      if (s.tokenHash !== keepTokenHash) {
        await db.delete(sessions).where(eq(sessions.tokenHash, s.tokenHash));
      }
    }
  } else {
    await db.delete(sessions).where(eq(sessions.userId, userId));
  }
}
