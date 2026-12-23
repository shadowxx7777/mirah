export interface SafeUser {
  id: string;
  email: string;
  displayName: string;
  role: "user" | "admin";
  locale: string;
  createdAt: string;
}

export interface StoredQuestion {
  id: string;
  type: "rating" | "text" | "choice" | "yesno";
  ar: string;
  en: string;
  required: boolean;
  options?: { id: string; ar: string; en: string }[];
}

export interface Survey {
  id: string;
  token: string;
  title: string;
  status: "active" | "closed";
  kind: string;
  questions: StoredQuestion[];
  selfRatings: Record<string, number>;
  responseCount: number;
  createdAt: string;
}

export interface QuestionResult {
  id: string;
  type: string;
  ar: string;
  en: string;
  required: boolean;
  options?: { id: string; ar: string; en: string }[];
  avg: number | null;
  count: number;
  counts: Record<string, number>;
  texts: string[];
}

export interface SurveyResultsData {
  surveyId: string;
  title: string;
  kind: string;
  responseCount: number;
  minRespondents: number;
  belowThreshold: boolean;
  questions: QuestionResult[];
  namedResponses: {
    id: string;
    name: string;
    comment: string | null;
    answers: Record<string, number | string | boolean>;
    createdAt: string;
  }[];
  anonymousAnswers: {
    comment: string | null;
    answers: Record<string, number | string | boolean>;
  }[];
}

export interface Quota {
  used: number;
  freeLimit: number;
  freeWindowDays: number;
  windowStart: string;
  windowEnd: string;
  freeUsedInWindow: number;
  freeRemainingInWindow: number;
  granted: number;
  paidUsed: number;
  paidBalance: number;
  allowance: number;
  remaining: number;
}

export interface AxisComparison {
  axis: string;
  self: number;
  others: number;
  gap: number;
  category: "blind-spot" | "hidden-strength" | "common-ground" | "slight-gap";
}

export interface NamedResponse {
  id: string;
  name: string;
  comment: string | null;
  scores: Record<string, number>;
  createdAt: string;
}

export interface AnonymousResponse {
  comment: string | null;
  scores: Record<string, number>;
}

export interface ReportData {
  surveyId: string;
  title: string;
  responseCount: number;
  minRespondents: number;
  belowThreshold: boolean;
  comparisons: AxisComparison[];
  insights: { kind: string; axis?: string; value?: number }[];
  comments: { id: string; text: string }[];
  namedResponses: NamedResponse[];
  anonymousResponses: AnonymousResponse[];
}

export interface PerSurveySummary {
  id: string;
  title: string;
  status: string;
  kind: string;
  responseCount: number;
  namedCount: number;
  othersAvg: number | null;
}

export interface OverallSummary {
  totalSurveys: number;
  activeSurveys: number;
  totalResponses: number;
  namedCount: number;
  anonymousCount: number;
  minRespondents: number;
  belowThreshold: boolean;
  comparisons: AxisComparison[];
  insights: { kind: string; axis?: string; value?: number }[];
  perSurvey: PerSurveySummary[];
}

export interface PaymentRow {
  id: string;
  amount: number;
  grantSnapshot: number;
  reference: string;
  status: "pending" | "approved" | "rejected";
  adminNote: string;
  createdAt: string;
  buyerEmail?: string;
  userId?: string | null;
}

export interface PublicSettings {
  freeSurveyLimit: number;
  freeWindowDays: number;
  premiumPriceSyp: number;
  premiumGrantSurveys: number;
  shamcashInstructions: string;
  shamcashAccountCode: string;
  supportEmail: string;
}

export interface AppSettings extends PublicSettings {
  minRespondents: number;
}

export class ApiClientError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "x-mirah-client": "1",
      ...(init.headers ?? {}),
    },
    ...init,
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    const errObj = (json as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiClientError(errObj?.code ?? "generic", errObj?.message ?? "Request failed");
  }
  return json as T;
}

