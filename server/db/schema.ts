import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  primaryKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);
export const userStatusEnum = pgEnum("user_status", ["active", "disabled"]);
export const surveyStatusEnum = pgEnum("survey_status", ["active", "closed"]);
export const commentStatusEnum = pgEnum("comment_status", ["clean", "held", "removed"]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "approved", "rejected"]);
export const flagStatusEnum = pgEnum("flag_status", ["open", "resolved"]);

const createdAt = timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  instagram: text("instagram"),
  role: userRoleEnum("role").default("user").notNull(),
  status: userStatusEnum("status").default("active").notNull(),
  locale: text("locale").default("ar").notNull(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt,
  updatedAt,
});

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt,
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ userIdx: index("sessions_user_idx").on(t.userId) }),
);

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt,
});

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(), // JSON-encoded
  updatedAt,
});

export const surveys = pgTable(
  "surveys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    title: text("title").default("").notNull(),
    selfRatings: jsonb("self_ratings").default({}).notNull(),
    // Survey template kind: personality (MIRAH axes) | general (25Q) | skills | custom
    kind: text("kind").default("personality").notNull(),
    // StoredQuestion[] for non-personality kinds (empty for personality).
    questions: jsonb("questions").default([]).notNull(),
    // How this survey was funded: consumes a free-window slot or a paid credit.
    quotaSource: text("quota_source").default("free").notNull(),
    status: surveyStatusEnum("status").default("active").notNull(),
    createdAt,
    updatedAt,
  },
  (t) => ({ ownerIdx: index("surveys_owner_idx").on(t.ownerId) }),
);

export const responses = pgTable(
  "responses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    surveyId: uuid("survey_id")
      .notNull()
      .references(() => surveys.id, { onDelete: "cascade" }),
    comment: text("comment").default("").notNull(),
    commentStatus: commentStatusEnum("comment_status").default("clean").notNull(),
    // Optional identity disclosure BY THE RATER'S OWN CHOICE. Null unless they opt in.
    raterName: text("rater_name"),
    isNamed: boolean("is_named").default(false).notNull(),
    // Hashed deduplication token + hashed IP — never raw identifiers.
    respondentHash: text("respondent_hash"),
    ipHash: text("ip_hash"),
    createdAt,
  },
  (t) => ({
    surveyIdx: index("responses_survey_idx").on(t.surveyId),
    dedupIdx: uniqueIndex("responses_survey_respondent_unique")
      .on(t.surveyId, t.respondentHash)
      .where(sql`${t.respondentHash} IS NOT NULL`),
  }),
);

export const responseScores = pgTable(
  "response_scores",
  {
    responseId: uuid("response_id")
      .notNull()
      .references(() => responses.id, { onDelete: "cascade" }),
    axis: text("axis").notNull(),
    score: smallint("score").notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.responseId, t.axis] }),
    scoreCheck: check("response_scores_score_range", sql`${t.score} >= 1 AND ${t.score} <= 5`),
    axisIdx: index("response_scores_axis_idx").on(t.axis),
  }),
);

export const responseAnswers = pgTable(
  "response_answers",
  {
    responseId: uuid("response_id")
      .notNull()
      .references(() => responses.id, { onDelete: "cascade" }),
    questionId: text("question_id").notNull(),
    // rating: number 1-5 · choice: option id · yesno: boolean · text: string
    value: jsonb("value").notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.responseId, t.questionId] }),
    questionIdx: index("response_answers_question_idx").on(t.questionId),
  }),
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    amount: integer("amount").notNull(),
    currency: text("currency").default("SYP").notNull(),
    grantSnapshot: integer("grant_snapshot").notNull(),
    reference: text("reference").notNull(),
    referenceNormalized: text("reference_normalized").notNull().unique(),
    status: paymentStatusEnum("status").default("pending").notNull(),
    adminNote: text("admin_note").default("").notNull(),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt,
    updatedAt,
  },
  (t) => ({ userIdx: index("payments_user_idx").on(t.userId), statusIdx: index("payments_status_idx").on(t.status) }),
);

export const creditGrants = pgTable(
  "credit_grants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    paymentId: uuid("payment_id")
      .unique()
      .references(() => payments.id, { onDelete: "set null" }),
    surveysGranted: integer("surveys_granted").notNull(),
    source: text("source").default("payment").notNull(),
    createdAt,
  },
  (t) => ({ userIdx: index("credit_grants_user_idx").on(t.userId) }),
);

export const contentFlags = pgTable(
  "content_flags",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    responseId: uuid("response_id")
      .notNull()
      .references(() => responses.id, { onDelete: "cascade" }),
    reason: text("reason").default("").notNull(),
    status: flagStatusEnum("status").default("open").notNull(),
    reviewedBy: uuid("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt,
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => ({ statusIdx: index("content_flags_status_idx").on(t.status) }),
);

export const adminAuditLog = pgTable(
  "admin_audit_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    adminId: uuid("admin_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type").default("").notNull(),
    targetId: text("target_id").default("").notNull(),
    details: jsonb("details").default({}).notNull(),
    createdAt,
  },
  (t) => ({ adminIdx: index("admin_audit_admin_idx").on(t.adminId) }),
);

export type User = typeof users.$inferSelect;
export type Survey = typeof surveys.$inferSelect;
export type ResponseRow = typeof responses.$inferSelect;
export type Payment = typeof payments.$inferSelect;
