"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Banknote,
  CheckCircle2,
  Clock3,
  Search,
  ShieldCheck,
  TrendingUp,
  UserRound,
  Wallet,
  XCircle,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { cn, formatDate, formatINR } from "@/lib/utils";

interface ApplicationRow {
  id: string;
  reference: string;
  status: string;
  amount: number;
  sanctionedAmount: number | null;
  interestRate: number | null;
  tenureMonths: number;
  requestedTenure: number;
  emiAmount: number | null;
  purpose: string;
  employment: string;
  monthlyIncome: number;
  decisionNote: string | null;
  createdAt: string;
  decidedAt: string | null;
  borrower: { name: string; city: string; state: string; pincode: string };
  summary: {
    principal: number;
    months: number;
    rate: number;
    emi: number;
    totalPayable: number;
    paid: number;
    outstanding: number;
    progress: number;
  };
  repayments: { id: string; amount: number; status: string; method: string | null; paidAt: string | null }[];
}

const STATUS_STYLES: Record<string, string> = {
  SUBMITTED: "border-amber/40 bg-[#FCF5E2] text-[#8A6A12]",
  UNDER_REVIEW: "border-[#BBD2E6] bg-[#EDF3F9] text-[#356B9C]",
  APPROVED: "border-lime-deep bg-lime text-ink",
  REJECTED: "border-coral/40 bg-[#FBEAE4] text-coral",
  REPAID: "border-sage/30 bg-[#EDF6EF] text-sage",
};

const STATUS_LABELS: Record<string, string> = {
  SUBMITTED: "New request",
  UNDER_REVIEW: "Under review",
  APPROVED: "Approved",
  REJECTED: "Declined",
  REPAID: "Fully repaid",
};

const EMPLOYMENT_LABELS: Record<string, string> = {
  SALARIED: "Salaried",
  SELF_EMPLOYED: "Self-employed",
  BUSINESS_OWNER: "Business owner",
  STUDENT: "Student",
  OTHER: "Other",
};

const FILTERS = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Needs decision" },
  { key: "APPROVED", label: "Approved" },
  { key: "REPAID", label: "Repaid" },
  { key: "REJECTED", label: "Declined" },
] as const;

