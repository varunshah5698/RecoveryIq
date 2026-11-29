/**
 * One-time Turso/libSQL setup for serverless hosts such as Vercel.
 *
 *   TURSO_DATABASE_URL="libsql://<db>-<org>.turso.io" \
 *   TURSO_AUTH_TOKEN="<token>" \
 *   pnpm turso:setup
 *
 * Reads the target from TURSO_DATABASE_URL (a local "file:" URL also works).
 * Prisma CLI commands cannot talk to Turso directly, so the schema SQL is
 * generated with `prisma migrate diff` and applied through the libSQL client.
 * The demo seed and audit triggers run through the same adapter.
 */
import "dotenv/config";
import { execFileSync } from "node:child_process";
import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL ?? "";
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!url) {
  console.error(
    "TURSO_DATABASE_URL is required. Example:\n" +
      '  TURSO_DATABASE_URL="libsql://recoveriq-<org>.turso.io" TURSO_AUTH_TOKEN="..." pnpm turso:setup'
  );
  process.exit(1);
}
if (url.startsWith("libsql://") && !authToken) {
  console.error("TURSO_AUTH_TOKEN is required for a libsql:// database.");
  process.exit(1);
}

const client = createClient({ url, authToken });

async function tableExists(name: string) {
  const result = await client.execute({
    sql: "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
    args: [name],
  });
  return result.rows.length > 0;
}

async function userCount() {
  if (!(await tableExists("users"))) return 0;
  const result = await client.execute("SELECT COUNT(*) AS count FROM users");
  return Number(result.rows[0]?.count ?? 0);
}

function run(command: string, args: string[]) {
  execFileSync(command, args, { stdio: "inherit", env: process.env });
}

async function main() {
  const label = url.startsWith("file:") ? url : new URL(url).host;
  console.log(`[turso] Target: ${label}`);

  if (!(await tableExists("users"))) {
    console.log("[turso] Applying Prisma schema…");
    const ddl = execFileSync(
      "pnpm",
      [
        "prisma",
        "migrate",
        "diff",
        "--from-empty",
        "--to-schema-datamodel",
        "prisma/schema.prisma",
        "--script",
      ],
      { encoding: "utf8" }
    );
    await client.executeMultiple(ddl);
    console.log("[turso] Schema applied.");
  } else {
    console.log("[turso] Schema already present — skipping DDL.");
  }

  const users = await userCount();
  if (users === 0) {
    console.log("[turso] Seeding demo data (this takes ~30s)…");
    run("pnpm", ["db:seed"]);
  } else {
    console.log(`[turso] ${users} users already exist — skipping seed.`);
  }

  console.log("[turso] Installing audit triggers…");
  run("pnpm", ["db:triggers"]);
  console.log("[turso] Done. Keep AUTH_SECRET and DATA_ENCRYPTION_KEY consistent with the deployment.");
}

main()
  .catch((error) => {
    console.error("[turso] Setup failed:", error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(() => client.close());
