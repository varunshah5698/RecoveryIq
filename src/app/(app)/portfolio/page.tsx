import type { Metadata } from "next";
import { CircleAlert, Gauge, Layers, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, OPEN_CASE_STATUSES } from "@/lib/constants";
import { caseScope } from "@/lib/rbac";
import { PortfolioWorkspace } from "@/components/portfolio/portfolio-workspace";
import { formatINR, formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Portfolio & cases" };

export default async function PortfolioPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string }>;
}) {
  const user = await requireUser("/portfolio");
  const params = await searchParams;
  const scope = caseScope(user);

  const [cases, portfolios, jobs, reconciliationExceptions] = await Promise.all([
    db.overdueCase.findMany({
      where: scope,
      select: { id: true, status: true, channel: true, riskCategory: true, currentOutstanding: true, overdueAmount: true },
    }),
    db.portfolio.findMany({ orderBy: { name: "asc" } }),
    db.importJob.findMany({
      include: { portfolio: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
    db.reconciliationRecord.count({ where: { status: "EXCEPTION", transaction: { case: scope } } }),
  ]);

  const openCases = cases.filter((c) => OPEN_CASE_STATUSES.includes(c.status as (typeof OPEN_CASE_STATUSES)[number]));
  const counts = {
    all: cases.length,
    open: openCases.length,
    unassigned: cases.filter((c) => c.status === "UNASSIGNED").length,
    highRisk: openCases.filter((c) => c.riskCategory === "HIGH" || c.riskCategory === "CRITICAL").length,
    disputed: cases.filter((c) => c.status === "DISPUTED").length,
    paid: cases.filter((c) => c.status === "PAID").length,
    closed: cases.filter((c) => c.status === "CLOSED").length,
    field: openCases.filter((c) => c.channel === "FIELD").length,
    digital: openCases.filter((c) => c.channel === "DIGITAL").length,
  };

  const outstandingBook = cases.reduce((sum, c) => sum + c.currentOutstanding, 0);
  const overdueBook = cases.reduce((sum, c) => sum + c.overdueAmount, 0);
  const fieldShare = counts.open ? (counts.field / counts.open) * 100 : 0;
  const digitalShare = counts.open ? (counts.digital / counts.open) * 100 : 0;
  const highRiskShare = counts.open ? Math.round((counts.highRisk / counts.open) * 100) : 0;
  const scopeLabel =
    user.role === "EXECUTIVE"
      ? "Portfolio-wide"
      : user.role === "L1_MANAGER"
        ? `${user.region} region`
        : user.role === "L2_MANAGER"
          ? user.branchName
          : "Assigned cases";

  const bookStats = [
    { label: "Book value", value: formatINR(outstandingBook, { compact: true }) },
    { label: "Overdue", value: formatINR(overdueBook, { compact: true }) },
    { label: "Active cases", value: formatNumber(counts.open) },
  ];

  return (
    <div>
      {/* ---------------------------------------------------------- portfolio hero */}
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="portfolio-title"
          className="relative flex flex-col justify-between overflow-hidden rounded-[26px] border border-ink bg-ink px-5 py-5 text-white sm:px-6 sm:py-6"
        >
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 animate-glow rounded-full bg-lime/15 blur-3xl" />
          <div className="relative animate-rise">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-halo rounded-full bg-lime" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-lime" />
              </span>
              Portfolio &amp; case management
            </p>
            <h1
              id="portfolio-title"
              className="mt-2 max-w-[22ch] text-[clamp(1.6rem,2.9vw,2.15rem)] font-medium leading-[1.04]"
            >
              Every account shares <span className="text-lime">one case record.</span>
            </h1>
            <p className="mt-2 max-w-xl text-[12px] leading-relaxed text-white/55">
              Search, filter and work the portfolio from a single case record: validated imports, explainable risk,
              clear ownership and an append-only audit trail.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[10px] text-white/65">
                {scopeLabel}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-lime/25 bg-lime/10 px-2.5 py-1 text-[10px] font-medium text-lime">
                One case per account, enforced in the database
              </span>
            </div>
          </div>

          <dl className="relative mt-5 grid grid-cols-3 gap-3 border-t border-white/12 pt-4">
            {bookStats.map((stat) => (
              <div key={stat.label}>
                <dt className="text-[9px] font-medium uppercase tracking-[0.12em] text-white/40">{stat.label}</dt>
                <dd className="num mt-1 text-[clamp(1.05rem,2.2vw,1.45rem)] font-semibold leading-none text-lime">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex animate-rise flex-col justify-between rounded-[22px] border border-ink bg-lime p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-ink/60">Unassigned</p>
              <Users className="h-3.5 w-3.5 text-ink/45" />
            </div>
            <div className="mt-3">
              <p className="num text-[clamp(1.5rem,3vw,1.9rem)] font-semibold leading-none">
                {formatNumber(counts.unassigned)}
              </p>
              <p className="mt-1 text-[10px] text-ink/60">Awaiting allocation</p>
            </div>
          </div>

          <div className="flex animate-rise flex-col justify-between rounded-[22px] border border-ink/15 bg-white p-4 transition-colors hover:border-ink/35">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted">High risk</p>
              <Gauge className="h-3.5 w-3.5 text-coral" />
            </div>
            <div className="mt-3">
              <p className="num text-[clamp(1.5rem,3vw,1.9rem)] font-semibold leading-none">
                {formatNumber(counts.highRisk)}
              </p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-mist">
                <div className="h-full rounded-full bg-coral" style={{ width: `${highRiskShare}%` }} />
              </div>
              <p className="mt-1 text-[10px] text-muted">{highRiskShare}% of active cases</p>
            </div>
          </div>

          <div className="flex animate-rise flex-col justify-between rounded-[22px] border border-ink/15 bg-white p-4 transition-colors hover:border-ink/35">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted">Open disputes</p>
              <CircleAlert className="h-3.5 w-3.5 text-[#7A4B8C]" />
            </div>
            <div className="mt-3">
              <p className="num text-[clamp(1.5rem,3vw,1.9rem)] font-semibold leading-none">
                {formatNumber(counts.disputed)}
              </p>
              <p className="mt-1 text-[10px] text-muted">Borrower-raised, unresolved</p>
            </div>
          </div>

          <div className="flex animate-rise flex-col justify-between rounded-[22px] border border-ink/15 bg-white p-4 transition-colors hover:border-ink/35">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted">Reconciliation</p>
              <Layers className="h-3.5 w-3.5 text-[#8A6A12]" />
            </div>
            <div className="mt-3">
              <p className="num text-[clamp(1.5rem,3vw,1.9rem)] font-semibold leading-none">
                {formatNumber(reconciliationExceptions)}
              </p>
              <p className="mt-1 text-[10px] text-muted">
                {reconciliationExceptions ? "Exceptions need review" : "No open exceptions"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ---------------------------------------------------------- channel mix */}
      <div className="mt-3 flex flex-col gap-4 rounded-[24px] border border-ink/15 bg-white px-4 py-4 lg:flex-row lg:items-center">
        <div className="lg:w-[44%]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">Channel mix</p>
            <p className="num text-[10px] text-muted">{formatNumber(counts.open)} active</p>
          </div>
          <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-mist">
            <div className="h-full origin-left animate-grow-x bg-ink" style={{ width: `${fieldShare}%` }} />
            <div className="h-full origin-left animate-grow-x bg-lime-deep" style={{ width: `${digitalShare}%` }} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-ink" /> Field {formatNumber(counts.field)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-lime-deep" /> Digital {formatNumber(counts.digital)}
            </span>
            <span>Unrouted {formatNumber(Math.max(0, counts.open - counts.field - counts.digital))}</span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-line-soft pt-3 lg:flex-1 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          {[
            { label: "Imported accounts", value: counts.all, note: "Across all portfolios" },
            { label: "Paid", value: counts.paid, note: "Verified payments" },
            { label: "Closed", value: counts.closed, note: "History retained" },
          ].map((stat) => (
            <div key={stat.label}>
              <p className="text-[9px] font-medium uppercase tracking-[0.1em] text-muted">{stat.label}</p>
              <p className="num mt-1 text-[18px] font-semibold leading-none">{formatNumber(stat.value)}</p>
              <p className="mt-1 hidden text-[9.5px] text-muted/80 sm:block">{stat.note}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <PortfolioWorkspace
          counts={counts}
          canExport={can(user.role, "cases.export")}
          canImport={can(user.role, "imports.run")}
          portfolios={portfolios.map((p) => ({ id: p.id, name: p.name, code: p.code, clientName: p.clientName }))}
          jobs={jobs.map((job) => ({
            id: job.id,
            fileName: job.fileName,
            status: job.status,
            totalRows: job.totalRows,
            validRows: job.validRows,
            duplicateRows: job.duplicateRows,
            errorRows: job.errorRows,
            createdAt: job.createdAt.toISOString(),
            portfolioName: job.portfolio.name,
          }))}
          initialTab={params.tab ?? "cases"}
          initialQuery={params.q ?? ""}
        />
      </div>
    </div>
  );
}
