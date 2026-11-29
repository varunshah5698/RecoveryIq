import Link from "next/link";
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock3,
  CreditCard,
  Lock,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { RepayButton, RequestFundsButton } from "@/components/borrower/borrower-actions";
import { EmptyPanel, PageHeader } from "@/components/borrower/borrower-ui";
import { BalanceCurve, MoneyDonut } from "@/components/borrower/borrower-money-viz";
import { RepaymentRing } from "@/components/borrower/borrower-viz";
import { StatStrip } from "@/components/borrower/borrower-charts";
import { buildSchedule } from "@/lib/loan-schedule";
import { daysUntil, loanComposition, projectBalance } from "@/lib/borrower-analytics";
import type { BorrowerPortalData, RepaymentInstallment } from "@/lib/borrower-types";
import { cn, formatDate, formatINR } from "@/lib/utils";

const SHORT_DATE = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "2-digit",
  timeZone: "Asia/Kolkata",
});

function InstallmentStatus({ status }: { status: RepaymentInstallment["status"] }) {
  if (status === "PAID") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-sage/25 bg-[#EDF6EF] px-2 py-0.5 text-[9px] font-semibold text-sage">
        <CheckCircle2 className="h-2.5 w-2.5" /> Paid
      </span>
    );
  }
  if (status === "NEXT") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-lime-deep bg-lime px-2 py-0.5 text-[9px] font-semibold text-ink">
        <Clock3 className="h-2.5 w-2.5" /> Next
      </span>
    );
  }
  if (status === "OVERDUE") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-coral/30 bg-[#FBEAE4] px-2 py-0.5 text-[9px] font-semibold text-coral">
        <Clock3 className="h-2.5 w-2.5" /> Overdue
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-ink/10 bg-mist px-2 py-0.5 text-[9px] font-semibold text-muted">
      Upcoming
    </span>
  );
}

function runwayClass(status: RepaymentInstallment["status"]) {
  if (status === "PAID") return "border-ink bg-lime text-ink";
  if (status === "NEXT") return "border-ink bg-ink text-white";
  if (status === "OVERDUE") return "border-coral/40 bg-[#FBEAE4] text-coral";
  return "border-ink/10 bg-white text-ink";
}

