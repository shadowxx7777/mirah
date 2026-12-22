import nodemailer from "nodemailer";
import { ENV } from "../_core/env";

/**
 * Password-reset delivery.
 * - If SMTP_* env vars are configured, sends a real email.
 * - Otherwise, in non-production only, prints the link to the server console (development aid).
 * - In production without SMTP it logs an error (must configure SMTP before launch).
 */
export async function sendPasswordResetEmail(email: string, token: string): Promise<void> {
  const link = `${ENV.appUrl}/reset-password?token=${encodeURIComponent(token)}`;
  const host = process.env.SMTP_HOST;
  if (!host) {
    if (!ENV.isProduction) {
      console.log(`[mailer:dev] Password reset link for ${email}: ${link}`);
    } else {
      console.error("[mailer] SMTP_HOST is not configured — cannot send password reset email in production");
    }
    return;
  }
  const transport = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: Number(process.env.SMTP_PORT ?? 587) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
  });
  await transport.sendMail({
    from: process.env.SMTP_FROM ?? "MIRAH <no-reply@example.com>",
    to: email,
    subject: "MIRAH — Password reset / استعادة كلمة المرور",
    text: `Use this link to reset your password (valid 1 hour):\n${link}\n\nإذا لم تطلب ذلك، تجاهل هذه الرسالة.`,
  });
}