export function ApplicationsBoard({ applications, viewer }: { applications: ApplicationRow[]; viewer: string }) {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("ALL");
  const [query, setQuery] = useState("");
  const [decision, setDecision] = useState<{ application: ApplicationRow; mode: "APPROVE" | "REJECT" } | null>(null);

  const pending = applications.filter((application) => ["SUBMITTED", "UNDER_REVIEW"].includes(application.status));
  const approved = applications.filter((application) => application.status === "APPROVED");
  const totals = useMemo(
    () =>
      applications.reduce(
        (acc, application) => {
          if (application.status === "APPROVED") {
            acc.sanctioned += application.summary.principal;
            acc.outstanding += application.summary.outstanding;
          }
          acc.repaid += application.repayments
            .filter((repayment) => repayment.status === "PAID")
            .reduce((sum, repayment) => sum + repayment.amount, 0);
          return acc;
        },
        { sanctioned: 0, outstanding: 0, repaid: 0 }
      ),
    [applications]
  );

  const visible = applications.filter((application) => {
    const matchesFilter =
      filter === "ALL"
        ? true
        : filter === "PENDING"
          ? ["SUBMITTED", "UNDER_REVIEW"].includes(application.status)
          : application.status === filter;
    const haystack =
      `${application.borrower.name} ${application.borrower.city} ${application.reference} ${application.purpose}`.toLowerCase();
    return matchesFilter && haystack.includes(query.toLowerCase().trim());
  });

  return (
    <div className="mx-auto w-full max-w-[1500px]">
      <section className="relative overflow-hidden rounded-[26px] border border-ink bg-ink p-6 text-white sm:p-7">
        <div className="absolute inset-0 dot-grid-lime opacity-[0.07]" aria-hidden />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-lime">
              <Wallet className="h-3 w-3" /> Credit desk
            </p>
            <h1 className="mt-2 text-[clamp(1.9rem,3vw,2.5rem)] font-medium leading-[1.03]">Loan requests</h1>
            <p className="mt-1.5 max-w-xl text-[12px] leading-relaxed text-white/45">
              Borrowers request funds from their own portal. Approving a request sets the amount, rate, tenure and
              EMI. The borrower can then repay through Razorpay. Signed in as {viewer}.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5">
            <ShieldCheck className="h-4 w-4 text-lime" />
            <div>
              <p className="text-[9px] uppercase tracking-wider text-white/40">Razorpay</p>
              <p className="text-[11.5px] font-semibold">Test mode · server-verified</p>
            </div>
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: "Needs decision", value: String(pending.length), icon: Clock3 },
            { label: "Open loans", value: String(approved.length), icon: TrendingUp },
            { label: "Sanctioned", value: formatINR(totals.sanctioned), icon: Banknote },
            { label: "Repaid", value: formatINR(totals.repaid), icon: BadgeCheck },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[9px] uppercase tracking-wider text-white/40">{stat.label}</p>
                  <Icon className="h-3 w-3 text-white/25" />
                </div>
                <p className="num mt-1 text-[16px] font-semibold leading-none">{stat.value}</p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-0.5 rounded-full border border-ink/10 bg-white p-0.5">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              aria-pressed={filter === item.key}
              className={cn(
                "rounded-full px-2.5 py-1 text-[10.5px] font-semibold transition-colors",
                filter === item.key ? "bg-ink text-white" : "text-muted hover:text-ink"
              )}
            >
              {item.label}
              {item.key === "PENDING" && pending.length ? (
                <span className="ml-1 rounded-full bg-coral px-1.5 text-[8.5px] text-white">{pending.length}</span>
              ) : null}
            </button>
          ))}
        </div>
        <div className="relative ml-auto w-full max-w-[280px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search borrower, city or reference"
            className="h-9 w-full rounded-full border border-ink/12 bg-white pl-9 pr-3 text-[11.5px] outline-none placeholder:text-muted/70 focus:border-ink focus:ring-2 focus:ring-lime/50"
            aria-label="Search loan requests"
          />
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {visible.length === 0 ? (
          <div className="rounded-[20px] border border-dashed border-ink/20 bg-white/60 p-10 text-center">
            <UserRound className="mx-auto h-6 w-6 text-muted" />
            <p className="mt-2 text-[13px] font-semibold">No loan requests</p>
            <p className="mt-1 text-[11px] text-muted">
              Borrowers can apply from the borrower portal on the sign-in page.
            </p>
          </div>
        ) : (
          visible.map((application) => {
            const needsDecision = ["SUBMITTED", "UNDER_REVIEW"].includes(application.status);
            return (
              <article
                key={application.id}
                className="grid gap-3 rounded-[20px] border border-ink/12 bg-white p-4 lg:grid-cols-[1.4fr_0.9fr_0.7fr]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={application.borrower.name} size={34} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-[13px] font-semibold">{application.borrower.name}</p>
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[8.5px] font-semibold uppercase tracking-wide",
                            STATUS_STYLES[application.status] ?? STATUS_STYLES.SUBMITTED
                          )}
                        >
                          {STATUS_LABELS[application.status] ?? application.status}
                        </span>
                      </div>
                      <p className="truncate text-[10px] text-muted">
                        {application.borrower.city}, {application.borrower.state} · {application.borrower.pincode} ·{" "}
                        {formatDate(application.createdAt)}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-ink/70">{application.purpose}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Tag>{application.reference}</Tag>
                    <Tag>{EMPLOYMENT_LABELS[application.employment] ?? application.employment}</Tag>
                    <Tag>Income {formatINR(application.monthlyIncome)}/mo</Tag>
                    <Tag>Wants {application.requestedTenure} mo</Tag>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 lg:grid-cols-3">
                  <Cell label="Requested" value={formatINR(application.amount)} />
                  <Cell
                    label="Sanctioned"
                    value={application.sanctionedAmount ? formatINR(application.sanctionedAmount) : "n/a"}
                  />
                  <Cell label="EMI" value={application.emiAmount ? formatINR(application.emiAmount) : "n/a"} />
                  {application.status === "APPROVED" || application.status === "REPAID" ? (
                    <div className="col-span-3">
                      <div className="flex items-center justify-between text-[9px] text-muted">
                        <span>{formatINR(application.summary.paid)} repaid</span>
                        <span>{application.summary.progress}%</span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink/10">
                        <div
                          className="h-full rounded-full bg-lime-deep"
                          style={{ width: `${application.summary.progress}%` }}
                        />
                      </div>
                    </div>
                  ) : null}
                  {application.decisionNote ? (
                    <p className="col-span-3 line-clamp-2 text-[9.5px] leading-relaxed text-muted">
                      Note: {application.decisionNote}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-col items-stretch justify-center gap-1.5 lg:items-end">
                  {needsDecision ? (
                    <>
                      <Button
                        size="sm"
                        onClick={() => setDecision({ application, mode: "APPROVE" })}
                        className="w-full lg:w-auto"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setDecision({ application, mode: "REJECT" })}
                        className="w-full lg:w-auto"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Decline
                      </Button>
                    </>
                  ) : (
                    <div className="text-right">
                      <p className="text-[9px] uppercase tracking-wider text-muted">
                        {application.status === "REPAID" ? "Closed" : "Outstanding"}
                      </p>
                      <p className="num text-[15px] font-semibold">
                        {application.status === "REPAID" ? formatINR(0) : formatINR(application.summary.outstanding)}
                      </p>
                      {application.decidedAt ? (
                        <p className="mt-0.5 text-[9px] text-muted">Decided {formatDate(application.decidedAt)}</p>
                      ) : null}
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {decision ? (
        <DecisionModal
          application={decision.application}
          mode={decision.mode}
          onClose={() => setDecision(null)}
          onDone={(message) => {
            setDecision(null);
            toast.success(message);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-mist px-2 py-0.5 font-mono text-[8.5px] text-ink/60">{children}</span>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-mist/70 px-2 py-1.5">
      <p className="text-[8px] uppercase tracking-wider text-muted">{label}</p>
      <p className="num mt-0.5 text-[11.5px] font-semibold">{value}</p>
    </div>
  );
}

function DecisionModal({
  application,
  mode,
  onClose,
  onDone,
}: {
  application: ApplicationRow;
  mode: "APPROVE" | "REJECT";
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [amount, setAmount] = useState(String(application.amount));
  const [rate, setRate] = useState("14");
  const [tenure, setTenure] = useState(String(application.requestedTenure));
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch(`/api/applications/${application.id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "APPROVE"
            ? {
                decision: "APPROVE",
                sanctionedAmount: Number(amount),
                interestRate: Number(rate),
                tenureMonths: Number(tenure),
                note: note || undefined,
              }
            : { decision: "REJECT", note }
        ),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "The decision could not be saved.");
        return;
      }
      onDone(
        mode === "APPROVE"
          ? `${application.reference} approved · ${formatINR(Number(amount))}`
          : `${application.reference} declined`
      );
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={mode === "APPROVE" ? "Sanction this loan" : "Decline this request"}
      description={`${application.borrower.name} · ${application.reference} · requested ${formatINR(application.amount)} for ${application.requestedTenure} months`}
    >
      <form onSubmit={submit} className="space-y-3.5">
        {mode === "APPROVE" ? (
          <>
            <Field label="Sanctioned amount" htmlFor="sanctioned" required hint={`Cannot exceed the requested ${formatINR(application.amount)}.`}>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-muted">₹</span>
                <Input
                  id="sanctioned"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, ""))}
                  inputMode="numeric"
                  className="num pl-7"
                />
              </div>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Interest rate" htmlFor="rate" required>
                <Select id="rate" value={rate} onChange={(event) => setRate(event.target.value)}>
                  {[0, 10, 12, 14, 16, 18, 21, 24].map((value) => (
                    <option key={value} value={value}>
                      {value}% p.a.
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Tenure" htmlFor="tenure" required>
                <Select id="tenure" value={tenure} onChange={(event) => setTenure(event.target.value)}>
                  {[3, 6, 9, 12, 18, 24, 36].map((months) => (
                    <option key={months} value={months}>
                      {months} months
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="rounded-xl border border-ink/10 bg-mist/70 px-3 py-2">
              <p className="text-[9px] uppercase tracking-wider text-muted">Indicative EMI</p>
              <p className="num mt-0.5 text-[15px] font-semibold">
                {formatINR(
                  (() => {
                    const principal = Number(amount) || 0;
                    const monthlyRate = Number(rate) / 12 / 100;
                    const months = Number(tenure) || 1;
                    if (!principal) return 0;
                    if (monthlyRate === 0) return Math.round(principal / months);
                    const growth = Math.pow(1 + monthlyRate, months);
                    return Math.round((principal * monthlyRate * growth) / (growth - 1));
                  })()
                )}
                <span className="ml-1 text-[9.5px] font-normal text-muted">/ month</span>
              </p>
            </div>
          </>
        ) : null}

        <Field
          label={mode === "APPROVE" ? "Note for the borrower (optional)" : "Reason for declining"}
          htmlFor="note"
          required={mode === "REJECT"}
        >
          <Textarea
            id="note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={400}
            placeholder={
              mode === "APPROVE"
                ? "Income and repayment history support this amount."
                : "Insufficient income proof for the requested amount."
            }
          />
        </Field>

        {error ? (
          <div className="flex items-start gap-2 rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11px] text-coral" role="alert">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </div>
        ) : null}

        <Button
          type="submit"
          variant={mode === "APPROVE" ? "primary" : "danger"}
          size="lg"
          className="w-full"
          loading={loading}
        >
          {loading
            ? "Saving…"
            : mode === "APPROVE"
              ? "Approve & set EMI"
              : "Decline request"}
          {!loading ? <ArrowRight className="h-4 w-4" /> : null}
        </Button>
        <p className="flex items-start gap-1.5 text-[9px] leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 h-2.5 w-2.5 shrink-0" />
          The borrower is notified. Their portal opens Razorpay repayment for the sanctioned amount.
        </p>
      </form>
    </Modal>
  );
}
