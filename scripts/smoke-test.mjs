// Smoke test against a running MIRAH server: BASE_URL=http://localhost:3100 node scripts/smoke-test.mjs
const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const suffix = Math.random().toString(36).slice(2, 10);
const email = `smoke-${suffix}@test.dev`;
const AXES = ["confidence", "thinking", "kindness", "communication", "credibility", "responsibility", "cooperation", "leadership", "listening", "presence"];
const scores = (v) => Object.fromEntries(AXES.map((k) => [k, v]));

let cookie = "";
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`  ok — ${msg}`);
}

async function req(path, { method = "GET", body, useCookie = true } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", "x-mirah-client": "1", ...(useCookie && cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  const sc = res.headers.get("set-cookie");
  if (sc) cookie = sc.split(";")[0];
  return { status: res.status, json };
}

console.log(`[smoke] base=${BASE} user=${email}`);
const reg = await req("/api/auth/register", { method: "POST", useCookie: false, body: { email, password: "Password123", displayName: "Smoke User", locale: "en" } });
assert(reg.status === 201, "register 201");

const created = await req("/api/surveys", { method: "POST", body: { title: "Smoke", selfRatings: scores(4) } });
assert(created.status === 201, "create survey 201");
const token = created.json.token;

const below = await req(`/api/surveys/${created.json.id}/report`);
assert(below.json.belowThreshold === true, "report hidden below threshold");

for (let i = 0; i < 5; i++) {
  const r = await req(`/api/public/surveys/${token}/responses`, {
    method: "POST", useCookie: false,
    body: { scores: scores(5), comment: i === 0 ? "Great person" : "", respondentToken: `smoke-resp-${suffix}-${i}`, website: "" },
  });
  assert(r.status === 201, `response ${i + 1} accepted`);
}

const report = await req(`/api/surveys/${created.json.id}/report`);
assert(report.json.belowThreshold === false, "report visible at threshold");
assert(report.json.comparisons.length === 10, "10 axis comparisons");
assert(report.json.comments.some((c) => c.text === "Great person"), "clean comment visible");

const pay = await req("/api/billing/payments", { method: "POST", body: { reference: `SMOKE-${suffix.toUpperCase()}` } });
assert(pay.status === 201 && pay.json.payment.status === "pending", "payment pending created");

const quota = await req("/api/surveys/quota");
assert(quota.json.used === 1 && quota.json.freeRemainingInWindow === 9 && quota.json.remaining === 9, "free window 1/10 used, 9 remaining");

console.log("[smoke] ALL CHECKS PASSED");
