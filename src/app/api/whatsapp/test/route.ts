import { ApiError } from "@/lib/errors";
import { assertSameOrigin, fail, getApiUser, ok, rateLimit, requestMeta } from "@/lib/api";
import { api, authBridgeKey, convexClient } from "@/lib/convex";

/**
 * Administrator-only WhatsApp smoke test.
 * The recipient and template are read from the Convex deployment env; the
 * caller cannot target an arbitrary phone number.
 */
export async function POST() {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    if (user.role !== "EXECUTIVE") {
      throw new ApiError(403, "Only an executive administrator can send a WhatsApp test.", "FORBIDDEN");
    }

    const meta = await requestMeta();
    const limit = rateLimit(`whatsapp-test:${user.id}:${meta.ip}`, 3, 10 * 60 * 1000);
    if (!limit.allowed) {
      throw new ApiError(429, "Too many WhatsApp tests. Try again in a few minutes.", "RATE_LIMITED");
    }

    const result = await convexClient()
      .action(api.whatsapp.sendTestTemplate, { key: authBridgeKey() })
      .catch((error) => {
        throw new ApiError(
          502,
          error instanceof Error ? error.message : "The WhatsApp test could not be sent.",
          "WHATSAPP_TEST_FAILED"
        );
      });

    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
