import { assertSameOrigin, fail, ok } from "@/lib/api";
import { confirmSandboxPayment } from "@/lib/payments-service";

export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    await assertSameOrigin();
    const { token } = await params;
    const result = await confirmSandboxPayment(token);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
