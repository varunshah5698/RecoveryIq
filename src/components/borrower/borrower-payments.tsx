import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  CreditCard,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { EmptyPanel, MetricCard, PageHeader, PaymentStatus } from "@/components/borrower/borrower-ui";
import type { BorrowerPortalData } from "@/lib/borrower-types";
import { formatDate, formatINR } from "@/lib/utils";

export function BorrowerPayments({ data }: { data: BorrowerPortalData }) {
  const payments = data.applications
    .flatMap((application) =>
      application.repayments.map((repayment) => ({
        ...repayment,
        applicationRef: application.reference,
      }))
    )
    .sort(
      (a, b) =>
        new Date(b.paidAt ?? b.createdAt).getTime() - new Date(a.paidAt ?? a.createdAt).getTime()
    );
  const paid = payments.filter((payment) => payment.status === "PAID");
  const paidTotal = paid.reduce((sum, payment) => sum + payment.amount, 0);
  const lastPayment = paid[0] ?? null;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-14 pt-5 lg:px-6">
      <PageHeader
        eyebrow="Payments"
        title="Payment history"
        description="Every repayment receipt, kept together so you can check what was paid and when."
        action={
          <Link href="/borrower/repayments" className={buttonStyles("outline", "md")}>
            Repayment schedule <ArrowUpRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <MetricCard
          label="Total repaid"
          value={formatINR(paidTotal)}
          note="verified payments"
          icon={<BadgeCheck className="h-3.5 w-3.5" />}
        />
        <MetricCard
          label="Receipts"
          value={String(paid.length)}
          note={paid.length === 1 ? "payment" : "payments"}
          icon={<ReceiptText className="h-3.5 w-3.5" />}
        />
        <MetricCard
          label="Last payment"
          value={lastPayment ? formatDate(lastPayment.paidAt ?? lastPayment.createdAt) : "—"}
          note={lastPayment ? formatINR(lastPayment.amount) : "No payments yet"}
          icon={<CalendarClock className="h-3.5 w-3.5" />}
        />
        <MetricCard
          label="Outstanding"
          value={formatINR(data.totals.outstanding)}
          note="across open loans"
          icon={<CreditCard className="h-3.5 w-3.5" />}
        />
      </div>

      {payments.length === 0 ? (
        <div className="mt-3">
          <EmptyPanel
            icon={<ReceiptText className="h-5 w-5" />}
            title="No payments yet"
            body="Your receipts appear here after Razorpay verifies each repayment. You can pay from the repayment schedule."
            action={
              <Link href="/borrower/repayments" className={buttonStyles("primary", "md")}>
                View schedule <ArrowUpRight className="h-4 w-4" />
              </Link>
            }
          />
        </div>
      ) : (
        <section className="mt-3 overflow-hidden rounded-[24px] border border-ink/12 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-4 py-3">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Receipts</p>
              <h2 className="mt-0.5 text-[15px] font-semibold">All payments</h2>
            </div>
            <p className="text-[9.5px] text-muted">Newest first</p>
          </div>

          <div className="hidden sm:block">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-line-soft text-[8.5px] uppercase tracking-wider text-muted">
                  <th className="px-4 py-2 font-medium">Receipt</th>
                  <th className="px-4 py-2 font-medium">Loan</th>
                  <th className="px-4 py-2 font-medium">Date</th>
                  <th className="px-4 py-2 font-medium">Method</th>
                  <th className="px-4 py-2 text-right font-medium">Amount</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id} className="border-b border-line-soft last:border-0">
                    <td className="max-w-[210px] truncate px-4 py-2.5 font-mono text-[9.5px]">
                      {payment.receipt}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[9px] text-muted">
                      {payment.applicationRef}
                    </td>
                    <td className="px-4 py-2.5 text-[10px] text-muted">
                      {formatDate(payment.paidAt ?? payment.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 text-[10px] font-medium">
                      {payment.method ?? "Razorpay"}
                    </td>
                    <td className="num px-4 py-2.5 text-right text-[11px] font-semibold">
                      {formatINR(payment.amount)}
                    </td>
                    <td className="px-4 py-2.5">
                      <PaymentStatus status={payment.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-line-soft sm:hidden">
            {payments.map((payment) => (
              <li key={payment.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-[9.5px]">{payment.receipt}</p>
                    <p className="mt-0.5 text-[9px] text-muted">
                      {payment.applicationRef} · {formatDate(payment.paidAt ?? payment.createdAt)}
                    </p>
                  </div>
                  <p className="num shrink-0 text-[12px] font-semibold">{formatINR(payment.amount)}</p>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[9px] text-muted">{payment.method ?? "Razorpay"}</span>
                  <PaymentStatus status={payment.status} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sage/25 bg-[#EDF6EF] px-4 py-3">
        <p className="flex items-center gap-1.5 text-[10px] text-ink/65">
          <ShieldCheck className="h-3.5 w-3.5 text-sage" />
          Receipts are generated only after the server verifies the Razorpay signature.
        </p>
        <span className="text-[9px] text-muted">Test mode · no real money moves</span>
      </div>
    </div>
  );
}
