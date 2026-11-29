import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { SESSION_COOKIE, signSession, verifySession } from "./session";
import { convexClient, authBridgeKey, api } from "./convex";
import type { Role } from "./constants";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  branchId: string | null;
  branchName: string | null;
  region: string | null;
  agentId: string | null;
  agentName: string | null;
  borrowerId: string | null;
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    branchId: string | null;
    agentId: string | null;
    borrowerId?: string | null;
  },
  remember = false
) {
  return signSession(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      branchId: user.branchId,
      agentId: user.agentId,
      borrowerId: user.borrowerId ?? null,
    },
    remember
  );
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const payload = await verifySession(token);
  if (!payload) return null;

  const client = convexClient();
  const key = authBridgeKey();
  let user = await client.query(api.auth.sessionUser, { key, userId: payload.sub });
  if (!user) {
    // The id inside the token can drift from the live row (the SQLite data is
    // reseeded). Resolve the same account by the signed-in email so a stale id
    // no longer breaks the page and the API separately.
    const email = payload.email.trim().toLowerCase();
    if (!email) return null;
    const bridge = await client.query(api.auth.loginLookup, { key, email });
    if (!bridge || !bridge.active) return null;
    user = await client.query(api.auth.sessionUser, { key, userId: bridge.id });
  }
  if (!user || !user.active) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as Role,
    branchId: user.branchId,
    branchName: user.branchName,
    region: user.region,
    agentId: user.agentId,
    agentName: user.agentName,
    borrowerId: user.borrowerId,
  };
});

export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    const hdrs = await headers();
    const pathname = nextPath ?? hdrs.get("x-invoke-path") ?? "/dashboard";
    redirect(`/login?next=${encodeURIComponent(pathname)}`);
  }
  return user;
}

export async function requireRole(roles: Role[], nextPath?: string): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (!roles.includes(user.role)) redirect("/dashboard?denied=1");
  return user;
}

export async function getClientIp() {
  const hdrs = await headers();
  return (
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    hdrs.get("x-real-ip") ??
    "127.0.0.1"
  );
}