export const api = {
  me: () => request<{ user: SafeUser | null }>("/api/auth/me"),
  register: (body: { email: string; password: string; displayName: string; locale: string }) =>
    request<{ user: SafeUser }>("/api/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    request<{ user: SafeUser }>("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),
  logout: () => request("/api/auth/logout", { method: "POST", body: "{}" }),
  forgot: (email: string) => request("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  reset: (token: string, password: string) =>
    request("/api/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request("/api/auth/change-password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) }),

  quota: () => request<Quota>("/api/surveys/quota"),
  overallSummary: () => request<OverallSummary>("/api/surveys/summary"),
  createSurvey: (body: {
    title: string;
    kind?: string;
    selfRatings?: Record<string, number>;
    questions?: { text: string; type: string; options?: string[]; required?: boolean }[];
  }) => request<Survey>("/api/surveys", { method: "POST", body: JSON.stringify(body) }),
  surveyResults: (id: string) => request<SurveyResultsData>(`/api/surveys/${id}/results`),
  listSurveys: () => request<{ surveys: Survey[] }>("/api/surveys"),
  getSurvey: (id: string) => request<Survey>(`/api/surveys/${id}`),
  updateSelfRatings: (id: string, selfRatings: Record<string, number>) =>
    request<Survey>(`/api/surveys/${id}/self-ratings`, { method: "PATCH", body: JSON.stringify({ selfRatings }) }),
  setSurveyStatus: (id: string, status: "active" | "closed") =>
    request<Survey>(`/api/surveys/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
  regenerateToken: (id: string) => request<Survey>(`/api/surveys/${id}/regenerate-token`, { method: "POST", body: "{}" }),
  deleteSurvey: (id: string) => request(`/api/surveys/${id}`, { method: "DELETE" }),
  report: (id: string) => request<ReportData>(`/api/surveys/${id}/report`),
  flagComment: (responseId: string, reason = "") =>
    request(`/api/surveys/comments/${responseId}/flag`, { method: "POST", body: JSON.stringify({ reason }) }),

  publicSurvey: (token: string) =>
    request<{ title: string; ownerFirstName: string; status: string; kind: string; questions: StoredQuestion[] }>(`/api/public/surveys/${token}`),
  submitResponse: (token: string, body: {
    scores?: Record<string, number>;
    answers?: Record<string, number | string | boolean>;
    comment: string;
    respondentToken: string;
    website: string;
    revealName?: boolean;
    raterName?: string;
  }) => request(`/api/public/surveys/${token}/responses`, { method: "POST", body: JSON.stringify(body) }),

  publicSettings: () => request<PublicSettings>("/api/billing/public-settings"),
  createPayment: (reference: string) =>
    request<{ payment: PaymentRow }>("/api/billing/payments", { method: "POST", body: JSON.stringify({ reference }) }),
  myPayments: () => request<{ payments: PaymentRow[] }>("/api/billing/payments/mine"),

  updateProfile: (body: { displayName?: string; locale?: "ar" | "en" }) =>
    request<{ user: SafeUser }>("/api/profile", { method: "PATCH", body: JSON.stringify(body) }),
  exportData: () => request<unknown>("/api/profile/export"),
  deleteAccount: (password: string) =>
    request("/api/account/delete", { method: "POST", body: JSON.stringify({ password }) }),

  adminStats: () => request<any>("/api/admin/stats"),
  adminUsers: (q = "") => request<{ users: (SafeUser & { status: string })[] }>(`/api/admin/users?q=${encodeURIComponent(q)}`),
  adminUpdateUser: (id: string, body: { status?: string; role?: string }) =>
    request(`/api/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  adminDeleteUser: (id: string) => request(`/api/admin/users/${id}`, { method: "DELETE" }),
  adminGrant: (id: string, surveys: number) =>
    request(`/api/admin/users/${id}/grant`, { method: "POST", body: JSON.stringify({ surveys }) }),
  adminPayments: (status = "") => request<{ payments: PaymentRow[] }>(`/api/admin/payments?status=${status}`),
  adminApprovePayment: (id: string) => request(`/api/admin/payments/${id}/approve`, { method: "POST", body: "{}" }),
  adminRejectPayment: (id: string, note: string) =>
    request(`/api/admin/payments/${id}/reject`, { method: "POST", body: JSON.stringify({ note }) }),
  adminSettings: () => request<AppSettings>("/api/admin/settings"),
  adminUpdateSettings: (body: AppSettings) =>
    request<AppSettings>("/api/admin/settings", { method: "PUT", body: JSON.stringify(body) }),
  adminModeration: () =>
    request<{ heldComments: { responseId: string; comment: string; surveyTitle: string }[]; openFlags: any[] }>("/api/admin/moderation"),
  adminCommentAction: (responseId: string, action: "approve" | "remove") =>
    request(`/api/admin/responses/${responseId}/comment`, { method: "POST", body: JSON.stringify({ action }) }),
  adminAudit: () => request<{ entries: any[] }>("/api/admin/audit"),
};

export function errorText(t: { errors: Record<string, string> }, e: unknown): string {
  if (e instanceof ApiClientError) {
    return t.errors[e.code] ?? e.message ?? t.errors.generic;
  }
  return t.errors.generic;
}
