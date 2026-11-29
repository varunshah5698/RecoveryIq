import { z } from "zod";
import { assertSameOrigin, fail, ok, parseBody, requireApiPermission } from "@/lib/api";
import { createRepaymentOrder } from "@/lib/loan-service";

const schema = z.object({
  applicationId: z.string().min(4),
  amount: z.number().positive().optional(),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const user = await requireApiPermission("borrower.repay");
    const body = await parseBody(request, schema);
    const order = await createRepaymentOrder(body, user);
    return ok(order);
  } catch (error) {
    return fail(error);
  }
}
