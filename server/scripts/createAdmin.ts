import "dotenv/config";
import { eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { users } from "../db/schema";
import { hashPassword } from "../_core/security";

/**
 * Bootstrap the first admin. No default credentials exist in code.
 * Usage:
 *   $env:ADMIN_EMAIL="you@example.com"; $env:ADMIN_PASSWORD="StrongPass123"; $env:ADMIN_NAME="Admin"
 *   pnpm admin:create
 * If the email already exists, the account is promoted to admin (password unchanged).
 */
const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "";
const name = (process.env.ADMIN_NAME ?? "MIRAH Admin").trim();

if (!email || password.length < 8) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 chars) in the environment first.");
  process.exit(1);
}

const db = await getDb();
const [existing] = await db.select().from(users).where(eq(users.email, email));
if (existing) {
  await db.update(users).set({ role: "admin", status: "active" }).where(eq(users.id, existing.id));
  console.log(`[admin] existing user promoted to admin: ${email}`);
} else {
  await db.insert(users).values({ email, passwordHash: await hashPassword(password), displayName: name, role: "admin", status: "active" });
  console.log(`[admin] created admin: ${email}`);
}
process.exit(0);
