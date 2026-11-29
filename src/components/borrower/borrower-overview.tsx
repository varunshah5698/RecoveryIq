import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  CalendarClock,
  CheckCircle2,
  Clock3,
  FileText,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { RepayButton, RequestFundsButton } from "@/components/borrower/borrower-actions";
import { EmptyPanel } from "@/components/borrower/borrower-ui";
import { BalanceCurve, MoneyDonut } from "@/components/borrower/borrower-money-viz";
import { Sparkline } from "@/components/charts/chart-kit";
import { CHART_COLORS } from "@/lib/chart-colors";
import { buildSchedule, monthLabel } from "@/lib/loan-schedule";
import type { BorrowerPortalData, RepaymentInstallment } from "@/lib/borrower-types";
import { formatDate, formatINR } from "@/lib/utils";

const EMI_TONE: Record<RepaymentInstallment["status"], { cell: string; dot: string; label: string }> = {
  PAID: { cell: "border-lime-deep/50 bg-lime/30", dot: "bg-ink", label: "Paid" },
  NEXT: { cell: "border-ink bg-ink text-white", dot: "bg-lime", label: "Next" },
  UPCOMING: { cell: "border-ink/10 bg-mist/50", dot: "bg-ink/20", label: "Upcoming" },
  OVERDUE: { cell: "border-coral/40 bg-[#FBEAE4]", dot: "bg-coral", label: "Overdue" },
};

