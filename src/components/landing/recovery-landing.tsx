"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Menu,
  Plus,
  X,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "#trail", label: "How it works" },
  { href: "#platform", label: "Platform" },
  { href: "#scoring", label: "Scoring" },
  { href: "#security", label: "Security" },
];

const MODULES = [
  {
    name: "Portfolio and case management",
    body: "One row per account, twelve case tabs, one audit trail.",
    meta: "12 tabs",
    href: "/portfolio",
  },
  {
    name: "Risk intelligence",
    body: "Explainable scores with factor contributions and a stored rule version.",
    meta: "8 factors",
    href: "/risk",
  },
  {
    name: "Allocation and field operations",
    body: "Territory-aware assignment, workload balance and GPS-verified visits.",
    meta: "Territory ranked",
    href: "/field",
  },
  {
    name: "Digital recovery",
    body: "SMS, WhatsApp and email with consent, quiet hours and frequency caps.",
    meta: "3 channels",
    href: "/digital",
  },
  {
    name: "Payments and promise to pay",
    body: "Signed webhooks, idempotent transactions, receipts and commitments.",
    meta: "5-state lifecycle",
    href: "/payments",
  },
  {
    name: "Borrower sentiment",
    body: "Verbatim multilingual statements and regional samples with their size.",
    meta: "Sample sizes shown",
    href: "/sentiment",
  },
  {
    name: "Compliance and audit",
    body: "Append-only events, least-privilege roles and export monitoring.",
    meta: "Append-only",
    href: "/compliance",
  },
  {
    name: "Executive command centre",
    body: "Recovery, risk and field performance computed from the same rows.",
    meta: "Portfolio-wide",
    href: "/dashboard",
  },
];

const TRAIL = [
  {
    number: "01",
    title: "Import",
    body: "One CSV, validated row by row. Duplicates collapse and rejected rows keep their reason.",
  },
  {
    number: "02",
    title: "Score",
    body: "Six weighted factors score the account against a stored rule version.",
  },
  {
    number: "03",
    title: "Route",
    body: "Above 55 goes to field recovery. Below 55 goes to digital reminders.",
  },
  {
    number: "04",
    title: "Work",
    body: "Visits, calls and promises post to the same case, with an owner and a next step.",
  },
  {
    number: "05",
    title: "Verify",
    body: "A signed gateway payment posts to the case and writes a receipt. The case closes at zero.",
  },
];

const FACTORS = [
  { label: "Days past due", weight: 30, points: 30.0 },
  { label: "Missed EMIs", weight: 14, points: 8.2 },
  { label: "Promise fulfilment", weight: 10, points: 7.6 },
  { label: "Overdue share", weight: 12, points: 6.5 },
  { label: "Contact recency", weight: 9, points: 4.1 },
  { label: "Exposure band", weight: 8, points: 5.6 },
];

const CONTROLS = [
  {
    title: "Authorisation on the server",
    body: "Every API route re-checks the session and the role. Hiding a button is not a control.",
  },
  {
    title: "Scope by role",
    body: "Agents see assigned cases, managers their branch or region, executives the portfolio.",
  },
  {
    title: "Append-only audit",
    body: "Database triggers reject updates and deletes on audit events, so history cannot be rewritten.",
  },
  {
    title: "Verified payments only",
    body: "A case is marked paid after a signed gateway confirmation is matched, never before.",
  },
];

const MATRIX = [
  { capability: "View assigned cases", roles: [true, true, true, true] },
  { capability: "Assign and reassign", roles: [false, true, true, true] },
  { capability: "Override channel", roles: [false, true, true, true] },
  { capability: "Verify payments", roles: [false, true, true, true] },
  { capability: "Export portfolio", roles: [false, true, true, true] },
  { capability: "Manage scoring rules", roles: [false, false, false, true] },
];

const ROLE_HEADERS = ["Agent", "L2", "L1", "Exec"];

