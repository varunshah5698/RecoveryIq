import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { SESSION_COOKIE, signSession, verifySession } from "./session";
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

  const user = await db.user.findUnique({
    where: { id: payload.sub },
    include: { branch: true, agent: true, borrowerProfile: true },
  });
  if (!user || !user.active) return null;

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
