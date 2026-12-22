import "dotenv/config";
import { getDb } from "../db/client";

await getDb();
console.log("[migrate] done");
process.exit(0);
