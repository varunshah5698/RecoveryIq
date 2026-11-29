import type { Prisma } from "@prisma/client";
import { db } from "./db";
import type { SessionUser } from "./auth";
import { assertPermission, canAccessCase } from "./rbac";
import { ConflictError, NotFoundError, PermissionError } from "./errors";
import { recordAudit, notifyBranchManagers, notifyUser } from "./audit";
import { scoreRisk, recommendChannel, DEFAULT_RISK_RULES, type RiskRules } from "./risk-engine";
import { classifyStatement } from "./sentiment-engine";
import { startOfDay } from "./period";
import { parseJson } from "./utils";

export const caseInclude = {
  borrower: { include: { preferences: true } },
  loanAccount: true,
  branch: true,
  portfolio: true,
  assignedAgent: true,
  riskScores: {
    orderBy: { createdAt: "desc" },
    take: 6,
    include: { factors: true },
  },
  assignments: {
    orderBy: { assignedAt: "desc" },
    include: { agent: true, assignedBy: { select: { name: true } } },
  },
  visits: {
    orderBy: { checkInAt: "desc" },
    include: { agent: { select: { name: true } } },
  },
  calls: {
    orderBy: { createdAt: "desc" },
    include: { agent: { select: { name: true } } },
  },
  notes: {
    orderBy: { createdAt: "desc" },
    include: { author: { select: { name: true, role: true } } },
  },
  sentiment: { orderBy: { observedAt: "desc" } },
  payments: {
    orderBy: { createdAt: "desc" },
    include: { receipt: true, reconciliation: true },
  },
  promises: {
    orderBy: { recordedAt: "desc" },
    include: { recordedBy: { select: { name: true } }, agent: { select: { name: true } } },
  },
  disputes: {
    orderBy: { raisedAt: "desc" },
    include: { raisedBy: { select: { name: true } } },
  },
  escalations: {
    orderBy: { createdAt: "desc" },
    include: { createdBy: { select: { name: true } } },
  },
  messages: { orderBy: { createdAt: "desc" }, take: 20 },
  statusHistory: {
    orderBy: { createdAt: "desc" },
    include: { actor: { select: { name: true } } },
  },
  auditEvents: {
    orderBy: { createdAt: "desc" },
    take: 60,
    include: { actor: { select: { name: true, role: true } } },
  },
  scheduledTasks: { orderBy: { dueAt: "desc" }, take: 10 },
} satisfies Prisma.OverdueCaseInclude;

export type FullCase = Prisma.OverdueCaseGetPayload<{ include: typeof caseInclude }>;

export async function getCaseForUser(caseId: string, user: SessionUser): Promise<FullCase> {
  const record = await db.overdueCase.findUnique({ where: { id: caseId }, include: caseInclude });
  if (!record) throw new NotFoundError("Case not found.");
  if (!canAccessCase(user, { ...record, branchRegion: record.branch.region })) {
    throw new NotFoundError("Case not found.");
  }
  return record;
}

