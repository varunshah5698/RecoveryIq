import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "riq_session";
export const SESSION_HOURS = 8;
export const REMEMBER_DAYS = 30;

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: string;
  branchId: string | null;
  agentId: string | null;
  borrowerId: string | null;
}

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not configured");
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload, remember = false) {
  const lifetime = remember ? `${REMEMBER_DAYS}d` : `${SESSION_HOURS}h`;
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer("recoveriq")
    .setAudience("recoveriq-app")
    .setExpirationTime(lifetime)
    .sign(secretKey());
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      issuer: "recoveriq",
      audience: "recoveriq-app",
    });
    if (!payload.sub) return null;
    return {
      sub: payload.sub,
      email: String(payload.email ?? ""),
      name: String(payload.name ?? ""),
      role: String(payload.role ?? ""),
      branchId: (payload.branchId as string | null) ?? null,
      agentId: (payload.agentId as string | null) ?? null,
      borrowerId: (payload.borrowerId as string | null) ?? null,
    };
  } catch {
    return null;
  }
}
