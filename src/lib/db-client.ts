import { PrismaClient } from "@prisma/client";

const log: ("warn" | "error")[] = process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"];

export function createPrismaClient() {
  return new PrismaClient({ log });
}
