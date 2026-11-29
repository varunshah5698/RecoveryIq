import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import type { SessionUser } from "./auth";
import { ApiError, ConflictError, NotFoundError, PermissionError } from "./errors";
import { recordAudit, notifyUser } from "./audit";
import { PERMISSIONS } from "./constants";
import {
  captureRazorpayPayment,
  createRazorpayOrder,
  fetchRazorpayPayment,
  razorpayKeyId,
  verifyPaymentSignature,
} from "./razorpay";

export const loanApplicationInclude = {
  borrower: true,
  repayments: { orderBy: { createdAt: "desc" } },
} satisfies Prisma.LoanApplicationInclude;

export type FullLoanApplication = Prisma.LoanApplicationGetPayload<{ include: typeof loanApplicationInclude }>;

export function emiFor(principal: number, annualRate: number, months: number) {
  if (!principal || !months) return 0;
  const monthlyRate = annualRate / 12 / 100;
  if (monthlyRate === 0) return Math.round(principal / months);
  const growth = Math.pow(1 + monthlyRate, months);
  return Math.round((principal * monthlyRate * growth) / (growth - 1));
}

export function loanSummary(application: {
  amount: number;
  sanctionedAmount: number | null;
  interestRate: number | null;
  tenureMonths: number;
  tenureApproved: number | null;
  emiAmount: number | null;
  repayments: { amount: number; status: string }[];
}) {
  const principal = application.sanctionedAmount ?? 0;
  const months = application.tenureApproved ?? application.tenureMonths;
  const rate = application.interestRate ?? 0;
  const emi = application.emiAmount ?? (principal ? emiFor(principal, rate, months) : 0);
  const totalPayable = principal ? Math.round(emi * months) : 0;
  const paid = application.repayments
    .filter((repayment) => repayment.status === "PAID")
    .reduce((sum, repayment) => sum + repayment.amount, 0);
  const outstanding = Math.max(0, Math.round((totalPayable - paid) * 100) / 100);
  return {
    principal,
    months,
    rate,
    emi,
    totalPayable,
    paid,
    outstanding,
    progress: totalPayable ? Math.min(100, Math.round((paid / totalPayable) * 100)) : 0,
  };
}

