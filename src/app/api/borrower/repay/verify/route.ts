import { z } from "zod";
import { assertSameOrigin, fail, ok, parseBody, requireApiPermission } from "@/lib/api";
import { confirmRepayment } from "@/lib/loan-service";

const schema = z.object({
  orderId: z.string().min(4),
  paymentId: z.string().min(4),
  signature: z.string().min(16),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const user = await requireApiPermission("borrower.repay");
    const body = await parseBody(request, schema);
    const result = await confirmRepayment(body, user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