export async function recalculateRisk(
  caseId: string,
  actor: SessionUser | null,
  rules: RiskRules = DEFAULT_RISK_RULES
) {
  const record = await db.overdueCase.findUnique({
    where: { id: caseId },
    include: {
      loanAccount: true,
      borrower: { include: { preferences: true } },
      promises: { select: { status: true } },
      sentiment: { orderBy: { observedAt: "desc" }, take: 8 },
    },
  });
  if (!record) throw new NotFoundError("Case not found.");

  const closedPromises = record.promises.filter((p) => p.status === "FULFILLED" || p.status === "BROKEN");
  const fulfilled = closedPromises.filter((p) => p.status === "FULFILLED").length;
  const ptpFulfilmentScore = closedPromises.length ? Math.round((fulfilled / closedPromises.length) * 100) : 55;

  let hardshipSignal = 0;
  for (const sentiment of record.sentiment) {
    if (sentiment.label !== "NEGATIVE") continue;
    const reasons = parseJson<string[]>(sentiment.reasons, []);
    const hardshipReason = reasons.some((r) =>
      ["Job or income loss", "Medical expense", "Temporary financial difficulty"].includes(r)
    );
    if (hardshipReason) {
      hardshipSignal = Math.max(hardshipSignal, Math.round(sentiment.confidence * 70));
    }
  }

  const result = scoreRisk(
    {
      dpd: record.loanAccount.dpd,
      outstanding: record.currentOutstanding,
      overdueAmount: record.overdueAmount,
      emiAmount: record.loanAccount.emiAmount,
      missedEmis: record.loanAccount.missedEmis,
      repaymentScore: record.loanAccount.repaymentScore,
      ptpFulfilmentScore,
      contactability: record.loanAccount.contactability,
      recoveryHistory: record.loanAccount.recoveryHistory,
      hardshipSignal,
    },
    rules
  );

  const decision = recommendChannel(result, {
    consent: record.borrower.preferences?.consent ?? true,
    optOut: record.borrower.preferences?.optOut ?? false,
    contactability: record.loanAccount.contactability,
  });

  await db.$transaction(async (tx) => {
    const created = await tx.riskScore.create({
      data: {
        caseId,
        score: result.score,
        category: result.category,
        explanation: result.explanation,
        ruleVersion: rules.version,
      },
    });
    await tx.riskScoreFactor.createMany({
      data: result.factors.map((factor) => ({
        riskScoreId: created.id,
        key: factor.key,
        label: factor.label,
        contribution: factor.contribution,
        weight: factor.weight,
        rawValue: factor.rawValue,
        direction: factor.direction,
      })),
    });
    await tx.overdueCase.update({
      where: { id: caseId },
      data: {
        riskScore: result.score,
        riskCategory: result.category,
        priority: result.category,
        version: { increment: 1 },
        ...(record.channelOverridden ? {} : { channel: decision.channel, channelReason: decision.reason }),
      },
    });
    await recordAudit(
      {
        actor,
        action: "RISK_SCORED",
        entityType: "RiskScore",
        entityId: created.id,
        caseId,
        prev: { score: record.riskScore, category: record.riskCategory },
        next: { score: result.score, category: result.category, version: rules.version, factors: result.factors.length },
        source: actor ? "WEB_APP" : "SYSTEM",
      },
      tx
    );
  });

  return { ...result, channel: decision.channel, channelReason: decision.reason };
}

export async function getAssignableAgents(user: SessionUser) {
  const where: Prisma.AgentWhereInput =
    user.role === "EXECUTIVE"
      ? {}
      : user.role === "L1_MANAGER"
        ? { branch: { region: user.region ?? "__none__" } }
        : { branchId: user.branchId ?? "__none__" };

  return db.agent.findMany({
    where,
    include: {
      branch: { select: { code: true, name: true } },
      territories: true,
      cases: {
        where: { status: { notIn: ["PAID", "CLOSED"] } },
        select: { id: true },
      },
    },
    orderBy: { name: "asc" },
  });
}

