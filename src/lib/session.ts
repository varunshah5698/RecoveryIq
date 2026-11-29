import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "riq_session";
export const SESSION_HOURS = 8;
export const REMEMBER_DAYS = 30;

const ISSUER = "recoveriq";
const AUDIENCE = "recoveriq-app";
const ALGORITHM = "HS256";
const MIN_SECRET_LENGTH = 32;

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: string;
  branchId: string | null;
  agentId: string | null;
  borrowerId: string | null;
}

/**
 * Raised when the signing secret itself is missing or too weak. This is a
 * configuration fault, not an auth failure: it must never be reported as
 * "not signed in", or every page silently bounces to /login forever.
 */
export class SessionConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SessionConfigError";
  }
}

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new SessionConfigError("AUTH_SECRET is not configured");
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new SessionConfigError(`AUTH_SECRET must be at least ${MIN_SECRET_LENGTH} characters`);
  }
  return new TextEncoder().encode(secret);
}

/**
 * Token lifetime in seconds. Single source of truth for both the JWT `exp` and
 * the cookie `maxAge`, so the two can never drift apart.
 */
export function sessionMaxAge(remember = false) {
  return (remember ? REMEMBER_DAYS * 24 : SESSION_HOURS) * 60 * 60;
}

/** The exact cookie attributes every route must use when setting the session. */
export function sessionCookieOptions(remember = false) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionMaxAge(remember),
  };
}

/** Nullable string claim: never let a non-string through as a fake id. */
function optionalId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function requiredString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

export async function signSession(payload: SessionPayload, remember = false) {
  const sub = requiredString(payload.sub);
  const email = requiredString(payload.email);
  if (!sub || !email) throw new Error("Cannot sign a session without a user id and email");

  const issuedAt = Math.floor(Date.now() / 1000);
  return new SignJWT({
    email,
    name: typeof payload.name === "string" ? payload.name : "",
    role: typeof payload.role === "string" ? payload.role : "",
    branchId: optionalId(payload.branchId),
    agentId: optionalId(payload.agentId),
    borrowerId: optionalId(payload.borrowerId),
  })
    .setProtectedHeader({ alg: ALGORITHM, typ: "JWT" })
    .setSubject(sub)
    .setIssuedAt(issuedAt)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setJti(crypto.randomUUID())
    .setExpirationTime(issuedAt + sessionMaxAge(remember))
    .sign(secretKey());
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  if (!token) return null;
  // Resolved outside the try: a bad AUTH_SECRET is a config error, not a
  // bad token, and swallowing it turns every request into a login loop.
  const key = secretKey();

  let claims: Record<string, unknown>;
  try {
    const { payload } = await jwtVerify(token, key, {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: [ALGORITHM],
    });
    claims = payload as Record<string, unknown>;
  } catch {
    // Expired, tampered, wrong issuer/audience: simply not a valid session.
    return null;
  }

  const sub = requiredString(claims.sub);
  const email = requiredString(claims.email);
  const role = requiredString(claims.role);
  // A token without the claims we authorise on is unusable; treat it as
  // signed-out instead of handing back empty strings that pass truthiness.
  if (!sub || !email || !role) return null;

  return {
    sub,
    email,
    name: typeof claims.name === "string" ? claims.name : "",
    role,
    branchId: optionalId(claims.branchId),
    agentId: optionalId(claims.agentId),
    borrowerId: optionalId(claims.borrowerId),
  };
}
