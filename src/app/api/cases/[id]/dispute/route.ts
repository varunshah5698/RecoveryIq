import { z } from "zod";
import { assertSameOrigin, fail, getApiUser, ok, parseBody, requestMeta } from "@/lib/api";
import { createDispute } from "@/lib/case-service";

const schema = z.object({
  category: z.enum(["CHARGES", "PAYMENT_NOT_CREDITED", "ACCOUNT_DETAILS", "SETTLEMENT_AMOUNT", "OTHER"]),
  description: z.string().min(5).max(2000),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    const { id } = await params;
    const body = await parseBody(request, schema);
    const meta = await requestMeta();
    const result = await createDispute({ caseId: id, ...body, ip: meta.ip }, user);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