export async function assignCase(
  input: { caseId: string; agentId: string; reason?: string; source?: string; ip?: string },
  user: SessionUser
) {
  assertPermission(user, "cases.assign");
  const record = await getCaseForUser(input.caseId, user);
  if (["PAID", "CLOSED"].includes(record.status)) {
    throw new ConflictError("A closed or paid case cannot be reassigned.");
  }
  const agent = await db.agent.findUnique({
    where: { id: input.agentId },
    include: { branch: true, user: true },
  });
  if (!agent) throw new NotFoundError("Agent not found.");
  if (agent.status !== "ACTIVE") throw new ConflictError("This agent is not active.");
  if (user.role === "L2_MANAGER" && agent.branchId !== user.branchId) {
    throw new PermissionError("You can only assign agents within your branch.");
  }
  if (user.role === "L1_MANAGER" && agent.branch.region !== user.region) {
    throw new PermissionError("You can only assign agents within your region.");
  }

  const changedAgent = record.assignedAgentId !== agent.id;
  const nextStatus = record.status === "UNASSIGNED" ? "ASSIGNED" : record.status;

  await db.$transaction(async (tx) => {
    await tx.agentAssignment.updateMany({
      where: { caseId: record.id, unassignedAt: null },
      data: { unassignedAt: new Date() },
    });
    await tx.agentAssignment.create({
      data: {
        caseId: record.id,
        agentId: agent.id,
        assignedById: user.id,
        reason: input.reason ?? "Allocated by manager",
      },
    });
    await tx.overdueCase.update({
      where: { id: record.id },
      data: {
        assignedAgentId: agent.id,
        assignedAt: new Date(),
        status: nextStatus,
        nextActionAt: record.nextActionAt ?? new Date(Date.now() + 86_400_000),
        version: { increment: 1 },
      },
    });
    if (nextStatus !== record.status) {
      await tx.caseStatusHistory.create({
        data: {
          caseId: record.id,
          fromStatus: record.status,
          toStatus: nextStatus,
          actorId: user.id,
          note: `Allocated to ${agent.name}`,
        },
      });
    }
    await recordAudit(
      {
        actor: user,
        action: record.assignedAgentId ? "CASE_REASSIGNED" : "CASE_ASSIGNED",
        entityType: "AgentAssignment",
        entityId: record.id,
        caseId: record.id,
        prev: record.assignedAgent ? { agentId: record.assignedAgent.id, agentName: record.assignedAgent.name } : null,
        next: { agentId: agent.id, agentName: agent.name, reason: input.reason ?? null },
        source: input.source ?? "WEB_APP",
        ip: input.ip,
      },
      tx
    );
    if (agent.userId) {
      await notifyUser(
        agent.userId,
        {
          title: changedAgent ? "Case assigned to you" : "Case allocation updated",
          body: `${record.caseCode} · ${record.borrower.name} · ${record.riskCategory} risk`,
          kind: "ASSIGNMENT",
          href: `/portfolio/${record.id}?tab=assignments`,
        },
        tx
      );
    }
  });

  return { agentName: agent.name, status: nextStatus };
}

export async function changeCaseStatus(
  input: { caseId: string; status: string; note?: string; source?: string; ip?: string },
  user: SessionUser
) {
  const record = await getCaseForUser(input.caseId, user);
  const allowed = [
    "UNASSIGNED",
    "ASSIGNED",
    "IN_PROGRESS",
    "PTP_ACTIVE",
    "DISPUTED",
    "ESCALATED",
    "CLOSED",
  ];
  if (!allowed.includes(input.status)) {
    throw new ConflictError("That status cannot be set manually. Paid is set only by a verified payment.");
  }
  if (["PAID", "CLOSED"].includes(record.status)) {
    throw new ConflictError("This case is already closed.");
  }
  if (input.status === "CLOSED" && user.role === "AGENT") {
    throw new PermissionError("Only managers can close a case.");
  }

  await db.$transaction(async (tx) => {
    await tx.overdueCase.update({
      where: { id: record.id },
      data: {
        status: input.status,
        closedAt: input.status === "CLOSED" ? new Date() : null,
        nextActionAt: input.status === "CLOSED" ? null : record.nextActionAt,
        version: { increment: 1 },
      },
    });
    await tx.caseStatusHistory.create({
      data: {
        caseId: record.id,
        fromStatus: record.status,
        toStatus: input.status,
        actorId: user.id,
        note: input.note ?? null,
      },
    });
    await recordAudit(
      {
        actor: user,
        action: "STATUS_CHANGED",
        entityType: "OverdueCase",
        entityId: record.id,
        caseId: record.id,
        prev: { status: record.status },
        next: { status: input.status, note: input.note ?? null },
        source: input.source ?? "WEB_APP",
        ip: input.ip,
      },
      tx
    );
  });

  return { status: input.status };
}