export function applicationReference() {
  const year = new Date().getFullYear();
  return `RIQ-LN-${year}-${randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

async function borrowerFor(user: SessionUser) {
  if (user.role !== "BORROWER" || !user.borrowerId) {
    throw new PermissionError("This area is only available to borrower accounts.");
  }
  const borrower = await db.borrower.findUnique({ where: { id: user.borrowerId } });
  if (!borrower) throw new NotFoundError("Borrower profile not found.");
  return borrower;
}

export async function getBorrowerApplications(user: SessionUser) {
  const borrower = await borrowerFor(user);
  const applications = await db.loanApplication.findMany({
    where: { borrowerId: borrower.id },
    orderBy: { createdAt: "desc" },
    include: { repayments: { orderBy: { createdAt: "desc" } } },
  });
  return { borrower, applications };
}

export async function createLoanApplication(
  input: {
    amount: number;
    purpose: string;
    tenureMonths: number;
    monthlyIncome: number;
    employment: string;
  },
  user: SessionUser
) {
  const borrower = await borrowerFor(user);
  const active = await db.loanApplication.findFirst({
    where: { borrowerId: borrower.id, status: { in: ["SUBMITTED", "UNDER_REVIEW", "APPROVED"] } },
    select: { reference: true, status: true },
  });
  if (active) {
    throw new ConflictError(
      `You already have an open request (${active.reference}). Finish it before you apply again.`
    );
  }

  const application = await db.loanApplication.create({
    data: {
      reference: applicationReference(),
      borrowerId: borrower.id,
      amount: Math.round(input.amount),
      purpose: input.purpose.trim(),
      tenureMonths: input.tenureMonths,
      monthlyIncome: Math.round(input.monthlyIncome),
      employment: input.employment,
      status: "SUBMITTED",
    },
  });

  await recordAudit({
    actor: user,
    action: "LOAN_APPLICATION_CREATED",
    entityType: "LoanApplication",
    entityId: application.id,
    next: {
      reference: application.reference,
      amount: application.amount,
      tenureMonths: application.tenureMonths,
      purpose: application.purpose,
    },
    source: "BORROWER_PORTAL",
  });

  const reviewers = await db.user.findMany({
    where: { role: { in: [...PERMISSIONS["applications.view"]] }, active: true },
    select: { id: true },
  });
  if (reviewers.length) {
    await db.notification.createMany({
      data: reviewers.map((reviewer) => ({
        userId: reviewer.id,
        title: "New loan request",
        body: `${application.reference}: ${borrower.name} requested ₹${application.amount.toLocaleString("en-IN")} for ${application.tenureMonths} months.`,
        kind: "LOAN",
        href: "/applications",
      })),
    });
  }

  return application;
}

export async function decideLoanApplication(
  input: {
    applicationId: string;
    decision: "APPROVE" | "REJECT";
    sanctionedAmount?: number;
    interestRate?: number;
    tenureMonths?: number;
    note?: string;
  },
  user: SessionUser
) {
  const application = await db.loanApplication.findUnique({
    where: { id: input.applicationId },
    include: { borrower: true },
  });
  if (!application) throw new NotFoundError("Loan request not found.");
  if (!["SUBMITTED", "UNDER_REVIEW"].includes(application.status)) {
    throw new ConflictError("This request has already been decided.");
  }

  if (input.decision === "REJECT") {
    if (!input.note?.trim()) throw new ConflictError("Add a short reason for the decision.");
    const updated = await db.loanApplication.update({
      where: { id: application.id },
      data: {
        status: "REJECTED",
        decisionNote: input.note.trim(),
        decidedAt: new Date(),
      },
    });
    await notifyBorrower(application.borrowerId, {
      title: "Loan request update",
      body: `${application.reference}: the request was not approved. ${input.note.trim()}`,
      href: "/borrower",
    });
    await recordAudit({
      actor: user,
      action: "LOAN_APPLICATION_DECIDED",
      entityType: "LoanApplication",
      entityId: application.id,
      prev: { status: application.status },
      next: { status: "REJECTED", note: input.note.trim() },
    });
    return updated;
  }

  const sanctionedAmount = Math.round(input.sanctionedAmount ?? application.amount);
  if (sanctionedAmount < 1000 || sanctionedAmount > application.amount) {
    throw new ConflictError("Sanctioned amount must be between ₹1,000 and the requested amount.");
  }
  const interestRate = input.interestRate ?? 14;
  if (interestRate < 0 || interestRate > 36) {
    throw new ConflictError("Interest rate must be between 0% and 36%.");
  }
  const tenureMonths = input.tenureMonths ?? application.tenureMonths;
  const emiAmount = emiFor(sanctionedAmount, interestRate, tenureMonths);

  const updated = await db.loanApplication.update({
    where: { id: application.id },
    data: {
      status: "APPROVED",
      sanctionedAmount,
      interestRate,
      tenureApproved: tenureMonths,
      emiAmount,
      decisionNote: input.note?.trim() || null,
      decidedAt: new Date(),
    },
  });

  await notifyBorrower(application.borrowerId, {
    title: "Your funds are approved",
    body: `${application.reference}: ₹${sanctionedAmount.toLocaleString("en-IN")} sanctioned at ${interestRate}% for ${tenureMonths} months. EMI ₹${emiAmount.toLocaleString("en-IN")}.`,
    href: "/borrower",
  });
  await recordAudit({
    actor: user,
    action: "LOAN_APPLICATION_DECIDED",
    entityType: "LoanApplication",
    entityId: application.id,
    prev: { status: application.status },
    next: {
      status: "APPROVED",
      sanctionedAmount,
      interestRate,
      tenureMonths,
      emiAmount,
    },
  });
  return updated;
}

async function notifyBorrower(
  borrowerId: string,
  data: { title: string; body: string; kind?: string; href?: string }
) {
  const account = await db.user.findUnique({ where: { borrowerId }, select: { id: true } });
  if (!account) return;
  await notifyUser(account.id, { ...data, kind: data.kind ?? "LOAN" });
}

export async function createRepaymentOrder(
  input: { applicationId: string; amount?: number },
  user: SessionUser
) {
  const borrower = await borrowerFor(user);
  const application = await db.loanApplication.findUnique({
    where: { id: input.applicationId },
    include: { repayments: true, borrower: true },
  });
  if (!application || application.borrowerId !== borrower.id) {
    throw new NotFoundError("Loan request not found.");
  }
  if (application.status !== "APPROVED") {
    throw new ConflictError("This loan is not open for repayment yet.");
  }
  const keyId = razorpayKeyId();
  if (!keyId) {
    throw new ApiError(503, "Razorpay test keys are not configured.", "GATEWAY_NOT_CONFIGURED");
  }

  const summary = loanSummary(application);
  if (summary.outstanding <= 0) throw new ConflictError("This loan is already fully repaid.");

  const amount = Math.round((input.amount ?? summary.emi) * 100) / 100;
  if (!Number.isFinite(amount) || amount < 1) {
    throw new ConflictError("Enter a repayment amount of at least ₹1.");
  }
  if (amount > summary.outstanding + 1) {
    throw new ConflictError("The amount exceeds the outstanding balance.");
  }

  const receipt = `riq_${randomUUID().replace(/-/g, "").slice(0, 24)}`;
  const order = await createRazorpayOrder({
    amount,
    receipt,
    notes: {
      application: application.reference,
      borrower: borrower.name,
      kind: "loan_repayment",
    },
  });

  await db.repaymentOrder.create({
    data: {
      applicationId: application.id,
      borrowerId: borrower.id,
      receipt,
      orderId: order.id,
      amount,
      currency: "INR",
      status: "CREATED",
    },
  });

  return {
    orderId: order.id,
    amount,
    currency: order.currency,
    keyId,
    receipt,
    applicationRef: application.reference,
    name: borrower.name,
    email: user.email,
  };
}

export async function confirmRepayment(
  input: { orderId: string; paymentId: string; signature: string },
  user: SessionUser
) {
  const borrower = await borrowerFor(user);
  const order = await db.repaymentOrder.findUnique({
    where: { orderId: input.orderId },
    include: { application: { include: { repayments: true } } },
  });
  if (!order || order.borrowerId !== borrower.id) {
    throw new NotFoundError("Repayment order not found.");
  }
  if (order.status === "PAID") {
    const summary = loanSummary(order.application);
    return {
      alreadyVerified: true,
      receipt: order.receipt,
      applicationStatus: order.application.status,
      outstanding: summary.outstanding,
    };
  }

  if (!verifyPaymentSignature(input)) {
    throw new ApiError(400, "Payment signature verification failed.", "INVALID_SIGNATURE");
  }

  let payment = await fetchRazorpayPayment(input.paymentId);
  if (payment.order_id !== order.orderId) {
    throw new ConflictError("This payment does not belong to the repayment order.");
  }
  if (payment.amount !== Math.round(order.amount * 100)) {
    throw new ConflictError("The paid amount does not match the repayment order.");
  }
  if (payment.status === "authorized") {
    payment = await captureRazorpayPayment(input.paymentId, payment.amount);
  }
  if (!["captured", "authorized"].includes(payment.status)) {
    await db.repaymentOrder.update({
      where: { id: order.id },
      data: { status: "FAILED", paymentId: input.paymentId, failureReason: `Gateway status: ${payment.status}` },
    });
    throw new ConflictError(`Razorpay reported the payment as ${payment.status}. No credit was applied.`);
  }

  const now = new Date();
  const result = await db.$transaction(async (tx) => {
    await tx.repaymentOrder.update({
      where: { id: order.id },
      data: {
        status: "PAID",
        paymentId: input.paymentId,
        method: payment.method,
        signatureVerified: true,
        paidAt: now,
      },
    });

    const paidTotal =
      order.application.repayments
        .filter((repayment) => repayment.id !== order.id && repayment.status === "PAID")
        .reduce((sum, repayment) => sum + repayment.amount, 0) + order.amount;

    const summary = loanSummary(order.application);
    const applicationStatus = paidTotal >= summary.totalPayable - 0.5 ? "REPAID" : "APPROVED";

    await tx.loanApplication.update({
      where: { id: order.applicationId },
      data: { status: applicationStatus },
    });

    await recordAudit(
      {
        actor: user,
        action: "LOAN_REPAYMENT_VERIFIED",
        entityType: "RepaymentOrder",
        entityId: order.id,
        next: {
          application: order.application.reference,
          amount: order.amount,
          paymentId: input.paymentId,
          method: payment.method,
          status: applicationStatus,
          gateway: "RAZORPAY",
        },
        source: "BORROWER_PORTAL",
      },
      tx
    );

    return {
      applicationStatus,
      outstanding: Math.max(0, Math.round((summary.totalPayable - paidTotal) * 100) / 100),
    };
  });

  const account = await db.user.findUnique({ where: { borrowerId: borrower.id }, select: { id: true } });
  if (account) {
    await notifyUser(account.id, {
      title: result.applicationStatus === "REPAID" ? "Loan fully repaid" : "Repayment received",
      body:
        result.applicationStatus === "REPAID"
          ? `${order.application.reference}: ₹${order.amount.toLocaleString("en-IN")} received. Your loan is fully repaid.`
          : `${order.application.reference}: ₹${order.amount.toLocaleString("en-IN")} received via Razorpay. Outstanding ₹${result.outstanding.toLocaleString("en-IN")}.`,
      kind: "PAYMENT",
      href: "/borrower",
    });
  }

  return {
    alreadyVerified: false,
    receipt: order.receipt,
    paymentId: input.paymentId,
    applicationStatus: result.applicationStatus,
    outstanding: result.outstanding,
  };
}
