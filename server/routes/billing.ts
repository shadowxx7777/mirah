import { desc, eq } from "drizzle-orm";
import { Router } from "express";
import { createPaymentSchema } from "@shared/schemas";
import { getDb } from "../db/client";
import { payments } from "../db/schema";
import { currentUser, requireUser } from "../_core/auth";
import { createPayment } from "../services/paymentService";
import { getPublicSettings } from "../services/settingsService";
import { asyncHandler, parseBody } from "./helpers";

export const billingRouter = Router();

billingRouter.get("/public-settings", asyncHandler(async (_req, res) => {
  const db = await getDb();
  res.json(await getPublicSettings(db));
}));

billingRouter.post("/payments", requireUser, asyncHandler(async (req, res) => {
  const input = parseBody(createPaymentSchema, req.body);
  const db = await getDb();
  const payment = await createPayment(db, currentUser(req).id, input.reference);
  res.status(201).json({ payment });
}));

billingRouter.get("/payments/mine", requireUser, asyncHandler(async (req, res) => {
  const db = await getDb();
  const rows = await db
    .select()
    .from(payments)
    .where(eq(payments.userId, currentUser(req).id))
    .orderBy(desc(payments.createdAt));
  res.json({ payments: rows });
}));