export async function addBorrowerNote(
  input: {
    caseId: string;
    text: string;
    language: string;
    source: string;
    audioRef?: string;
    clientRef?: string;
    ip?: string;
  },
  user: SessionUser
) {
  const record = await getCaseForUser(input.caseId, user);
  if (input.clientRef) {
    const existing = await db.borrowerNote.findUnique({ where: { clientRef: input.clientRef } });
    if (existing) {
      return {
        note: existing,
        classification: classifyStatement(existing.text),
        duplicate: true,
      };
    }
  }
  const classification = classifyStatement(input.text);

  const note = await db.$transaction(async (tx) => {
    const created = await tx.borrowerNote.create({
      data: {
        caseId: record.id,
        authorId: user.id,
        source: input.source,
        text: input.text,
        language: input.language,
        sentiment: classification.label,
        confidence: classification.confidence,
        audioRef: input.audioRef ?? null,
        clientRef: input.clientRef ?? null,
      },
    });
    await tx.sentimentRecord.create({
      data: {
        caseId: record.id,
        noteId: created.id,
        borrowerId: record.borrowerId,
        city: record.borrower.city,
        state: record.borrower.state,
        label: classification.label,
        confidence: classification.confidence,
        reasons: JSON.stringify(classification.reasons),
        source: input.source,
        observedAt: new Date(),
      },
    });
    await tx.overdueCase.update({
      where: { id: record.id },
      data: { lastActivityAt: new Date(), version: { increment: 1 } },
    });
    await recordAudit(
      {
        actor: user,
        action: "NOTE_CAPTURED",
        entityType: "BorrowerNote",
        entityId: created.id,
        caseId: record.id,
        next: { language: input.language, sentiment: classification.label, source: input.source },
        source: input.source === "AGENT_MOBILE" ? "AGENT_MOBILE" : "WEB_APP",
        ip: input.ip,
      },
      tx
    );
    return created;
  });

  return { note, classification, duplicate: false };
}

export async function createPtp(
  input: {
    caseId: string;
    amount: number;
    promisedDate: Date;
    statement: string;
    source?: string;
    ip?: string;
  },
  user: SessionUser
) {
  const record = await getCaseForUser(input.caseId, user);
  if (["PAID", "CLOSED"].includes(record.status)) {
    throw new ConflictError("A closed case cannot receive a new promise.");
  }
  if (input.promisedDate < startOfDay(new Date())) {
    throw new ConflictError("Promised date must be today or later.");
  }
  if (input.amount <= 0 || input.amount > record.currentOutstanding) {
    throw new ConflictError("Promised amount must be within the current outstanding balance.");
  }

  const agentId = record.assignedAgentId;
  const ptp = await db.$transaction(async (tx) => {
    const created = await tx.promiseToPay.create({
      data: {
        caseId: record.id,
        borrowerId: record.borrowerId,
        amount: input.amount,
        promisedDate: input.promisedDate,
        recordedById: user.id,
        agentId,
        status: "ACTIVE",
        originalStatement: input.statement,
      },
    });
    await tx.overdueCase.update({
      where: { id: record.id },
      data: {
        status: "PTP_ACTIVE",
        nextActionAt: input.promisedDate,
        lastActivityAt: new Date(),
        version: { increment: 1 },
      },
    });
    await tx.caseStatusHistory.create({
      data: {
        caseId: record.id,
        fromStatus: record.status,
        toStatus: "PTP_ACTIVE",
        actorId: user.id,
        note: `PTP of ${input.amount} due ${input.promisedDate.toISOString().slice(0, 10)}`,
      },
    });
    await tx.scheduledTask.create({
      data: {
        kind: "PTP_REMINDER",
        caseId: record.id,
        dueAt: new Date(input.promisedDate.getTime() - 86_400_000),
        payload: JSON.stringify({ ptpId: created.id }),
      },
    });
    await recordAudit(
      {
        actor: user,
        action: "PTP_CREATED",
        entityType: "PromiseToPay",
        entityId: created.id,
        caseId: record.id,
        next: { amount: input.amount, promisedDate: input.promisedDate, statement: input.statement },
        source: input.source ?? "WEB_APP",
        ip: input.ip,
      },
      tx
    );
    return created;
  });

  return ptp;
}

