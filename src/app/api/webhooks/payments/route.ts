import { fail, ok } from "@/lib/api";
import { processWebhook } from "@/lib/payments-service";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-riq-signature");
    const result = await processWebhook(rawBody, signature);
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
