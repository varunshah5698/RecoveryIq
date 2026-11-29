import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";

const log: ("warn" | "error")[] = process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"];

/**
 * Local development and Docker use the SQLite file from DATABASE_URL.
 * Serverless hosts (Vercel) have an ephemeral filesystem, so they must use a
 * hosted libSQL database (Turso). Set TURSO_DATABASE_URL + TURSO_AUTH_TOKEN.
 */
export function createPrismaClient() {
  const url = process.env.TURSO_DATABASE_URL;

  if (url) {
    const adapter = new PrismaLibSQL({ url, authToken: process.env.TURSO_AUTH_TOKEN });
    return new PrismaClient({ adapter, log });
  }

  if (process.env.VERCEL) {
    throw new Error(
      "TURSO_DATABASE_URL is not set. Vercel's filesystem is ephemeral, so RecoverIQ needs a hosted libSQL database. See docs/VERCEL.md."
    );
  }

  return new PrismaClient({ log });
}
