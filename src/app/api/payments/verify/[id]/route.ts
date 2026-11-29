import { db } from "@/lib/db";
import { assertSameOrigin, fail, getApiUser, ok, requestMeta } from "@/lib/api";
import { assertPermission, canAccessCase } from "@/lib/rbac";
import { verifyTransaction } from "@/lib/payments-service";
import { NotFoundError } from "@/lib/errors";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    assertPermission(user, "payments.verify");
    const { id } = await params;
    const txn = await db.paymentTransaction.findUnique({
      where: { id },
      include: { case: { include: { branch: true } } },
    });
    if (!txn) throw new NotFoundError("Transaction not found.");
    const allowed = canAccessCase(user, {
      assignedAgentId: txn.case.assignedAgentId,
      branchId: txn.case.branchId,
      branchRegion: txn.case.branch.region,
    });
    if (!allowed) throw new NotFoundError("Transaction not found.");
    const meta = await requestMeta();
    const receipt = await verifyTransaction(id, { actor: user, source: "WEB_APP" });
    void meta;
    return ok({ receipt });
  } catch (error) {
    return fail(error);
  }
}
