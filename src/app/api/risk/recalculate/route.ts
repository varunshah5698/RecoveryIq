import { db } from "@/lib/db";
import { assertSameOrigin, fail, getApiUser, ok } from "@/lib/api";
import { assertPermission, caseScope } from "@/lib/rbac";
import { OPEN_CASE_STATUSES } from "@/lib/constants";
import { recalculateRisk } from "@/lib/case-service";

export async function POST() {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    assertPermission(user, "risk.recalculate");
    const cases = await db.overdueCase.findMany({
      where: { ...caseScope(user), status: { in: OPEN_CASE_STATUSES } },
      select: { id: true },
      orderBy: { riskScore: "desc" },
      take: 25,
    });
    let updated = 0;
    for (const record of cases) {
      await recalculateRisk(record.id, user);
      updated += 1;
    }
    return ok({ updated, scope: "top 25 open cases by risk" });
  } catch (error) {
    return fail(error);
  }
}