export function BorrowerOverview({
  data,
  razorpayKeyId,
}: {
  data: BorrowerPortalData;
  razorpayKeyId: string | null;
}) {
  const { borrower, activeLoan, closedLoan, openApplication, nextPayment, totals } = data;
  if (!borrower) return null;

  const firstName = data.user.name.split(/\s+/)[0] ?? data.user.name;
  const schedule = activeLoan ? buildSchedule(activeLoan) : [];
  const next = nextPayment ?? schedule.find((item) => item.status === "NEXT") ?? null;
  const paidCount = schedule.filter((item) => item.status === "PAID").length;

  const totalPayable = activeLoan?.summary.totalPayable ?? 0;
  const principal = activeLoan?.summary.principal ?? 0;
  const interest = Math.max(0, totalPayable - principal);
  const emi = activeLoan?.summary.emi ?? 0;
  const balanceValues = [totalPayable, ...schedule.map((item) => Math.max(0, totalPayable - item.number * emi))];

  let running = totalPayable;
  const balanceChart = [
    { month: "Now", balance: running },
    ...schedule.map((item) => {
      running = Math.max(0, Math.round(running - item.amount));
      return { month: monthLabel(item.dueDate), balance: running };
    }),
  ];

  const payments = data.applications
    .flatMap((application) =>
      application.repayments.map((repayment) => ({ ...repayment, applicationRef: application.reference }))
    )
    .filter((repayment) => repayment.status === "PAID")
    .sort((a, b) => new Date(b.paidAt ?? b.createdAt).getTime() - new Date(a.paidAt ?? a.createdAt).getTime());

  const headline = activeLoan
    ? "Your loan is on track."
    : openApplication
      ? "Your request is with the credit team."
      : closedLoan
        ? "Your loan is fully repaid."
        : "Start your first request.";
  const body = activeLoan
    ? "Pay an EMI or clear the balance early. Every payment is verified before the balance moves."
    : openApplication
      ? `Request ${openApplication.reference} is waiting for a decision. We will notify you when it is recorded.`
      : closedLoan
        ? "You have cleared this loan. You can request funds again whenever you need them."
        : "Request funds, track the decision and repay online. No branch visit or paperwork.";

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-16 pt-5 lg:px-6">
      <section className="relative overflow-hidden rounded-[32px] border border-ink bg-ink text-white">
        <div className="absolute inset-0 dot-grid-lime opacity-[0.08]" aria-hidden />
        <div className="absolute -right-32 -top-40 h-96 w-96 rounded-full bg-lime/15 blur-[110px]" aria-hidden />
        <div className="absolute -bottom-40 -left-24 h-80 w-80 rounded-full bg-sky/10 blur-[100px]" aria-hidden />

        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-lime">
                <Wallet className="h-3 w-3" /> Borrower portal
              </span>
              <span className="rounded-full border border-white/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-white/45">
                {borrower.city} · {borrower.pincode}
              </span>
              {activeLoan ? (
                <span className="rounded-full border border-white/10 px-2.5 py-1 font-mono text-[9px] text-white/45">
                  {activeLoan.reference}
                </span>
              ) : null}
            </div>

            <h1 className="mt-5 text-[clamp(2.1rem,4vw,3.15rem)] font-medium leading-[1.02] tracking-[-0.025em]">
              Namaste, {firstName}.
              <br />
              <span className="text-lime">{headline}</span>
            </h1>
            <p className="mt-3 max-w-lg text-[12.5px] leading-relaxed text-white/50">{body}</p>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              {activeLoan ? (
                <RepayButton
                  application={activeLoan}
                  keyId={razorpayKeyId}
                  label="Repay with Razorpay"
                  size="lg"
                />
              ) : openApplication ? (
                <Link href="/borrower/requests" className={buttonStyles("primary", "lg")}>
                  View request <ArrowUpRight className="h-4 w-4" />
                </Link>
              ) : (
                <RequestFundsButton size="lg" hasOpenApplication={Boolean(openApplication)} />
              )}
              <Link
                href={activeLoan ? "/borrower/repayments" : "/borrower/requests"}
                className={buttonStyles(
                  "outline",
                  "lg",
                  "border-white/25 bg-white/[0.06] text-white hover:bg-white/[0.12]"
                )}
              >
                {activeLoan ? "Repayment schedule" : "Your requests"}
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[9.5px] text-white/35">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3 w-3 text-lime" /> Razorpay verified
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="h-3 w-3 text-lime" /> No credit check on repayments
              </span>
            </p>
          </div>

          <div className="relative rounded-[26px] border border-white/12 bg-white/[0.055] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/45">
                {activeLoan ? "Outstanding to repay" : openApplication ? "Amount requested" : "Total repaid"}
              </p>
              {activeLoan ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-lime px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-ink">
                  <span className="h-1 w-1 rounded-full bg-ink" /> On track
                </span>
              ) : null}
            </div>

            <p className="num mt-2 text-[clamp(2rem,4vw,2.7rem)] font-medium leading-none tracking-[-0.03em]">
              {formatINR(
                activeLoan ? activeLoan.summary.outstanding : openApplication ? openApplication.amount : totals.paid
              )}
            </p>

            {activeLoan ? (
              <>
                <div className="mt-4 h-14">
                  <Sparkline data={balanceValues} color={CHART_COLORS.lime} height={56} />
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.08em] text-white/35">
                  <span>Today</span>
                  <span>After {schedule.length} EMIs</span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2.5">
                    <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-white/40">Next EMI</p>
                    <p className="num mt-1 text-[14px] font-semibold">
                      {formatINR(next?.amount ?? activeLoan.summary.emi)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2.5">
                    <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-white/40">Due</p>
                    <p className="mt-1 text-[12px] font-semibold">{next ? formatDate(next.dueDate) : "All paid"}</p>
                  </div>
                </div>

                <div className="mt-4 border-t border-white/10 pt-3">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-white/45">
                      <span className="num font-semibold text-white">{activeLoan.summary.progress}%</span> repaid
                    </span>
                    <span className="num text-white/35">{formatINR(totalPayable)} total</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-lime"
                      style={{ width: `${Math.max(2, activeLoan.summary.progress)}%` }}
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="mt-3 text-[11px] leading-relaxed text-white/45">
                  {openApplication
                    ? `Submitted ${formatDate(openApplication.createdAt)}. The decision appears here and in Requests.`
                    : closedLoan
                      ? "Closed after full repayment. Every receipt stays in Payments."
                      : "No active loan. Request funds and the credit team reviews your application."}
                </p>
                <div className="mt-4">
                  {openApplication ? (
                    <Link
                      href="/borrower/requests"
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-lime"
                    >
                      See request status <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  ) : closedLoan ? (
                    <Link
                      href="/borrower/payments"
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-lime"
                    >
                      View payments <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  ) : (
                    <RequestFundsButton size="sm" hasOpenApplication={false} />
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { label: "Requests", value: String(data.applications.length), note: `${totals.open} active`, icon: FileText },
          { label: "Approved credit", value: formatINR(totals.approved), note: "sanctioned", icon: TrendingUp },
          { label: "Repaid so far", value: formatINR(totals.paid), note: "verified payments", icon: ReceiptText },
          { label: "Outstanding", value: formatINR(totals.outstanding), note: "across open loans", icon: Banknote },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="group relative overflow-hidden rounded-2xl border border-ink/10 bg-white p-4 transition-colors hover:border-ink/25"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted">{card.label}</p>
                <Icon className="h-3.5 w-3.5 text-ink/20 transition-colors group-hover:text-ink/40" />
              </div>
              <p className="num mt-2 text-[22px] font-semibold leading-none tracking-[-0.02em]">{card.value}</p>
              <p className="mt-1.5 text-[9.5px] text-muted">{card.note}</p>
            </div>
          );
        })}
      </div>

      {activeLoan ? (
        <div className="mt-3 grid items-start gap-3 lg:grid-cols-[1.42fr_0.92fr]">
          <div className="space-y-3">
            <section className="rounded-2xl border border-ink/12 bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Repayment curve</p>
                  <h2 className="mt-0.5 text-[16px] font-semibold tracking-tight">Balance over your tenure</h2>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                    Projected from your EMI schedule, assuming every instalment lands on time.
                  </p>
                </div>
                <span className="rounded-full border border-ink/10 bg-mist/60 px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
                  {schedule.length} months
                </span>
              </div>
              <div className="mt-4">
                <BalanceCurve
                  height={182}
                  points={balanceChart.map((point) => ({
                    key: point.month,
                    label: point.month,
                    value: point.balance,
                  }))}
                />
              </div>
              <p className="mt-3 border-t border-line-soft pt-2 text-[9.5px] text-muted">
                {paidCount} of {schedule.length} instalments paid · {formatINR(activeLoan.summary.outstanding)} left
              </p>
            </section>

            <section className="rounded-2xl border border-ink/12 bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">EMI calendar</p>
                  <h2 className="mt-0.5 text-[16px] font-semibold tracking-tight">Every instalment, at a glance</h2>
                </div>
                <Link
                  href="/borrower/repayments"
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted hover:text-ink"
                >
                  Full schedule <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
                {schedule.map((item) => {
                  const tone = EMI_TONE[item.status];
                  return (
                    <div
                      key={item.number}
                      className={`rounded-xl border px-2.5 py-2 ${tone.cell}`}
                      title={`${formatDate(item.dueDate)} · ${formatINR(item.amount)}`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-mono text-[8.5px] uppercase tracking-[0.08em] ${
                            item.status === "NEXT" ? "text-white/50" : "text-muted"
                          }`}
                        >
                          {monthLabel(item.dueDate)}
                        </span>
                        <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} aria-hidden />
                      </div>
                      <p className="num mt-1.5 text-[11px] font-semibold leading-none">
                        {formatINR(item.amount, { compact: true })}
                      </p>
                      <p className={`mt-1 text-[8.5px] ${item.status === "NEXT" ? "text-white/45" : "text-muted"}`}>
                        {tone.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-ink bg-ink p-5 text-white">
              <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-lime/15 blur-2xl" aria-hidden />
              <div className="relative flex items-center justify-between">
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/45">Next payment</p>
                <CalendarClock className="h-4 w-4 text-lime" />
              </div>
              <p className="num relative mt-2 text-[32px] font-medium leading-none tracking-[-0.03em]">
                {formatINR(next?.amount ?? activeLoan.summary.emi)}
              </p>
              <p className="relative mt-1.5 text-[10.5px] text-white/45">
                {next ? `EMI ${next.number} · due ${formatDate(next.dueDate)}` : "All EMIs are paid"}
              </p>
              <div className="relative mt-4">
                <RepayButton
                  application={activeLoan}
                  keyId={razorpayKeyId}
                  label="Pay securely"
                  size="sm"
                  className="w-full"
                />
              </div>
              <p className="relative mt-2.5 flex items-center justify-center gap-1.5 text-[9px] text-white/35">
                <ShieldCheck className="h-2.5 w-2.5" /> Razorpay test mode · server-verified
              </p>
            </div>

            <section className="rounded-2xl border border-ink/12 bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Where the money goes</p>
                <Link href="/borrower/loan" className="text-[9.5px] font-semibold text-muted hover:text-ink">
                  Loan
                </Link>
              </div>
              <div className="mt-2 flex items-center justify-center py-1">
                <MoneyDonut principal={principal} interest={interest} total={totalPayable} />
              </div>
              <dl className="mt-1 divide-y divide-line-soft">
                {[
                  { label: "Principal", value: principal, color: CHART_COLORS.ink },
                  { label: "Interest", value: interest, color: CHART_COLORS.limeDeep },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-2 py-2">
                    <dt className="flex items-center gap-2 text-[10.5px] text-muted">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: row.color }} />
                      {row.label}
                    </dt>
                    <dd className="num text-[11px] font-semibold">
                      {formatINR(row.value)}
                      <span className="ml-1.5 text-[9px] font-normal text-muted">
                        {Math.round((row.value / Math.max(1, totalPayable)) * 100)}%
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-1 border-t border-line-soft pt-2 text-[9px] leading-relaxed text-muted">
                {activeLoan.summary.rate}% per year · {activeLoan.summary.months} months · EMI{" "}
                {formatINR(activeLoan.summary.emi)}
              </p>
            </section>

            <section className="rounded-2xl border border-ink/12 bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Recent payments</p>
                <Link href="/borrower/payments" className="text-[9.5px] font-semibold text-muted hover:text-ink">
                  View all
                </Link>
              </div>
              {payments.length ? (
                <ul className="mt-2 divide-y divide-line-soft">
                  {payments.slice(0, 3).map((payment) => (
                    <li key={payment.id} className="flex items-center justify-between gap-3 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mist">
                          <ReceiptText className="h-3.5 w-3.5 text-ink/60" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[10.5px] font-semibold">{payment.receipt}</p>
                          <p className="text-[9px] text-muted">{formatDate(payment.paidAt ?? payment.createdAt)}</p>
                        </div>
                      </div>
                      <p className="num shrink-0 text-[11px] font-semibold">{formatINR(payment.amount)}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                  No payments yet. Receipts appear here after each successful repayment.
                </p>
              )}
            </section>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-2xl border border-ink/12 bg-white p-4 sm:p-6">
          <EmptyPanel
            icon={<Sparkles className="h-5 w-5" />}
            title={
              openApplication
                ? "Your request is being reviewed"
                : closedLoan
                  ? "Ready to borrow again?"
                  : "No requests yet"
            }
            body={
              openApplication
                ? `Request ${openApplication.reference} for ${formatINR(openApplication.amount)} is with the credit team.`
                : closedLoan
                  ? "Your last loan is closed. Start a new request when you need funds."
                  : "Tell us how much you need and what it is for. The credit team reviews it, sets your EMI and you repay online."
            }
            action={
              openApplication ? (
                <Link href="/borrower/requests" className={buttonStyles("outline", "md")}>
                  View request <ArrowUpRight className="h-4 w-4" />
                </Link>
              ) : (
                <RequestFundsButton label="Request funds" hasOpenApplication={false} />
              )
            }
          />
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ink/10 bg-white px-4 py-3">
        <p className="flex items-center gap-1.5 text-[10px] text-muted">
          <CheckCircle2 className="h-3.5 w-3.5 text-sage" /> Every payment is verified before your balance changes.
        </p>
        <span className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[10px] text-muted">
            <Clock3 className="h-3 w-3" /> {paidCount}/{schedule.length || "—"} EMIs paid
          </span>
          <Link href="/borrower/profile" className="text-[10px] font-semibold text-muted hover:text-ink">
            Account & security <ArrowUpRight className="inline h-3 w-3" />
          </Link>
        </span>
      </div>
    </div>
  );
}

