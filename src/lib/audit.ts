import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "./db";

type Client = Prisma.TransactionClient | typeof db;

export interface AuditInput {
  actor?: { id: string; role: string } | null;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId: string;
  caseId?: string | null;
  prev?: unknown;
  next?: unknown;
  source?: string;
  correlationId?: string;
  ip?: string | null;
}

export async function recordAudit(input: AuditInput, client: Client = db) {
  return client.auditEvent.create({
    data: {
      eventId: randomUUID(),
      actorId: input.actor?.id ?? null,
      actorRole: input.actorRole ?? input.actor?.role ?? "SYSTEM",
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      caseId: input.caseId ?? null,
      prevValue: input.prev === undefined ? null : JSON.stringify(input.prev),
      newValue: input.next === undefined ? null : JSON.stringify(input.next),
      source: input.source ?? "WEB_APP",
      correlationId: input.correlationId ?? randomUUID(),
      ip: input.ip ?? null,
    },
  });
}

export async function notifyUser(
  userId: string,
  data: { title: string; body: string; kind: string; href?: string },
  client: Client = db
) {
  return client.notification.create({ data: { userId, ...data } });
}

export async function notifyBranchManagers(
  branchId: string,
  data: { title: string; body: string; kind: string; href?: string },
  client: Client = db
) {
  const managers = await client.user.findMany({
    where: { branchId, role: { in: ["L2_MANAGER"] }, active: true },
    select: { id: true },
  });
  if (!managers.length) return [];
  await client.notification.createMany({
    data: managers.map((m) => ({ userId: m.id, ...data })),
  });
  return managers;
}
