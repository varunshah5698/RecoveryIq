import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { loanSummary } from "@/lib/loan-service";
import { ApplicationsBoard } from "@/components/applications/applications-board";

export const metadata: Metadata = { title: "Loan requests" };

export default async function ApplicationsPage() {
  const user = await requireRole(["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"], "/applications");

  const applications = await db.loanApplication.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      borrower: { select: { name: true, city: true, state: true, pincode: true } },
      repayments: { orderBy: { createdAt: "desc" } },
    },
  });

  return (
    <main id="main">
      <ApplicationsBoard
        viewer={user.name}
        applications={applications.map((application) => ({
          id: application.id,
          reference: application.reference,
          status: application.status,
          amount: application.amount,
          sanctionedAmount: application.sanctionedAmount,
          interestRate: application.interestRate,
          tenureMonths: application.tenureApproved ?? application.tenureMonths,
          requestedTenure: application.tenureMonths,
          emiAmount: application.emiAmount,
          purpose: application.purpose,
          employment: application.employment,
          monthlyIncome: application.monthlyIncome,
          decisionNote: application.decisionNote,
          createdAt: application.createdAt.toISOString(),
          decidedAt: application.decidedAt?.toISOString() ?? null,
          borrower: application.borrower,
          summary: loanSummary(application),
          repayments: application.repayments.map((repayment) => ({
            id: repayment.id,
            amount: repayment.amount,
            status: repayment.status,
            method: repayment.method,
            paidAt: repayment.paidAt?.toISOString() ?? null,
          })),
        }))}
      />
    </main>
  );
}
