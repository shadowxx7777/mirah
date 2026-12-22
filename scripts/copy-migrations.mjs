import { cpSync, existsSync } from "node:fs";
import path from "node:path";

const src = path.resolve("server/db/migrations");
const dest = path.resolve("dist/migrations");
if (existsSync(src)) {
  cpSync(src, dest, { recursive: true });
  console.log("[build] migrations copied to dist/migrations");
} else {
  console.warn("[build] no migrations folder found — run pnpm db:generate first");
}
