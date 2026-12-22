import { eq } from "drizzle-orm";
import type { Db } from "../db/client";
import { creditGrants, payments } from "../db/schema";
import { err } from "../_core/errors";
import { normalizePaymentReference } from "../_core/security";
import { audit } from "./auditService";
import { getSettings } from "./settingsService";

export async function createPayment(db: Db, userId: string, reference: string) {
  const settings = await getSettings(db);
  const normalized = normalizePaymentReference(reference);
  const [dup] = await db.select({ id: payments.id }).from(payments).where(eq(payments.referenceNormalized, normalized));
  if (dup) throw err.conflict("DUPLICATE_REFERENCE", "سبق استخدام مرجع عملية الدفع هذا. تأكد من المرجع أو تواصل مع الدعم");
  const [payment] = await db
    .insert(payments)
    .values({
      userId,
      amount: settings.premiumPriceSyp,
      currency: "SYP",
      grantSnapshot: settings.premiumGrantSurveys,
      reference: reference.trim(),
      referenceNormalized: normalized,
      status: "pending",
    })
    .returning();
  return payment;
}

/**
 * Approves a payment atomically: status change + credit grant + audit.
 * Credits are granted ONLY here, after manual confirmation that funds arrived.
 */
export async function approvePayment(db: Db, adminId: string, paymentId: string) {
  const [payment] = await db.select().from(payments).where(eq(payments.id, paymentId));
  if (!payment) throw err.notFound();
  if (payment.status !== "pending") throw err.conflict("ALREADY_REVIEWED", "تمت مراجعة هذا الطلب مسبقاً");
  if (!payment.userId) throw err.badRequest("NO_USER", "طلب الدفع غير مرتبط بمستخدم");

  await db
    .update(payments)
    .set({ status: "approved", reviewedBy: adminId, reviewedAt: new Date(), updatedAt: new Date() })
    .where(eq(payments.id, paymentId));

  await db.insert(creditGrants).values({
    userId: payment.userId,
    paymentId: payment.id,
    surveysGranted: payment.grantSnapshot,
    source: "payment",
  });

  await audit(db, adminId, "payment.approved", "payment", payment.id, {
    amount: payment.amount,
    grant: payment.grantSnapshot,
    reference: payment.reference,
  });
  return { success: true };
}

export async function rejectPayment(db: Db, adminId: string, paymentId: string, note: string) {
  const [payment] = await db.select().from(payments).where(eq(payments.id, paymentId));
  if (!payment) throw err.notFound();
  if (payment.status !== "pending") throw err.conflict("ALREADY_REVIEWED", "تمت مراجعة هذا الطلب مسبقاً");
  await db
    .update(payments)
    .set({ status: "rejected", adminNote: note.trim().slice(0, 500), reviewedBy: adminId, reviewedAt: new Date(), updatedAt: new Date() })
    .where(eq(payments.id, paymentId));
  await audit(db, adminId, "payment.rejected", "payment", payment.id, { note: note.trim().slice(0, 500) });
  return { success: true };
}

export async function grantManualCredits(db: Db, adminId: string, userId: string, surveysGranted: number) {
  await db.insert(creditGrants).values({ userId, paymentId: null, surveysGranted, source: "manual" });
  await audit(db, adminId, "credits.granted_manual", "user", userId, { surveysGranted });
}
