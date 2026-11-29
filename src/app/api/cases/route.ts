import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { fail, getApiUser, ok } from "@/lib/api";
import { caseScope } from "@/lib/rbac";
import { OPEN_CASE_STATUSES } from "@/lib/constants";

const querySchema = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  risk: z.string().optional(),
  channel: z.string().optional(),
  agent: z.string().optional(),
  branch: z.string().optional(),
  bucket: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(20),
  sort: z.enum(["risk", "outstanding", "recent", "dpd"]).default("recent"),
});

export async function GET(request: Request) {
  try {
    const user = await getApiUser();
    const params = Object.fromEntries(new URL(request.url).searchParams.entries());
    const parsed = querySchema.parse(params);
    const scope = caseScope(user);

    const where: Prisma.OverdueCaseWhereInput = { ...scope };
    if (parsed.status === "OPEN") where.status = { in: OPEN_CASE_STATUSES };
    else if (parsed.status && parsed.status !== "ALL") where.status = parsed.status;
    if (parsed.risk && parsed.risk !== "ALL") where.riskCategory = parsed.risk;
    if (parsed.channel && parsed.channel !== "ALL") where.channel = parsed.channel;
    if (parsed.agent && parsed.agent !== "ALL") where.assignedAgentId = parsed.agent === "UNASSIGNED" ? null : parsed.agent;
    if (parsed.branch && parsed.branch !== "ALL") where.branchId = parsed.branch;
    if (parsed.bucket && parsed.bucket !== "ALL") {
      const ranges: Record<string, [number, number]> = {
        "1-30": [1, 30],
        "31-60": [31, 60],
        "61-90": [61, 90],
        "91-180": [91, 180],
        "180+": [181, 100000],
      };
      const range = ranges[parsed.bucket];
      if (range) where.loanAccount = { dpd: { gte: range[0], lte: range[1] } };
    }
    if (parsed.q?.trim()) {
      const q = parsed.q.trim();
      where.OR = [
        { caseCode: { contains: q } },
        { borrower: { name: { contains: q } } },
        { borrower: { phoneMasked: { contains: q } } },
        { loanAccount: { accountNumberMasked: { contains: q } } },
      ];
    }

    const orderBy: Prisma.OverdueCaseOrderByWithRelationInput =
      parsed.sort === "risk"
        ? { riskScore: "desc" }
        : parsed.sort === "outstanding"
          ? { currentOutstanding: "desc" }
          : parsed.sort === "dpd"
            ? { loanAccount: { dpd: "desc" } }
            : { lastActivityAt: "desc" };

    const [rows, total] = await Promise.all([
      db.overdueCase.findMany({
        where,
        include: {
          borrower: { select: { name: true, city: true, state: true, phoneMasked: true } },
          assignedAgent: { select: { id: true, name: true } },
          branch: { select: { name: true, region: true } },
          loanAccount: { select: { dpd: true, accountNumberMasked: true, product: true, emiAmount: true } },
        },
        orderBy,
        skip: (parsed.page - 1) * parsed.pageSize,
        take: parsed.pageSize,
      }),
      db.overdueCase.count({ where }),
    ]);

    return ok({
      rows,
      total,
      page: parsed.page,
      pageSize: parsed.pageSize,
      totalPages: Math.max(1, Math.ceil(total / parsed.pageSize)),
    });
  } catch (error) {
    return fail(error);
  }
}