const FAQ = [
  {
    q: "What exactly is a case?",
    a: "One overdue loan account. The case is the single record every role works from. The borrower, balance, promises, visits, calls and audit trail all hang off it. There is never a second copy of the account anywhere in the system.",
  },
  {
    q: "How is the risk score produced?",
    a: "Six weighted factors: days past due, missed EMIs, promise fulfilment, overdue share, contact recency and exposure band. The weights and threshold live in a stored rule version. Re-scoring a case pins the version it used, so history is never rewritten.",
  },
  {
    q: "What stops two agents working the same account?",
    a: "The case row is the lock. Assignment is a state transition on that row with an append-only audit event behind it, and a unique constraint guarantees one case per loan account.",
  },
  {
    q: "What happens when a payment arrives?",
    a: "The sandbox gateway posts to a webhook, the transaction is reconciled, a receipt is issued, the case balance drops and the trail records it. The receipt and the event are both immutable.",
  },
  {
    q: "Can I see the raw trail?",
    a: "Yes. Compliance and audit exposes every event with actor, before and after state, and a hash chain. Database triggers reject updates and deletes on the audit table outright.",
  },
  {
    q: "Is any of this real money?",
    a: "No. The payment page is a sandbox with illustrative accounts. Card details are never collected, and the gateway is a stub that verifies a signed token.",
  },
];

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Command centre", href: "/dashboard" },
      { label: "Portfolio and cases", href: "/portfolio" },
      { label: "Risk intelligence", href: "/risk" },
      { label: "Field operations", href: "/field" },
    ],
  },
  {
    title: "Operations",
    links: [
      { label: "Digital recovery", href: "/digital" },
      { label: "Payments and PTP", href: "/payments" },
      { label: "Borrower sentiment", href: "/sentiment" },
      { label: "Compliance and audit", href: "/compliance" },
    ],
  },
];

function DemoLink({
  href = "/login?next=/dashboard",
  children,
  className,
}: {
  href?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex h-11 items-center gap-2 rounded-[9px] bg-lime px-4 text-[13px] font-medium text-ink transition-colors hover:bg-lime-deep",
        className
      )}
    >
      {children}
      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={1.75} />
    </Link>
  );
}

