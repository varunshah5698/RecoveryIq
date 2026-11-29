import { cache } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { loanSummary } from "@/lib/loan-service";
import type {
  BorrowerApplication,
  BorrowerPortalData,
  BorrowerProfile,
  RepaymentInstallment,
} from "@/lib/borrower-types";

const OPEN_STATUSES = new Set(["SUBMITTED", "UNDER_REVIEW", "APPROVED"]);

function addMonths(date: Date, months: number) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, date.getUTCDate()));
}

export function buildSchedule(
  application: BorrowerApplication,
  now = new Date()
): RepaymentInstallment[] {
  const { months, emi, totalPayable, paid } = application.summary;
  if (!months || !emi) return [];

  const base = new Date(application.decidedAt ?? application.createdAt);
  let allocated = paid;
  let nextAssigned = false;

  return Array.from({ length: months }, (_, index) => {
    const amount = index === months - 1 ? Math.max(0, totalPayable - emi * (months - 1)) : emi;
    const paidAmount = Math.min(amount, Math.max(0, allocated));
    allocated -= paidAmount;
    const dueDate = addMonths(base, index + 1);
    const isPaid = paidAmount >= amount - 0.5;

    let status: RepaymentInstallment["status"] = "UPCOMING";
    if (isPaid) {
      status = "PAID";
    } else if (dueDate.getTime() < now.getTime()) {
      status = "OVERDUE";
    } else if (!nextAssigned) {
      status = "NEXT";
      nextAssigned = true;
    }

    return {
      number: index + 1,
      dueDate: dueDate.toISOString(),
      amount,
      paidAmount: Math.round(paidAmount * 100) / 100,
      status,
    };
  });
}

export const getBorrowerPortalData = cache(
  async (nextPath: string): Promise<BorrowerPortalData> => {
    const user = await requireUser(nextPath);
    if (user.role !== "BORROWER") redirect("/dashboard");

    const record = user.borrowerId
      ? await db.borrower.findUnique({
          where: { id: user.borrowerId },
          include: {
            applications: {
              orderBy: { createdAt: "desc" },
              include: { repayments: { orderBy: { createdAt: "desc" } } },
            },
          },
        })
      : null;

    if (!record) {
      return {
        user: { name: user.name, email: user.email },
        borrower: null,
        applications: [],
        activeLoan: null,
        closedLoan: null,
        latestLoan: null,
        openApplication: null,
        nextPayment: null,
        totals: { approved: 0, paid: 0, outstanding: 0, open: 0, progress: 0 },
      };
    }

    const borrower: BorrowerProfile = {
      name: record.name,
      email: record.email,
      city: record.city,
      state: record.state,
      pincode: record.pincode,
      phoneMasked: record.phoneMasked,
      language: record.language,
      createdAt: record.createdAt.toISOString(),
    };

    const applications: BorrowerApplication[] = record.applications.map((application) => ({
      id: application.id,
      reference: application.reference,
      amount: application.amount,
      purpose: application.purpose,
      tenureMonths: application.tenureMonths,
      monthlyIncome: application.monthlyIncome,
      employment: application.employment,
      status: application.status,
      sanctionedAmount: application.sanctionedAmount,
      interestRate: application.interestRate,
      tenureApproved: application.tenureApproved,
      emiAmount: application.emiAmount,
      decisionNote: application.decisionNote,
      decidedAt: application.decidedAt?.toISOString() ?? null,
      createdAt: application.createdAt.toISOString(),
      summary: loanSummary(application),
      repayments: application.repayments.map((repayment) => ({
        id: repayment.id,
        amount: repayment.amount,
        status: repayment.status,
        receipt: repayment.receipt,
        paymentId: repayment.paymentId,
        method: repayment.method,
        createdAt: repayment.createdAt.toISOString(),
        paidAt: repayment.paidAt?.toISOString() ?? null,
      })),
    }));

    const activeLoan = applications.find((application) => application.status === "APPROVED") ?? null;
    const closedLoan = applications.find((application) => application.status === "REPAID") ?? null;
    const latestLoan = activeLoan ?? closedLoan;
    const openApplication =
      applications.find((application) => OPEN_STATUSES.has(application.status)) ?? null;

    const totals = applications.reduce(
      (accumulator, application) => {
        if (["APPROVED", "REPAID"].includes(application.status)) {
          accumulator.approved += application.summary.principal;
          accumulator.outstanding += application.summary.outstanding;
        }
        accumulator.paid += application.summary.paid;
        if (OPEN_STATUSES.has(application.status)) accumulator.open += 1;
        return accumulator;
      },
      { approved: 0, paid: 0, outstanding: 0, open: 0, progress: 0 }
    );

    const portfolioPayable = applications
      .filter((application) => ["APPROVED", "REPAID"].includes(application.status))
      .reduce((sum, application) => sum + application.summary.totalPayable, 0);
    totals.progress = portfolioPayable
      ? Math.min(100, Math.round((totals.paid / portfolioPayable) * 100))
      : 0;

    const nextPayment =
      (activeLoan &&
        (buildSchedule(activeLoan).find(
          (installment) => installment.status === "NEXT" || installment.status === "OVERDUE"
        ) ??
          null)) ||
      null;

    return {
      user: { name: user.name, email: user.email },
      borrower,
      applications,
      activeLoan,
      closedLoan,
      latestLoan,
      openApplication,
      nextPayment,
      totals,
    };
  }
);
