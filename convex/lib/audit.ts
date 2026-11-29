import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";

// Mirrors src/lib/audit.ts so ported domains keep the governance trail.
export interface AuditInput {
  actor?: { id: Id<"users"> | string; role: string } | null;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId: string;
  caseId?: Id<"overdueCases"> | null;
  prev?: unknown;
  next?: unknown;
  source?: string;
  correlationId?: string;
  ip?: string | null;
}

export async function writeAudit(ctx: MutationCtx, input: AuditInput) {
  await ctx.db.insert("auditEvents", {
    eventId: crypto.randomUUID(),
    actorId: (input.actor?.id as Id<"users"> | undefined) ?? undefined,
    actorRole: input.actorRole ?? input.actor?.role ?? "SYSTEM",
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    caseId: input.caseId ?? undefined,
    prevValue: input.prev === undefined ? undefined : JSON.stringify(input.prev),
    newValue: input.next === undefined ? undefined : JSON.stringify(input.next),
    source: input.source ?? "WEB_APP",
    correlationId: input.correlationId ?? crypto.randomUUID(),
    ip: input.ip ?? undefined,
    createdAt: Date.now(),
  });
}

export async function notifyUser(
  ctx: MutationCtx,
  userId: Id<"users">,
  data: { title: string; body: string; kind: string; href?: string }
) {
  await ctx.db.insert("notifications", {
    userId,
    ...data,
    read: false,
    createdAt: Date.now(),
  });
}

export async function notifyBranchManagers(
  ctx: MutationCtx,
  branchId: Id<"branches">,
  data: { title: string; body: string; kind: string; href?: string }
) {
  const managers = await ctx.db
    .query("users")
    .filter((q) => q.and(q.eq(q.field("branchId"), branchId), q.eq(q.field("role"), "L2_MANAGER"), q.eq(q.field("active"), true)))
    .collect();
  for (const manager of managers) await notifyUser(ctx, manager._id, data);
  return managers.map((m) => m._id);
}
