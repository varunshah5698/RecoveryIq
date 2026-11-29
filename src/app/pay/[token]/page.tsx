import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  HelpCircle,
  Info,
  Landmark,
  Lock,
  MapPin,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { getPaymentByToken } from "@/lib/payments-service";
import { PayNow } from "@/components/payments/pay-now";
import { cn, formatDate, formatDateTime, formatINR } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Secure payment · RecoverIQ",
  description: "Review your account and complete a secure payment.",
  robots: { index: false, follow: false },
};

const STATUS_LABEL: Record<string, string> = {
  INITIATED: "Ready to pay",
  PENDING: "Processing",
  GATEWAY_CONFIRMED: "Awaiting verification",
  VERIFIED: "Paid",
  FAILED: "Needs a new link",
  REFUNDED: "Refunded",
};

const FAQ = [
  {
    q: "Is this link safe to use?",
    a: "Yes. It is a single-use link tied to one case and expires with that case. Do not forward it — anyone with the link can see the payment details. We never ask for your PIN, OTP, card number or net-banking password on this page.",
  },
  {
    q: "What happens after I pay?",
    a: "The sandbox gateway confirms the payment, RecoverIQ verifies the confirmation, a receipt is issued, and the outstanding balance is updated. The receipt and updated balance appear on this page.",
  },
  {
    q: "Can I pay a different amount?",
    a: "This link was issued for the amount shown. If you need a different amount or a payment plan, contact the branch that sent you this link — they can issue a new link.",
  },
  {
    q: "Why is only part of my account number shown?",
    a: "We show the minimum needed to identify the account. Full account numbers, phone numbers, addresses and card details are never displayed on a payment link.",
  },
  {
    q: "Is this a real payment?",
    a: "No. RecoverIQ is a demonstration product. The payment runs through a locally simulated sandbox gateway, no card or bank details are collected, and no real money is transferred.",
  },
  {
    q: "Who do I contact if something looks wrong?",
    a: "Contact the branch that issued this link and quote the case code shown at the top of this page. Do not share this link with anyone else.",
  },
];

