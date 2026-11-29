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
  UserRound,
  Wallet,
} from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { RepayButton, RequestFundsButton } from "@/components/borrower/borrower-actions";
import {
  EmptyPanel,
  MetricCard,
  Progress,
  StatusBadge,
} from "@/components/borrower/borrower-ui";
import type { BorrowerPortalData } from "@/lib/borrower-types";
import { formatDate, formatINR } from "@/lib/utils";

const PORTAL_LINKS = [
  {
    href: "/borrower/loan",
    title: "Loan details",
    description: "Amount, rate, tenure and EMI.",
    icon: Wallet,
  },
  {
    href: "/borrower/repayments",
    title: "Repayments",
    description: "Your month-by-month EMI schedule.",
    icon: CalendarClock,
  },
  {
    href: "/borrower/payments",
    title: "Payments",
    description: "Receipts and repayment history.",
    icon: ReceiptText,
  },
  {
    href: "/borrower/requests",
    title: "Requests",
    description: "Applications and their decisions.",
    icon: FileText,
  },
  {
    href: "/borrower/profile",
    title: "Profile",
    description: "Contact details and security.",
    icon: UserRound,
  },
] as const;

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
  const payments = data.applications
    .flatMap((application) =>
      application.repayments.map((repayment) => ({
        ...repayment,
        applicationRef: application.reference,
      }))
    )
    .filter((repayment) => repayment.status === "PAID")
    .sort(
      (a, b) =>
        new Date(b.paidAt ?? b.createdAt).getTime() - new Date(a.paidAt ?? a.createdAt).getTime()
    );

  const headline = activeLoan
    ? "Your loan is on track."
    : openApplication
      ? "Your request is with the credit team."
      : closedLoan
        ? "Your loan is fully repaid."
        : "Start your first request.";
  const body = activeLoan
    ? "Pay an EMI or clear the balance early. Razorpay verifies every payment before it is applied."
    : openApplication
      ? `Request ${openApplication.reference} is waiting for a decision. We will notify you when it is recorded.`
      : closedLoan
        ? "You have cleared this loan. You can request funds again whenever you need them."
        : "Request funds, track the decision and repay online. No branch visit or paperwork.";

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-14 pt-5 lg:px-6">
      <section className="relative overflow-hidden rounded-[30px] border border-ink bg-ink text-white">
        <div className="absolute inset-0 dot-grid-lime opacity-[0.08]" aria-hidden />
        <div
          className="absolute -right-24 -top-28 h-80 w-80 rounded-full bg-lime/10 blur-3xl"
          aria-hidden
        />
        <div className="relative grid gap-7 p-6 sm:p-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-lime">
                <Wallet className="h-3 w-3" /> Your money
              </span>
              <span className="rounded-full bg-white/[0.08] px-2.5 py-1 text-[9.5px] font-semibold text-white/55">
                {borrower.city} · {borrower.pincode}
              </span>
            </div>
            <h1 className="mt-4 max-w-2xl text-[clamp(2rem,3.6vw,3rem)] font-medium leading-[1.02] tracking-[-0.02em]">
              Namaste, {firstName}.
              <br />
              <span className="text-lime">{headline}</span>
            </h1>
            <p className="mt-3 max-w-lg text-[12.5px] leading-relaxed text-white/50">{body}</p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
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
                className={buttonStyles("outline", "lg", "border-white/25 bg-white/[0.06] text-white hover:bg-white/[0.12]")}
              >
                {activeLoan ? "Repayment schedule" : "Your requests"}
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-[24px] border border-white/12 bg-white/[0.055] p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[9px] uppercase tracking-[0.12em] text-white/40">
                {activeLoan ? "Outstanding to repay" : openApplication ? "Amount requested" : "Total repaid"}
              </p>
              <ShieldCheck className="h-4 w-4 text-lime" />
            </div>
            <p className="num mt-2 text-[clamp(2.1rem,4vw,2.8rem)] font-medium leading-none">
              {formatINR(activeLoan ? totals.outstanding : openApplication ? openApplication.amount : totals.paid)}
            </p>

            {activeLoan ? (
              <>
                <div className="mt-4">
                  <Progress
                    value={activeLoan.summary.progress}
                    className="bg-white/12"
                    barClassName="bg-lime"
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[9px] text-white/40">
                  <span>{activeLoan.summary.progress}% repaid</span>
                  <span className="num">{formatINR(activeLoan.summary.totalPayable)} total</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white/[0.06] px-3 py-2">
                    <p className="text-[8px] uppercase tracking-wider text-white/40">Next EMI</p>
                    <p className="num mt-0.5 text-[13px] font-semibold">
                      {formatINR(nextPayment?.amount ?? activeLoan.summary.emi)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/[0.06] px-3 py-2">
                    <p className="text-[8px] uppercase tracking-wider text-white/40">Due</p>
                    <p className="mt-0.5 text-[12px] font-semibold">
                      {nextPayment ? formatDate(nextPayment.dueDate) : "—"}
                    </p>
                  </div>
                </div>
              </>
            ) : openApplication ? (
              <>
                <p className="mt-3 text-[11px] leading-relaxed text-white/45">
                  Submitted {formatDate(openApplication.createdAt)}. The decision appears here and in Requests.
                </p>
                <Link
                  href="/borrower/requests"
                  className="mt-4 inline-flex items-center gap-1 text-[10.5px] font-semibold text-lime"
                >
                  See request status <ArrowUpRight className="h-3 w-3" />
                </Link>
              </>
            ) : closedLoan ? (
              <>
                <p className="mt-3 text-[11px] leading-relaxed text-white/45">
                  Closed {closedLoan.decidedAt ? formatDate(closedLoan.decidedAt) : "after full repayment"}. Every
                  receipt is in Payments.
                </p>
                <Link
                  href="/borrower/payments"
                  className="mt-4 inline-flex items-center gap-1 text-[10.5px] font-semibold text-lime"
                >
                  View payments <ArrowUpRight className="h-3 w-3" />
                </Link>
              </>
            ) : (
              <>
                <p className="mt-3 text-[11px] leading-relaxed text-white/45">
                  No active loan. Request funds and the credit team will review your application.
                </p>
                <div className="mt-4">
                  <RequestFundsButton size="sm" hasOpenApplication={Boolean(openApplication)} />
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <MetricCard
          label="Requests"
          value={String(data.applications.length)}
          note={`${totals.open} active`}
          icon={<FileText className="h-3.5 w-3.5" />}
        />
        <MetricCard
          label="Approved credit"
          value={formatINR(totals.approved)}
          note="sanctioned"
          icon={<TrendingUp className="h-3.5 w-3.5" />}
        />
        <MetricCard
          label="Repaid"
          value={formatINR(totals.paid)}
          note="via Razorpay"
          icon={<ReceiptText className="h-3.5 w-3.5" />}
        />
        <MetricCard
          label="Outstanding"
          value={formatINR(totals.outstanding)}
          note="across open loans"
          icon={<Banknote className="h-3.5 w-3.5" />}
        />
      </div>

      <div className="mt-3 grid items-start gap-3 lg:grid-cols-[1.35fr_0.85fr]">
        <section className="rounded-[24px] border border-ink/12 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Your loan</p>
              <h2 className="mt-0.5 text-[17px] font-semibold">
                {activeLoan ? activeLoan.reference : closedLoan ? "Last loan" : "No active loan"}
              </h2>
            </div>
            {activeLoan ? <StatusBadge status={activeLoan.status} /> : null}
          </div>

          {activeLoan ? (
            <>
              <p className="mt-2 text-[11.5px] leading-relaxed text-ink/70">{activeLoan.purpose}</p>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: "Approved", value: formatINR(activeLoan.summary.principal) },
                  { label: "Interest", value: `${activeLoan.summary.rate}% p.a.` },
                  { label: "Tenure", value: `${activeLoan.summary.months} months` },
                  { label: "EMI", value: formatINR(activeLoan.summary.emi) },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl bg-mist/70 px-2.5 py-2">
                    <p className="text-[8px] uppercase tracking-wider text-muted">{item.label}</p>
                    <p className="num mt-0.5 text-[12px] font-semibold">{item.value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between text-[9.5px] text-muted">
                  <span>{formatINR(activeLoan.summary.paid)} repaid</span>
                  <span>{activeLoan.summary.progress}% of {formatINR(activeLoan.summary.totalPayable)}</span>
                </div>
                <Progress value={activeLoan.summary.progress} className="mt-1.5" />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link
                  href="/borrower/loan"
                  className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-ink"
                >
                  Loan details <ArrowUpRight className="h-3 w-3" />
                </Link>
                <span className="text-ink/15">·</span>
                <Link
                  href="/borrower/repayments"
                  className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-ink"
                >
                  Repayment schedule <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            </>
          ) : openApplication ? (
            <div className="mt-4 rounded-2xl border border-amber/30 bg-[#FCF8EC] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11.5px] font-semibold">{openApplication.reference}</p>
                <StatusBadge status={openApplication.status} />
              </div>
              <p className="mt-1 text-[10.5px] text-[#7A5C0E]">
                Requested {formatINR(openApplication.amount)} for {openApplication.tenureMonths} months.
              </p>
              <p className="mt-2 text-[10.5px] leading-relaxed text-[#7A5C0E]/80">
                The credit team has your request. You can request again after this decision.
              </p>
              <Link
                href="/borrower/requests"
                className="mt-3 inline-flex items-center gap-1 text-[10.5px] font-semibold"
              >
                View request <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          ) : (
            <div className="mt-4">
              <EmptyPanel
                icon={<Sparkles className="h-5 w-5" />}
                title={closedLoan ? "Ready to borrow again?" : "No requests yet"}
                body={
                  closedLoan
                    ? "Your last loan is closed. Start a new request when you need funds."
                    : "Tell us how much you need and what it is for. The credit team reviews it, sets your EMI and you repay online."
                }
                action={<RequestFundsButton label="Request funds" hasOpenApplication={false} />}
              />
            </div>
          )}
        </section>

        <aside className="space-y-3">
          {activeLoan ? (
            <div className="overflow-hidden rounded-[24px] border border-ink bg-ink p-4 text-white">
              <div className="flex items-center justify-between">
                <p className="text-[9px] uppercase tracking-[0.12em] text-white/40">Next payment</p>
                <CalendarClock className="h-3.5 w-3.5 text-lime" />
              </div>
              <p className="num mt-2 text-[27px] font-medium leading-none">
                {formatINR(nextPayment?.amount ?? activeLoan.summary.emi)}
              </p>
              <p className="mt-1 text-[10px] text-white/45">
                {nextPayment
                  ? `EMI ${nextPayment.number} · due ${formatDate(nextPayment.dueDate)}`
                  : "All EMIs are paid"}
              </p>
              <div className="mt-3">
                <RepayButton
                  application={activeLoan}
                  keyId={razorpayKeyId}
                  label="Pay securely"
                  size="sm"
                  className="w-full"
                />
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-[9px] text-white/35">
                <ShieldCheck className="h-2.5 w-2.5" /> Razorpay test mode · server-verified
              </p>
            </div>
          ) : (
            <div className="rounded-[24px] border border-ink/12 bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="text-[9px] uppercase tracking-[0.12em] text-muted">Your next step</p>
                <Clock3 className="h-3.5 w-3.5 text-ink/30" />
              </div>
              <p className="mt-2 text-[14px] font-semibold">
                {openApplication ? "Wait for the credit decision" : "Request your first loan"}
              </p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                {openApplication
                  ? "We will notify you as soon as the credit team records a decision."
                  : "A request takes about two minutes. No branch visit is needed."}
              </p>
              <div className="mt-3">
                {openApplication ? (
                  <Link
                    href="/borrower/requests"
                    className={buttonStyles("outline", "sm", "w-full")}
                  >
                    See request <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <RequestFundsButton size="sm" className="w-full" />
                )}
              </div>
            </div>
          )}

          <div className="rounded-[24px] border border-ink/12 bg-white p-4">
            <div className="flex items-center justify-between">
              <p className="text-[9px] uppercase tracking-[0.12em] text-muted">Recent payments</p>
              <Link href="/borrower/payments" className="text-[9.5px] font-semibold text-muted hover:text-ink">
                View all
              </Link>
            </div>
            {payments.length ? (
              <ul className="mt-2 divide-y divide-line-soft">
                {payments.slice(0, 3).map((payment) => (
                  <li key={payment.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[10.5px] font-semibold">{payment.receipt}</p>
                      <p className="text-[9px] text-muted">{formatDate(payment.paidAt ?? payment.createdAt)}</p>
                    </div>
                    <p className="num shrink-0 text-[11px] font-semibold">{formatINR(payment.amount)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                No payments yet. Your receipts appear here after each successful repayment.
              </p>
            )}
          </div>

          <div className="rounded-[24px] border border-sage/25 bg-[#EDF6EF] p-4">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold text-sage">
              <BadgeCheck className="h-3.5 w-3.5" /> Demo workspace
            </p>
            <p className="mt-1 text-[9.5px] leading-relaxed text-muted">
              Payments use Razorpay test mode. No real money moves and no credit check runs.
            </p>
          </div>
        </aside>
      </div>

      <section className="mt-3 rounded-[24px] border border-ink/12 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Everything in one place</p>
            <h2 className="mt-0.5 text-[17px] font-semibold">Explore your portal</h2>
          </div>
          <p className="text-[10px] text-muted">Jump straight to the detail you need.</p>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {PORTAL_LINKS.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className="group rounded-2xl border border-ink/10 bg-mist/50 p-3 transition-colors hover:border-ink/30 hover:bg-white"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink transition-colors group-hover:bg-lime">
                  <Icon className="h-4 w-4" />
                </span>
                <p className="mt-2 flex items-center gap-1 text-[11.5px] font-semibold">
                  {link.title}
                  <ArrowUpRight className="h-3 w-3 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </p>
                <p className="mt-0.5 text-[9.5px] leading-relaxed text-muted">{link.description}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-ink/10 bg-white px-4 py-3">
        <p className="flex items-center gap-1.5 text-[10px] text-muted">
          <CheckCircle2 className="h-3.5 w-3.5 text-sage" /> Every payment is verified before your balance changes.
        </p>
        <Link href="/borrower/profile" className="text-[10px] font-semibold text-muted hover:text-ink">
          Account & security <ArrowUpRight className="inline h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
