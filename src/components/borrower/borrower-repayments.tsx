import Link from "next/link";
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock3,
  CreditCard,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { RepayButton, RequestFundsButton } from "@/components/borrower/borrower-actions";
import { EmptyPanel, MetricCard, PageHeader, Progress } from "@/components/borrower/borrower-ui";
import { buildSchedule } from "@/lib/borrower-portal";
import type { BorrowerPortalData, RepaymentInstallment } from "@/lib/borrower-types";
import { cn, formatDate, formatINR } from "@/lib/utils";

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

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-14 pt-5 lg:px-6">
      <PageHeader
        eyebrow="Repayments"
        title="Repayment schedule"
        description="Every EMI in one place, from the first payment to the final balance."
        action={
          loan?.status === "APPROVED" ? (
            <RepayButton
              application={loan}
              keyId={razorpayKeyId}
              label="Pay next EMI"
              size="md"
            />
          ) : undefined
        }
      />

      {!loan ? (
        <div className="mt-4">
          <EmptyPanel
            icon={<CalendarClock className="h-5 w-5" />}
            title="No repayment schedule yet"
            body="Once a loan is approved, your EMI dates and amounts appear here. You can pay each one through Razorpay."
            action={<RequestFundsButton label="Request funds" />}
          />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <section className="rounded-[26px] border border-ink/12 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">{loan.reference}</p>
                <h2 className="mt-0.5 text-[18px] font-semibold">
                  {loan.status === "REPAID" ? "All EMIs are paid" : "Your EMI plan"}
                </h2>
                <p className="mt-1 text-[10.5px] text-muted">
                  {loan.summary.months} monthly EMIs · {loan.summary.rate}% per year
                </p>
              </div>
              <div className="text-right">
                <p className="text-[8.5px] uppercase tracking-[0.1em] text-muted">Outstanding</p>
                <p className="num mt-0.5 text-[22px] font-semibold leading-none">
                  {formatINR(loan.summary.outstanding)}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <div className="flex items-center justify-between text-[9.5px] text-muted">
                <span>
                  {paidCount} of {loan.summary.months} EMIs cleared
                </span>
                <span>{loan.summary.progress}% repaid</span>
              </div>
              <Progress value={loan.summary.progress} className="mt-1.5" />
            </div>
          </section>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MetricCard
              label="Next EMI"
              value={formatINR(data.nextPayment?.amount ?? 0)}
              note={data.nextPayment ? formatDate(data.nextPayment.dueDate) : "Nothing due"}
              icon={<CalendarClock className="h-3.5 w-3.5" />}
            />
            <MetricCard
              label="EMIs paid"
              value={`${paidCount}/${loan.summary.months}`}
              note={`${formatINR(loan.summary.paid)} repaid`}
              icon={<CheckCircle2 className="h-3.5 w-3.5" />}
            />
            <MetricCard
              label="Monthly EMI"
              value={formatINR(loan.summary.emi)}
              note="including interest"
              icon={<CreditCard className="h-3.5 w-3.5" />}
            />
            <MetricCard
              label="Outstanding"
              value={formatINR(loan.summary.outstanding)}
              note={`of ${formatINR(loan.summary.totalPayable)}`}
              icon={<ShieldCheck className="h-3.5 w-3.5" />}
            />
          </div>

          <section className="overflow-hidden rounded-[24px] border border-ink/12 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-4 py-3">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Instalments</p>
                <h2 className="mt-0.5 text-[15px] font-semibold">Month by month</h2>
              </div>
              <div className="flex items-center gap-2">
                <Link href="/borrower/loan" className={buttonStyles("outline", "sm")}>
                  Loan terms <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                {loan.status === "APPROVED" ? (
                  <RepayButton
                    application={loan}
                    keyId={razorpayKeyId}
                    label="Pay"
                    size="sm"
                  />
                ) : null}
              </div>
            </div>

            <div className="hidden sm:block">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line-soft text-[8.5px] uppercase tracking-wider text-muted">
                    <th className="px-4 py-2 font-medium">EMI</th>
                    <th className="px-4 py-2 font-medium">Due date</th>
                    <th className="px-4 py-2 font-medium">Amount</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {schedule.map((installment) => (
                    <tr
                      key={installment.number}
                      className={cn(
                        "border-b border-line-soft last:border-0",
                        installment.status === "NEXT" && "bg-lime/10"
                      )}
                    >
                      <td className="px-4 py-2.5 text-[10.5px] font-semibold">
                        {installment.number}
                        <span className="ml-1 font-normal text-muted">of {schedule.length}</span>
                      </td>
                      <td className="px-4 py-2.5 text-[10.5px] text-muted">
                        {formatDate(installment.dueDate)}
                      </td>
                      <td className="num px-4 py-2.5 text-[11px] font-semibold">
                        {formatINR(installment.amount)}
                      </td>
                      <td className="px-4 py-2.5">
                        <InstallmentStatus status={installment.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-line-soft sm:hidden">
              {schedule.map((installment) => (
                <li
                  key={installment.number}
                  className={cn(
                    "flex items-center justify-between gap-3 px-4 py-3",
                    installment.status === "NEXT" && "bg-lime/10"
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
                body: "Razorpay confirms the signature before the balance moves.",
                icon: ShieldCheck,
              },
              {
                title: "Receipt every time",
                body: "Each successful repayment appears in Payments with its receipt.",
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
