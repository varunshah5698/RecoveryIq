import { assertSameOrigin, fail, getApiUser, ok } from "@/lib/api";
import { recalculateRisk, getCaseForUser } from "@/lib/case-service";
import { assertPermission } from "@/lib/rbac";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    assertPermission(user, "risk.recalculate");
    const { id } = await params;
    await getCaseForUser(id, user);
    const result = await recalculateRisk(id, user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
