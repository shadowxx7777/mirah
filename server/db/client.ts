import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/**
 * One-time admin bootstrap for fresh deployments (e.g. Render):
 * if BOOTSTRAP_ADMIN_EMAIL/PASSWORD are set, ensure that account exists as admin.
 * Password is set ONLY at creation; later restarts never overwrite it.
 */
async function maybeBootstrapAdmin(db: Db) {
  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? "";
  if (!email || password.length < 8) return;
  const { hashPassword } = await import("../_core/security");
  const [existing] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (existing) {
    if (existing.role !== "admin") {
      await db.update(schema.users).set({ role: "admin", status: "active" }).where(eq(schema.users.id, existing.id));
      console.log(`[bootstrap] promoted existing user to admin: ${email}`);
    }
    return;
  }
  await db.insert(schema.users).values({
    email,
    passwordHash: await hashPassword(password),
    displayName: (process.env.BOOTSTRAP_ADMIN_NAME ?? "MIRAH Admin").trim() || "MIRAH Admin",
    role: "admin",
    status: "active",
  });
  console.log(`[bootstrap] created initial admin: ${email}`);
}

export type Db = PgDatabase<any, typeof schema>;

let _db: Db | null = null;
let _initPromise: Promise<Db> | null = null;

function migrationsFolder(): string {
  const here = path.dirname(fileURLToPath(import.meta.url)); // server/db (dev) or dist (prod bundle)
  const candidates = [
    path.join(here, "migrations"), // prod: dist/migrations
    path.join(here, "..", "db", "migrations"), // dev via tsx from server/db
    path.resolve(process.cwd(), "server", "db", "migrations"),
    path.resolve(process.cwd(), "dist", "migrations"),
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return candidates[2];
}

async function init(): Promise<Db> {
  const databaseUrl = process.env.DATABASE_URL;
  const migrations = migrationsFolder();

  if (databaseUrl && databaseUrl.startsWith("postgres")) {
    const { default: pg } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    // Supabase pooler connections need TLS without strict chain verification in node-pg.
    // Strip sslmode from the URI (it would override the ssl option below with verify-full).
    let cs = databaseUrl;
    let needsLenientSsl = /pooler\.supabase\.com/.test(databaseUrl);
    try {
      const u = new URL(cs);
      if (u.searchParams.get("sslmode") === "require") {
        needsLenientSsl = true;
        u.searchParams.delete("sslmode");
        cs = u.toString();
      }
    } catch { /* keep original connection string */ }
    const pool = new pg.Pool({
      connectionString: cs,
      ...(needsLenientSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
    const db = drizzle(pool, { schema }) as unknown as Db;
    await migrate(db as never, { migrationsFolder: migrations });
    await maybeBootstrapAdmin(db);
    console.log("[db] PostgreSQL connected, migrations applied");
    return db;
  }

  // Embedded PostgreSQL (PGlite) — zero-setup local development, file-backed.
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const inMemory = process.env.PGLITE_IN_MEMORY === "1";
  const dataDir = process.env.PGLITE_DATA_DIR ?? path.resolve(process.cwd(), "data", "pglite");
  if (!inMemory) fs.mkdirSync(dataDir, { recursive: true }); // PGlite's node fs adapter cannot create nested dirs
  const client = inMemory ? new PGlite() : new PGlite(dataDir);
  const db = drizzle(client, { schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: migrations });
  await maybeBootstrapAdmin(db);
  console.log(`[db] PGlite ${inMemory ? "(in-memory)" : `at ${dataDir}`}, migrations applied`);
  return db;
}

export function getDb(): Promise<Db> {
  if (_db) return Promise.resolve(_db);
  if (!_initPromise) {
    _initPromise = init().then((db) => {
      _db = db;
      return db;
    });
  }
  return _initPromise;
}
