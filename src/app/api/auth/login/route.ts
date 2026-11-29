import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { verifyPassword, createSessionToken } from "@/lib/auth";
import { SESSION_COOKIE, REMEMBER_DAYS, SESSION_HOURS } from "@/lib/session";
import { ApiError } from "@/lib/errors";
import { assertSameOrigin, fail, parseBody, rateLimit, requestMeta } from "@/lib/api";
import { recordAudit } from "@/lib/audit";

const schema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
  remember: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const body = await parseBody(request, schema);
    const meta = await requestMeta();
    const key = `login:${meta.ip}:${body.email.toLowerCase()}`;
    const limit = rateLimit(key, 8, 10 * 60 * 1000);
    if (!limit.allowed) {
      throw new ApiError(429, "Too many sign-in attempts. Please wait a few minutes and try again.", "RATE_LIMITED");
    }

    const user = await db.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!user || !user.active) {
      throw new ApiError(401, "Email or password is incorrect.", "INVALID_CREDENTIALS");
    }

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) {
      await recordAudit({
        actor: { id: user.id, role: user.role },
        action: "LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        source: "WEB_APP",
        ip: meta.ip,
        correlationId: meta.correlationId,
      }).catch(() => null);
      throw new ApiError(401, "Email or password is incorrect.", "INVALID_CREDENTIALS");
    }

    const [agent, borrower] = await Promise.all([
      db.agent.findUnique({ where: { userId: user.id }, select: { id: true } }),
      db.borrower.findUnique({ where: { id: user.borrowerId ?? "__none__" }, select: { id: true } }),
    ]);
    const token = await createSessionToken(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        branchId: user.branchId,
        agentId: agent?.id ?? null,
        borrowerId: borrower?.id ?? null,
      },
      body.remember
    );

    await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await recordAudit({
      actor: { id: user.id, role: user.role },
      action: "LOGIN_SUCCESS",
      entityType: "User",
      entityId: user.id,
      source: "WEB_APP",
      ip: meta.ip,
      correlationId: meta.correlationId,
    });

    const response = NextResponse.json({
      ok: true,
      data: {
        role: user.role,
        name: user.name,
        redirect:
          user.role === "BORROWER" ? "/borrower" : user.role === "AGENT" ? "/agent" : "/dashboard",
      },
    });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: body.remember ? REMEMBER_DAYS * 24 * 60 * 60 : SESSION_HOURS * 60 * 60,
    });
    return response;
  } catch (error) {
    return fail(error);
  }
}
