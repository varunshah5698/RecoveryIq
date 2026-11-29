import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

afterAll(async () => {
  await db.$disconnect();
});

describe("database integrity", () => {
  it("creates at most one case per loan account", async () => {
    const duplicates = await db.overdueCase.groupBy({
      by: ["loanAccountId"],
      _count: { _all: true },
      having: { loanAccountId: { _count: { gt: 1 } } },
    });
    expect(duplicates).toHaveLength(0);
  });

  it("keeps case codes unique", async () => {
    const duplicates = await db.overdueCase.groupBy({
      by: ["caseCode"],
      _count: { _all: true },
      having: { caseCode: { _count: { gt: 1 } } },
    });
    expect(duplicates).toHaveLength(0);
  });

  it("keeps account identity hashes unique", async () => {
    const duplicates = await db.loanAccount.groupBy({
      by: ["accountNumberHash"],
      _count: { _all: true },
      having: { accountNumberHash: { _count: { gt: 1 } } },
    });
    expect(duplicates).toHaveLength(0);
  });

  it("issues a receipt for every verified transaction", async () => {
    const verified = await db.paymentTransaction.findMany({
      where: { status: "VERIFIED" },
      select: { id: true, receipt: { select: { id: true } } },
    });
    expect(verified.length).toBeGreaterThan(0);
    expect(verified.every((txn) => txn.receipt)).toBe(true);
  });

  it("never stores a negative case balance", async () => {
    const negative = await db.overdueCase.count({ where: { currentOutstanding: { lt: 0 } } });
    expect(negative).toBe(0);
  });

  it("protects audit events against modification", async () => {
    const event = await db.auditEvent.findFirst({ select: { id: true } });
    expect(event).not.toBeNull();
    await expect(
      db.auditEvent.update({ where: { id: event!.id }, data: { action: "TAMPERED" } })
    ).rejects.toThrow();
  });
});
