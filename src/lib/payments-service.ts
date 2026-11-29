import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import type { SessionUser } from "./auth";
import { assertPermission, canAccessCase } from "./rbac";
import { ApiError, ConflictError, NotFoundError } from "./errors";
import { recordAudit, notifyBranchManagers } from "./audit";
import { getCaseForUser } from "./case-service";
import { randomToken } from "./masking";

const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET ?? "riq_sandbox_whsec_local";

export const webhookSchema = z.object({
  eventId: z.string().min(4),
  type: z.string(),
  gatewayRef: z.string().min(4),
  txnRef: z.string().min(4),
  amount: z.number().positive(),
  status: z.string(),
});

export type WebhookPayload = z.infer<typeof webhookSchema>;

export function signPayload(rawBody: string) {
  return `sha256=${createHmac("sha256", WEBHOOK_SECRET).update(rawBody).digest("hex")}`;
}

export function verifySignature(rawBody: string, signature: string | null) {
  if (!signature) return false;
  const expected = signPayload(rawBody);
  const provided = signature.startsWith("sha256=") ? signature : `sha256=${signature}`;
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function createPaymentLink(
  input: { caseId: string; amount: number; channel: string },
  user: SessionUser
) {
  assertPermission(user, "payments.initiate");
  const record = await getCaseForUser(input.caseId, user);
  if (["PAID", "CLOSED"].includes(record.status)) {
    throw new ConflictError("This case is already closed.");
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new ConflictError("Enter a valid payment amount.");
  }
  if (input.amount > record.currentOutstanding + 1) {
    throw new ConflictError("Amount exceeds the current outstanding balance.");
  }

  const token = randomToken(18);
  const txn = await db.paymentTransaction.create({
    data: {
      txnRef: `TXN-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`,
      caseId: record.id,
      borrowerId: record.borrowerId,
      amount: Math.round(input.amount),
      channel: input.channel,
      status: "INITIATED",
      gateway: "SANDBOX",
      idempotencyKey: `idem_${randomUUID()}`,
      linkToken: token,
      linkUrl: `/pay/${token}`,
    },
  });

  await recordAudit({
    actor: user,
    action: "PAYMENT_INITIATED",
    entityType: "PaymentTransaction",
    entityId: txn.id,
    caseId: record.id,
    next: { amount: txn.amount, channel: input.channel, txnRef: txn.txnRef },
    source: "WEB_APP",
  });

  return { transaction: txn, url: `/pay/${token}` };
}

export async function getPaymentByToken(token: string) {
  const txn = await db.paymentTransaction.findUnique({
    where: { linkToken: token },
    include: {
      receipt: true,
      case: {
        select: {
          id: true,
          caseCode: true,
          currentOutstanding: true,
          overdueAmount: true,
          openedAt: true,
          borrower: { select: { name: true } },
          branch: { select: { name: true, city: true, state: true, region: true } },
          loanAccount: {
            select: {
              accountNumberMasked: true,
              product: true,
              emiAmount: true,
              disbursedAmount: true,
              dpd: true,
              missedEmis: true,
              lastPaymentAt: true,
              openedAt: true,
            },
          },
          payments: {
            where: { status: "VERIFIED" },
            orderBy: { verifiedAt: "desc" },
            take: 5,
            select: {
              id: true,
              amount: true,
              txnRef: true,
              verifiedAt: true,
              receipt: { select: { receiptNo: true } },
            },
          },
        },
      },
    },
  });
  if (!txn) throw new NotFoundError("This payment link is invalid or has expired.");
  return txn;
}

export async function confirmSandboxPayment(token: string) {
  const txn = await db.paymentTransaction.findUnique({ where: { linkToken: token } });
  if (!txn) throw new NotFoundError("Payment link not found.");
  if (txn.status === "VERIFIED") {
    return { alreadyVerified: true, txnRef: txn.txnRef };
  }
  if (txn.status === "FAILED") {
    throw new ConflictError("This payment attempt failed. Ask the agent for a fresh link.");
  }
  if (!txn.gatewayRef) {
    await db.paymentTransaction.update({
      where: { id: txn.id },
      data: { gatewayRef: `pay_sbx_${randomUUID().slice(0, 14)}`, status: "PENDING" },
    });
  } else if (txn.status === "INITIATED") {
    await db.paymentTransaction.update({ where: { id: txn.id }, data: { status: "PENDING" } });
  }

  const fresh = await db.paymentTransaction.findUniqueOrThrow({ where: { id: txn.id } });
  const payload: WebhookPayload = {
    eventId: `evt_sbx_${randomUUID()}`,
    type: "payment.confirmed",
    gatewayRef: fresh.gatewayRef!,
    txnRef: fresh.txnRef,
    amount: fresh.amount,
    status: "SUCCESS",
  };
  const raw = JSON.stringify(payload);
  const signature = signPayload(raw);
  return processWebhook(raw, signature);
}

export async function processWebhook(rawBody: string, signature: string | null) {
  if (!verifySignature(rawBody, signature)) {
    throw new ApiError(400, "Webhook signature verification failed.", "INVALID_SIGNATURE");
  }
  let payload: WebhookPayload;
  try {
    payload = webhookSchema.parse(JSON.parse(rawBody));
  } catch {
    throw new ApiError(422, "Webhook payload is invalid.", "INVALID_PAYLOAD");
  }

  const existingEvent = await db.paymentWebhookEvent.findUnique({ where: { eventId: payload.eventId } });
  if (existingEvent) {
    return { duplicate: true, eventId: payload.eventId, result: existingEvent.result };
  }

  const event = await db.paymentWebhookEvent.create({
    data: {
      eventId: payload.eventId,
      provider: "SANDBOX",
      signatureValid: true,
      payload: rawBody,
    },
  });

  const txn = await db.paymentTransaction.findFirst({
    where: { OR: [{ gatewayRef: payload.gatewayRef }, { txnRef: payload.txnRef }] },
    include: { case: { include: { branch: true, borrower: true } } },
  });

  if (!txn) {
    await db.paymentWebhookEvent.update({
      where: { id: event.id },
      data: { processedAt: new Date(), result: "TRANSACTION_NOT_FOUND" },
    });
    throw new NotFoundError("Transaction referenced by this webhook was not found.");
  }

  if (Math.abs(txn.amount - payload.amount) > 1) {
    await db.paymentWebhookEvent.update({
      where: { id: event.id },
      data: { processedAt: new Date(), result: "AMOUNT_MISMATCH" },
    });
    await db.reconciliationRecord.upsert({
      where: { transactionId: txn.id },
      create: {
        transactionId: txn.id,
        status: "EXCEPTION",
        notes: `Gateway amount ₹${payload.amount} differs from requested ₹${txn.amount}. No balance update applied.`,
      },
      update: {
        status: "EXCEPTION",
        notes: `Gateway amount ₹${payload.amount} differs from requested ₹${txn.amount}. No balance update applied.`,
      },
    });
    throw new ConflictError("Gateway amount does not match the transaction. Flagged for reconciliation.");
  }

  if (txn.status === "VERIFIED") {
    await db.paymentWebhookEvent.update({
      where: { id: event.id },
      data: { processedAt: new Date(), result: "ALREADY_VERIFIED" },
    });
    return { duplicate: true, eventId: payload.eventId, result: "ALREADY_VERIFIED", txnRef: txn.txnRef };
  }

  await db.paymentTransaction.update({
    where: { id: txn.id },
    data: {
      status: "GATEWAY_CONFIRMED",
      gatewayRef: txn.gatewayRef ?? payload.gatewayRef,
      confirmedAt: new Date(),
    },
  });

  const receipt = await verifyTransaction(txn.id, {
    source: "PAYMENT_WEBHOOK",
    gatewayEventId: payload.eventId,
  });

  await db.paymentWebhookEvent.update({
    where: { id: event.id },
    data: { processedAt: new Date(), result: "VERIFIED" },
  });

  return { duplicate: false, eventId: payload.eventId, result: "VERIFIED", receipt };
}

export async function verifyTransaction(
  transactionId: string,
  opts: { actor?: SessionUser | null; source?: string; gatewayEventId?: string } = {}
) {
  const txn = await db.paymentTransaction.findUnique({
    where: { id: transactionId },
    include: {
      receipt: true,
      case: { include: { branch: true, borrower: true } },
      reconciliation: true,
    },
  });
  if (!txn) throw new NotFoundError("Transaction not found.");
  if (txn.status === "VERIFIED" && txn.receipt) {
    return txn.receipt;
  }
  if (txn.status !== "GATEWAY_CONFIRMED") {
    throw new ConflictError("Only a gateway-confirmed transaction can be verified.");
  }
  if (!txn.gatewayRef) {
    throw new ConflictError("Gateway reference is missing; verification cannot proceed.");
  }

  const receipt = await db.$transaction(async (tx) => {
    const now = new Date();
    await tx.paymentTransaction.update({
      where: { id: txn.id },
      data: { status: "VERIFIED", verifiedAt: now },
    });

    const created = await tx.paymentReceipt.create({
      data: {
        transactionId: txn.id,
        receiptNo: `RCPT-${now.getFullYear()}-${randomUUID().slice(0, 6).toUpperCase()}`,
        amount: txn.amount,
        issuedAt: now,
      },
    });

    const newBalance = Math.max(0, txn.case.currentOutstanding - txn.amount);
    const fullyPaid = newBalance <= 0.5;
    const previousStatus = txn.case.status;

    await tx.overdueCase.update({
      where: { id: txn.caseId },
      data: {
        currentOutstanding: newBalance,
        status: fullyPaid ? "PAID" : previousStatus,
        closedAt: fullyPaid ? now : txn.case.closedAt,
        lastActivityAt: now,
        version: { increment: 1 },
      },
    });

    if (fullyPaid && previousStatus !== "PAID") {
      await tx.caseStatusHistory.create({
        data: {
          caseId: txn.caseId,
          fromStatus: previousStatus,
          toStatus: "PAID",
          actorId: opts.actor?.id ?? null,
          note: `Verified payment ${txn.txnRef} cleared the balance.`,
        },
      });
    }

    await tx.reconciliationRecord.upsert({
      where: { transactionId: txn.id },
      create: {
        transactionId: txn.id,
        status: "MATCHED",
        notes: "Amount and gateway reference matched during verification.",
        resolvedAt: now,
      },
      update: {
        status: "MATCHED",
        notes: "Exception resolved by verified gateway amount match.",
        resolvedAt: now,
      },
    });

    const activePtp = await tx.promiseToPay.findFirst({
      where: { caseId: txn.caseId, status: "ACTIVE", amount: { lte: txn.amount } },
      orderBy: { promisedDate: "asc" },
    });
    if (activePtp) {
      await tx.promiseToPay.update({
        where: { id: activePtp.id },
        data: { status: "FULFILLED", fulfilledAt: now },
      });
      await recordAudit(
        {
          actor: opts.actor ?? null,
          action: "PTP_FULFILLED",
          entityType: "PromiseToPay",
          entityId: activePtp.id,
          caseId: txn.caseId,
          prev: { status: "ACTIVE" },
          next: { status: "FULFILLED", viaTransaction: txn.txnRef },
          source: opts.source ?? "PAYMENT_WEBHOOK",
        },
        tx
      );
    }

    await recordAudit(
      {
        actor: opts.actor ?? null,
        action: "PAYMENT_VERIFIED",
        entityType: "PaymentTransaction",
        entityId: txn.id,
        caseId: txn.caseId,
        prev: { status: txn.status, outstanding: txn.case.currentOutstanding },
        next: {
          status: "VERIFIED",
          amount: txn.amount,
          outstanding: newBalance,
          gatewayRef: txn.gatewayRef,
          gatewayEventId: opts.gatewayEventId ?? null,
          receiptNo: created.receiptNo,
        },
        source: opts.source ?? "WEB_APP",
      },
      tx
    );

    await notifyBranchManagers(
      txn.case.branchId,
      {
        title: fullyPaid ? "Case paid in full" : "Payment verified",
        body: `${txn.case.caseCode} · ₹${txn.amount.toLocaleString("en-IN")} verified${fullyPaid ? " · case marked paid" : ""}.`,
        kind: "PAYMENT",
        href: `/portfolio/${txn.caseId}?tab=payments`,
      },
      tx
    );

    return created;
  });

  return receipt;
}

export async function refundPayment(
  input: { transactionId: string; reason: string },
  user: SessionUser
) {
  assertPermission(user, "payments.reconcile");
  const txn = await db.paymentTransaction.findUnique({
    where: { id: input.transactionId },
    include: { case: { include: { branch: true, borrower: true } }, receipt: true },
  });
  if (!txn) throw new NotFoundError("Transaction not found.");
  const allowed = canAccessCase(user, {
    assignedAgentId: txn.case.assignedAgentId,
    branchId: txn.case.branchId,
    branchRegion: txn.case.branch.region,
  });
  if (!allowed) throw new NotFoundError("Transaction not found.");
  if (txn.status !== "VERIFIED") throw new ConflictError("Only a verified payment can be refunded.");
  if (!input.reason.trim()) throw new ConflictError("A refund reason is required.");

  await db.$transaction(async (tx) => {
    const now = new Date();
    await tx.paymentTransaction.update({
      where: { id: txn.id },
      data: { status: "REFUNDED", failureReason: `Refunded: ${input.reason}` },
    });
    const restored = txn.case.currentOutstanding + txn.amount;
    await tx.overdueCase.update({
      where: { id: txn.caseId },
      data: {
        currentOutstanding: restored,
        status: txn.case.status === "PAID" ? "IN_PROGRESS" : txn.case.status,
        closedAt: null,
        lastActivityAt: now,
        version: { increment: 1 },
      },
    });
    if (txn.case.status === "PAID") {
      await tx.caseStatusHistory.create({
        data: {
          caseId: txn.caseId,
          fromStatus: "PAID",
          toStatus: "IN_PROGRESS",
          actorId: user.id,
          note: `Payment ${txn.txnRef} refunded; balance restored.`,
        },
      });
    }
    await tx.reconciliationRecord.upsert({
      where: { transactionId: txn.id },
      create: {
        transactionId: txn.id,
        status: "RESOLVED",
        notes: `Refund recorded: ${input.reason}`,
        resolvedById: user.id,
        resolvedAt: now,
      },
      update: {
        status: "RESOLVED",
        notes: `Refund recorded: ${input.reason}`,
        resolvedById: user.id,
        resolvedAt: now,
      },
    });
    await recordAudit(
      {
        actor: user,
        action: "PAYMENT_REFUNDED",
        entityType: "PaymentTransaction",
        entityId: txn.id,
        caseId: txn.caseId,
        prev: { status: "VERIFIED", outstanding: txn.case.currentOutstanding },
        next: { status: "REFUNDED", outstanding: restored, reason: input.reason, receiptNo: txn.receipt?.receiptNo },
        source: "WEB_APP",
      },
      tx
    );
    await notifyBranchManagers(
      txn.case.branchId,
      {
        title: "Payment refunded",
        body: `${txn.case.caseCode} · ₹${txn.amount.toLocaleString("en-IN")} refunded. Case balance restored.`,
        kind: "PAYMENT",
        href: `/portfolio/${txn.caseId}?tab=payments`,
      },
      tx
    );
  });

  return { status: "REFUNDED" };
}

export async function resolveReconciliation(
  input: { reconciliationId: string; note: string },
  user: SessionUser
) {
  assertPermission(user, "payments.reconcile");
  const record = await db.reconciliationRecord.findUnique({
    where: { id: input.reconciliationId },
    include: { transaction: { include: { case: { include: { branch: true } } } } },
  });
  if (!record) throw new NotFoundError("Reconciliation record not found.");
  const canAccess = canAccessCase(user, {
    assignedAgentId: record.transaction.case.assignedAgentId,
    branchId: record.transaction.case.branchId,
    branchRegion: record.transaction.case.branch.region,
  });
  if (!canAccess) throw new NotFoundError("Reconciliation record not found.");
  if (!input.note.trim()) throw new ConflictError("A resolution note is required.");

  await db.$transaction(async (tx) => {
    await tx.reconciliationRecord.update({
      where: { id: record.id },
      data: {
        status: "RESOLVED",
        notes: `${record.notes ?? ""} — Resolution: ${input.note}`.trim(),
        resolvedById: user.id,
        resolvedAt: new Date(),
      },
    });
    await recordAudit(
      {
        actor: user,
        action: "CASE_UPDATED",
        entityType: "ReconciliationRecord",
        entityId: record.id,
        caseId: record.transaction.caseId,
        prev: { status: record.status },
        next: { status: "RESOLVED", note: input.note },
        source: "WEB_APP",
      },
      tx
    );
  });

  return { status: "RESOLVED" };
}
