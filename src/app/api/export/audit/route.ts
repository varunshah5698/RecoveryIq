import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { assertSameOrigin, fail, getApiUser, requestMeta } from "@/lib/api";
import { assertPermission } from "@/lib/rbac";
import { recordAudit } from "@/lib/audit";
import { formatDateTime, toCsv } from "@/lib/utils";

function auditWhere(user: Awaited<ReturnType<typeof getApiUser>>): Prisma.AuditEventWhereInput {
  if (user.role === "EXECUTIVE") return {};
  if (user.role === "L1_MANAGER") {
    return {
      OR: [
        { case: { branch: { region: user.region ?? "__none__" } } },
        { actor: { branch: { region: user.region ?? "__none__" } } },
      ],
    };
  }
  if (user.role === "L2_MANAGER") {
    return {
      OR: [{ case: { branchId: user.branchId ?? "__none__" } }, { actor: { branchId: user.branchId ?? "__none__" } }],
    };
  }
  return { id: "__none__" };
}

export async function GET() {
  try {
    await assertSameOrigin();
    const user = await getApiUser();
    assertPermission(user, "compliance.export");
    const meta = await requestMeta();
    const events = await db.auditEvent.findMany({
      where: auditWhere(user),
      include: { actor: { select: { name: true } }, case: { select: { caseCode: true } } },
      orderBy: { createdAt: "desc" },
      take: 5000,
    });
    const csv = toCsv(
      events.map((event) => ({
        Event: event.eventId,
        Timestamp: formatDateTime(event.createdAt),
        Actor: event.actor?.name ?? "System",
        Role: event.actorRole,
        Action: event.action,
        Entity: event.entityType,
        "Entity ID": event.entityId,
        Case: event.case?.caseCode ?? "",
        Source: event.source,
        Correlation: event.correlationId,
        "Previous value": event.prevValue ?? "",
        "New value": event.newValue ?? "",
      }))
    );
    await recordAudit({
      actor: user,
      action: "EXPORT_GENERATED",
      entityType: "AuditEvent",
      entityId: "audit-export",
      next: { rows: events.length },
      source: "WEB_APP",
      ip: meta.ip,
    });
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="recoveriq-audit-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return fail(error);
  }
}
