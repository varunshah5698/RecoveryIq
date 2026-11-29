import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, Lock, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { getPaymentByToken } from "@/lib/payments-service";
import { PayNow } from "@/components/payments/pay-now";
import { formatINR } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Secure payment",
  robots: { index: false, follow: false },
};

export default async function PublicPayPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let txn: Awaited<ReturnType<typeof getPaymentByToken>>;
  try {
    txn = await getPaymentByToken(token);
  } catch {
    notFound();
  }

  const borrowerFirst = txn.case.borrower.name.split(" ")[0];

  return (
    <main id="main" className="min-h-[100dvh] bg-mist">
      <div className="mx-auto flex min-h-[100dvh] max-w-[1000px] flex-col px-5 py-6 sm:px-8">
        <div className="flex items-center justify-between">
          <Logo />
          <span className="rounded-full border border-ink/15 bg-white px-3 py-1 text-[10px] font-medium text-muted">Secure payment</span>
        </div>

        <div className="grid flex-1 items-center gap-6 py-8 lg:grid-cols-[1fr_1fr]">
          <div className="relative overflow-hidden rounded-[30px] border border-ink bg-lime p-6 sm:p-8">
            <div className="absolute inset-0 dot-grid-lime opacity-30" aria-hidden />
            <div className="relative">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/20 bg-white/50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]">
                <Lock className="h-3 w-3" /> RecoverIQ secure link
              </span>
              <h1 className="mt-4 text-[clamp(2rem,4.5vw,3.2rem)] font-medium leading-[1.02]">
                A clear way to settle your overdue balance.
              </h1>
              <p className="mt-3 max-w-md text-[13px] leading-relaxed text-ink/65">
                Hello {borrowerFirst}. This single-use link belongs to case {txn.case.caseCode} and shows only the
                details needed to complete this payment.
              </p>
              <div className="mt-6 rounded-2xl border border-ink bg-white/80 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[9.5px] uppercase tracking-wider text-muted">Outstanding</p>
                    <p className="num mt-1 text-[24px] font-semibold">{formatINR(txn.case.currentOutstanding)}</p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-lime">
                    <BadgeCheck className="h-5 w-5" />
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[10.5px]">
                  <div className="rounded-lg bg-mist px-2.5 py-2">
                    <p className="text-[9px] text-muted">Account</p>
                    <p className="num font-medium">{txn.case.loanAccount.accountNumberMasked}</p>
                  </div>
                  <div className="rounded-lg bg-mist px-2.5 py-2">
                    <p className="text-[9px] text-muted">Branch</p>
                    <p className="font-medium">{txn.case.branch.name}</p>
                  </div>
                </div>
              </div>
              <p className="mt-4 flex items-center gap-1.5 text-[10px] text-ink/50">
                <ShieldCheck className="h-3.5 w-3.5" /> Your account number and phone number are never shown on this page.
              </p>
            </div>
          </div>

          <div>
            <PayNow
              token={token}
              amount={txn.amount}
              status={txn.status}
              receiptNo={txn.receipt?.receiptNo ?? null}
              caseCode={txn.case.caseCode}
            />
            <p className="mt-4 text-center text-[9.5px] leading-relaxed text-muted">
              This is a demonstration payment page. RecoverIQ is a demo product and does not process real payments.
            </p>
            <p className="mt-3 text-center text-[9.5px] text-muted">
              Need help? Contact the branch that issued this link. <Link href="/" className="underline">About RecoverIQ</Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
