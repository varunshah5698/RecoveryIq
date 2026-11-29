import { db } from "./db";
import type { SessionUser } from "./auth";
import { assertPermission, caseScope } from "./rbac";
import { recordAudit, notifyBranchManagers } from "./audit";

export async function runAutomation(user: SessionUser) {
  assertPermission(user, "automation.run");
  const now = new Date();

  const overduePromises = await db.promiseToPay.findMany({
    where: {
      status: "ACTIVE",
      promisedDate: { lt: now },
      case: caseScope(user),
    },
    include: {
      case: { include: { branch: true, borrower: true } },
    },
  });

  let brokenPromises = 0;
  let followUps = 0;

  for (const ptp of overduePromises) {
    if (["PAID", "CLOSED"].includes(ptp.case.status)) continue;

    await db.$transaction(async (tx) => {
      await tx.promiseToPay.update({
        where: { id: ptp.id },
        data: { status: "BROKEN", brokenAt: now },
      });

      const existingEscalation = await tx.escalation.findFirst({
        where: { caseId: ptp.caseId, type: "BROKEN_PROMISE", status: "OPEN" },
      });
      if (!existingEscalation) {
        await tx.escalation.create({
          data: {
            caseId: ptp.caseId,
            type: "BROKEN_PROMISE",
            reason: `Promise of ₹${ptp.amount.toLocaleString("en-IN")} due ${ptp.promisedDate.toISOString().slice(0, 10)} was not paid.`,
            createdById: user.id,
          },
        });
      }

      const existingTask = await tx.scheduledTask.findFirst({
        where: {
          caseId: ptp.caseId,
          kind: "BROKEN_PTP_FOLLOW_UP",
          status: "PENDING",
        },
      });
      if (!existingTask) {
        await tx.scheduledTask.create({
          data: {
            kind: "BROKEN_PTP_FOLLOW_UP",
            caseId: ptp.caseId,
            dueAt: now,
            payload: JSON.stringify({ ptpId: ptp.id, recommendedAction: "Field follow-up within 48 hours" }),
          },
        });
        followUps += 1;
      }

      await tx.overdueCase.update({
        where: { id: ptp.caseId },
        data: {
          status: "ESCALATED",
          lastActivityAt: now,
          nextActionAt: new Date(now.getTime() + 2 * 86_400_000),
          version: { increment: 1 },
        },
      });

      await tx.caseStatusHistory.create({
        data: {
          caseId: ptp.caseId,
          fromStatus: ptp.case.status,
          toStatus: "ESCALATED",
          actorId: user.id,
          note: "Promise-to-pay expired without verified payment.",
        },
      });

      await notifyBranchManagers(
        ptp.case.branchId,
        {
          title: "Promise to pay broken",
          body: `${ptp.case.caseCode} · ${ptp.case.borrower.name} missed ₹${ptp.amount.toLocaleString("en-IN")}. Follow-up task created.`,
          kind: "PTP_BROKEN",
          href: `/portfolio/${ptp.caseId}?tab=ptp`,
        },
        tx
      );

      await recordAudit(
        {
          actor: user,
          action: "PTP_BROKEN",
          entityType: "PromiseToPay",
          entityId: ptp.id,
          caseId: ptp.caseId,
          prev: { status: "ACTIVE" },
          next: { status: "BROKEN", detectedBy: "AUTOMATION" },
          source: "AUTOMATION",
        },
        tx
      );

      brokenPromises += 1;
    });
  }

  const upcoming = await db.promiseToPay.findMany({
    where: {
      status: "ACTIVE",
      promisedDate: { gte: now, lte: new Date(now.getTime() + 2 * 86_400_000) },
      case: caseScope(user),
    },
    select: { id: true, caseId: true, promisedDate: true },
  });

  let reminders = 0;
  for (const ptp of upcoming) {
    const exists = await db.scheduledTask.findFirst({
      where: {
        caseId: ptp.caseId,
        kind: "PTP_REMINDER",
        payload: { contains: ptp.id },
        status: "PENDING",
      },
    });
    if (exists) continue;
    await db.scheduledTask.create({
      data: {
        kind: "PTP_REMINDER",
        caseId: ptp.caseId,
        dueAt: new Date(Math.max(now.getTime(), ptp.promisedDate.getTime() - 86_400_000)),
        payload: JSON.stringify({ ptpId: ptp.id, recommendedAction: "Send pre-due reminder" }),
      },
    });
    reminders += 1;
  }

  return {
    brokenPromises,
    followUps,
    reminders,
    checkedAt: now.toISOString(),
  };
}
