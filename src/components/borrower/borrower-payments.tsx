import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  ReceiptText,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { EmptyPanel, PageHeader, PaymentStatus } from "@/components/borrower/borrower-ui";
import { PaymentBars, SegmentedBar, StatStrip } from "@/components/borrower/borrower-charts";
import {
  largestPayment,
  monthlyPaymentSeries,
  paymentMethodBreakdown,
} from "@/lib/borrower-analytics";
import type { BorrowerPortalData } from "@/lib/borrower-types";
import { formatDate, formatINR } from "@/lib/utils";

const MONTH_HEADER = new Intl.DateTimeFormat("en-IN", {
  month: "long",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});
const MONTH_KEY = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  timeZone: "Asia/Kolkata",
});
const METHOD_LABELS: Record<string, string> = {
  UPI: "UPI",
  CARD: "Card",
  NETBANKING: "Netbanking",
  WALLET: "Wallet",
  EMI: "EMI",
  RAZORPAY: "Razorpay",
};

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
  const firstPayment = paid[paid.length - 1] ?? null;
  const largest = largestPayment(payments);
  const average = paid.length ? paidTotal / paid.length : 0;
  const successRate = payments.length ? Math.round((paid.length / payments.length) * 100) : 0;
  const months = monthlyPaymentSeries(payments, 6);
  const methods = paymentMethodBreakdown(payments);

  const groups = new Map<string, { label: string; total: number; items: typeof payments }>();
  for (const payment of payments) {
    const date = new Date(payment.paidAt ?? payment.createdAt);
    const key = MONTH_KEY.format(date);
    const group = groups.get(key) ?? { label: MONTH_HEADER.format(date), total: 0, items: [] };
    group.items.push(payment);
    if (payment.status === "PAID") group.total += payment.amount;
    groups.set(key, group);
  }

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-16 pt-5 lg:px-6">
      <PageHeader
        eyebrow="Payments"
        title="Payment history"
        description="Every verified repayment, receipt and payment pattern in one clean ledger."
        action={
          <Link href="/borrower/repayments" className={buttonStyles("outline", "md")}>
            Repayment schedule <ArrowUpRight className="h-4 w-4" />
          </Link>
        }
      />

      <section className="mt-4 grid overflow-hidden rounded-[32px] border border-ink/10 bg-white lg:grid-cols-[0.82fr_1.18fr]">
        <div className="relative overflow-hidden bg-ink p-6 text-white sm:p-8">
          <div className="absolute inset-0 dot-grid-lime opacity-[0.06]" aria-hidden />
          <div className="relative">
            <div className="flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-lime">
                <TrendingUp className="h-3 w-3" /> Lifetime repaid
              </p>
              <BadgeCheck className="h-4 w-4 text-lime" />
            </div>
            <p className="num mt-5 text-[clamp(2.4rem,4.5vw,3.3rem)] font-medium leading-none">
              {formatINR(paidTotal)}
            </p>
            <p className="mt-2 text-[10.5px] text-white/45">
              across {paid.length} verified {paid.length === 1 ? "receipt" : "receipts"}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10">
              <div className="bg-white/[0.04] px-3 py-2.5">
                <p className="text-[8px] uppercase tracking-[0.1em] text-white/30">Average</p>
                <p className="num mt-1 text-[13px] font-semibold">{formatINR(average)}</p>
              </div>
              <div className="bg-white/[0.04] px-3 py-2.5">
                <p className="text-[8px] uppercase tracking-[0.1em] text-white/30">Success rate</p>
                <p className="num mt-1 text-[13px] font-semibold">{successRate}%</p>
              </div>
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-[9px] text-white/35">
              <ShieldCheck className="h-2.5 w-2.5" /> Server-verified Razorpay signature
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Activity</p>
              <h2 className="mt-1 text-[20px] font-medium tracking-[-0.01em]">Payment rhythm</h2>
              <p className="mt-1 text-[10.5px] text-muted">Verified amount by month.</p>
            </div>
            <span className="rounded-full border border-ink/10 bg-mist/60 px-2.5 py-1 text-[9px] font-semibold text-muted">
              Last 6 months
            </span>
          </div>
          <div className="mt-6">
            <PaymentBars points={months} height={190} />
          </div>
        </div>
      </section>

      <div className="mt-2">
        <StatStrip
          items={[
            {
              label: "Total repaid",
              value: formatINR(paidTotal, { compact: paidTotal >= 100000 }),
              note: `${paid.length} ${paid.length === 1 ? "receipt" : "receipts"}`,
              icon: <CheckCircle2 className="h-3.5 w-3.5" />,
            },
            {
              label: "Last payment",
              value: lastPayment ? formatDate(lastPayment.paidAt ?? lastPayment.createdAt) : "—",
              note: lastPayment ? formatINR(lastPayment.amount) : "No payments yet",
              icon: <CalendarClock className="h-3.5 w-3.5" />,
            },
            {
              label: "Largest",
              value: largest ? formatINR(largest.amount) : "—",
              note: largest ? formatDate(largest.paidAt ?? largest.createdAt) : "No payments yet",
              icon: <ReceiptText className="h-3.5 w-3.5" />,
            },
            {
              label: "Outstanding",
              value: formatINR(data.totals.outstanding, { compact: data.totals.outstanding >= 100000 }),
              note: "across open loans",
              icon: <CreditCard className="h-3.5 w-3.5" />,
            },
          ]}
        />
      </div>

      <div className="mt-3 grid items-start gap-3 lg:grid-cols-[1.25fr_0.75fr]">
        <section className="rounded-[28px] border border-ink/10 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Mix</p>
              <h2 className="mt-1 text-[18px] font-semibold">How you pay</h2>
              <p className="mt-1 text-[10.5px] text-muted">Share of verified amount by payment method.</p>
            </div>
            <span className="rounded-full border border-ink/10 bg-mist/60 px-2.5 py-1 text-[9px] font-semibold text-muted">
              {methods.length} {methods.length === 1 ? "method" : "methods"}
            </span>
          </div>
          {methods.length ? (
            <div className="mt-6">
              <SegmentedBar
                segments={methods.map((method, index) => ({
                  ...method,
                  className: index === 0 ? "bg-ink" : index === 1 ? "bg-lime-deep" : "bg-ink/25",
                }))}
              />
            </div>
          ) : (
            <p className="mt-4 text-[10.5px] leading-relaxed text-muted">
              Method analytics appear after your first verified repayment.
            </p>
          )}
        </section>

        <section className="rounded-[28px] border border-ink/10 bg-[#F7F8EF] p-5 sm:p-6">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Ledger profile</p>
          <h2 className="mt-1 text-[18px] font-semibold">At a glance</h2>
          <dl className="mt-4 space-y-3">
            {[
              { label: "First payment", value: firstPayment ? formatDate(firstPayment.paidAt ?? firstPayment.createdAt) : "—" },
              { label: "Most recent", value: lastPayment ? formatDate(lastPayment.paidAt ?? lastPayment.createdAt) : "—" },
              { label: "Average receipt", value: paid.length ? formatINR(average) : "—" },
              { label: "Largest receipt", value: largest ? formatINR(largest.amount) : "—" },
            ].map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-3 border-b border-ink/10 pb-2 last:border-0 last:pb-0">
                <dt className="text-[10px] text-muted">{row.label}</dt>
                <dd className="num text-right text-[11px] font-semibold">{row.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[9px] leading-relaxed text-muted">
            {successRate === 100
              ? "Every repayment attempt has been verified."
              : `${successRate}% of repayment attempts reached a verified state.`}
          </p>
        </section>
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
        <section className="mt-3 overflow-hidden rounded-[28px] border border-ink/10 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 px-5 py-4">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Receipts</p>
              <h2 className="mt-0.5 text-[16px] font-semibold">Payment ledger</h2>
            </div>
            <div className="flex items-center gap-3 text-[9px] text-muted">
              <span>{payments.length} {payments.length === 1 ? "entry" : "entries"}</span>
              <span className="h-3 w-px bg-ink/10" />
              <span>Newest first</span>
            </div>
          </div>

          <div className="hidden sm:block">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-ink/10 text-[8px] uppercase tracking-[0.12em] text-muted">
                  <th className="px-5 py-2.5 font-medium">Receipt</th>
                  <th className="px-5 py-2.5 font-medium">Loan</th>
                  <th className="px-5 py-2.5 font-medium">Date</th>
                  <th className="px-5 py-2.5 font-medium">Method</th>
                  <th className="px-5 py-2.5 text-right font-medium">Amount</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              {[...groups.entries()].map(([key, group]) => (
                <tbody key={key}>
                  <tr className="border-b border-ink/[0.06] bg-mist/50">
                    <td colSpan={4} className="px-5 py-2 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">
                      {group.label}
                    </td>
                    <td className="num px-5 py-2 text-right text-[9.5px] font-semibold">
                      {formatINR(group.total)}
                    </td>
                    <td className="px-5 py-2 text-[8.5px] text-muted">{group.items.length} {group.items.length === 1 ? "payment" : "payments"}</td>
                  </tr>
                  {group.items.map((payment) => (
                    <tr key={payment.id} className="border-b border-ink/[0.06] last:border-0 hover:bg-mist/25">
                      <td className="max-w-[230px] px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-lime/20">
                            <ReceiptText className="h-3 w-3" />
                          </span>
                          <span className="truncate font-mono text-[9.5px] font-medium">{payment.receipt}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 font-mono text-[9px] text-muted">{payment.applicationRef}</td>
                      <td className="px-5 py-3 text-[10px] text-muted">
                        {formatDate(payment.paidAt ?? payment.createdAt)}
                      </td>
                      <td className="px-5 py-3 text-[10px] font-medium">
                        {METHOD_LABELS[(payment.method ?? "RAZORPAY").toUpperCase()] ?? "Razorpay"}
                      </td>
                      <td className="num px-5 py-3 text-right text-[11px] font-semibold">
                        {formatINR(payment.amount)}
                      </td>
                      <td className="px-5 py-3">
                        <PaymentStatus status={payment.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>

          <ul className="sm:hidden">
            {[...groups.entries()].map(([key, group]) => (
              <li key={key}>
                <div className="flex items-center justify-between border-y border-ink/[0.06] bg-mist/50 px-5 py-2">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">{group.label}</p>
                  <p className="num text-[9.5px] font-semibold">{formatINR(group.total)}</p>
                </div>
                <ul className="divide-y divide-ink/[0.06]">
                  {group.items.map((payment) => (
                    <li key={payment.id} className="px-5 py-3">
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
                        <span className="text-[9px] text-muted">
                          {METHOD_LABELS[(payment.method ?? "RAZORPAY").toUpperCase()] ?? "Razorpay"}
                        </span>
                        <PaymentStatus status={payment.status} />
                      </div>
                    </li>
                  ))}
                </ul>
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
