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
import {
  EmptyPanel,
  InfoRow,
  PageHeader,
  Progress,
  StatusBadge,
} from "@/components/borrower/borrower-ui";
import type { BorrowerPortalData } from "@/lib/borrower-types";
import { formatDate, formatINR } from "@/lib/utils";

export function BorrowerLoan({
  data,
  razorpayKeyId,
}: {
  data: BorrowerPortalData;
  razorpayKeyId: string | null;
}) {
  const loan = data.activeLoan ?? data.closedLoan;
  const openApplication = data.openApplication;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-14 pt-5 lg:px-6">
      <PageHeader
        eyebrow="Your loan"
        title="Loan details"
        description="The sanctioned amount, interest rate, tenure and EMI that make up your loan."
        action={
          loan?.status === "APPROVED" ? (
            <RepayButton
              application={loan}
              keyId={razorpayKeyId}
              label="Repay loan"
              size="md"
            />
          ) : undefined
        }
      />

      {!loan ? (
        <div className="mt-4">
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
      ) : (
        <div className="mt-4 space-y-3">
          <section className="relative overflow-hidden rounded-[26px] border border-ink bg-ink p-5 text-white sm:p-6">
            <div className="absolute inset-0 dot-grid-lime opacity-[0.07]" aria-hidden />
            <div className="relative flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-white/40">
                  <FileText className="h-3 w-3" /> {loan.reference}
                </p>
                <p className="mt-2 text-[10px] uppercase tracking-[0.1em] text-white/40">
                  {loan.status === "REPAID" ? "Closed loan" : "Outstanding to repay"}
                </p>
                <p className="num mt-1 text-[clamp(2rem,4vw,2.8rem)] font-medium leading-none">
                  {formatINR(loan.status === "REPAID" ? 0 : loan.summary.outstanding)}
                </p>
              </div>
              <StatusBadge status={loan.status} />
            </div>

            <div className="relative mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Sanctioned", value: formatINR(loan.summary.principal) },
                { label: "Interest", value: `${loan.summary.rate}% p.a.` },
                { label: "Tenure", value: `${loan.summary.months} months` },
                { label: "EMI", value: formatINR(loan.summary.emi) },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2.5">
                  <p className="text-[8px] uppercase tracking-wider text-white/40">{item.label}</p>
                  <p className="num mt-0.5 text-[13px] font-semibold">{item.value}</p>
                </div>
              ))}
            </div>

            <div className="relative mt-4">
              <div className="flex items-center justify-between text-[9.5px] text-white/45">
                <span>{formatINR(loan.summary.paid)} repaid</span>
                <span>
                  {loan.summary.progress}% of {formatINR(loan.summary.totalPayable)}
                </span>
              </div>
              <Progress
                value={loan.summary.progress}
                className="mt-1.5 bg-white/12"
                barClassName="bg-lime"
              />
            </div>
          </section>

          <div className="grid items-start gap-3 lg:grid-cols-[1.35fr_0.85fr]">
            <section className="rounded-[24px] border border-ink/12 bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">The agreement</p>
                  <h2 className="mt-0.5 text-[17px] font-semibold">Loan terms</h2>
                </div>
                <BadgeCheck className="h-4 w-4 text-ink/25" />
              </div>

              <div className="mt-3 grid gap-x-5 sm:grid-cols-2">
                <InfoRow label="Requested amount" value={formatINR(loan.amount)} />
                <InfoRow label="Sanctioned amount" value={formatINR(loan.summary.principal)} />
                <InfoRow label="Interest rate" value={`${loan.summary.rate}% per year`} />
                <InfoRow label="Tenure" value={`${loan.summary.months} months`} />
                <InfoRow label="Monthly EMI" value={formatINR(loan.summary.emi)} />
                <InfoRow label="Total payable" value={formatINR(loan.summary.totalPayable)} />
                <InfoRow label="Amount repaid" value={formatINR(loan.summary.paid)} />
                <InfoRow
                  label="Outstanding"
                  value={formatINR(loan.status === "REPAID" ? 0 : loan.summary.outstanding)}
                />
              </div>

              <div className="mt-4 rounded-2xl bg-mist/70 p-4">
                <p className="text-[8.5px] uppercase tracking-[0.1em] text-muted">Purpose</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-ink/75">{loan.purpose}</p>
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

            <aside className="space-y-3">
              {loan.status === "APPROVED" ? (
                <div className="rounded-[24px] border border-ink bg-lime p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[9px] uppercase tracking-[0.12em] text-ink/55">Next payment</p>
                    <CalendarClock className="h-3.5 w-3.5 text-ink/40" />
                  </div>
                  <p className="num mt-2 text-[27px] font-medium leading-none">
                    {formatINR(data.nextPayment?.amount ?? loan.summary.emi)}
                  </p>
                  <p className="mt-1 text-[10px] text-ink/55">
                    {data.nextPayment
                      ? `EMI ${data.nextPayment.number} · due ${formatDate(data.nextPayment.dueDate)}`
                      : "All EMIs are paid"}
                  </p>
                  <div className="mt-3">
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
                    className="mt-2 flex items-center justify-center gap-1 text-[10px] font-semibold text-ink/70 hover:text-ink"
                  >
                    Full schedule <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              ) : (
                <div className="rounded-[24px] border border-sage/25 bg-[#EDF6EF] p-4">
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

              <div className="rounded-[24px] border border-ink/12 bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[9px] uppercase tracking-[0.12em] text-muted">Key dates</p>
                  <ShieldCheck className="h-3.5 w-3.5 text-ink/25" />
                </div>
                <div className="mt-2">
                  <InfoRow label="Requested" value={formatDate(loan.createdAt)} />
                  <InfoRow
                    label="Decided"
                    value={loan.decidedAt ? formatDate(loan.decidedAt) : "Pending"}
                  />
                  <InfoRow
                    label="Last payment"
                    value={
                      loan.repayments.find((repayment) => repayment.status === "PAID")?.paidAt
                        ? formatDate(
                            loan.repayments.find((repayment) => repayment.status === "PAID")?.paidAt ?? null
                          )
                        : "No payments yet"
                    }
                  />
                </div>
              </div>

              <div className="rounded-[24px] border border-ink/12 bg-mist/60 p-4">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold">
                  <Lock className="h-3.5 w-3.5 text-sage" /> Test-mode payments
                </p>
                <p className="mt-1 text-[9.5px] leading-relaxed text-muted">
                  Use card <span className="num font-semibold text-ink">4111 1111 1111 1111</span>, any future
                  expiry and CVV <span className="num font-semibold text-ink">123</span>. No real money moves.
                </p>
              </div>
            </aside>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ink/10 bg-white px-4 py-3">
            <p className="text-[10px] text-muted">
              Questions about these terms? Contact your branch before making a payment.
            </p>
            <Link href="/borrower/repayments" className={buttonStyles("outline", "sm")}>
              View repayment schedule <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
