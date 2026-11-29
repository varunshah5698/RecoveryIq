import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import type { ZodSchema } from "zod";
import { db } from "./db";
import { ApiError, PermissionError } from "./errors";
import { SESSION_COOKIE, verifySession } from "./session";
import type { SessionUser } from "./auth";
import type { Role } from "./constants";
import { can, type Permission } from "./constants";
import { convexClient, authBridgeKey, api } from "./convex";

const userInclude = { branch: true, agent: true, borrowerProfile: true } as const;

function findUser(id: string) {
  return db.user.findUnique({ where: { id }, include: userInclude });
}

function findUserByEmail(email: string) {
  return db.user.findUnique({ where: { email }, include: userInclude });
}

function toSessionUser(user: NonNullable<Awaited<ReturnType<typeof findUser>>>): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as Role,
    branchId: user.branchId,
    branchName: user.branch?.name ?? null,
    region: user.branch?.region ?? null,
    agentId: user.agent?.id ?? null,
    agentName: user.agent?.name ?? null,
    borrowerId: user.borrowerProfile?.id ?? user.borrowerId,
  };
}

export async function getApiUser(): Promise<SessionUser> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) throw new ApiError(401, "Authentication required.", "UNAUTHENTICATED");
  const payload = await verifySession(token);
  if (!payload) throw new ApiError(401, "Your session has expired. Please sign in again.", "SESSION_EXPIRED");

  const user = await findUser(payload.sub);
  if (user) {
    if (!user.active) throw new ApiError(401, "Account is inactive.", "INACTIVE");
    return toSessionUser(user);
  }

  // The id carried by the token can drift from the live row (the SQLite data is
  // reseeded), even though the server pages resolve the same session through
  // Convex. Resolve the account by the signed-in email so a stale id no longer
  // locks the user out of the API with a misleading "inactive" error.
  const email = payload.email.trim().toLowerCase();
  if (!email) {
    throw new ApiError(401, "Your account could not be found. Please sign in again.", "SESSION_STALE");
  }

  let bridge: { id: string; active: boolean } | null = null;
  try {
    bridge = await convexClient().query(api.auth.loginLookup, { key: authBridgeKey(), email });
  } catch {
    bridge = null;
  }
  if (bridge && !bridge.active) throw new ApiError(401, "Account is inactive.", "INACTIVE");

  const fresh = bridge ? await findUser(bridge.id) : await findUserByEmail(email);
  if (!fresh) {
    throw new ApiError(401, "Your account could not be found. Please sign in again.", "SESSION_STALE");
  }
  if (!fresh.active) throw new ApiError(401, "Account is inactive.", "INACTIVE");
  return toSessionUser(fresh);
}

export async function requireApiPermission(permission: Permission) {
  const user = await getApiUser();
  if (!can(user.role, permission)) {
    throw new PermissionError(`Role ${user.role} cannot perform ${permission}.`);
  }
  return user;
}

export async function assertSameOrigin() {
  const hdrs = await headers();
  const origin = hdrs.get("origin");
  if (!origin) return;
  const host = hdrs.get("host");
  try {
    if (new URL(origin).host !== host) {
      throw new ApiError(403, "Cross-origin request blocked.", "CSRF_BLOCKED");
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(403, "Invalid origin.", "CSRF_BLOCKED");
  }
}

export async function parseBody<T>(request: Request, schema: ZodSchema<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ApiError(400, "Request body must be valid JSON.", "INVALID_JSON");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(422, "Some fields need attention.", "VALIDATION_ERROR", parsed.error.flatten());
  }
  return parsed.data;
}

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, init);
}

export function fail(error: unknown) {
  if (error && typeof error === "object" && "name" in error && (error as { name?: string }).name === "ZodError") {
    return NextResponse.json(
      { ok: false, error: "Some query parameters are invalid.", code: "VALIDATION_ERROR", details: (error as { issues?: unknown }).issues },
      { status: 422 }
    );
  }
  if (error instanceof ApiError) {
    return NextResponse.json(
      { ok: false, error: error.message, code: error.code, details: error.details },
      { status: error.status }
    );
  }
  console.error("[api] unhandled", error);
  const message =
    process.env.NODE_ENV === "production"
      ? "Something went wrong. Please try again."
      : error instanceof Error
        ? error.message
        : "Unknown error";
  return NextResponse.json({ ok: false, error: message, code: "INTERNAL" }, { status: 500 });
}

export async function requestMeta() {
  const hdrs = await headers();
  return {
    ip: hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "127.0.0.1",
    correlationId: hdrs.get("x-correlation-id") ?? crypto.randomUUID(),
    userAgent: hdrs.get("user-agent") ?? "unknown",
  };
}

const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit = 10, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    return { allowed: false, remaining: 0, retryAfterMs: bucket.resetAt - now };
  }
  return { allowed: true, remaining: limit - bucket.count };
}
