import { z } from "zod";
import { convexClient, authBridgeKey, api } from "@/lib/convex";
import { hashPassword } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { assertSameOrigin, fail, ok, parseBody, rateLimit, requestMeta } from "@/lib/api";
import { recordAudit } from "@/lib/audit";
import { sha256 } from "@/lib/masking";

const schema = z.object({
  token: z.string().min(10),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .regex(/[A-Za-z]/, "Include at least one letter.")
    .regex(/[0-9]/, "Include at least one number."),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const body = await parseBody(request, schema);
    const meta = await requestMeta();
    const limit = rateLimit(`reset:${meta.ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) throw new ApiError(429, "Too many attempts. Please wait.", "RATE_LIMITED");

    const passwordHash = await hashPassword(body.password);
    const resetUser = await convexClient().mutation(api.auth.consumeResetToken, {
      key: authBridgeKey(),
      tokenHash: sha256(body.token),
      passwordHash,
    });
    if (!resetUser) {
      throw new ApiError(400, "This reset link is invalid or has expired.", "INVALID_TOKEN");
    }

    await recordAudit({
      actor: { id: resetUser.userId, role: resetUser.role },
      action: "PASSWORD_RESET_REQUESTED",
      entityType: "User",
      entityId: resetUser.userId,
      source: "WEB_APP",
      ip: meta.ip,
      next: { event: "PASSWORD_RESET_COMPLETED" },
    });

    return ok({ reset: true });
  } catch (error) {
    return fail(error);
  }
}
