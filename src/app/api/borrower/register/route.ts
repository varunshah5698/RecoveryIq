import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSessionToken, hashPassword } from "@/lib/auth";
import { SESSION_COOKIE, REMEMBER_DAYS } from "@/lib/session";
import { ApiError } from "@/lib/errors";
import { assertSameOrigin, fail, parseBody, rateLimit, requestMeta } from "@/lib/api";
import { recordAudit } from "@/lib/audit";
import { encryptSensitive, maskPhone } from "@/lib/masking";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters.").max(120),
  phone: z
    .string()
    .trim()
    .transform((value) => value.replace(/\D/g, "").slice(-10))
    .refine((value) => /^[6-9]\d{9}$/.test(value), "Enter a valid 10-digit Indian mobile number."),
  city: z.string().trim().min(2, "Enter your city.").max(60),
  state: z.string().trim().min(2, "Enter your state.").max(60),
  pincode: z.string().trim().refine((value) => /^\d{6}$/.test(value), "Enter a valid 6-digit pincode."),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin();
    const body = await parseBody(request, schema);
    const meta = await requestMeta();
    const email = body.email.toLowerCase();

    const limit = rateLimit(`borrower-register:${meta.ip}`, 6, 30 * 60 * 1000);
    if (!limit.allowed) {
      throw new ApiError(429, "Too many sign-up attempts. Please try again later.", "RATE_LIMITED");
    }

    const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      throw new ApiError(409, "An account already exists with this email. Sign in instead.", "EMAIL_IN_USE");
    }

    const passwordHash = await hashPassword(body.password);

    const user = await db.$transaction(async (tx) => {
      const borrower = await tx.borrower.create({
        data: {
          name: body.name,
          email,
          phoneMasked: maskPhone(body.phone),
          phoneEnc: encryptSensitive(body.phone),
          city: body.city,
          state: body.state,
          pincode: body.pincode,
        },
      });
      return tx.user.create({
        data: {
          name: body.name,
          email,
          passwordHash,
          role: "BORROWER",
          borrowerId: borrower.id,
          lastLoginAt: new Date(),
        },
      });
    });

    const token = await createSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      branchId: user.branchId,
      agentId: null,
      borrowerId: user.borrowerId,
    });

    await recordAudit({
      actor: { id: user.id, role: user.role },
      action: "LOGIN_SUCCESS",
      entityType: "User",
      entityId: user.id,
      next: { channel: "BORROWER_SELF_SIGNUP", city: body.city },
      source: "BORROWER_PORTAL",
      ip: meta.ip,
      correlationId: meta.correlationId,
    });

    const response = NextResponse.json({
      ok: true,
      data: { role: user.role, name: user.name, redirect: "/borrower" },
    });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: REMEMBER_DAYS * 24 * 60 * 60,
    });
    return response;
  } catch (error) {
    return fail(error);
  }
}