export function BorrowerRepayments({
  data,
  razorpayKeyId,
}: {
  data: BorrowerPortalData;
  razorpayKeyId: string | null;
}) {
  const loan = data.activeLoan ?? data.latestLoan;
  const schedule = loan ? buildSchedule(loan) : [];
  const paidCount = schedule.filter((installment) => installment.status === "PAID").length;
  const composition = loan ? loanComposition(loan) : null;
  const balance = loan ? projectBalance(loan, schedule) : [];
  const daysToNext = data.nextPayment ? daysUntil(data.nextPayment.dueDate) : null;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-16 pt-5 lg:px-6">
      <PageHeader
        eyebrow="Repayments"
        title="Repayment schedule"
        description="Your EMI runway, balance trajectory and every instalment in one place."
        action={
          loan?.status === "APPROVED" ? (
            <RepayButton application={loan} keyId={razorpayKeyId} label="Pay next EMI" size="md" />
          ) : undefined
        }
      />

      {!loan ? (
        <div className="mt-4">
          <EmptyPanel
            icon={<CalendarClock className="h-5 w-5" />}
            title="No repayment schedule yet"
            body="Once a loan is approved, your EMI dates, amounts and balance trajectory appear here. You can pay each one through Razorpay."
            action={<RequestFundsButton label="Request funds" />}
          />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <section className="relative overflow-hidden rounded-[32px] bg-ink text-white">
            <div className="absolute inset-0 dot-grid-lime opacity-[0.07]" aria-hidden />
            <div className="relative grid lg:grid-cols-[1.05fr_0.55fr_0.8fr]">
              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-lime">
                    <Wallet className="h-3 w-3" /> Next EMI
                  </span>
                  <span className="rounded-full bg-white/[0.07] px-2.5 py-1 text-[9px] font-semibold text-white/45">
                    {loan.reference}
                  </span>
                </div>
                <p className="num mt-5 text-[clamp(2.5rem,5vw,3.6rem)] font-medium leading-none">
                  {formatINR(data.nextPayment?.amount ?? loan.summary.emi)}
                </p>
                <p className="mt-2 text-[11px] text-white/45">
                  {data.nextPayment
                    ? daysToNext !== null && daysToNext >= 0
                      ? `Due in ${daysToNext} day${daysToNext === 1 ? "" : "s"} · ${formatDate(data.nextPayment.dueDate)}`
                      : `Overdue by ${Math.abs(daysToNext ?? 0)} day${Math.abs(daysToNext ?? 0) === 1 ? "" : "s"} · ${formatDate(data.nextPayment.dueDate)}`
                    : "Every EMI is cleared. Nothing is due."}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {loan.status === "APPROVED" ? (
                    <RepayButton application={loan} keyId={razorpayKeyId} label="Pay securely" size="md" />
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDF6EF] px-3 py-1.5 text-[10px] font-semibold text-sage">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Loan fully repaid
                    </span>
                  )}
                  <Link
                    href="/borrower/payments"
                    className={buttonStyles(
                      "outline",
                      "md",
                      "border-white/20 bg-white/[0.05] text-white hover:bg-white/[0.12]"
                    )}
                  >
                    Receipts <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              <div className="flex items-center justify-center border-t border-white/10 p-6 lg:border-l lg:border-t-0">
                <RepaymentRing
                  progress={loan.summary.progress}
                  outstanding={loan.summary.outstanding}
                  totalPayable={loan.summary.totalPayable}
                />
              </div>

              <div className="grid grid-cols-2 gap-px border-t border-white/10 bg-white/10 lg:border-l lg:border-t-0">
                {[
                  { label: "Monthly EMI", value: formatINR(loan.summary.emi) },
                  { label: "Interest", value: `${loan.summary.rate}% p.a.` },
                  { label: "Tenure", value: `${loan.summary.months} months` },
                  { label: "Outstanding", value: formatINR(loan.summary.outstanding, { compact: true }) },
                ].map((item) => (
                  <div key={item.label} className="bg-ink px-5 py-4">
                    <p className="text-[8px] uppercase tracking-[0.12em] text-white/30">{item.label}</p>
                    <p className="num mt-1.5 text-[15px] font-semibold">{item.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <StatStrip
            items={[
              {
                label: "Total payable",
                value: formatINR(loan.summary.totalPayable, { compact: true }),
                note: "including interest",
                icon: <Wallet className="h-3.5 w-3.5" />,
              },
              {
                label: "Repaid so far",
                value: formatINR(loan.summary.paid, { compact: true }),
                note: `${paidCount} verified ${paidCount === 1 ? "EMI" : "EMIs"}`,
                icon: <CheckCircle2 className="h-3.5 w-3.5" />,
              },
              {
                label: "Principal",
                value: formatINR(loan.summary.principal, { compact: true }),
                note: "sanctioned amount",
                icon: <CreditCard className="h-3.5 w-3.5" />,
              },
              {
                label: "Interest",
                value: formatINR(composition?.interest ?? 0, { compact: true }),
                note: "over the full tenure",
                icon: <ShieldCheck className="h-3.5 w-3.5" />,
              },
            ]}
          />

          <section className="rounded-[28px] border border-ink/10 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Instalment runway</p>
                <h2 className="mt-1 text-[20px] font-medium tracking-[-0.01em]">Month by month</h2>
                <p className="mt-1 text-[10.5px] text-muted">
                  Each tile is one EMI. Lime is cleared, ink is next, coral needs attention.
                </p>
              </div>
              <div className="flex items-center gap-3 text-[8.5px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-lime-deep" /> Paid
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-ink" /> Next
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-ink/15" /> Upcoming
                </span>
              </div>
            </div>

            <ol className="mt-5 grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-12">
              {schedule.map((installment) => (
                <li
                  key={installment.number}
                  className={cn(
                    "relative rounded-xl border px-2 py-2.5 transition-transform hover:-translate-y-0.5",
                    runwayClass(installment.status)
                  )}
                  title={`EMI ${installment.number} · ${formatINR(installment.amount)} · ${formatDate(installment.dueDate)} · ${installment.status}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[7px] font-semibold uppercase tracking-[0.1em] opacity-55">EMI</span>
                    {installment.status === "NEXT" ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-lime" />
                    ) : installment.status === "PAID" ? (
                      <CheckCircle2 className="h-2.5 w-2.5" />
                    ) : null}
                  </div>
                  <p className="num mt-0.5 text-[16px] font-semibold leading-none">{installment.number}</p>
                  <p className="mt-1 text-[7.5px] opacity-60">{SHORT_DATE.format(new Date(installment.dueDate))}</p>
                  <span
                    className={cn(
                      "mt-1.5 block h-1 rounded-full",
                      installment.status === "PAID"
                        ? "bg-ink/70"
                        : installment.status === "NEXT"
                          ? "bg-lime"
                          : installment.status === "OVERDUE"
                            ? "bg-coral"
                            : "bg-ink/10"
                    )}
                  />
                  <span className="sr-only">
                    EMI {installment.number}, {formatINR(installment.amount)}, {formatDate(installment.dueDate)},{" "}
                    {installment.status.toLowerCase()}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <div className="grid items-start gap-3 lg:grid-cols-[1.3fr_0.7fr]">
            <section className="rounded-[28px] border border-ink/10 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Projection</p>
                  <h2 className="mt-1 text-[18px] font-semibold">Balance trajectory</h2>
                  <p className="mt-1 text-[10.5px] text-muted">How your outstanding falls with each remaining EMI.</p>
                </div>
                <span className="rounded-full border border-ink/10 bg-mist/60 px-2.5 py-1 text-[9px] font-semibold text-muted">
                  From today
                </span>
              </div>
              <div className="mt-5">
                <BalanceCurve points={balance} height={200} />
              </div>
              <p className="mt-2 flex items-start gap-1.5 text-[9px] leading-relaxed text-muted">
                <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-sage" />
                Projection assumes each EMI is paid in full on its due date. Part payments reduce the balance
                immediately but do not change the schedule.
              </p>
            </section>

            <aside className="rounded-[28px] border border-ink/10 bg-[#F7F8EF] p-5 sm:p-6">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Cost breakdown</p>
              <h2 className="mt-1 text-[18px] font-semibold">What you are paying for</h2>
              <div className="mt-4 flex items-center justify-center">
                <MoneyDonut
                  principal={loan.summary.principal}
                  interest={composition?.interest ?? 0}
                  total={loan.summary.totalPayable}
                />
              </div>
              <dl className="mt-3 divide-y divide-ink/10 border-t border-ink/10">
                {[
                  { label: "Principal", value: loan.summary.principal, color: "bg-ink" },
                  { label: "Interest", value: composition?.interest ?? 0, color: "bg-lime-deep" },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-2 py-2">
                    <dt className="flex items-center gap-2 text-[10px] text-muted">
                      <span className={`h-1.5 w-1.5 rounded-full ${row.color}`} />
                      {row.label}
                    </dt>
                    <dd className="num text-[11px] font-semibold">
                      {formatINR(row.value)}
                      <span className="ml-1.5 text-[9px] font-normal text-muted">
                        {Math.round((row.value / Math.max(1, loan.summary.totalPayable)) * 100)}%
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 border-t border-ink/10 pt-3 text-[9.5px] leading-relaxed text-muted">
                Interest is charged at {loan.summary.rate}% per year. Clearing early reduces the outstanding
                balance from the day Razorpay verifies your payment.
              </p>
            </aside>
          </div>

          <section className="overflow-hidden rounded-[28px] border border-ink/10 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 px-5 py-4">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Ledger</p>
                <h2 className="mt-0.5 text-[16px] font-semibold">Every instalment</h2>
              </div>
              <div className="flex items-center gap-2">
                <Link href="/borrower/loan" className={buttonStyles("outline", "sm")}>
                  Loan terms <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                {loan.status === "APPROVED" ? (
                  <RepayButton application={loan} keyId={razorpayKeyId} label="Pay" size="sm" />
                ) : null}
              </div>
            </div>

            <div className="hidden sm:block">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-ink/10 text-[8px] uppercase tracking-[0.12em] text-muted">
                    <th className="px-5 py-2.5 font-medium">EMI</th>
                    <th className="px-5 py-2.5 font-medium">Due date</th>
                    <th className="px-5 py-2.5 font-medium">Amount</th>
                    <th className="px-5 py-2.5 font-medium">Paid</th>
                    <th className="px-5 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {schedule.map((installment) => (
                    <tr
                      key={installment.number}
                      className={cn(
                        "border-b border-ink/[0.06] last:border-0",
                        installment.status === "NEXT" && "bg-lime/[0.09]"
                      )}
                    >
                      <td className="px-5 py-3 text-[10.5px] font-semibold">
                        {installment.number}
                        <span className="ml-1 font-normal text-muted">of {schedule.length}</span>
                      </td>
                      <td className="px-5 py-3 text-[10.5px] text-muted">{formatDate(installment.dueDate)}</td>
                      <td className="num px-5 py-3 text-[11px] font-semibold">{formatINR(installment.amount)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="num text-[10px] text-muted">
                            {installment.paidAmount > 0 ? formatINR(installment.paidAmount) : "—"}
                          </span>
                          <span className="h-1 w-12 overflow-hidden rounded-full bg-ink/10">
                            <span
                              className="block h-full rounded-full bg-lime-deep"
                              style={{
                                width: `${Math.min(100, (installment.paidAmount / installment.amount) * 100)}%`,
                              }}
                            />
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <InstallmentStatus status={installment.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-ink/[0.06] sm:hidden">
              {schedule.map((installment) => (
                <li
                  key={installment.number}
                  className={cn(
                    "flex items-center justify-between gap-3 px-5 py-3",
                    installment.status === "NEXT" && "bg-lime/[0.09]"
                  )}
                >
                  <div>
                    <p className="text-[11px] font-semibold">
                      EMI {installment.number} · {formatINR(installment.amount)}
                    </p>
                    <p className="mt-0.5 text-[9.5px] text-muted">{formatDate(installment.dueDate)}</p>
                  </div>
                  <InstallmentStatus status={installment.status} />
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-2 sm:grid-cols-3">
            {[
              {
                title: "Pay any amount",
                body: "Pay the full EMI, half of it, or clear the outstanding balance early.",
                icon: CreditCard,
              },
              {
                title: "Verified instantly",
                body: "Razorpay confirms the signature before your balance moves.",
                icon: ShieldCheck,
              },
              {
                title: "Receipt every time",
                body: "Each successful repayment lands in Payments with its receipt.",
                icon: CheckCircle2,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-2xl border border-ink/10 bg-white p-4">
                  <Icon className="h-4 w-4 text-ink/35" />
                  <p className="mt-2 text-[11px] font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-[9.5px] leading-relaxed text-muted">{item.body}</p>
                </div>
              );
            })}
          </div>

          <p className="flex items-start gap-1.5 px-1 text-[9px] leading-relaxed text-muted">
            <Lock className="mt-0.5 h-2.5 w-2.5 shrink-0" />
            EMI dates start from the day your loan was approved. A payment reduces the latest outstanding
            balance as soon as it is verified.
          </p>
        </div>
      )}
    </div>
  );
}
