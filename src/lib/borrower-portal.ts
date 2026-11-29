import { cache } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { loanSummary } from "@/lib/loan-service";
import { buildSchedule } from "@/lib/loan-schedule";
import type { BorrowerApplication, BorrowerPortalData, BorrowerProfile } from "@/lib/borrower-types";

export { buildSchedule };

const OPEN_STATUSES = new Set(["SUBMITTED", "UNDER_REVIEW", "APPROVED"]);

export const getBorrowerPortalData = cache(
  async (nextPath: string): Promise<BorrowerPortalData> => {
    const user = await requireUser(nextPath);
    if (user.role !== "BORROWER") redirect("/dashboard");

    const includeApplications = {
      applications: {
        orderBy: { createdAt: "desc" as const },
        include: { repayments: { orderBy: { createdAt: "desc" as const } } },
      },
    };

    const record =
      (user.borrowerId
        ? await db.borrower.findUnique({
            where: { id: user.borrowerId },
            include: includeApplications,
          })
        : null) ??
      // shortcut: identity now comes from Convex, so a session can carry an id this
      // SQLite snapshot does not have. Match by email until the borrower slice moves.
      (user.email
        ? await db.borrower.findFirst({
            where: { email: user.email },
            include: includeApplications,
          })
        : null);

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
      address: record.address ?? null,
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
