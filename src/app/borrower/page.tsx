import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { loanSummary } from "@/lib/loan-service";
import { razorpayKeyId } from "@/lib/razorpay";
import { BorrowerPortal } from "@/components/borrower/borrower-portal";

export const metadata: Metadata = { title: "Borrower portal" };

export default async function BorrowerPage() {
  const user = await requireUser("/borrower");
  if (user.role !== "BORROWER") redirect("/dashboard");

  const borrower = user.borrowerId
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

  if (!borrower) {
    return (
      <div className="mx-auto w-full max-w-[1180px] px-4 py-10 lg:px-6">
        <div className="rounded-[24px] border border-ink/15 bg-white p-8 text-center">
          <h1 className="text-xl font-medium">Your borrower profile is not linked</h1>
          <p className="mt-2 text-[12px] text-muted">
            This login has no borrower record. Create a borrower account from the login page, or contact your branch.
          </p>
        </div>
      </div>
    );
  }

  const applications = borrower.applications.map((application) => {
    const summary = loanSummary(application);
    return {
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
      summary,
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
    };
  });

  return (
    <BorrowerPortal
      user={{ name: user.name, email: user.email }}
      borrower={{
        name: borrower.name,
        city: borrower.city,
        state: borrower.state,
        pincode: borrower.pincode,
        phoneMasked: borrower.phoneMasked,
      }}
      applications={applications}
      razorpayKeyId={razorpayKeyId()}
    />
  );
}
