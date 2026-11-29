import { db } from "./db";
import type { SessionUser } from "./auth";
import { getCaseForUser, addBorrowerNote } from "./case-service";
import { PermissionError, ConflictError, ApiError } from "./errors";
import { recordAudit } from "./audit";

export interface AgentVisitInput {
  caseId: string;
  lat: number;
  lng: number;
  accuracy?: number;
  result: string;
  notes?: string;
  idempotencyKey: string;
  clientCreatedAt?: string;
  checkOutAt?: string;
}

export async function recordAgentVisit(input: AgentVisitInput, user: SessionUser) {
  if (user.role !== "AGENT" || !user.agentId) {
    throw new PermissionError("Only a field agent can record a visit.");
  }
  if (!Number.isFinite(input.lat) || input.lat < -90 || input.lat > 90) {
    throw new ApiError(422, "Latitude is invalid.", "INVALID_GPS");
  }
  if (!Number.isFinite(input.lng) || input.lng < -180 || input.lng > 180) {
    throw new ApiError(422, "Longitude is invalid.", "INVALID_GPS");
  }
  const results = ["MET_BORROWER", "PROMISE_COLLECTED", "NOT_AVAILABLE", "PART_PAYMENT", "ADDRESS_NOT_FOUND", "REFUSED"];
  if (!results.includes(input.result)) throw new ApiError(422, "Select a valid visit result.", "INVALID_RESULT");

  const record = await getCaseForUser(input.caseId, user);
  if (record.assignedAgentId !== user.agentId) {
    throw new PermissionError("This case is not assigned to you.");
  }

  const existing = await db.visit.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) {
    return { duplicate: true, visit: existing };
  }

  const checkInAt = input.clientCreatedAt ? new Date(input.clientCreatedAt) : new Date();
  if (Number.isNaN(checkInAt.getTime())) throw new ApiError(422, "Visit timestamp is invalid.", "INVALID_TIME");
  const checkOutAt = input.checkOutAt ? new Date(input.checkOutAt) : null;
  if (checkOutAt && (Number.isNaN(checkOutAt.getTime()) || checkOutAt < checkInAt)) {
    throw new ApiError(422, "Check-out must be after check-in.", "INVALID_TIME");
  }

  const visit = await db.$transaction(async (tx) => {
    const created = await tx.visit.create({
      data: {
        caseId: record.id,
        agentId: user.agentId!,
        checkInAt,
        checkOutAt,
        lat: input.lat,
        lng: input.lng,
        accuracy: input.accuracy ?? null,
        result: input.result,
        notes: input.notes ?? null,
        idempotencyKey: input.idempotencyKey,
        clientCreatedAt: checkInAt,
        syncedAt: new Date(),
      },
    });
    await tx.overdueCase.update({
      where: { id: record.id },
      data: {
        lastActivityAt: new Date(),
        status: record.status === "ASSIGNED" ? "IN_PROGRESS" : record.status,
        version: { increment: 1 },
      },
    });
    if (record.status === "ASSIGNED") {
      await tx.caseStatusHistory.create({
        data: {
          caseId: record.id,
          fromStatus: record.status,
          toStatus: "IN_PROGRESS",
          actorId: user.id,
          note: "Agent checked in at borrower location.",
        },
      });
    }
    await recordAudit(
      {
        actor: user,
        action: "VISIT_RECORDED",
        entityType: "Visit",
        entityId: created.id,
        caseId: record.id,
        next: {
          result: input.result,
          lat: input.lat,
          lng: input.lng,
          accuracy: input.accuracy ?? null,
          offline: false,
        },
        source: "AGENT_MOBILE",
      },
      tx
    );
    return created;
  });

  return { duplicate: false, visit };
}

export type QueueItem =
  | ({ type: "visit" } & AgentVisitInput)
  | {
      type: "note";
      caseId: string;
      text: string;
      language: string;
      caseVersion: number;
      idempotencyKey: string;
    };

export async function syncAgentQueue(items: QueueItem[], user: SessionUser) {
  if (user.role !== "AGENT" || !user.agentId) throw new PermissionError("Only a field agent can sync.");
  if (!Array.isArray(items) || items.length === 0) throw new ApiError(422, "Queue is empty.", "EMPTY_QUEUE");
  if (items.length > 50) throw new ApiError(422, "Sync is limited to 50 items.", "QUEUE_TOO_LARGE");

  const results: {
    idempotencyKey: string;
    type: string;
    status: "ok" | "duplicate" | "conflict" | "error";
    message: string;
  }[] = [];

  for (const item of items) {
    try {
      if (item.type === "visit") {
        const result = await recordAgentVisit(item, user);
        results.push({
          idempotencyKey: item.idempotencyKey,
          type: "visit",
          status: result.duplicate ? "duplicate" : "ok",
          message: result.duplicate ? "Visit already recorded — duplicate ignored." : "Visit synced.",
        });
        continue;
      }

      if (item.type === "note") {
        const record = await getCaseForUser(item.caseId, user);
        if (record.version > item.caseVersion) {
          results.push({
            idempotencyKey: item.idempotencyKey,
            type: "note",
            status: "conflict",
            message: "Case changed on the server after this note was captured. The stale note was not applied.",
          });
          continue;
        }
        const result = await addBorrowerNote(
          {
            caseId: item.caseId,
            text: item.text,
            language: item.language,
            source: "AGENT_MOBILE",
            clientRef: item.idempotencyKey,
          },
          user
        );
        results.push({
          idempotencyKey: item.idempotencyKey,
          type: "note",
          status: result.duplicate ? "duplicate" : "ok",
          message: result.duplicate ? "Note already synced — duplicate ignored." : "Note synced.",
        });
        continue;
      }

      results.push({
        idempotencyKey: "unknown",
        type: "unknown",
        status: "error",
        message: "Unsupported queue item.",
      });
    } catch (error) {
      results.push({
        idempotencyKey: "idempotencyKey" in item ? item.idempotencyKey : "unknown",
        type: item.type,
        status: error instanceof ConflictError ? "conflict" : "error",
        message: error instanceof Error ? error.message : "Sync failed.",
      });
    }
  }

  return { results, synced: results.filter((r) => r.status === "ok" || r.status === "duplicate").length };
}