export async function createDispute(
  input: { caseId: string; category: string; description: string; ip?: string },
  user: SessionUser
) {
  const record = await getCaseForUser(input.caseId, user);
  if (["PAID", "CLOSED"].includes(record.status)) throw new ConflictError("This case is closed.");
  const dispute = await db.$transaction(async (tx) => {
    const created = await tx.dispute.create({
      data: {
        caseId: record.id,
        category: input.category,
        description: input.description,
        raisedById: user.id,
      },
    });
    await tx.overdueCase.update({
      where: { id: record.id },
      data: { status: "DISPUTED", lastActivityAt: new Date(), version: { increment: 1 } },
    });
    await tx.caseStatusHistory.create({
      data: { caseId: record.id, fromStatus: record.status, toStatus: "DISPUTED", actorId: user.id, note: input.category },
    });
    await recordAudit(
      {
        actor: user,
        action: "DISPUTE_CREATED",
        entityType: "Dispute",
        entityId: created.id,
        caseId: record.id,
        next: { category: input.category, description: input.description },
        source: "WEB_APP",
        ip: input.ip,
      },
      tx
    );
    return created;
  });
  return dispute;
}

export async function escalateCase(
  input: { caseId: string; reason: string; ip?: string },
  user: SessionUser
) {
  const record = await getCaseForUser(input.caseId, user);
  if (["PAID", "CLOSED"].includes(record.status)) throw new ConflictError("This case is closed.");
  const escalation = await db.$transaction(async (tx) => {
    const created = await tx.escalation.create({
      data: { caseId: record.id, type: "MANAGER_ESCALATION", reason: input.reason, createdById: user.id },
    });
    await tx.overdueCase.update({
      where: { id: record.id },
      data: { status: "ESCALATED", lastActivityAt: new Date(), version: { increment: 1 } },
    });
    await tx.caseStatusHistory.create({
      data: { caseId: record.id, fromStatus: record.status, toStatus: "ESCALATED", actorId: user.id, note: input.reason },
    });
    await notifyBranchManagers(
      record.branchId,
      {
        title: "Case escalated",
        body: `${record.caseCode} · ${record.borrower.name}: ${input.reason}`,
        kind: "ESCALATION",
        href: `/portfolio/${record.id}?tab=disputes`,
      },
      tx
    );
    await recordAudit(
      {
        actor: user,
        action: "ESCALATION_CREATED",
        entityType: "Escalation",
        entityId: created.id,
        caseId: record.id,
        next: { reason: input.reason },
        source: "WEB_APP",
        ip: input.ip,
      },
      tx
    );
    return created;
  });
  return escalation;
}

export async function scheduleFollowUp(
  input: { caseId: string; dueAt: Date; note: string; ip?: string },
  user: SessionUser
) {
  const record = await getCaseForUser(input.caseId, user);
  if (input.dueAt < new Date()) throw new ConflictError("Follow-up date must be in the future.");
  await db.$transaction(async (tx) => {
    await tx.scheduledTask.create({
      data: {
        kind: "MANUAL_FOLLOW_UP",
        caseId: record.id,
        dueAt: input.dueAt,
        payload: JSON.stringify({ note: input.note, createdBy: user.id }),
      },
    });
    await tx.overdueCase.update({
      where: { id: record.id },
      data: { nextActionAt: input.dueAt, version: { increment: 1 } },
    });
    await recordAudit(
      {
        actor: user,
        action: "CASE_UPDATED",
        entityType: "OverdueCase",
        entityId: record.id,
        caseId: record.id,
        next: { followUpAt: input.dueAt, note: input.note },
        source: "WEB_APP",
        ip: input.ip,
      },
      tx
    );
  });
  return { dueAt: input.dueAt };
}

