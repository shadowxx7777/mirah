import "dotenv/config";
import { createApp } from "./app";
import { ENV } from "./_core/env";
import { getDb } from "./db/client";

async function main() {
  await getDb(); // connect + apply migrations at boot
  const app = createApp();
  app.listen(ENV.port, () => {
    console.log(`[mirah] server listening on http://localhost:${ENV.port} (${ENV.isProduction ? "production" : "development"})`);
  });
}

main().catch((e) => {
  console.error("[mirah] failed to start", e);
  process.exit(1);
});
