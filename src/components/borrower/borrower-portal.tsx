"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Banknote,
  CalendarClock,
  CheckCircle2,
  Clock3,
  CreditCard,
  FileText,
  Loader2,
  Lock,
  Plus,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { cn, formatDate, formatINR } from "@/lib/utils";

interface Repayment {
  id: string;
  amount: number;
  status: string;
  receipt: string;
  paymentId: string | null;
  method: string | null;
  createdAt: string;
  paidAt: string | null;
}

interface LoanSummary {
  principal: number;
  months: number;
  rate: number;
  emi: number;
  totalPayable: number;
  paid: number;
  outstanding: number;
  progress: number;
}

interface Application {
  id: string;
  reference: string;
  amount: number;
  purpose: string;
  tenureMonths: number;
  monthlyIncome: number;
  employment: string;
  status: string;
  sanctionedAmount: number | null;
  interestRate: number | null;
  tenureApproved: number | null;
  emiAmount: number | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  summary: LoanSummary;
  repayments: Repayment[];
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  order_id: string;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  handler?: (response: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayInstance {
  open: () => void;
}

type RazorpayConstructor = new (options: RazorpayCheckoutOptions) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

const STATUS: Record<string, { label: string; className: string; dot: string }> = {
  SUBMITTED: {
    label: "Submitted",
    className: "border-amber/40 bg-[#FCF5E2] text-[#8A6A12]",
    dot: "bg-amber",
  },
  UNDER_REVIEW: {
    label: "Under review",
    className: "border-[#BBD2E6] bg-[#EDF3F9] text-[#356B9C]",
    dot: "bg-[#356B9C]",
  },
  APPROVED: {
    label: "Approved",
    className: "border-lime-deep bg-lime text-ink",
    dot: "bg-ink",
  },
  REJECTED: {
    label: "Not approved",
    className: "border-coral/40 bg-[#FBEAE4] text-coral",
    dot: "bg-coral",
  },
  REPAID: {
    label: "Fully repaid",
    className: "border-sage/30 bg-[#EDF6EF] text-sage",
    dot: "bg-sage",
  },
};

const EMPLOYMENT_LABELS: Record<string, string> = {
  SALARIED: "Salaried",
  SELF_EMPLOYED: "Self-employed",
  BUSINESS_OWNER: "Business owner",
  STUDENT: "Student",
  OTHER: "Other",
};

const OPEN_STATUSES = new Set(["SUBMITTED", "UNDER_REVIEW", "APPROVED"]);

function loadCheckout() {
  return new Promise<void>((resolve, reject) => {
    if (window.Razorpay) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Could not load Razorpay Checkout.")), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Razorpay Checkout. Check your connection."));
    document.body.appendChild(script);
  });
}

