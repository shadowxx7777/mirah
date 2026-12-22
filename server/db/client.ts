import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { PgDatabase } from "drizzle-orm/pg-core";
import * as schema from "./schema";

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
    const pool = new pg.Pool({ connectionString: databaseUrl });
    const db = drizzle(pool, { schema }) as unknown as Db;
    await migrate(db as never, { migrationsFolder: migrations });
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
