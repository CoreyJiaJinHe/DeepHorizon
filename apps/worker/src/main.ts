import "dotenv/config";

import postgres from "postgres";

const log = console;

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const sql = postgres(databaseUrl);

async function heartbeat() {
  // Keeps the worker alive while proving DB connectivity during bootstrap.
  await sql`select 1`;
  log.info("[worker] heartbeat ok");
}

setInterval(() => {
  void heartbeat().catch((error) => {
    log.error("[worker] heartbeat failed", error);
  });
}, 60_000);

void heartbeat();
