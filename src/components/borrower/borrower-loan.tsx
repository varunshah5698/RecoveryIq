import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  FileText,
  Lock,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { RepayButton, RequestFundsButton } from "@/components/borrower/borrower-actions";
import { EmptyPanel, InfoRow, StatusBadge } from "@/components/borrower/borrower-ui";
import { Sparkline } from "@/components/charts/chart-kit";
import { MoneyDonut, StackedMonths } from "@/components/borrower/borrower-money-viz";
import { CHART_COLORS } from "@/lib/chart-colors";
import { amortization, buildSchedule, monthLabel } from "@/lib/loan-schedule";
import type { BorrowerPortalData, RepaymentInstallment } from "@/lib/borrower-types";
import { formatDate, formatINR } from "@/lib/utils";

const INSTALLMENT_TONE: Record<RepaymentInstallment["status"], string> = {
  PAID: "bg-lime/40 text-ink",
  NEXT: "bg-ink text-white",
  UPCOMING: "bg-mist text-muted",
  OVERDUE: "bg-[#FBEAE4] text-coral",
};

export function BorrowerLoan({
  data,
  razorpayKeyId,
}: {
  data: BorrowerPortalData;
  razorpayKeyId: string | null;
}) {
  const loan = data.activeLoan ?? data.closedLoan;
  const openApplication = data.openApplication;

  if (!loan) {
    return (
      <div className="mx-auto w-full max-w-[1180px] px-4 pb-16 pt-5 lg:px-6">
        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Your loan</p>
        <h1 className="mt-1.5 text-[clamp(1.8rem,3vw,2.4rem)] font-medium leading-[1.03]">Loan details</h1>
        <div className="mt-4 rounded-2xl border border-ink/12 bg-white p-4 sm:p-6">
          <EmptyPanel
            icon={<Wallet className="h-5 w-5" />}
            title="No loan to show yet"
            body={
              openApplication
                ? `Request ${openApplication.reference} is still with the credit team. Loan terms appear here after approval.`
                : "Request funds and the credit team will review your application. Once approved, your terms and EMI appear here."
            }
            action={
              openApplication ? (
                <Link href="/borrower/requests" className={buttonStyles("outline", "md")}>
                  View request <ArrowUpRight className="h-4 w-4" />
                </Link>
              ) : (
                <RequestFundsButton label="Request funds" />
              )
            }
          />
        </div>
      </div>
    );
  }

  const schedule = buildSchedule(loan);
  const rows = amortization(loan);
  const next = data.nextPayment ?? schedule.find((item) => item.status === "NEXT") ?? null;
  const paidCount = schedule.filter((item) => item.status === "PAID").length;

  const { principal, rate, months, emi, totalPayable, paid, outstanding, progress } = loan.summary;
  const interest = Math.max(0, totalPayable - principal);
  const balanceLeft = [outstanding, ...rows.map((row) => row.balance)];
  const firstDue = schedule[0]?.dueDate;
  const lastDue = schedule[schedule.length - 1]?.dueDate;
  const lastPayment = loan.repayments
    .filter((repayment) => repayment.status === "PAID")
    .sort((a, b) => new Date(b.paidAt ?? b.createdAt).getTime() - new Date(a.paidAt ?? a.createdAt).getTime())[0];

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-16 pt-5 lg:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Loan agreement</p>
          <h1 className="mt-1.5 flex flex-wrap items-center gap-2.5 text-[clamp(1.8rem,3vw,2.4rem)] font-medium leading-[1.03]">
            {loan.reference}
            <StatusBadge status={loan.status} />
          </h1>
          <p className="mt-1.5 max-w-xl text-[12px] leading-relaxed text-muted">
            Sanctioned {formatINR(principal)} at {rate}% per year over {months} months.
          </p>
        </div>
        {loan.status === "APPROVED" ? (
          <RepayButton application={loan} keyId={razorpayKeyId} label="Repay loan" size="md" />
        ) : null}
      </div>

      {/* Hero */}
      <section className="relative mt-4 overflow-hidden rounded-[32px] border border-ink bg-ink text-white">
        <div className="absolute inset-0 dot-grid-lime opacity-[0.07]" aria-hidden />
        <div className="absolute -right-24 -top-28 h-80 w-80 rounded-full bg-lime/12 blur-[100px]" aria-hidden />

        <div className="relative grid gap-7 p-6 sm:p-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/40">
              {loan.status === "REPAID" ? "Closed loan" : "Outstanding to repay"}
            </p>
            <p className="num mt-2 text-[clamp(2.3rem,4.6vw,3.3rem)] font-medium leading-none tracking-[-0.035em]">
              {formatINR(loan.status === "REPAID" ? 0 : outstanding)}
            </p>

            <div className="mt-4 h-12 max-w-sm">
              <Sparkline data={balanceLeft} color={CHART_COLORS.lime} height={48} />
            </div>

            <div className="mt-2 flex max-w-sm items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.08em] text-white/35">
              <span>Now</span>
              <span>{months} months</span>
            </div>

            <div className="mt-5 max-w-sm">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-white/45">
                  <span className="num font-semibold text-white">{progress}%</span> repaid
                </span>
                <span className="num text-white/35">
                  {formatINR(paid)} of {formatINR(totalPayable)}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-lime"
                  style={{ width: `${Math.max(2, progress)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Sanctioned", value: formatINR(principal) },
              { label: "Interest rate", value: `${rate}% p.a.` },
              { label: "Tenure", value: `${months} months` },
              { label: "Monthly EMI", value: formatINR(emi) },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-white/10 bg-white/[0.05] px-3.5 py-3"
              >
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-white/40">{item.label}</p>
                <p className="num mt-1 text-[15px] font-semibold">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-3 grid items-start gap-3 lg:grid-cols-[1.42fr_0.92fr]">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[0.85fr_1.15fr]">
            <section className="rounded-2xl border border-ink/12 bg-white p-4">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Cost of credit</p>
              <div className="mt-2 flex justify-center">
                <MoneyDonut principal={principal} interest={interest} total={totalPayable} size={132} stroke={13} />
              </div>
              <dl className="divide-y divide-line-soft">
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
              <p className="mt-3 rounded-xl bg-mist/60 px-3 py-2 text-[9.5px] leading-relaxed text-muted">
                You repay {formatINR(totalPayable)} for {formatINR(principal)} borrowed — {formatINR(interest)} is the
                cost of credit.
              </p>
            </section>

            <section className="rounded-2xl border border-ink/12 bg-white p-4">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">The agreement</p>
              <h2 className="mt-0.5 text-[16px] font-semibold tracking-tight">What you signed up for</h2>
              <div className="mt-2 grid gap-x-5">
                <InfoRow label="Requested" value={formatINR(loan.amount)} />
                <InfoRow label="Sanctioned" value={formatINR(principal)} />
                <InfoRow label="Interest rate" value={`${rate}% per year`} />
                <InfoRow label="Tenure" value={`${months} months`} />
                <InfoRow label="Monthly EMI" value={formatINR(emi)} />
                <InfoRow label="Total payable" value={formatINR(totalPayable)} />
                <InfoRow label="Repaid" value={formatINR(paid)} />
                <InfoRow
                  label="Outstanding"
                  value={formatINR(loan.status === "REPAID" ? 0 : outstanding)}
                />
              </div>
              <div className="mt-3 rounded-xl bg-mist/70 p-3">
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">Purpose</p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink/75">{loan.purpose}</p>
              </div>
              {loan.decisionNote ? (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-sage/25 bg-[#EDF6EF] px-3 py-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage" />
                  <div>
                    <p className="text-[9.5px] font-semibold text-sage">Credit team note</p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink/65">{loan.decisionNote}</p>
                  </div>
                </div>
              ) : null}
            </section>
          </div>

          <section className="rounded-2xl border border-ink/12 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Cost over time</p>
                <h2 className="mt-0.5 text-[16px] font-semibold tracking-tight">Principal and interest, month by month</h2>
                <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                  {firstDue && lastDue
                    ? `${monthLabel(firstDue)} → ${monthLabel(lastDue)} · reducing balance at ${rate}% per year.`
                    : "Reducing balance split of every EMI."}
                </p>
              </div>
              <span className="rounded-full border border-ink/10 bg-mist/60 px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
                {months} EMIs
              </span>
            </div>
            <div className="mt-4">
              <StackedMonths
                rows={rows.map((row) => ({
                  label: `M${row.number}`,
                  principal: row.principal,
                  interest: row.interest,
                }))}
              />
            </div>
            <p className="mt-3 border-t border-line-soft pt-2 text-[9.5px] text-muted">
              Interest is front-loaded: it starts at {formatINR(rows[0]?.interest ?? 0)} and falls as the balance
              shrinks.
            </p>
          </section>
        </div>

        <aside className="space-y-3">
          {loan.status === "APPROVED" ? (
            <div className="relative overflow-hidden rounded-2xl border border-ink bg-lime p-5">
              <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/40 blur-2xl" aria-hidden />
              <div className="relative flex items-center justify-between">
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink/55">Next payment</p>
                <CalendarClock className="h-4 w-4 text-ink/40" />
              </div>
              <p className="num relative mt-2 text-[32px] font-medium leading-none tracking-[-0.03em]">
                {formatINR(next?.amount ?? emi)}
              </p>
              <p className="relative mt-1.5 text-[10.5px] text-ink/55">
                {next ? `EMI ${next.number} · due ${formatDate(next.dueDate)}` : "All EMIs are paid"}
              </p>
              <div className="relative mt-4">
                <RepayButton
                  application={loan}
                  keyId={razorpayKeyId}
                  label="Repay with Razorpay"
                  size="sm"
                  className="w-full"
                />
              </div>
              <Link
                href="/borrower/repayments"
                className="relative mt-2.5 flex items-center justify-center gap-1 text-[10px] font-semibold text-ink/70 hover:text-ink"
              >
                Full schedule <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          ) : (
            <div className="rounded-2xl border border-sage/25 bg-[#EDF6EF] p-5">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold text-sage">
                <CheckCircle2 className="h-3.5 w-3.5" /> Loan closed
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-ink/65">
                This loan is fully repaid. Every receipt is kept in your payment history.
              </p>
              <Link
                href="/borrower/payments"
                className="mt-3 inline-flex items-center gap-1 text-[10.5px] font-semibold"
              >
                View payments <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          )}

          <div className="rounded-2xl border border-ink/12 bg-white p-4">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Key dates</p>
              <ShieldCheck className="h-3.5 w-3.5 text-ink/25" />
            </div>
            <div className="mt-1">
              <InfoRow label="Requested" value={formatDate(loan.createdAt)} />
              <InfoRow label="Decided" value={loan.decidedAt ? formatDate(loan.decidedAt) : "Pending"} />
              <InfoRow label="First EMI" value={firstDue ? formatDate(firstDue) : "—"} />
              <InfoRow
                label="Last payment"
                value={lastPayment ? formatDate(lastPayment.paidAt ?? lastPayment.createdAt) : "No payments yet"}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-ink/12 bg-white p-4">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Repayment progress</p>
              <span className="font-mono text-[9px] text-muted">
                {paidCount}/{schedule.length}
              </span>
            </div>
            <p className="num mt-2 text-[24px] font-semibold leading-none">{progress}%</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-mist">
              <div className="h-full rounded-full bg-ink" style={{ width: `${Math.max(2, progress)}%` }} />
            </div>
            <p className="mt-2 text-[9.5px] leading-relaxed text-muted">
              {paidCount} of {schedule.length} instalments cleared · {formatINR(outstanding)} remaining
            </p>
          </div>

          <div className="rounded-2xl border border-ink/12 bg-mist/60 p-4">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold">
              <Lock className="h-3.5 w-3.5 text-sage" /> Test-mode payments
            </p>
            <p className="mt-1 text-[9.5px] leading-relaxed text-muted">
              Use card <span className="num font-semibold text-ink">4100 2800 0000 1007</span>, any future expiry
              and CVV <span className="num font-semibold text-ink">123</span>. No real money moves.
            </p>
          </div>
        </aside>
      </div>

      {/* Schedule */}
      <section className="mt-3 overflow-hidden rounded-2xl border border-ink/12 bg-white">
        <div className="flex flex-wrap items-end justify-between gap-2 px-4 pb-3 pt-4 sm:px-5">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Repayment schedule</p>
            <h2 className="mt-0.5 text-[16px] font-semibold tracking-tight">All {schedule.length} instalments</h2>
          </div>
          <Link
            href="/borrower/repayments"
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted hover:text-ink"
          >
            Open schedule <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left">
            <thead>
              <tr className="border-y border-line-soft bg-mist/40">
                {["#", "Due date", "Amount", "Paid", "Status"].map((heading) => (
                  <th
                    key={heading}
                    className="px-4 py-2 font-mono text-[8.5px] font-medium uppercase tracking-[0.1em] text-muted sm:px-5"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {schedule.map((item) => (
                <tr key={item.number} className="border-b border-line-soft/70 last:border-0">
                  <td className="px-4 py-2.5 font-mono text-[10px] text-muted sm:px-5">
                    {String(item.number).padStart(2, "0")}
                  </td>
                  <td className="px-4 py-2.5 text-[11px] font-medium sm:px-5">{formatDate(item.dueDate)}</td>
                  <td className="num px-4 py-2.5 text-[11px] font-semibold sm:px-5">{formatINR(item.amount)}</td>
                  <td className="num px-4 py-2.5 text-[11px] text-muted sm:px-5">
                    {item.paidAmount > 0 ? formatINR(item.paidAmount) : "—"}
                  </td>
                  <td className="px-4 py-2.5 sm:px-5">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-semibold ${INSTALLMENT_TONE[item.status]}`}
                    >
                      {item.status === "NEXT"
                        ? "Next"
                        : item.status === "PAID"
                          ? "Paid"
                          : item.status === "OVERDUE"
                            ? "Overdue"
                            : "Upcoming"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ink/10 bg-white px-4 py-3">
        <p className="flex items-center gap-1.5 text-[10px] text-muted">
          <BadgeCheck className="h-3.5 w-3.5 text-sage" /> Questions about these terms? Contact your branch before
          paying.
        </p>
        <Link href="/borrower/repayments" className={buttonStyles("outline", "sm")}>
          View repayment schedule <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
