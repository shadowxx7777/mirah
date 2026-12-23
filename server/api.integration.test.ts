process.env.PGLITE_IN_MEMORY = "1";
process.env.NODE_ENV = "test";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AXIS_KEYS } from "@shared/axes";
import { createApp } from "./app";
import { getDb } from "./db/client";
import { users } from "./db/schema";
import { hashPassword } from "./_core/security";

let base = "";
let server: ReturnType<typeof createApp> extends never ? never : import("node:http").Server;

function allScores(v: number) {
  return Object.fromEntries(AXIS_KEYS.map((k) => [k, v]));
}

async function req(path: string, opts: { method?: string; body?: unknown; cookie?: string } = {}) {
  const res = await fetch(`${base}${path}`, {
    method: opts.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      "x-mirah-client": "1",
      ...(opts.cookie ? { Cookie: opts.cookie } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* ignore */ }
  const setCookie = res.headers.get("set-cookie") ?? "";
  const cookie = setCookie.split(";")[0];
  return { status: res.status, json, cookie };
}

let cookieA = "";
let cookieB = "";
let cookieAdmin = "";
let surveyToken = "";
let surveyIdA = "";
let bSurveyId = "";
let bSurveyToken = "";
let paymentId = "";

beforeAll(async () => {
  const db = await getDb();
  // Seed an admin directly (bootstrap script path is exercised separately in docs).
  await db.insert(users).values({
    email: "admin@mirah.test",
    passwordHash: await hashPassword("AdminPass123"),
    displayName: "Admin",
    role: "admin",
    status: "active",
  });
  const app = createApp();
  server = app.listen(0);
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("no port");
  base = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  server?.close();
});

describe("MIRAH end-to-end API", () => {
  it("registers, logs in and creates a survey within free quota", async () => {
    const reg = await req("/api/auth/register", {
      method: "POST",
      body: { email: "a@test.dev", password: "Password123", displayName: "أحمد", locale: "ar" },
    });
    expect(reg.status).toBe(201);
    cookieA = reg.cookie;
    expect(cookieA).toContain("mirah_session=");

    const created = await req("/api/surveys", {
      method: "POST",
      cookie: cookieA,
      body: { title: "تقييمي", selfRatings: allScores(4) },
    });
    expect(created.status).toBe(201);
    surveyIdA = created.json.id;
    surveyToken = created.json.token;
    expect(surveyToken.length).toBeGreaterThanOrEqual(20);
  });

  it("public page shows owner first name only; respondents submit anonymously", async () => {
    const pub = await req(`/api/public/surveys/${surveyToken}`);
    expect(pub.status).toBe(200);
    expect(pub.json.ownerFirstName).toBe("أحمد");

    for (let i = 0; i < 5; i++) {
      const r = await req(`/api/public/surveys/${surveyToken}/responses`, {
        method: "POST",
        body: {
          scores: allScores(5),
          comment: i === 0 ? "شخص رائع ومتعاون" : "",
          respondentToken: `respondent-token-${i}-abcdef`,
          website: "",
        },
      });
      expect(r.status).toBe(201);
    }
  });

  it("blocks duplicate respondent token", async () => {
    const dup = await req(`/api/public/surveys/${surveyToken}/responses`, {
      method: "POST",
      body: { scores: allScores(3), comment: "", respondentToken: "respondent-token-0-abcdef", website: "" },
    });
    expect(dup.status).toBe(409);
    expect(dup.json.error.code).toBe("ALREADY_SUBMITTED");
  });

  it("held profanity comments never reach the owner report", async () => {
    const r = await req(`/api/public/surveys/${surveyToken}/responses`, {
      method: "POST",
      body: { scores: allScores(2), comment: "هذا تعليق غبي لا يجب أن يصل", respondentToken: "respondent-token-profanity", website: "" },
    });
    expect(r.status).toBe(201);
    const report = await req(`/api/surveys/${surveyIdA}/report`, { cookie: cookieA });
    expect(report.status).toBe(200);
    expect(report.json.belowThreshold).toBe(false);
    expect(report.json.comparisons).toHaveLength(10);
    const texts = (report.json.comments as { text: string }[]).map((c) => c.text);
    expect(texts).toContain("شخص رائع ومتعاون");
    expect(texts.join(" ")).not.toContain("غبي");
    // Anonymous raters: individual ratings visible WITHOUT name/id/date after threshold.
    const anon = report.json.anonymousResponses as Record<string, unknown>[];
    expect(anon.length).toBe(6); // 5 clean + 1 held-comment response (scores still counted)
    for (const a of anon) {
      expect(Object.keys(a).sort()).toEqual(["comment", "scores"]);
      expect((a.scores as Record<string, number>).confidence).toBeGreaterThanOrEqual(2);
    }
    // No respondent-identifying fields in report payload:
    const raw = JSON.stringify(report.json);
    expect(raw).not.toContain("respondentHash");
    expect(raw).not.toContain("ipHash");
  });

  it("enforces free quota: 10 free surveys per 15-day window, server-side", async () => {
    const q0 = await req("/api/surveys/quota", { cookie: cookieA });
    expect(q0.json.freeLimit).toBe(10);
    expect(q0.json.freeWindowDays).toBe(15);
    expect(q0.json.freeUsedInWindow).toBe(1);
    expect(q0.json.freeRemainingInWindow).toBe(9);
    expect(new Date(q0.json.windowEnd).getTime()).toBeGreaterThan(Date.now());
    for (let i = 0; i < 9; i++) {
      const c = await req("/api/surveys", { method: "POST", cookie: cookieA, body: { title: "", selfRatings: allScores(3) } });
      expect(c.status).toBe(201);
    }
    const over = await req("/api/surveys", { method: "POST", cookie: cookieA, body: { title: "", selfRatings: allScores(3) } });
    expect(over.status).toBe(409);
    expect(over.json.error.code).toBe("QUOTA_EXCEEDED");
  });

  it("second user cannot read owner A's report (IDOR guard)", async () => {
    const regB = await req("/api/auth/register", {
      method: "POST",
      body: { email: "b@test.dev", password: "Password123", displayName: "Sara", locale: "en" },
    });
    expect(regB.status).toBe(201);
    cookieB = regB.cookie;
    const stolen = await req(`/api/surveys/${surveyIdA}/report`, { cookie: cookieB });
    expect(stolen.status).toBe(404);
  });

  it("below-threshold survey reveals no scores; raising admin minimum hides report again", async () => {
    const c = await req("/api/surveys", { method: "POST", cookie: cookieB, body: { title: "B", selfRatings: allScores(3) } });
    expect(c.status).toBe(201);
    bSurveyId = c.json.id;
    bSurveyToken = c.json.token;
    const below = await req(`/api/surveys/${bSurveyId}/report`, { cookie: cookieB });
    expect(below.json.belowThreshold).toBe(true);
    expect(below.json.comparisons).toHaveLength(0);

    for (let i = 0; i < 5; i++) {
      await req(`/api/public/surveys/${bSurveyToken}/responses`, {
        method: "POST",
        body: { scores: allScores(4), comment: "", respondentToken: `b-respondent-${i}-xyz`, website: "" },
      });
    }
    const visible = await req(`/api/surveys/${bSurveyId}/report`, { cookie: cookieB });
    expect(visible.json.belowThreshold).toBe(false);

    const loginAdmin = await req("/api/auth/login", { method: "POST", body: { email: "admin@mirah.test", password: "AdminPass123" } });
    expect(loginAdmin.status).toBe(200);
    cookieAdmin = loginAdmin.cookie;
    const settings = await req("/api/admin/settings", { cookie: cookieAdmin });
    const put = await req("/api/admin/settings", {
      method: "PUT",
      cookie: cookieAdmin,
      body: { ...settings.json, minRespondents: 6 },
    });
    expect(put.status).toBe(200);
    const hidden = await req(`/api/surveys/${bSurveyId}/report`, { cookie: cookieB });
    expect(hidden.json.belowThreshold).toBe(true);
    expect(hidden.json.comparisons).toHaveLength(0);
  });

  it("ShamCash: duplicate reference rejected, non-admin cannot approve, approval grants credits", async () => {
    const pay = await req("/api/billing/payments", { method: "POST", cookie: cookieA, body: { reference: "SHAM-REF-998877" } });
    expect(pay.status).toBe(201);
    expect(pay.json.payment.status).toBe("pending");
    expect(pay.json.payment.amount).toBe(100);
    paymentId = pay.json.payment.id;

    const dup = await req("/api/billing/payments", { method: "POST", cookie: cookieB, body: { reference: "sham-ref-998877" } });
    expect(dup.status).toBe(409);

    const unauthApprove = await req(`/api/admin/payments/${paymentId}/approve`, { method: "POST", cookie: cookieB, body: {} });
    expect(unauthApprove.status).toBe(403);

    const before = await req("/api/surveys/quota", { cookie: cookieA });
    expect(before.json.granted).toBe(0);

    const approve = await req(`/api/admin/payments/${paymentId}/approve`, { method: "POST", cookie: cookieAdmin, body: {} });
    expect(approve.status).toBe(200);

    const after = await req("/api/surveys/quota", { cookie: cookieA });
    expect(after.json.granted).toBe(10);
    expect(after.json.paidBalance).toBe(10);
    expect(after.json.freeRemainingInWindow).toBe(0);
    expect(after.json.remaining).toBe(10);
    // Paid-funded survey creation now works and consumes paid balance, not free window.
    const paidSurvey = await req("/api/surveys", { method: "POST", cookie: cookieA, body: { title: "paid", selfRatings: allScores(3) } });
    expect(paidSurvey.status).toBe(201);
    const afterPaid = await req("/api/surveys/quota", { cookie: cookieA });
    expect(afterPaid.json.paidBalance).toBe(9);
    expect(afterPaid.json.paidUsed).toBe(1);

    const again = await req(`/api/admin/payments/${paymentId}/approve`, { method: "POST", cookie: cookieAdmin, body: {} });
    expect(again.status).toBe(409);
  });

  it("rater opt-in name: shown to owner in namedResponses; anonymous name attempts are dropped", async () => {
    // Fresh user C with a brand-new survey (below threshold overall).
    const regC = await req("/api/auth/register", {
      method: "POST",
      body: { email: "c@test.dev", password: "Password123", displayName: "Omar", locale: "en" },
    });
    expect(regC.status).toBe(201);
    const cookieC = regC.cookie;
    const created = await req("/api/surveys", { method: "POST", cookie: cookieC, body: { title: "C", selfRatings: allScores(3) } });
    expect(created.status).toBe(201);
    const cSurveyId = created.json.id;
    const cToken = created.json.token;

    // Named (opt-in) response:
    const named = await req(`/api/public/surveys/${cToken}/responses`, {
      method: "POST",
      body: { scores: allScores(5), comment: "Great!", respondentToken: "c-named-respondent", website: "", revealName: true, raterName: "ليلى" },
    });
    expect(named.status).toBe(201);

    // Anonymous response that (misleadingly) includes a name but revealName=false:
    const anon = await req(`/api/public/surveys/${cToken}/responses`, {
      method: "POST",
      body: { scores: allScores(2), comment: "", respondentToken: "c-anon-respondent", website: "", revealName: false, raterName: "ShouldNotAppear" },
    });
    expect(anon.status).toBe(201);

    const report = await req(`/api/surveys/${cSurveyId}/report`, { cookie: cookieC });
    expect(report.status).toBe(200);
    expect(report.json.belowThreshold).toBe(true); // aggregates still hidden (2 < 5)
    expect(report.json.comparisons).toHaveLength(0);
    expect(report.json.namedResponses).toHaveLength(1);
    expect(report.json.namedResponses[0].name).toBe("ليلى");
    expect(report.json.namedResponses[0].scores.confidence).toBe(5);
    expect(report.json.namedResponses[0].comment).toBe("Great!");
    expect(JSON.stringify(report.json)).not.toContain("ShouldNotAppear");
    // Below threshold: anonymous individual ratings are NOT exposed yet.
    expect(report.json.anonymousResponses).toHaveLength(0);
  });

  it("rejects unauthenticated access to private endpoints", async () => {
    const r = await req("/api/surveys");
    expect(r.status).toBe(401);
    const adminStats = await req("/api/admin/stats");
    expect(adminStats.status).toBe(401);
  });
});
