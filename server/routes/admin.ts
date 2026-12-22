import { count, desc, eq, ilike, or } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { settingsSchema } from "@shared/schemas";
import { getDb } from "../db/client";
import {
  adminAuditLog,
  contentFlags,
  payments,
  responses,
  surveys,
  users,
} from "../db/schema";
import { currentUser, requireAdmin, toSafeUser } from "../_core/auth";
import { err } from "../_core/errors";
import { audit } from "../services/auditService";
import { approvePayment, grantManualCredits, rejectPayment } from "../services/paymentService";
import { getSettings, setSettings } from "../services/settingsService";
import { asyncHandler, parseBody } from "./helpers";

export const adminRouter = Router();
adminRouter.use(requireAdmin);

adminRouter.get("/stats", asyncHandler(async (_req, res) => {
  const db = await getDb();
  const [u] = await db.select({ c: count() }).from(users);
  const [s] = await db.select({ c: count() }).from(surveys);
  const [r] = await db.select({ c: count() }).from(responses);
  const [pAll] = await db.select({ c: count() }).from(payments);
  const [pPending] = await db.select({ c: count() }).from(payments).where(eq(payments.status, "pending"));
  const [pApproved] = await db.select({ c: count() }).from(payments).where(eq(payments.status, "approved"));
  const [pRejected] = await db.select({ c: count() }).from(payments).where(eq(payments.status, "rejected"));
  const [flags] = await db.select({ c: count() }).from(contentFlags).where(eq(contentFlags.status, "open"));
  res.json({
    users: Number(u.c), surveys: Number(s.c), responses: Number(r.c),
    payments: { total: Number(pAll.c), pending: Number(pPending.c), approved: Number(pApproved.c), rejected: Number(pRejected.c) },
    openFlags: Number(flags.c),
    settings: await getSettings(db),
  });
}));

adminRouter.get("/users", asyncHandler(async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const db = await getDb();
  const rows = q.length > 0
    ? await db.select().from(users).where(or(ilike(users.email, `%${q}%`), ilike(users.displayName, `%${q}%`))).orderBy(desc(users.createdAt)).limit(100)
    : await db.select().from(users).orderBy(desc(users.createdAt)).limit(100);
  res.json({ users: rows.map((u) => ({ ...toSafeUser(u), status: u.status })) });
}));

adminRouter.patch("/users/:id", asyncHandler(async (req, res) => {
  const input = parseBody(
    z.object({ status: z.enum(["active", "disabled"]).optional(), role: z.enum(["user", "admin"]).optional() }),
    req.body,
  );
  const db = await getDb();
  const admin = currentUser(req);
  const [target] = await db.select().from(users).where(eq(users.id, req.params.id));
  if (!target) throw err.notFound();
  if (input.role && target.role === "admin" && input.role !== "admin") {
    const [admins] = await db.select({ c: count() }).from(users).where(eq(users.role, "admin"));
    if (Number(admins.c) <= 1) throw err.conflict("LAST_ADMIN", "لا يمكن إزالة آخر مدير");
  }
  if (target.id === admin.id && input.status === "disabled") throw err.badRequest("SELF_DISABLE", "لا يمكنك تعطيل حسابك أثناء تسجيلك كمدير");
  const [updated] = await db.update(users).set({ ...input, updatedAt: new Date() }).where(eq(users.id, target.id)).returning();
  await audit(db, admin.id, "user.updated", "user", target.id, { ...input });
  res.json({ user: { ...toSafeUser(updated), status: updated.status } });
}));

adminRouter.delete("/users/:id", asyncHandler(async (req, res) => {
  const db = await getDb();
  const admin = currentUser(req);
  if (req.params.id === admin.id) throw err.badRequest("SELF_DELETE", "لا يمكنك حذف حسابك من لوحة الإدارة");
  const [target] = await db.select().from(users).where(eq(users.id, req.params.id));
  if (!target) throw err.notFound();
  await audit(db, admin.id, "user.deleted", "user", target.id, { email: target.email });
  await db.delete(users).where(eq(users.id, target.id));
  res.json({ success: true });
}));

