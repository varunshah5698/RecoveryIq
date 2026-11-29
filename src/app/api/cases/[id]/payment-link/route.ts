import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody } from "@/lib/api";
import { createPaymentLink } from "@/lib/payments-service";

const schema = z.object({
  amount: z.number().positive(),
  channel: z.enum(["LINK", "SMS", "WHATSAPP", "EMAIL", "FIELD"]).default("LINK"),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const body = await parseBody(request, schema);
    const result = await createPaymentLink({ caseId: id, amount: body.amount, channel: body.channel ?? "LINK" }, user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
