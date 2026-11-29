import { z } from "zod";
import { db } from "@/lib/db";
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

    const record = await db.passwordResetToken.findUnique({
      where: { tokenHash: sha256(body.token) },
      include: { user: true },
    });
    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new ApiError(400, "This reset link is invalid or has expired.", "INVALID_TOKEN");
    }

    const passwordHash = await hashPassword(body.password);
    await db.$transaction([
      db.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      db.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    ]);

    await recordAudit({
      actor: { id: record.userId, role: record.user.role },
      action: "PASSWORD_RESET_REQUESTED",
      entityType: "User",
      entityId: record.userId,
      source: "WEB_APP",
      ip: meta.ip,
      next: { event: "PASSWORD_RESET_COMPLETED" },
    });

    return ok({ reset: true });
  } catch (error) {
    return fail(error);
  }
}