export async function updatePtpStatus(
  input: {
    ptpId: string;
    action: "fulfil" | "cancel" | "reschedule" | "break";
    newDate?: Date;
    note?: string;
    ip?: string;
  },
  user: SessionUser
) {
  const ptp = await db.promiseToPay.findUnique({
    where: { id: input.ptpId },
    include: { case: { include: { branch: true, borrower: true } } },
  });
  if (!ptp) throw new NotFoundError("Promise not found.");
  const record = await getCaseForUser(ptp.caseId, user);

  if (input.action === "reschedule") {
    if (!input.newDate || input.newDate < startOfDay(new Date())) {
      throw new ConflictError("Provide a valid new promised date.");
    }
    const newDate = input.newDate;
    const created = await db.$transaction(async (tx) => {
      await tx.promiseToPay.update({
        where: { id: ptp.id },
        data: { status: "RESCHEDULED", rescheduledTo: newDate },
      });
      const next = await tx.promiseToPay.create({
        data: {
          caseId: ptp.caseId,
          borrowerId: ptp.borrowerId,
          amount: ptp.amount,
          promisedDate: newDate,
          recordedById: user.id,
          agentId: ptp.agentId,
          status: "ACTIVE",
          originalStatement: ptp.originalStatement,
        },
      });
      await tx.overdueCase.update({
        where: { id: ptp.caseId },
        data: { status: "PTP_ACTIVE", nextActionAt: newDate, version: { increment: 1 } },
      });
      await recordAudit(
        {
          actor: user,
          action: "PTP_CREATED",
          entityType: "PromiseToPay",
          entityId: next.id,
          caseId: ptp.caseId,
          prev: { status: ptp.status },
          next: { rescheduledFrom: ptp.promisedDate, promisedDate: newDate },
          source: "WEB_APP",
          ip: input.ip,
        },
        tx
      );
      return next;
    });
    return { ptp: created, status: "RESCHEDULED" };
  }

  const statusMap = { fulfil: "FULFILLED", cancel: "CANCELLED", break: "BROKEN" } as const;
  const nextStatus = statusMap[input.action];

  await db.$transaction(async (tx) => {
    await tx.promiseToPay.update({
      where: { id: ptp.id },
      data: {
        status: nextStatus,
        fulfilledAt: input.action === "fulfil" ? new Date() : null,
        brokenAt: input.action === "break" ? new Date() : null,
      },
    });
    if (input.action === "break") {
      await tx.escalation.create({
        data: {
          caseId: ptp.caseId,
          type: "BROKEN_PROMISE",
          reason: input.note ?? `Promise of ${ptp.amount} due ${ptp.promisedDate.toISOString().slice(0, 10)} was broken.`,
          createdById: user.id,
        },
      });
      await tx.overdueCase.update({
        where: { id: ptp.caseId },
        data: { status: "ESCALATED", lastActivityAt: new Date(), version: { increment: 1 } },
      });
      await notifyBranchManagers(
        record.branchId,
        {
          title: "Promise to pay broken",
          body: `${record.caseCode} · ${record.borrower.name} missed a promise of ₹${ptp.amount.toLocaleString("en-IN")}.`,
          kind: "PTP_BROKEN",
          href: `/portfolio/${ptp.caseId}?tab=ptp`,
        },
        tx
      );
    }
    await recordAudit(
      {
        actor: user,
        action: input.action === "break" ? "PTP_BROKEN" : input.action === "fulfil" ? "PTP_FULFILLED" : "PTP_CREATED",
        entityType: "PromiseToPay",
        entityId: ptp.id,
        caseId: ptp.caseId,
        prev: { status: ptp.status },
        next: { status: nextStatus, note: input.note ?? null },
        source: "WEB_APP",
        ip: input.ip,
      },
      tx
    );
  });

  return { status: nextStatus };
}

export function agentWorkload(agent: { cases: { id: string }[]; capacity: number }) {
  return { workload: agent.cases.length, capacity: agent.capacity };
}