adminRouter.post("/users/:id/grant", asyncHandler(async (req, res) => {
  const input = parseBody(z.object({ surveys: z.number().int().min(1).max(10000) }), req.body);
  const db = await getDb();
  const [target] = await db.select({ id: users.id }).from(users).where(eq(users.id, req.params.id));
  if (!target) throw err.notFound();
  await grantManualCredits(db, currentUser(req).id, target.id, input.surveys);
  res.json({ success: true });
}));

adminRouter.get("/settings", asyncHandler(async (_req, res) => {
  const db = await getDb();
  res.json(await getSettings(db));
}));

adminRouter.put("/settings", asyncHandler(async (req, res) => {
  const input = parseBody(settingsSchema, req.body);
  const db = await getDb();
  const updated = await setSettings(db, input);
  await audit(db, currentUser(req).id, "settings.updated", "settings", "", { keys: Object.keys(input) });
  res.json(updated);
}));

adminRouter.get("/payments", asyncHandler(async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "";
  const db = await getDb();
  const rows = status === "pending" || status === "approved" || status === "rejected"
    ? await db.select().from(payments).where(eq(payments.status, status)).orderBy(desc(payments.createdAt)).limit(200)
    : await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(200);
  // Attach buyer email for review convenience (admin only).
  const out = [];
  for (const p of rows) {
    let buyerEmail = "";
    if (p.userId) {
      const [u] = await db.select({ email: users.email, displayName: users.displayName }).from(users).where(eq(users.id, p.userId));
      buyerEmail = u?.email ?? "";
    }
    out.push({ ...p, buyerEmail });
  }
  res.json({ payments: out });
}));

adminRouter.post("/payments/:id/approve", asyncHandler(async (req, res) => {
  const db = await getDb();
  res.json(await approvePayment(db, currentUser(req).id, req.params.id));
}));

adminRouter.post("/payments/:id/reject", asyncHandler(async (req, res) => {
  const input = parseBody(z.object({ note: z.string().trim().max(500).optional().default("") }), req.body ?? {});
  const db = await getDb();
  res.json(await rejectPayment(db, currentUser(req).id, req.params.id, input.note));
}));

adminRouter.get("/moderation", asyncHandler(async (_req, res) => {
  const db = await getDb();
  const held = await db.select().from(responses).where(eq(responses.commentStatus, "held")).orderBy(desc(responses.createdAt)).limit(100);
  const flags = await db.select().from(contentFlags).where(eq(contentFlags.status, "open")).orderBy(desc(contentFlags.createdAt)).limit(100);
  const heldOut = [];
  for (const h of held) {
    const [s] = await db.select({ title: surveys.title, ownerId: surveys.ownerId }).from(surveys).where(eq(surveys.id, h.surveyId));
    heldOut.push({ responseId: h.id, comment: h.comment, surveyTitle: s?.title ?? "" });
  }
  res.json({ heldComments: heldOut, openFlags: flags });
}));

adminRouter.post("/responses/:id/comment", asyncHandler(async (req, res) => {
  const input = parseBody(z.object({ action: z.enum(["approve", "remove"]) }), req.body);
  const db = await getDb();
  const [resp] = await db.select().from(responses).where(eq(responses.id, req.params.id));
  if (!resp) throw err.notFound();
  await db.update(responses).set({ commentStatus: input.action === "approve" ? "clean" : "removed" }).where(eq(responses.id, resp.id));
  await db.update(contentFlags).set({ status: "resolved", reviewedBy: currentUser(req).id, resolvedAt: new Date() }).where(eq(contentFlags.responseId, resp.id));
  await audit(db, currentUser(req).id, `comment.${input.action}`, "response", resp.id, {});
  res.json({ success: true });
}));

adminRouter.get("/audit", asyncHandler(async (_req, res) => {
  const db = await getDb();
  const rows = await db.select().from(adminAuditLog).orderBy(desc(adminAuditLog.createdAt)).limit(200);
  res.json({ entries: rows });
}));
