import { z } from "zod";
import { convexClient, authBridgeKey, api } from "@/lib/convex";
import { assertSameOrigin, fail, ok, parseBody, rateLimit, requestMeta } from "@/lib/api";
import { recordAudit } from "@/lib/audit";
import { randomToken, sha256 } from "@/lib/masking";

const schema = z.object({ email: z.string().email("Enter a valid email address.") });

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const { email } = await parseBody(request, schema);
    const meta = await requestMeta();
    const limit = rateLimit(`forgot:${meta.ip}`, 5, 15 * 60 * 1000);
    if (!limit.allowed) return ok({ sent: true });

    const token = randomToken(32);
    const resetUser = await convexClient().mutation(api.auth.createResetToken, {
      key: authBridgeKey(),
      email: email.toLowerCase(),
      tokenHash: sha256(token),
      expiresAt: Date.now() + 30 * 60 * 1000,
    });
    if (!resetUser) {
      return ok({ sent: true, message: "If an account exists, a reset link has been generated." });
    }

    await recordAudit({
      actor: { id: resetUser.userId, role: resetUser.role },
      action: "PASSWORD_RESET_REQUESTED",
      entityType: "User",
      entityId: resetUser.userId,
      source: "WEB_APP",
      ip: meta.ip,
    });

    const resetPath = `/reset-password?token=${token}`;
    return ok({
      sent: true,
      message: "If an account exists, a reset link has been generated.",
      ...(process.env.NODE_ENV !== "production"
        ? {
            demoResetUrl: resetPath,
            demoNote:
              "Demo mode: the reset link is returned here because no email provider is connected. In production this is delivered by email.",
          }
        : {}),
    });
  } catch (error) {
    return fail(error);
  }
}
