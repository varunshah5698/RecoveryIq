import { db } from "@/lib/db";
import { assertSameOrigin, fail, getApiUser, requestMeta } from "@/lib/api";
import { assertPermission, caseScope } from "@/lib/rbac";
import { recordAudit } from "@/lib/audit";
import { formatDate, toCsv } from "@/lib/utils";
import { OPEN_CASE_STATUSES } from "@/lib/constants";
import type { Prisma } from "@prisma/client";

export async function GET(request: Request) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    assertPermission(user, "cases.export");
    const params = new URL(request.url).searchParams;
    const meta = await requestMeta();

    const where: Prisma.OverdueCaseWhereInput = { ...caseScope(user) };
    const status = params.get("status");
    if (status === "OPEN") where.status = { in: OPEN_CASE_STATUSES };
    else if (status && status !== "ALL") where.status = status;
    const risk = params.get("risk");
    if (risk && risk !== "ALL") where.riskCategory = risk;
    const channel = params.get("channel");
    if (channel && channel !== "ALL") where.channel = channel;
    const q = params.get("q")?.trim();
    if (q) {
      where.OR = [
        { caseCode: { contains: q } },
        { borrower: { name: { contains: q } } },
        { loanAccount: { accountNumberMasked: { contains: q } } },
      ];
    }

    const rows = await db.overdueCase.findMany({
      where,
      include: {
        borrower: { select: { name: true, city: true, state: true, phoneMasked: true } },
        assignedAgent: { select: { name: true } },
        branch: { select: { name: true, region: true } },
        loanAccount: { select: { dpd: true, accountNumberMasked: true, product: true } },
      },
      orderBy: { riskScore: "desc" },
      take: 5000,
    });

    const csv = toCsv(
      rows.map((row) => ({
        "Case ID": row.caseCode,
        Borrower: row.borrower.name,
        "Account (masked)": row.loanAccount.accountNumberMasked,
        Phone: row.borrower.phoneMasked,
        City: row.borrower.city,
        State: row.borrower.state,
        Branch: row.branch.name,
        Product: row.loanAccount.product,
        Outstanding: Math.round(row.currentOutstanding),
        Overdue: Math.round(row.overdueAmount),
        DPD: row.loanAccount.dpd,
        "Risk score": Math.round(row.riskScore),
        "Risk category": row.riskCategory,
        Channel: row.channel,
        Agent: row.assignedAgent?.name ?? "Unassigned",
        Status: row.status,
        Opened: formatDate(row.openedAt),
        "Last activity": formatDate(row.lastActivityAt),
      }))
    );

    await recordAudit({
      actor: user,
      action: "EXPORT_GENERATED",
      entityType: "OverdueCase",
      entityId: "case-export",
      next: { rows: rows.length, filters: Object.fromEntries(params.entries()) },
      source: "WEB_APP",
      ip: meta.ip,
    });

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="recoveriq-cases-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return fail(error);
  }
}