function PortalSection({
  id,
  eyebrow,
  title,
  description,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 rounded-[26px] border border-ink/12 bg-white p-5 sm:p-6">
      <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted">{eyebrow}</p>
      <h2 className="mt-1 text-[19px] font-semibold leading-tight tracking-tight">{title}</h2>
      {description ? <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default async function PublicPayPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let txn: Awaited<ReturnType<typeof getPaymentByToken>>;
  try {
    txn = await getPaymentByToken(token);
  } catch {
    notFound();
  }

  const borrowerFirst = txn.case.borrower.name.split(" ")[0] || "there";
  const verified = txn.status === "VERIFIED";
  const failed = txn.status === "FAILED";
  const outstanding = txn.case.currentOutstanding;
  const balanceBefore = verified ? outstanding + txn.amount : outstanding;
  const balanceAfter = verified ? outstanding : Math.max(0, outstanding - txn.amount);
  const shareRaw = (txn.amount / Math.max(1, balanceBefore)) * 100;
  const shareLabel = shareRaw >= 10 ? `${Math.round(shareRaw)}%` : shareRaw >= 1 ? `${shareRaw.toFixed(1)}%` : "under 1%";
  const receiptNo = txn.receipt?.receiptNo ?? null;
  const loan = txn.case.loanAccount;
  const branch = txn.case.branch;
  const recentPayments = txn.case.payments;
  const lastPaymentAt = recentPayments[0]?.verifiedAt ?? loan.lastPaymentAt;

  return (
    <main id="main" className="min-h-[100dvh] bg-mist">
      {/* ---------------------------------------------------------------- header */}
      <header className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-8">
        <Logo />
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/12 bg-white px-3 py-1 text-[10px] font-medium text-muted">
            <Lock className="h-3 w-3" /> Secure borrower portal
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/20 bg-lime px-3 py-1 text-[10px] font-semibold text-ink">
            <Info className="h-3 w-3" /> Sandbox demo
          </span>
        </div>
      </header>

      {/* ---------------------------------------------------------------- nav */}
      <nav aria-label="Portal sections" className="sticky top-0 z-30 border-y border-ink/10 bg-white/90 backdrop-blur">
        <div className="scrollbar-none mx-auto flex max-w-[1120px] items-center gap-1 overflow-x-auto px-4 py-2 sm:px-8">
          {[
            { href: "#overview", label: "Overview" },
            { href: "#account", label: "Loan account" },
            { href: "#activity", label: "Payments" },
            { href: "#help", label: "Help" },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="shrink-0 rounded-full px-3 py-1.5 text-[11px] font-medium text-muted transition-colors hover:bg-mist hover:text-ink"
            >
              {item.label}
            </a>
          ))}
          <a
            href="#pay"
            className="ml-auto hidden shrink-0 items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-ink-soft sm:inline-flex"
          >
            {verified ? "View receipt" : failed ? "Get help" : `Pay ${formatINR(txn.amount)}`}
            <ArrowRight className="h-3 w-3" />
          </a>
        </div>
      </nav>

      <div className="mx-auto max-w-[1120px] px-5 pb-14 pt-5 sm:px-8">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          {/* ------------------------------------------------------------ hero */}
          <section className="relative overflow-hidden rounded-[30px] border border-ink bg-ink text-white lg:col-span-2">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-28 -top-32 h-80 w-80 animate-glow rounded-full bg-lime/12 blur-3xl"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-50"
              style={{
                backgroundImage: "radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)",
                backgroundSize: "22px 22px",
                maskImage: "linear-gradient(120deg, transparent 35%, #000 100%)",
                WebkitMaskImage: "linear-gradient(120deg, transparent 35%, #000 100%)",
              }}
            />
            <div className="relative p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-lime/25 bg-lime/10 px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.12em] text-lime">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-halo rounded-full bg-lime" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-lime" />
                  </span>
                  {STATUS_LABEL[txn.status] ?? "Secure payment"}
                </span>
                <span className="rounded-full border border-white/12 px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-white/45">
                  Case {txn.case.caseCode}
                </span>
                <span className="rounded-full border border-white/12 px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-white/45">
                  {loan.product}
                </span>
              </div>

              <p className="mt-5 font-mono text-[9px] uppercase tracking-[0.16em] text-white/35">
                Hello, {borrowerFirst}
              </p>
              <h1 className="mt-1.5 max-w-[24ch] text-[clamp(1.85rem,3.6vw,2.9rem)] font-medium leading-[1.02] tracking-[-0.035em]">
                Your balance, in one clear view.
              </h1>
              <p className="mt-2.5 max-w-xl text-[12px] leading-relaxed text-white/65">
                {verified
                  ? `This payment is verified and receipted. The updated balance and receipt are on this page.`
                  : `This page is your single-use portal for case ${txn.case.caseCode}. Review the account, complete the sandbox payment and find the receipt in one place.`}
              </p>

              <div className="mt-6 grid gap-4 border-t border-white/12 pt-4 sm:grid-cols-3">
                <div>
                  <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-white/50">
                    {verified ? "Amount paid" : "Payment amount"}
                  </p>
                  <p className="num mt-1 text-[clamp(1.6rem,3.2vw,2.15rem)] font-semibold leading-none text-lime">
                    {formatINR(txn.amount)}
                  </p>
                  {verified ? (
                    <p className="mt-1 flex items-center gap-1 text-[9.5px] text-lime/70">
                      <BadgeCheck className="h-3 w-3" /> Reflected in your balance
                    </p>
                  ) : null}
                </div>
                <div>
                  <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-white/50">Outstanding today</p>
                  <p className="num mt-1 text-[clamp(1.2rem,2.4vw,1.55rem)] font-semibold leading-none text-white/85">
                    {formatINR(outstanding)}
                  </p>
                  <p className="num mt-1 text-[9.5px] text-white/45">{formatINR(txn.case.overdueAmount)} overdue</p>
                </div>
                <div>
                  <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-white/50">
                    {verified ? "Balance now" : "Balance after"}
                  </p>
                  <p className="num mt-1 text-[clamp(1.2rem,2.4vw,1.55rem)] font-semibold leading-none text-white/85">
                    {formatINR(balanceAfter)}
                  </p>
                  <p className="mt-1 text-[9.5px] text-white/45">
                    {verified ? "Already updated" : balanceAfter === 0 ? "Settled in full" : "If this payment succeeds"}
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-[9px] text-white/40">
                  <span>This link covers {shareLabel} of the balance it was issued against</span>
                  <span className="num font-mono text-white/55">
                    {formatINR(txn.amount)} / {formatINR(balanceBefore)}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/12">
                  <div
                    className="h-full origin-left animate-grow-x rounded-full bg-lime"
                    style={{ width: `${Math.max(1.5, Math.min(100, shareRaw))}%` }}
                  />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <a
                  href={failed ? "#help" : "#pay"}
                  className="inline-flex items-center gap-1.5 rounded-full bg-lime px-4 py-2 text-[11.5px] font-semibold text-ink transition-transform hover:-translate-y-0.5"
                >
                  {verified ? "View payment receipt" : failed ? "Get help with this link" : `Pay ${formatINR(txn.amount)}`}
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
                <a
                  href="#overview"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-[11.5px] font-medium text-white/70 transition-colors hover:border-white/35 hover:text-white"
                >
                  Explore the details
                </a>
              </div>
            </div>
          </section>

          {/* ------------------------------------------------------------ payment rail */}
          <aside id="pay" className="scroll-mt-24 space-y-4 lg:col-start-2 lg:row-start-2 lg:sticky lg:top-20 lg:h-fit">
            <PayNow
              token={token}
              amount={txn.amount}
              outstanding={outstanding}
              status={txn.status}
              receiptNo={receiptNo}
              verifiedAt={txn.verifiedAt ? formatDateTime(txn.verifiedAt) : null}
              caseCode={txn.case.caseCode}
            />

            <div className="rounded-[26px] border border-ink/12 bg-white p-4">
              <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted">Why this page is safe</p>
              <div className="mt-2.5 space-y-2.5">
                {[
                  { icon: Lock, title: "Single-use, case-scoped link", body: "It only opens this case and this payment." },
                  { icon: ShieldCheck, title: "Signed gateway confirmation", body: "The balance changes only after verification." },
                  { icon: FileText, title: "Receipt kept with the case", body: "Your receipt number stays available on this page." },
                  { icon: Info, title: "No card details collected", body: "This is a sandbox demonstration, not a live gateway." },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-mist">
                        <Icon className="h-3 w-3" />
                      </span>
                      <div>
                        <p className="text-[10.5px] font-semibold leading-tight">{item.title}</p>
                        <p className="mt-0.5 text-[9.5px] leading-relaxed text-muted">{item.body}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <a href="#help" className="mt-3 inline-flex items-center gap-1 text-[10px] font-medium underline-offset-2 hover:underline">
                Read the common questions <ArrowRight className="h-3 w-3" />
              </a>
            </div>
          </aside>

          {/* ------------------------------------------------------------ detail sections */}
          <div className="space-y-4 lg:col-start-1 lg:row-start-2">
            <PortalSection
              id="overview"
              eyebrow="Overview"
              title="Your payment at a glance"
              description="These figures come from the account this link was issued for."
            >
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { label: "Outstanding", value: formatINR(outstanding), note: "Current balance" },
                  { label: "Overdue", value: formatINR(txn.case.overdueAmount), note: "Past the due date" },
                  { label: "Monthly EMI", value: formatINR(loan.emiAmount), note: "Scheduled instalment" },
                  {
                    label: "Days past due",
                    value: `${loan.dpd}`,
                    note: `${loan.missedEmis} ${loan.missedEmis === 1 ? "EMI" : "EMIs"} missed`,
                  },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-2xl border border-ink/10 bg-mist/40 p-3">
                    <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">{stat.label}</p>
                    <p className="num mt-1 text-[18px] font-semibold leading-none">{stat.value}</p>
                    <p className="mt-1 text-[9px] text-muted">{stat.note}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4 overflow-hidden rounded-2xl border border-ink/10">
                {[
                  ["Balance this link was issued against", formatINR(balanceBefore)],
                  ["This payment", formatINR(txn.amount)],
                  [verified ? "Balance now" : "Balance after this payment", formatINR(balanceAfter)],
                ].map(([label, value], index) => (
                  <div
                    key={label}
                    className={cn(
                      "flex items-center justify-between gap-3 px-3 py-2.5 text-[11px]",
                      index === 1 ? "bg-lime/25" : index === 2 ? "border-t border-ink/10 bg-mist/40" : ""
                    )}
                  >
                    <span className={index === 1 ? "font-medium text-ink" : "text-muted"}>{label}</span>
                    <span className={index === 1 ? "num font-semibold" : "num font-medium"}>{value}</span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-start gap-1.5 rounded-xl bg-mist px-3 py-2 text-[9.5px] leading-relaxed text-muted">
                <Clock className="mt-0.5 h-3 w-3 shrink-0" />
                The balance updates only after the gateway confirmation is verified. A receipt is issued at the same
                time.
              </div>
            </PortalSection>

            <PortalSection
              id="account"
              eyebrow="Loan account"
              title="The account behind this link"
              description="Only the details needed to recognise this payment are shown."
            >
              <dl className="grid gap-x-5 gap-y-2.5 text-[11px] sm:grid-cols-2">
                {[
                  ["Product", loan.product],
                  ["Account", loan.accountNumberMasked],
                  ["Original loan", formatINR(loan.disbursedAmount)],
                  ["Monthly EMI", formatINR(loan.emiAmount)],
                  ["Loan opened", formatDate(loan.openedAt)],
                  ["Last verified payment", lastPaymentAt ? formatDate(lastPaymentAt) : "No payment recorded"],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-3 border-b border-ink/[0.06] pb-2 last:border-0">
                    <dt className="text-muted">{label}</dt>
                    <dd className="num text-right font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 flex items-start gap-1.5 text-[9.5px] leading-relaxed text-muted">
                <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-sage" />
                Full account numbers, phone numbers and addresses are never shown on a payment link.
              </p>
            </PortalSection>

            <PortalSection
              id="activity"
              eyebrow="Payment activity"
              title="This link and recent payments"
              description={`Only payments recorded against case ${txn.case.caseCode}`}
            >
              <div className="rounded-2xl border border-ink/15 bg-mist/40 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-lime">
                      <Wallet className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="text-[11px] font-semibold">This payment link</p>
                      <p className="text-[9px] text-muted">Issued {formatDateTime(txn.createdAt)} · single use</p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.06em]",
                      verified ? "bg-lime text-ink" : failed ? "bg-[#FBEAE4] text-coral" : "bg-white text-muted"
                    )}
                  >
                    {STATUS_LABEL[txn.status] ?? txn.status}
                  </span>
                </div>
                <div className="mt-3 flex items-end justify-between gap-2 border-t border-ink/10 pt-2">
                  <span className="text-[10px] text-muted">{verified ? "Amount paid" : "Amount on this link"}</span>
                  <span className="num text-[17px] font-semibold">{formatINR(txn.amount)}</span>
                </div>
              </div>

              <div className="mt-4">
                <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted">Recent verified payments</p>
                {recentPayments.length ? (
                  <div className="relative mt-2 space-y-0 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-line-soft">
                    {recentPayments.map((payment) => (
                      <div key={payment.id} className="relative flex items-start gap-3 py-2">
                        <span
                          className={cn(
                            "relative z-10 mt-1 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-white",
                            payment.id === txn.id ? "bg-lime-deep" : "bg-ink/30"
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                            {formatINR(payment.amount)}
                            {payment.id === txn.id ? (
                              <span className="rounded-full bg-lime px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.06em]">
                                This link
                              </span>
                            ) : null}
                          </p>
                          <p className="text-[9.5px] text-muted">
                            {payment.verifiedAt ? formatDateTime(payment.verifiedAt) : "Verified"}
                            {payment.receipt?.receiptNo ? ` · Receipt ${payment.receipt.receiptNo}` : ""}
                          </p>
                        </div>
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 rounded-xl border border-dashed border-ink/15 px-3 py-4 text-center text-[10px] text-muted">
                    No verified payments recorded yet. Your first receipt will appear here.
                  </p>
                )}
              </div>
            </PortalSection>

            <PortalSection id="help" eyebrow="Help" title="How this works" description="Three simple steps, and what to do if something looks wrong.">
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  { step: "01", title: "Check the account", body: "Confirm the masked account, case code and amount on this page." },
                  { step: "02", title: "Complete the payment", body: "Use the sandbox gateway. No card, UPI or bank details are collected." },
                  { step: "03", title: "Keep the receipt", body: "Verification issues a receipt and updates the balance on this page." },
                ].map((item) => (
                  <div key={item.step} className="rounded-2xl border border-ink/10 bg-mist/40 p-3">
                    <span className="font-mono text-[9px] font-semibold text-muted">{item.step}</span>
                    <p className="mt-1 text-[11px] font-semibold">{item.title}</p>
                    <p className="mt-1 text-[9.5px] leading-relaxed text-muted">{item.body}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4">
                <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted">Common questions</p>
                <div className="mt-2 divide-y divide-ink/10 rounded-2xl border border-ink/10">
                  {FAQ.map((item) => (
                    <details key={item.q} className="group px-3 py-2.5">
                      <summary className="flex cursor-pointer items-center justify-between gap-3 text-[11px] font-medium [&::-webkit-details-marker]:hidden">
                        {item.q}
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted transition-transform group-open:rotate-180" />
                      </summary>
                      <p className="mt-1.5 pr-6 text-[10.5px] leading-relaxed text-muted">{item.a}</p>
                    </details>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-ink/12 bg-ink p-4 text-white sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10">
                    <Building2 className="h-4 w-4 text-lime" />
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold">{branch.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9.5px] text-white/50">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-2.5 w-2.5" /> {branch.city}, {branch.state}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Landmark className="h-2.5 w-2.5" /> {branch.region}
                      </span>
                    </p>
                  </div>
                </div>
                <p className="max-w-[46ch] text-[9.5px] leading-relaxed text-white/45">
                  Use the phone number or WhatsApp message that delivered this link. Quote case{" "}
                  <span className="num text-white/80">{txn.case.caseCode}</span>.
                </p>
              </div>
            </PortalSection>
          </div>
        </div>

        {/* ---------------------------------------------------------------- footer */}
        <footer className="mt-6 border-t border-ink/10 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px] text-muted">
            <p className="inline-flex items-center gap-1.5">
              <Lock className="h-3 w-3" /> This page shows only case {txn.case.caseCode}. It is not indexed.
            </p>
            <p className="inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <HelpCircle className="h-3 w-3" /> Need help? Contact the issuing branch.
              </span>
              <Link href="/" className="underline underline-offset-2 hover:text-ink">
                About RecoverIQ
              </Link>
            </p>
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-[9px] leading-relaxed text-muted/80">
            <Info className="mt-0.5 h-3 w-3 shrink-0" />
            RecoverIQ is a demonstration product. This payment runs through a locally simulated sandbox gateway — no
            real money is transferred and no card or bank credentials are collected.
          </p>
        </footer>
      </div>
    </main>
  );
}
