import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody } from "@/lib/api";
import { refundPayment } from "@/lib/payments-service";

const schema = z.object({ reason: z.string().min(3).max(500) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const body = await parseBody(request, schema);
    const result = await refundPayment({ transactionId: id, reason: body.reason }, user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