export function BorrowerPortal({
  user,
  borrower,
  applications,
  razorpayKeyId,
}: {
  user: { name: string; email: string };
  borrower: { name: string; city: string; state: string; pincode: string; phoneMasked: string };
  applications: Application[];
  razorpayKeyId: string | null;
}) {
  const router = useRouter();
  const [requestOpen, setRequestOpen] = useState(false);
  const [repayTarget, setRepayTarget] = useState<Application | null>(null);

  const openApplication = applications.find((app) => OPEN_STATUSES.has(app.status)) ?? null;
  const approved = applications.find((app) => app.status === "APPROVED") ?? null;
  const firstName = user.name.split(/\s+/)[0] ?? user.name;

  const totals = useMemo(() => {
    return applications.reduce(
      (acc, app) => {
        acc.approved += app.summary.principal;
        acc.paid += app.summary.paid;
        acc.outstanding += app.summary.outstanding;
        if (OPEN_STATUSES.has(app.status)) acc.open += 1;
        return acc;
      },
      { approved: 0, paid: 0, outstanding: 0, open: 0 }
    );
  }, [applications]);

  const heroAmount = approved
    ? approved.summary.outstanding
    : openApplication
      ? openApplication.amount
      : totals.approved;
  const heroLabel = approved ? "Outstanding to repay" : openApplication ? "Amount requested" : "Approved credit";

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-14 pt-5 lg:px-6">
      {/* --------------------------------------------------------------- hero */}
      <section className="relative overflow-hidden rounded-[30px] border border-ink bg-lime">
        <div className="absolute inset-0 dot-grid-lime opacity-30" aria-hidden />
        <div
          className="absolute -right-16 -top-24 h-[260px] w-[260px] rounded-full border border-ink/15"
          aria-hidden
        />
        <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/25 bg-white/50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]">
                <Wallet className="h-3 w-3" /> Your money
              </span>
              <span className="rounded-full bg-ink px-2.5 py-1 text-[9.5px] font-semibold text-lime">
                {borrower.city} · {borrower.pincode}
              </span>
            </div>
            <h1 className="mt-4 text-[clamp(2rem,3.6vw,2.9rem)] font-medium leading-[1.02] tracking-[-0.02em]">
              Namaste, {firstName}.
              <br />
              <span className="mt-1 inline-block rounded-[12px] bg-ink px-2.5 pb-1 text-lime">
                {approved
                  ? "Your loan is approved."
                  : openApplication
                    ? "Your request is in review."
                    : "You have no credit line yet."}
              </span>
            </h1>
            <p className="mt-3 max-w-lg text-[12.5px] leading-relaxed text-ink/65">
              {approved
                ? `Your ₹${approved.summary.principal.toLocaleString("en-IN")} loan is approved. Pay an EMI or clear the balance early. Razorpay verifies each payment before we apply it.`
                : openApplication
                  ? `The credit team is reviewing request ${openApplication.reference}. The decision appears here as soon as the team records it.`
                  : "Request funds, follow the decision and repay online. You do not need to visit a branch or submit paperwork."}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {approved ? (
                <Button size="md" onClick={() => setRepayTarget(approved)}>
                  <CreditCard className="h-4 w-4" /> Repay with Razorpay
                </Button>
              ) : (
                <Button size="md" onClick={() => setRequestOpen(true)} disabled={Boolean(openApplication)}>
                  <Plus className="h-4 w-4" /> Request funds
                </Button>
              )}
              <button
                type="button"
                onClick={() => setRequestOpen(true)}
                disabled={Boolean(openApplication)}
                className="inline-flex items-center gap-1.5 rounded-full border border-ink/25 bg-white/40 px-3.5 py-2 text-[11.5px] font-semibold text-ink/75 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
              >
                New request <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="relative rounded-[24px] border border-ink bg-ink p-5 text-white">
            <div className="flex items-center justify-between">
              <p className="text-[9.5px] uppercase tracking-[0.12em] text-white/45">{heroLabel}</p>
              <BadgeCheck className="h-4 w-4 text-lime" />
            </div>
            <p className="num mt-2 text-[clamp(2.1rem,4vw,2.7rem)] font-medium leading-none">
              {formatINR(heroAmount)}
            </p>
            {approved ? (
              <>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/12">
                  <div
                    className="h-full rounded-full bg-lime transition-[width] duration-700"
                    style={{ width: `${approved.summary.progress}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[9.5px] text-white/50">
                  <span>{approved.summary.progress}% repaid</span>
                  <span className="num">{formatINR(approved.summary.totalPayable)} total</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white/[0.06] px-2.5 py-2">
                    <p className="text-[8.5px] uppercase tracking-wider text-white/40">Next EMI</p>
                    <p className="num mt-0.5 text-[13px] font-semibold">{formatINR(approved.summary.emi)}</p>
                  </div>
                  <div className="rounded-xl bg-white/[0.06] px-2.5 py-2">
                    <p className="text-[8.5px] uppercase tracking-wider text-white/40">Tenure</p>
                    <p className="mt-0.5 text-[13px] font-semibold">{approved.summary.months} months</p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="mt-2 text-[11px] leading-relaxed text-white/45">
                  {openApplication
                    ? "The team has not decided yet. You can request again once this request is closed."
                    : "You have no open credit line. Start a request and the credit team will review it."}
                </p>
                <div className="mt-4 flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-2.5 py-2 text-[9.5px] text-white/55">
                  <Clock3 className="h-3 w-3 text-lime" />
                  {openApplication ? "Usually within one working day" : "Takes about 2 minutes"}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------- stats */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: "Requests", value: String(applications.length), note: `${totals.open} open`, icon: FileText },
          { label: "Approved credit", value: formatINR(totals.approved), note: "sanctioned", icon: TrendingUp },
          { label: "Repaid", value: formatINR(totals.paid), note: "via Razorpay", icon: ReceiptText },
          { label: "Outstanding", value: formatINR(totals.outstanding), note: "across open loans", icon: Banknote },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="rounded-2xl border border-ink/12 bg-white p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-[9.5px] uppercase tracking-[0.08em] text-muted">{stat.label}</p>
                <Icon className="h-3.5 w-3.5 text-ink/30" />
              </div>
              <p className="num mt-1.5 text-[17px] font-semibold leading-none">{stat.value}</p>
              <p className="mt-1 text-[9px] text-muted">{stat.note}</p>
            </div>
          );
        })}
      </div>

      {/* --------------------------------------------------------- main grid */}
      <div className="mt-3 grid items-start gap-3 lg:grid-cols-[1.4fr_0.85fr]">
        <div className="space-y-3">
          <div className="flex items-end justify-between px-1">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Your requests</p>
              <h2 className="mt-0.5 text-[16px] font-semibold tracking-tight">Applications & repayments</h2>
            </div>
            <button
              type="button"
              onClick={() => setRequestOpen(true)}
              disabled={Boolean(openApplication)}
              className="inline-flex items-center gap-1 rounded-full border border-ink/15 bg-white px-2.5 py-1 text-[10px] font-semibold hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-3 w-3" /> Request
            </button>
          </div>

          {applications.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-ink/20 bg-white/60 p-10 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lime">
                <Sparkles className="h-5 w-5" />
              </span>
              <h3 className="mt-3 text-[16px] font-semibold">No requests yet</h3>
              <p className="mx-auto mt-1 max-w-sm text-[11.5px] leading-relaxed text-muted">
                Tell us how much you need and what it is for. The credit team reviews the request. Once it approves
                the request, you repay through Razorpay here.
              </p>
              <Button className="mt-4" onClick={() => setRequestOpen(true)}>
                <Plus className="h-4 w-4" /> Request funds
              </Button>
            </div>
          ) : (
            applications.map((application) => (
              <ApplicationCard key={application.id} application={application} onRepay={setRepayTarget} />
            ))
          )}
        </div>

        {/* aside */}
        <div className="space-y-3 lg:sticky lg:top-[84px]">
          {approved ? (
            <div className="overflow-hidden rounded-[24px] border border-ink bg-ink p-4 text-white">
              <div className="flex items-center justify-between">
                <p className="text-[9.5px] uppercase tracking-[0.12em] text-white/45">Repay now</p>
                <span className="rounded-full bg-lime px-2 py-0.5 text-[8.5px] font-bold uppercase text-ink">
                  Razorpay
                </span>
              </div>
              <p className="num mt-2 text-[26px] font-medium leading-none">
                {formatINR(Math.min(approved.summary.emi, approved.summary.outstanding))}
              </p>
              <p className="mt-1 text-[10px] text-white/45">
                Next EMI · outstanding {formatINR(approved.summary.outstanding)}
              </p>
              <button
                type="button"
                onClick={() => setRepayTarget(approved)}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-lime py-2.5 text-[12px] font-semibold text-ink transition-transform hover:-translate-y-0.5"
              >
                <CreditCard className="h-3.5 w-3.5" /> Pay securely
              </button>
              <div className="mt-3 space-y-1.5 border-t border-white/10 pt-2.5 text-[9px] leading-relaxed text-white/40">
                <p className="flex items-center gap-1.5">
                  <Lock className="h-2.5 w-2.5" /> Card, UPI and netbanking in Razorpay test mode
                </p>
                <p className="flex items-center gap-1.5">
                  <ShieldCheck className="h-2.5 w-2.5" /> The server checks the signature before it updates the
                  balance
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-[24px] border border-ink/12 bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="text-[9.5px] uppercase tracking-[0.12em] text-muted">How it works</p>
                <ZapIcon />
              </div>
              <ol className="mt-3 space-y-3">
                {[
                  { title: "Request funds", body: "Amount, purpose, tenure and income. Takes 2 minutes." },
                  { title: "Credit review", body: "The team sanctions an amount and sets your EMI." },
                  { title: "Repay online", body: "Pay by UPI, card or netbanking through Razorpay." },
                ].map((step, index) => (
                  <li key={step.title} className="flex gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-[9px] font-bold text-lime">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-[11.5px] font-semibold">{step.title}</p>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="rounded-[24px] border border-ink/12 bg-white p-4">
            <p className="text-[9.5px] uppercase tracking-[0.12em] text-muted">Your profile</p>
            <div className="mt-2 space-y-1.5 text-[11px]">
              <Row label="Name" value={borrower.name} />
              <Row label="Mobile" value={borrower.phoneMasked} />
              <Row label="City" value={`${borrower.city}, ${borrower.state}`} />
              <Row label="Pincode" value={borrower.pincode} />
              <Row label="Email" value={user.email} />
            </div>
            <p className="mt-3 flex items-start gap-1.5 border-t border-line-soft pt-2 text-[9px] leading-relaxed text-muted">
              <Lock className="mt-0.5 h-2.5 w-2.5 shrink-0" /> Your mobile number is stored encrypted and shown
              masked.
            </p>
          </div>

          <div className="rounded-[24px] border border-ink/12 bg-mist/60 p-4">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold">
              <ShieldCheck className="h-3.5 w-3.5 text-sage" /> Test-mode payments
            </p>
            <p className="mt-1 text-[9.5px] leading-relaxed text-muted">
              Use card <span className="num font-semibold text-ink">4111 1111 1111 1111</span>, any future expiry and
              CVV <span className="num font-semibold text-ink">123</span>. No real money moves.
            </p>
          </div>
        </div>
      </div>

      <RequestModal
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        hasOpenApplication={Boolean(openApplication)}
      />
      {repayTarget ? (
        <RepayModal
          application={repayTarget}
          keyId={razorpayKeyId}
          onClose={() => {
            setRepayTarget(null);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function ZapIcon() {
  return <Sparkles className="h-3.5 w-3.5 text-ink/30" />;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className="truncate text-right font-medium">{value}</span>
    </div>
  );
}

function ApplicationCard({
  application,
  onRepay,
}: {
  application: Application;
  onRepay: (application: Application) => void;
}) {
  const status = STATUS[application.status] ?? STATUS.SUBMITTED;
  const summary = application.summary;
  const paidRepayments = application.repayments.filter((repayment) => repayment.status === "PAID");

  return (
    <article className="overflow-hidden rounded-[24px] border border-ink/12 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line-soft px-4 py-3">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{application.reference}</p>
          <p className="mt-0.5 text-[13px] font-semibold">{application.purpose}</p>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
            status.className
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", status.dot)} aria-hidden /> {status.label}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 px-4 py-3 sm:grid-cols-4">
        <Metric label="Requested" value={formatINR(application.amount)} />
        <Metric
          label={application.status === "REJECTED" ? "Decision" : "Sanctioned"}
          value={application.sanctionedAmount ? formatINR(application.sanctionedAmount) : "n/a"}
        />
        <Metric label="Tenure" value={`${summary.months} months`} />
        <Metric label="Rate" value={application.interestRate != null ? `${application.interestRate}%` : "n/a"} />
      </div>

      {application.status === "APPROVED" ? (
        <div className="px-4 pb-3">
          <div className="rounded-2xl bg-mist/70 p-3">
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className="text-[9px] uppercase tracking-wider text-muted">Outstanding</p>
                <p className="num mt-0.5 text-[20px] font-semibold leading-none">
                  {formatINR(summary.outstanding)}
                </p>
              </div>
              <p className="num text-[10px] text-muted">
                {formatINR(summary.paid)} of {formatINR(summary.totalPayable)} repaid
              </p>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10">
              <div className="h-full rounded-full bg-lime-deep" style={{ width: `${summary.progress}%` }} />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white px-2 py-0.5 text-[9.5px] font-medium">
                EMI {formatINR(summary.emi)}
              </span>
              <button
                type="button"
                onClick={() => onRepay(application)}
                className="ml-auto inline-flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-[10.5px] font-semibold text-white transition-colors hover:bg-ink/85"
              >
                <CreditCard className="h-3 w-3" /> Repay
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {application.status === "SUBMITTED" || application.status === "UNDER_REVIEW" ? (
        <div className="mx-4 mb-3 flex items-start gap-2 rounded-xl border border-amber/30 bg-[#FCF8EC] px-3 py-2 text-[10.5px] leading-relaxed text-[#7A5C0E]">
          <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          The credit team has your request. You will get a notification when it records a decision.
        </div>
      ) : null}

      {application.status === "REJECTED" && application.decisionNote ? (
        <div className="mx-4 mb-3 flex items-start gap-2 rounded-xl border border-coral/25 bg-[#FBEAE4] px-3 py-2 text-[10.5px] leading-relaxed text-coral">
          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {application.decisionNote}
        </div>
      ) : null}

      {application.status === "REPAID" ? (
        <div className="mx-4 mb-3 flex items-start gap-2 rounded-xl border border-sage/25 bg-[#EDF6EF] px-3 py-2 text-[10.5px] leading-relaxed text-sage">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Fully repaid. Thank you. Your credit history on
          RecoverIQ is up to date.
        </div>
      ) : null}

      <div className="border-t border-line-soft px-4 py-3">
        <Timeline application={application} />
      </div>

      {paidRepayments.length ? (
        <div className="border-t border-line-soft px-4 py-3">
          <div className="flex items-center justify-between">
            <p className="text-[9.5px] uppercase tracking-[0.1em] text-muted">Repayment history</p>
            <span className="text-[9px] text-muted">{paidRepayments.length} payment(s)</span>
          </div>
          <ul className="mt-2 space-y-1.5">
            {paidRepayments.slice(0, 4).map((repayment) => (
              <li key={repayment.id} className="flex items-center justify-between gap-2 text-[10.5px]">
                <span className="flex min-w-0 items-center gap-1.5">
                  <ReceiptText className="h-3 w-3 shrink-0 text-sage" />
                  <span className="truncate font-medium">{repayment.receipt}</span>
                  <span className="shrink-0 rounded-full bg-mist px-1.5 py-0.5 text-[8.5px] uppercase text-muted">
                    {repayment.method ?? "Razorpay"}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="num font-semibold">{formatINR(repayment.amount)}</span>
                  <span className="text-[9px] text-muted">{formatDate(repayment.paidAt ?? repayment.createdAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[8.5px] uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className="num mt-0.5 text-[12.5px] font-semibold">{value}</p>
    </div>
  );
}

function Timeline({ application }: { application: Application }) {
  const steps = [
    { label: "Submitted", done: true },
    { label: "Review", done: application.status !== "SUBMITTED" },
    { label: "Decision", done: ["APPROVED", "REJECTED", "REPAID"].includes(application.status) },
    { label: "Repaid", done: application.status === "REPAID" },
  ];

  return (
    <div>
      <div className="flex items-center">
        {steps.map((step, index) => (
          <div key={step.label} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1">
              <span
                className={cn(
                  "flex h-4 w-4 items-center justify-center rounded-full border text-[7px]",
                  step.done ? "border-ink bg-ink text-lime" : "border-ink/20 bg-white text-muted"
                )}
              >
                {step.done ? <CheckCircle2 className="h-3 w-3" /> : index + 1}
              </span>
              <span className={cn("text-[8.5px]", step.done ? "font-semibold text-ink" : "text-muted")}>
                {step.label}
              </span>
            </div>
            {index < steps.length - 1 ? (
              <span
                className={cn("mx-1 mb-4 h-px flex-1", steps[index + 1].done ? "bg-ink/50" : "bg-ink/12")}
                aria-hidden
              />
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function RequestModal({
  open,
  onClose,
  hasOpenApplication,
}: {
  open: boolean;
  onClose: () => void;
  hasOpenApplication: boolean;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("50000");
  const [purpose, setPurpose] = useState("");
  const [tenure, setTenure] = useState("12");
  const [income, setIncome] = useState("45000");
  const [employment, setEmployment] = useState("SALARIED");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ reference: string } | null>(null);

  function close() {
    onClose();
    if (done) {
      setDone(null);
      setPurpose("");
      router.refresh();
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const amountValue = Number(amount);
    const incomeValue = Number(income);
    if (!Number.isFinite(amountValue) || amountValue < 5000) {
      setError("Enter an amount of at least ₹5,000.");
      return;
    }
    if (amountValue > 500000) {
      setError("Requests are capped at ₹5,00,000.");
      return;
    }
    if (purpose.trim().length < 10) {
      setError("Describe what the funds are for (at least 10 characters).");
      return;
    }
    if (!Number.isFinite(incomeValue) || incomeValue < 5000) {
      setError("Enter a monthly income of at least ₹5,000.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/borrower/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountValue,
          purpose,
          tenureMonths: Number(tenure),
          monthlyIncome: incomeValue,
          employment,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "The request could not be submitted.");
        return;
      }
      setDone({ reference: payload.data.reference });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={done ? "Request submitted" : "Request funds"}
      description={
        done
          ? "The credit team now has your request."
          : "Tell us the amount, purpose and tenure. The credit team reviews every request."
      }
    >
      {done ? (
        <div className="py-3 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lime">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <p className="mt-3 text-[15px] font-semibold">Request received, {done.reference}.</p>
          <p className="mx-auto mt-1 max-w-sm text-[11.5px] leading-relaxed text-muted">
            You will get a notification when the credit team records a decision. If it approves the request, your EMI
            and repayment button appear here.
          </p>
          <Button className="mt-4" onClick={close}>
            Back to portal <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3.5" noValidate>
          {hasOpenApplication ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber/40 bg-[#FCF5E2] px-3 py-2 text-[11px] text-[#7A5C0E]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              You already have an open request. Close it before starting another.
            </div>
          ) : null}

          <Field label="How much do you need?" htmlFor="amount" required>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-muted">
                ₹
              </span>
              <Input
                id="amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="num pl-7 text-[15px] font-semibold"
              />
            </div>
          </Field>
          <div className="flex flex-wrap gap-1.5">
            {[25000, 50000, 100000, 200000].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setAmount(String(value))}
                className={cn(
                  "rounded-full border px-2.5 py-1 font-mono text-[9.5px] transition-colors",
                  Number(amount) === value
                    ? "border-ink bg-ink text-white"
                    : "border-ink/12 bg-white text-muted hover:border-ink/40"
                )}
              >
                {formatINR(value, { compact: true })}
              </button>
            ))}
          </div>

          <Field label="What is it for?" htmlFor="purpose" required hint="For example: shop inventory, school fees, medical bill.">
            <Textarea
              id="purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              maxLength={240}
              placeholder="Working capital for my tailoring shop ahead of the festive season."
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Tenure" htmlFor="tenure" required>
              <Select id="tenure" value={tenure} onChange={(e) => setTenure(e.target.value)}>
                {[3, 6, 9, 12, 18, 24, 36].map((months) => (
                  <option key={months} value={months}>
                    {months} months
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Monthly income" htmlFor="income" required>
              <Input
                id="income"
                value={income}
                onChange={(e) => setIncome(e.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="num"
              />
            </Field>
          </div>

          <Field label="Employment" htmlFor="employment">
            <Select id="employment" value={employment} onChange={(e) => setEmployment(e.target.value)}>
              {Object.entries(EMPLOYMENT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>

          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11px] text-coral" role="alert">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </div>
          ) : null}

          <Button type="submit" size="lg" className="w-full" loading={loading} disabled={hasOpenApplication}>
            {loading ? "Submitting…" : "Submit request"} {!loading ? <ArrowRight className="h-4 w-4" /> : null}
          </Button>
          <p className="flex items-start gap-1.5 text-[9px] leading-relaxed text-muted">
            <Lock className="mt-0.5 h-2.5 w-2.5 shrink-0" /> This is a demo workspace. No credit check runs and no
            money is paid out.
          </p>
        </form>
      )}
    </Modal>
  );
}

function RepayModal({
  application,
  keyId,
  onClose,
}: {
  application: Application;
  keyId: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const summary = application.summary;
  const [amount, setAmount] = useState(String(Math.min(summary.emi, summary.outstanding)));
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ receipt: string; outstanding: number; status: string } | null>(null);

  const chips = [
    { label: "EMI", value: Math.min(summary.emi, summary.outstanding) },
    { label: "Half", value: Math.round(summary.outstanding / 2) },
    { label: "Full balance", value: summary.outstanding },
  ].filter((chip, index, all) => chip.value > 0 && all.findIndex((item) => item.value === chip.value) === index);

  async function pay() {
    setError(null);
    const amountValue = Number(amount);
    if (!Number.isFinite(amountValue) || amountValue < 1) {
      setError("Enter a valid repayment amount.");
      return;
    }
    if (amountValue > summary.outstanding + 1) {
      setError("The amount exceeds the outstanding balance.");
      return;
    }
    if (!keyId) {
      setError("Razorpay test keys are not configured on this workspace.");
      return;
    }

    setPaying(true);
    try {
      const response = await fetch("/api/borrower/repay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: application.id, amount: amountValue }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Could not start the repayment.");
        setPaying(false);
        return;
      }

      await loadCheckout();
      const Razorpay = window.Razorpay;
      if (!Razorpay) throw new Error("Razorpay Checkout is unavailable.");

      const checkout = new Razorpay({
        key: payload.data.keyId,
        amount: Math.round(payload.data.amount * 100),
        currency: payload.data.currency ?? "INR",
        name: "RecoverIQ",
        description: `Loan repayment · ${payload.data.applicationRef}`,
        order_id: payload.data.orderId,
        prefill: { name: payload.data.name, email: payload.data.email },
        notes: { application: payload.data.applicationRef, kind: "loan_repayment" },
        theme: { color: "#B9FF66" },
        handler: async (result) => {
          try {
            const verify = await fetch("/api/borrower/repay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: result.razorpay_order_id,
                paymentId: result.razorpay_payment_id,
                signature: result.razorpay_signature,
              }),
            });
            const verified = await verify.json();
            if (!verify.ok) {
              setError(verified.error ?? "Payment could not be verified.");
              setPaying(false);
              return;
            }
            setSuccess({
              receipt: verified.data.receipt,
              outstanding: verified.data.outstanding,
              status: verified.data.applicationStatus,
            });
            setPaying(false);
            router.refresh();
          } catch {
            setError("Payment was received but verification failed. Do not pay again. Contact support.");
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      });
      checkout.open();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open Razorpay Checkout.");
      setPaying(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={success ? "Payment verified" : "Repay with Razorpay"}
                description={
            success
              ? "The gateway signature matched and we updated the balance."
              : `Loan ${application.reference} · outstanding ${formatINR(summary.outstanding)}`
          }
      size="sm"
    >
      {success ? (
        <div className="py-2 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lime">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <p className="mt-3 text-[15px] font-semibold">
            {success.status === "REPAID" ? "Loan fully repaid" : "Repayment received"}
          </p>
          <p className="mt-1 text-[11.5px] text-muted">
            Receipt <span className="num font-semibold text-ink">{success.receipt}</span>
          </p>
          <div className="mt-4 rounded-2xl bg-mist p-3 text-left">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted">Remaining outstanding</span>
              <span className="num font-semibold">{formatINR(success.outstanding)}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px]">
              <span className="text-muted">Verified via</span>
              <span className="font-semibold">Razorpay signature</span>
            </div>
          </div>
          <Button className="mt-4 w-full" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="rounded-2xl border border-ink bg-ink p-4 text-white">
            <div className="flex items-center justify-between">
              <p className="text-[9px] uppercase tracking-[0.1em] text-white/45">Outstanding</p>
              <span className="rounded-full bg-lime px-2 py-0.5 text-[8px] font-bold uppercase text-ink">Test mode</span>
            </div>
            <p className="num mt-1.5 text-[26px] font-medium leading-none">{formatINR(summary.outstanding)}</p>
            <p className="mt-1 text-[9.5px] text-white/40">
              Next EMI {formatINR(summary.emi)} · {summary.months} month plan
            </p>
          </div>

          <Field label="Amount to pay" htmlFor="repay-amount" required>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-muted">
                ₹
              </span>
              <Input
                id="repay-amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
                inputMode="decimal"
                className="num pl-7 text-[15px] font-semibold"
              />
            </div>
          </Field>
          <div className="flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setAmount(String(chip.value))}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[9.5px] font-semibold transition-colors",
                  Number(amount) === chip.value
                    ? "border-ink bg-ink text-white"
                    : "border-ink/12 bg-white text-muted hover:border-ink/40"
                )}
              >
                {chip.label} · {formatINR(chip.value)}
              </button>
            ))}
          </div>

          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11px] text-coral" role="alert">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </div>
          ) : null}

          <Button size="lg" className="w-full" onClick={pay} loading={paying}>
            {paying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Waiting for Razorpay…
              </>
            ) : (
              <>
                <CreditCard className="h-4 w-4" /> Pay {formatINR(Number(amount) || 0)}
              </>
            )}
          </Button>

          <div className="space-y-1.5 rounded-xl bg-mist/70 p-3 text-[9px] leading-relaxed text-muted">
            <p className="flex items-center gap-1.5">
              <ShieldCheck className="h-3 w-3" /> The server checks the Razorpay signature before it credits the
              payment.
            </p>
            <p className="flex items-center gap-1.5">
              <CalendarClock className="h-3 w-3" /> The receipt appears in your history immediately.
            </p>
            <p className="flex items-center gap-1.5">
              <Lock className="h-3 w-3" /> Test card 4111 1111 1111 1111 · any future expiry · CVV 123.
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