function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-ink/10 bg-stock">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-6 px-6 lg:px-10">
        <div className="flex items-center gap-8">
          <Logo />
          <nav className="hidden items-center gap-7 lg:flex" aria-label="Main">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-[13px] text-muted transition-colors hover:text-ink"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="hidden items-center gap-5 lg:flex">
          <Link href="/login" className="text-[13px] text-muted transition-colors hover:text-ink">
            Sign in
          </Link>
          <DemoLink className="h-9 px-4 text-[12.5px]">Open the demo</DemoLink>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-ink/15 text-ink transition-colors hover:border-ink/30 lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
        >
          {open ? <X className="h-4 w-4" strokeWidth={1.75} /> : <Menu className="h-4 w-4" strokeWidth={1.75} />}
        </button>
      </div>

      {open ? (
        <div id="mobile-menu" className="border-t border-ink/10 bg-stock px-6 pb-6 pt-4 lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="border-b border-ink/10 py-3 text-[15px] text-ink"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-5 flex flex-col gap-2">
            <DemoLink className="h-11 justify-center">Open the demo</DemoLink>
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="inline-flex h-11 items-center justify-center rounded-[9px] border border-ink/15 text-[13px] font-medium text-ink"
            >
              Sign in
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}

function CasePreview() {
  const trail = [
    { label: "Imported", note: "CSV validated", date: "12 Nov", done: true },
    { label: "Scored", note: "62 · rules v1.0.0", date: "12 Nov", done: true },
    { label: "Assigned", note: "Meera Nair · field", date: "13 Nov", done: true },
    { label: "Payment verified", note: "₹25,000 · UPI", date: "27 Nov", done: true },
  ];

  return (
    <div className="relative">
      <span aria-hidden className="absolute -top-[6px] left-8 h-[6px] w-24 rounded-t-[3px] bg-lime" />
      <div className="overflow-hidden rounded-[16px] border border-ink/15 bg-night text-white shadow-[0_28px_70px_-36px_rgba(25,26,35,0.55)]">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div>
            <p className="font-mono text-[10px] text-white/55">RIQ-2026-0115</p>
            <p className="mt-1 text-[12px] text-white/70">Case file</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-lime px-2 py-1 text-[10px] font-medium text-ink">
            <Check className="h-3 w-3" strokeWidth={2.25} />
            Verified
          </span>
        </div>

        <div className="px-5 py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[19px] font-medium leading-tight">Ishaan Rao</p>
              <p className="mt-1 text-[11px] text-white/60">Personal loan · 62 days past due</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-mono text-[9.5px] text-white/55">Remaining</p>
              <p className="mt-1 font-mono text-[23px] leading-none tabular-nums">₹3,49,180</p>
            </div>
          </div>

          <div className="mt-5 rounded-[10px] border border-white/10 bg-white/[0.03] px-3 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-white/55">Risk score</span>
              <span className="font-mono text-[11px] tabular-nums text-white/85">62 / 100</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[62%] rounded-full bg-lime" />
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 font-mono text-[9px] text-white/55">
              <span>Threshold 55</span>
              <span>Routed to field</span>
            </div>
          </div>

          <div className="mt-5">
            <p className="font-mono text-[9.5px] text-white/55">Recovery trail</p>
            <ol className="mt-3">
              {trail.map((step, index) => (
                <li key={step.label} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={cn(
                        "mt-0.5 flex h-4 w-4 items-center justify-center rounded-[3px]",
                        step.done ? "bg-lime text-ink" : "border border-white/20 text-white/30"
                      )}
                    >
                      {step.done ? <Check className="h-2.5 w-2.5" strokeWidth={2.5} /> : null}
                    </span>
                    {index < trail.length - 1 ? <span className="my-1 w-px flex-1 bg-white/10" /> : null}
                  </div>
                  <div className={cn("min-w-0 flex-1", index < trail.length - 1 && "pb-3")}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[11.5px] text-white/80">{step.label}</span>
                      <span className="shrink-0 font-mono text-[9px] text-white/55">{step.date}</span>
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-white/55">{step.note}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 rounded-[8px] border border-lime/25 bg-lime/[0.06] px-3 py-2">
            <span className="flex items-center gap-2 text-[11px] text-white/75">
              <Check className="h-3.5 w-3.5 text-lime" strokeWidth={2} />
              ₹25,000 received
            </span>
            <span className="font-mono text-[9px] text-white/55">RCPT-8841</span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] text-muted">
        <span>Rules v1.0.0</span>
        <span>34 audit events</span>
        <span>Last action 27 Nov 09:14</span>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="border-b border-ink/10 bg-stock">
      <div className="mx-auto grid max-w-[1240px] items-center gap-14 px-6 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:px-10 lg:py-24">
        <div>
          <p className="flex items-center gap-2 text-[12px] text-muted">
            <span className="h-1.5 w-1.5 bg-lime-deep" aria-hidden />
            Recovery intelligence for lenders
          </p>
          <h1 className="mt-5 max-w-[12ch] text-[clamp(2.7rem,5vw,4.3rem)] font-medium leading-[0.98] tracking-[-0.05em]">
            One case file per overdue account
          </h1>
          <p className="mt-5 max-w-[46ch] text-[15px] leading-[1.65] text-muted">
            Import the book, score each account, route it to the right lane, and close only on a
            verified payment. Every role works from the same record.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-5">
            <DemoLink>Open the demo</DemoLink>
            <a
              href="#scoring"
              className="group inline-flex items-center gap-1.5 text-[13px] font-medium text-ink transition-colors hover:text-muted"
            >
              See how scoring works
              <ArrowUpRight
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                strokeWidth={1.75}
              />
            </a>
          </div>

          <dl className="mt-10 grid max-w-[480px] grid-cols-2 gap-x-8">
            {[
              ["Roles", "Agent, L2, L1, Exec"],
              ["Modules", "Seven plus command centre"],
              ["Case rule", "One per account"],
              ["Payments", "Sandbox gateway"],
            ].map(([term, value]) => (
              <div key={term} className="border-t border-ink/12 py-3">
                <dt className="font-mono text-[9.5px] text-muted">{term}</dt>
                <dd className="mt-1 text-[12.5px] text-ink/80">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <CasePreview />
      </div>
    </section>
  );
}

function TrailSection() {
  return (
    <section id="trail" className="scroll-mt-16 border-b border-ink/10 bg-paper">
      <div className="mx-auto max-w-[1240px] px-6 py-16 lg:px-10 lg:py-20">
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-end lg:gap-16">
          <div>
            <p className="font-mono text-[10px] text-muted">How it works</p>
            <h2 className="mt-3 max-w-[16ch] text-[clamp(2rem,3.6vw,3rem)] font-medium leading-[1.02] tracking-[-0.045em]">
              From a loose row to a closed case
            </h2>
          </div>
          <p className="max-w-[56ch] text-[14px] leading-[1.7] text-muted lg:pb-1">
            Five steps run on the same record. No parallel spreadsheet, no second copy of the account,
            and no status that cannot be traced back to an event.
          </p>
        </div>

        <ol className="mt-12 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
          {TRAIL.map((step) => (
            <li key={step.number} className="border-t border-ink/15 pt-4">
              <p className="font-mono text-[10px] tabular-nums text-muted">{step.number}</p>
              <h3 className="mt-3 text-[15px] font-medium">{step.title}</h3>
              <p className="mt-2 text-[12.5px] leading-[1.6] text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function PlatformSection() {
  return (
    <section id="platform" className="scroll-mt-16 border-b border-ink/10 bg-stock">
      <div className="mx-auto max-w-[1240px] px-6 py-16 lg:px-10 lg:py-20">
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-end lg:gap-16">
          <div>
            <p className="font-mono text-[10px] text-muted">Platform</p>
            <h2 className="mt-3 max-w-[14ch] text-[clamp(2rem,3.6vw,3rem)] font-medium leading-[1.02] tracking-[-0.045em]">
              One record, eight views
            </h2>
          </div>
          <p className="max-w-[56ch] text-[14px] leading-[1.7] text-muted lg:pb-1">
            Every module reads and writes the same case row, so a visit, a reminder and a receipt never
            disagree. Open any card to enter that module in the demo.
          </p>
        </div>

        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((module) => (
            <li key={module.name}>
              <Link
                href={`/login?next=${encodeURIComponent(module.href)}`}
                className="group flex min-h-[168px] flex-col rounded-[14px] border border-ink/12 bg-paper p-5 transition-colors hover:border-ink/25 hover:bg-stock-deep"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="max-w-[24ch] text-[14.5px] font-medium leading-snug">{module.name}</h3>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-ink/30 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    strokeWidth={1.5}
                  />
                </div>
                <p className="mt-1 font-mono text-[9.5px] text-muted">{module.meta}</p>
                <p className="mt-3 text-[12.5px] leading-[1.55] text-muted">{module.body}</p>
              </Link>
            </li>
          ))}

          <li>
            <Link
              href="/login?next=/dashboard"
              className="group flex min-h-[168px] flex-col rounded-[14px] bg-night p-5 text-white transition-colors hover:bg-ink-soft"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-mono text-[9.5px] text-lime">Demo</span>
                <ArrowUpRight
                  className="h-4 w-4 text-white/45 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  strokeWidth={1.5}
                />
              </div>
              <h3 className="mt-3 max-w-[20ch] text-[14.5px] font-medium leading-snug">
                Walk the whole trail
              </h3>
              <p className="mt-2 text-[12.5px] leading-[1.55] text-white/55">
                Four accounts, one per role. Import, score, assign and verify.
              </p>
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}

function ScoreCard() {
  return (
    <div className="overflow-hidden rounded-[14px] border border-ink/15 bg-paper">
      <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-5 py-3">
        <span className="font-mono text-[10px] text-ink/70">RIQ-2026-0115</span>
        <span className="font-mono text-[9.5px] text-muted">rules v1.0.0</span>
      </div>

      <div className="px-5 py-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[9.5px] text-muted">Composite score</p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono text-[44px] leading-none tabular-nums">62</span>
              <span className="font-mono text-[10.5px] text-muted">/ 100</span>
            </div>
          </div>
          <span className="rounded-[5px] bg-ink px-2 py-1 text-[9.5px] font-medium text-lime">
            High risk
          </span>
        </div>

        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full w-[62%] rounded-full bg-lime-deep" />
        </div>
        <div className="mt-2 flex items-center justify-between gap-3 font-mono text-[9px] text-muted">
          <span>Threshold 55</span>
          <span>Field recovery</span>
        </div>

        <ul className="mt-5 space-y-3">
          {FACTORS.map((factor, index) => {
            const share = (factor.points / factor.weight) * 100;
            return (
              <li key={factor.label}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[11.5px] text-ink/75">{factor.label}</span>
                  <span className="shrink-0 font-mono text-[9px] tabular-nums text-muted">
                    {factor.points.toFixed(1)} / {factor.weight}
                  </span>
                </div>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink/10">
                  <div
                    className={cn("h-full rounded-full", index === 0 ? "bg-lime-deep" : "bg-ink/40")}
                    style={{ width: `${share}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 px-5 py-3 font-mono text-[9px] text-muted">
        <span>62 points · threshold 55</span>
        <span>Stored 27 Nov 09:14</span>
      </div>
    </div>
  );
}

function ScoringSection() {
  return (
    <section id="scoring" className="scroll-mt-16 border-b border-ink/10 bg-paper">
      <div className="mx-auto max-w-[1240px] px-6 py-16 lg:px-10 lg:py-20">
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-end lg:gap-16">
          <div>
            <p className="font-mono text-[10px] text-muted">Scoring</p>
            <h2 className="mt-3 max-w-[14ch] text-[clamp(2rem,3.6vw,3rem)] font-medium leading-[1.02] tracking-[-0.045em]">
              A score you can defend
            </h2>
          </div>
          <p className="max-w-[58ch] text-[14px] leading-[1.7] text-muted lg:pb-1">
            Weights, thresholds and the rule version are stored with every score. A manager can see why a
            case went to the field rather than a reminder, without opening a separate model.
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16">
          <ScoreCard />

          <div>
            <p className="max-w-[44ch] text-[14px] leading-[1.7] text-ink/70">
              Every point is attributable. Inspect each factor, override the routing with a reason, and
              compare outcomes against a stored rule version.
            </p>

            <dl className="mt-6 border-t border-ink/12">
              {[
                ["Weights", "6 factors, fixed per version"],
                ["Explanation", "Stored with every score"],
                ["Routing", "Field above 55, digital below"],
                ["Overrides", "Reason required, audited"],
              ].map(([term, value]) => (
                <div key={term} className="flex items-baseline justify-between gap-4 border-b border-ink/12 py-3">
                  <dt className="text-[12px] text-muted">{term}</dt>
                  <dd className="text-right font-mono text-[10px] text-ink/75">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 rounded-[10px] border border-ink/12 bg-paper p-4">
              <div className="flex items-center justify-between gap-3 font-mono text-[9.5px] text-muted">
                <span>Routing threshold</span>
                <span>55</span>
              </div>
              <div className="relative mt-3 h-2 overflow-hidden rounded-full bg-ink/10">
                <div className="absolute inset-y-0 left-0 w-[55%] bg-ink/25" />
                <div className="absolute inset-y-0 right-0 w-[45%] bg-lime/70" />
                <span className="absolute -top-1 left-[62%] h-4 w-[2px] bg-ink" aria-hidden />
              </div>
              <div className="mt-2 flex items-center justify-between gap-3 font-mono text-[9px] text-muted">
                <span>41 digital</span>
                <span>62 field</span>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-3 rounded-[10px] border border-ink/12 bg-paper px-4 py-3.5">
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] bg-lime">
                <Check className="h-2.5 w-2.5 text-ink" strokeWidth={2.5} />
              </span>
              <p className="text-[12px] leading-[1.6] text-muted">
                An override keeps the original score intact and records who changed it, when, and why.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PermissionMatrix() {
  return (
    <div className="overflow-hidden rounded-[14px] border border-ink/15 bg-paper">
      <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-4 py-3">
        <p className="font-mono text-[10px] text-ink/70">Permission matrix</p>
        <p className="font-mono text-[9.5px] text-muted">Least privilege</p>
      </div>

      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-ink/10 bg-stock-deep/60">
            <th className="px-4 py-2.5 text-[9.5px] font-medium text-muted">Capability</th>
            {ROLE_HEADERS.map((role) => (
              <th key={role} className="px-2 py-2.5 text-center font-mono text-[9px] font-medium text-muted">
                {role}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MATRIX.map((row) => (
            <tr key={row.capability} className="border-b border-ink/10 last:border-0">
              <td className="px-4 py-3 text-[11.5px] text-ink/75">{row.capability}</td>
              {row.roles.map((allowed, index) =>
                allowed ? (
                  <td key={index} className="px-2 py-3 text-center">
                    <span className="mx-auto flex h-4 w-4 items-center justify-center rounded-[3px] bg-ink text-lime">
                      <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                      <span className="sr-only">Allowed</span>
                    </span>
                  </td>
                ) : (
                  <td key={index} className="px-2 py-3 text-center">
                    <span className="font-mono text-[10px] text-ink/25" aria-label="Not allowed">
                      –
                    </span>
                  </td>
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>

      <p className="border-t border-ink/10 px-4 py-3 font-mono text-[9px] leading-relaxed text-muted">
        Agents see assigned cases · L2 branch · L1 region · Exec portfolio
      </p>
    </div>
  );
}

function SecuritySection() {
  return (
    <section id="security" className="scroll-mt-16 border-b border-ink/10 bg-stock">
      <div className="mx-auto max-w-[1240px] px-6 py-16 lg:px-10 lg:py-20">
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-end lg:gap-16">
          <div>
            <p className="font-mono text-[10px] text-muted">Security</p>
            <h2 className="mt-3 max-w-[14ch] text-[clamp(2rem,3.6vw,3rem)] font-medium leading-[1.02] tracking-[-0.045em]">
              Recovery data is sensitive
            </h2>
          </div>
          <p className="max-w-[58ch] text-[14px] leading-[1.7] text-muted lg:pb-1">
            The data model enforces role-aware access, masked identifiers and an append-only audit trail.
            These controls sit behind the interface, not only inside it.
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[0.92fr_1.08fr] lg:gap-16">
          <dl className="border-t border-ink/12">
            {CONTROLS.map((control) => (
              <div key={control.title} className="border-b border-ink/12 py-5">
                <dt className="flex items-baseline gap-3 text-[14px] font-medium">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] bg-ink text-lime">
                    <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                  </span>
                  {control.title}
                </dt>
                <dd className="mt-2 max-w-[46ch] pl-7 text-[12.5px] leading-[1.65] text-muted">
                  {control.body}
                </dd>
              </div>
            ))}
          </dl>

          <PermissionMatrix />
        </div>
      </div>
    </section>
  );
}

function DemoSection() {
  return (
    <section id="contact" className="scroll-mt-16 border-b border-ink/10 bg-night text-white">
      <div className="mx-auto max-w-[1240px] px-6 py-16 lg:px-10 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="font-mono text-[10px] text-lime">Demo</p>
            <h2 className="mt-3 max-w-[16ch] text-[clamp(2rem,4vw,3.2rem)] font-medium leading-[1.02] tracking-[-0.045em]">
              Work a case end to end
            </h2>
            <p className="mt-4 max-w-[58ch] text-[14px] leading-[1.7] text-white/60">
              Import a portfolio, score a case, assign an agent, verify a sandbox payment and read the
              audit trail. Four accounts, one per role.
            </p>
            <p className="mt-5 font-mono text-[9.5px] text-white/55">145 accounts · 4 roles · 1 trail</p>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <DemoLink>Open the demo</DemoLink>
            <Link href="/login" className="text-[13px] text-white/60 transition-colors hover:text-white">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-16 border-b border-ink/10 bg-paper">
      <div className="mx-auto max-w-[1240px] px-6 py-16 lg:px-10 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <p className="font-mono text-[10px] text-muted">Questions</p>
            <h2 className="mt-3 max-w-[16ch] text-[clamp(2rem,3.4vw,2.8rem)] font-medium leading-[1.02] tracking-[-0.045em]">
              The parts people ask about first
            </h2>
            <p className="mt-4 max-w-[38ch] text-[13px] leading-[1.7] text-muted">
              Short answers, no marketing. The demo is the fastest way to see the rest.
            </p>
          </div>

          <div className="border-t border-ink/12">
            {FAQ.map((item) => (
              <details key={item.q} className="group border-b border-ink/12">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
                  <span className="text-[13.5px] font-medium leading-snug">{item.q}</span>
                  <Plus
                    className="mt-0.5 h-4 w-4 shrink-0 text-ink/40 transition-transform duration-200 group-open:rotate-45"
                    strokeWidth={1.5}
                  />
                </summary>
                <p className="pb-4 pr-8 text-[12.5px] leading-[1.7] text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="bg-stock">
      <div className="mx-auto max-w-[1240px] px-6 py-12 lg:px-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_0.8fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-[30ch] text-[12.5px] leading-[1.65] text-muted">
              Recovery intelligence for banks and NBFCs. Every case keeps one trail.
            </p>
            <Link
              href="/login?next=/dashboard"
              className="group mt-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-ink transition-colors hover:text-muted"
            >
              Open the demo
              <ArrowUpRight
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                strokeWidth={1.75}
              />
            </Link>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p className="text-[11px] font-medium text-ink/70">{column.title}</p>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={`/login?next=${encodeURIComponent(link.href)}`}
                      className="text-[12.5px] text-muted transition-colors hover:text-ink"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-ink/10 pt-5 text-[10.5px] leading-relaxed text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} RecoverIQ · synthetic demonstration data</p>
          <p>No live banking connection · sandbox payments</p>
        </div>
      </div>
    </footer>
  );
}

export function RecoveryLanding() {
  return (
    <div className="min-h-[100dvh] bg-stock text-ink [&_a:focus-visible]:outline-ink [&_button:focus-visible]:outline-ink [&_summary:focus-visible]:outline-ink">
      <SiteHeader />
      <main id="main">
        <Hero />
        <TrailSection />
        <PlatformSection />
        <ScoringSection />
        <SecuritySection />
        <DemoSection />
        <FaqSection />
      </main>
      <SiteFooter />
    </div>
  );
}
