import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody } from "@/lib/api";
import { resolveReconciliation } from "@/lib/payments-service";

const schema = z.object({ note: z.string().min(3).max(1000) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const body = await parseBody(request, schema);
    const result = await resolveReconciliation({ reconciliationId: id, note: body.note }, user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
