"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpDown, Download, RefreshCw, Search, SlidersHorizontal, X } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Button, buttonStyles } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { RiskBadge, StatusBadge, ChannelBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty";
import { cn, formatINR, formatNumber, timeAgo } from "@/lib/utils";
import type { CaseStatus, RiskCategory } from "@/lib/constants";

interface CaseRow {
  id: string;
  caseCode: string;
  status: string;
  channel: string;
  riskScore: number;
  riskCategory: string;
  currentOutstanding: number;
  overdueAmount: number;
  lastActivityAt: string;
  borrower: { name: string; city: string; state: string; phoneMasked: string };
  assignedAgent: { id: string; name: string } | null;
  branch: { name: string; region: string };
  loanAccount: { dpd: number; accountNumberMasked: string; product: string; emiAmount: number };
}

interface Counts {
  all: number;
  open: number;
  unassigned: number;
  highRisk: number;
  disputed: number;
  paid: number;
  closed: number;
}

const PAGE_SIZE = 20;
const EASE = [0.16, 1, 0.3, 1] as const;

const RISK_BARS: Record<string, string> = {
  LOW: "bg-sage",
  MEDIUM: "bg-amber",
  HIGH: "bg-coral",
  CRITICAL: "bg-ink",
};

function SortHeader({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={`Sort by ${label}`}
      className={cn(
        "inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors",
        active ? "text-ink" : "text-muted hover:text-ink"
      )}
    >
      {label}
      <ArrowUpDown className={cn("h-3 w-3", active ? "text-ink" : "text-muted/50")} aria-hidden />
    </button>
  );
}

export function CaseExplorer({
  counts,
  canExport,
  initialQuery = "",
}: {
  counts: Counts;
  canExport: boolean;
  initialQuery?: string;
}) {
  const [q, setQ] = useState(initialQuery);
  const [debouncedQ, setDebouncedQ] = useState(initialQuery);
  const [status, setStatus] = useState("OPEN");
  const [risk, setRisk] = useState("");
  const [channel, setChannel] = useState("");
  const [bucket, setBucket] = useState("");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<CaseRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authError, setAuthError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q), 320);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQ, status, risk, channel, bucket, sort]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError(null);
      setAuthError(false);
      try {
        const params = new URLSearchParams({
          q: debouncedQ,
          status,
          risk,
          channel,
          bucket,
          sort,
          page: String(page),
          pageSize: String(PAGE_SIZE),
        });
        const response = await fetch(`/api/cases?${params}`, { signal: controller.signal });
        const payload = await response.json();
        if (response.status === 401) {
          setAuthError(true);
          throw new Error(payload.error ?? "Your session is out of date.");
        }
        if (!response.ok) throw new Error(payload.error ?? "Unable to load cases.");
        setRows(payload.data.rows);
        setTotal(payload.data.total);
        setTotalPages(payload.data.totalPages);
      } catch (err) {
        if ((err as Error).name !== "AbortError") setError((err as Error).message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [debouncedQ, status, risk, channel, bucket, sort, page, reloadKey]);

  const statusTabs = [
    { key: "OPEN", label: "Open", count: counts.open },
    { key: "UNASSIGNED", label: "Unassigned", count: counts.unassigned },
    { key: "ALL", label: "All cases", count: counts.all },
    { key: "PAID", label: "Paid", count: counts.paid },
    { key: "CLOSED", label: "Closed", count: counts.closed },
    { key: "DISPUTED", label: "Disputed", count: counts.disputed },
  ];

  const filters = [
    risk ? `Risk: ${risk.charAt(0) + risk.slice(1).toLowerCase()}` : null,
    channel ? `Channel: ${channel.charAt(0) + channel.slice(1).toLowerCase()}` : null,
    bucket ? `DPD: ${bucket}` : null,
    sort !== "recent" ? `Sorted by ${sort}` : null,
  ].filter((value): value is string => Boolean(value));

  const hasFilters = Boolean(debouncedQ) || filters.length > 0 || status !== "OPEN";

  function clearFilters() {
    setQ("");
    setDebouncedQ("");
    setStatus("OPEN");
    setRisk("");
    setChannel("");
    setBucket("");
    setSort("recent");
  }

  function exportCsv() {
    const params = new URLSearchParams({ q: debouncedQ, status, risk, channel, bucket });
    window.location.href = `/api/export/cases?${params}`;
  }

  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="overflow-hidden rounded-[24px] border border-ink/15 bg-white">
      {/* ---------------------------------------------------------- status rail */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-3.5 py-3">
        <div className="scrollbar-none flex flex-1 gap-1 overflow-x-auto" role="tablist" aria-label="Case status">
          {statusTabs.map((tab) => {
            const active = status === tab.key;
            return (
              <button
                key={tab.key}
                role="tab"
                aria-selected={active}
                onClick={() => setStatus(tab.key)}
                className={cn(
                  "relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-medium transition-colors",
                  active ? "text-white" : "text-muted hover:bg-mist hover:text-ink"
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="case-status-pill"
                    aria-hidden
                    className="absolute inset-0 rounded-full bg-ink"
                    transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                  />
                ) : null}
                <span className="relative">{tab.label}</span>
                <span
                  className={cn(
                    "num relative rounded-full px-1.5 py-0.5 text-[9.5px] transition-colors",
                    active ? "bg-white/15 text-white" : "bg-mist text-muted"
                  )}
                >
                  {formatNumber(tab.count)}
                </span>
              </button>
            );
          })}
        </div>
        <span className="hidden items-center gap-1.5 text-[10px] text-muted lg:flex">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-halo rounded-full bg-lime-deep" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-lime-deep" />
          </span>
          <SlidersHorizontal className="h-3 w-3" />
          Live · server-side filters · scoped by role
        </span>
      </div>

      {/* ---------------------------------------------------------- toolbar */}
      <div className="border-b border-line-soft px-3.5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <Input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Search case ID, borrower, account or phone…"
              className="h-9 rounded-full pl-9 text-[12px]"
              aria-label="Search cases"
            />
          </div>
          <Select
            value={risk}
            onChange={(e) => setRisk(e.target.value)}
            className={cn("h-9 w-auto rounded-full text-[11.5px]", risk && "border-ink bg-mist/60")}
            aria-label="Risk filter"
          >
            <option value="">Risk: All</option>
            {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((value) => (
              <option key={value} value={value}>{value.charAt(0) + value.slice(1).toLowerCase()}</option>
            ))}
          </Select>
          <Select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className={cn("h-9 w-auto rounded-full text-[11.5px]", channel && "border-ink bg-mist/60")}
            aria-label="Channel filter"
          >
            <option value="">Channel: All</option>
            <option value="FIELD">Field</option>
            <option value="DIGITAL">Digital</option>
          </Select>
          <Select
            value={bucket}
            onChange={(e) => setBucket(e.target.value)}
            className={cn("h-9 w-auto rounded-full text-[11.5px]", bucket && "border-ink bg-mist/60")}
            aria-label="DPD filter"
          >
            <option value="">DPD: All</option>
            <option value="1-30">1–30</option>
            <option value="31-60">31–60</option>
            <option value="61-90">61–90</option>
            <option value="91-180">91–180</option>
            <option value="180+">180+</option>
          </Select>
          <Select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-9 w-auto rounded-full text-[11.5px]"
            aria-label="Sort cases"
          >
            <option value="recent">Most recent</option>
            <option value="risk">Risk score</option>
            <option value="outstanding">Outstanding</option>
            <option value="dpd">DPD</option>
          </Select>
          <Button variant="ghost" size="icon" onClick={() => setReloadKey((k) => k + 1)} aria-label="Refresh cases">
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          {canExport ? (
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
          ) : null}
        </div>

        {hasFilters ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {debouncedQ ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-ink/15 bg-mist px-2 py-0.5 text-[10px]">
                "{debouncedQ}"
                <button onClick={() => setQ("")} aria-label="Clear search" className="text-muted hover:text-ink">
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            ) : null}
            {filters.map((filter) => (
              <span key={filter} className="rounded-full border border-ink/15 bg-mist px-2 py-0.5 text-[10px] text-muted">
                {filter}
              </span>
            ))}
            <button onClick={clearFilters} className="rounded-full px-2 py-0.5 text-[10px] font-medium text-muted underline-offset-2 hover:text-ink hover:underline">
              Clear all
            </button>
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="px-6 py-14 text-center">
          <p className="text-[13px] font-semibold text-coral">{error}</p>
          <p className="mt-1 text-[11.5px] text-muted">
            {authError ? "Sign in again to load your cases." : "The case list could not be loaded."}
          </p>
          {authError ? (
            <Link href="/login?next=/portfolio" className={cn(buttonStyles("primary", "sm"), "mt-3")}>
              Sign in again
            </Link>
          ) : (
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </Button>
          )}
        </div>
      ) : (
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line-soft bg-[#FAFAFA]">
                <th className="px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Case</th>
                <th className="px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Borrower</th>
                <th className="px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Account</th>
                <th className="px-3.5 py-2.5">
                  <SortHeader label="Exposure" active={sort === "outstanding"} onClick={() => setSort("outstanding")} />
                </th>
                <th className="px-3.5 py-2.5">
                  <SortHeader label="Risk" active={sort === "risk"} onClick={() => setSort("risk")} />
                </th>
                <th className="px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Routing</th>
                <th className="px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Status</th>
                <th className="px-3.5 py-2.5 text-right">
                  <SortHeader label="Updated" active={sort === "recent"} onClick={() => setSort("recent")} />
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-line-soft/70">
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-3.5 py-3">
                        <div className="skeleton h-3.5 w-full max-w-[110px] rounded" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      title="No cases match these filters"
                      body="Try clearing the search or selecting a different status."
                      compact
                    />
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <motion.tr
                    key={row.id}
                    initial={reduced ? false : { opacity: 0, y: 8 }}
                    animate={reduced ? undefined : { opacity: 1, y: 0 }}
                    transition={{ duration: 0.34, delay: Math.min(index * 0.028, 0.3), ease: EASE }}
                    className="group border-b border-line-soft/70 transition-colors last:border-0 hover:bg-[#FAFAFA]"
                  >
                    <td className="px-3.5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden
                          className={cn("h-7 w-[3px] shrink-0 rounded-full", RISK_BARS[row.riskCategory] ?? "bg-line-soft")}
                        />
                        <div className="min-w-0">
                          <Link href={`/portfolio/${row.id}`} className="text-[11.5px] font-semibold hover:underline">
                            {row.caseCode}
                          </Link>
                          <p className="truncate text-[9.5px] text-muted">{row.branch.name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="flex items-center gap-2">
                        <Avatar
                          name={row.borrower.name}
                          size={28}
                          className="transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[11.5px] font-medium">{row.borrower.name}</p>
                          <p className="truncate text-[9.5px] text-muted">{row.borrower.city}, {row.borrower.state}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3.5 py-3">
                      <p className="num text-[11px]">{row.loanAccount.accountNumberMasked}</p>
                      <p className="truncate text-[9.5px] text-muted">{row.loanAccount.product}</p>
                    </td>
                    <td className="px-3.5 py-3">
                      <p className="num text-[12px] font-semibold">{formatINR(row.currentOutstanding, { compact: true })}</p>
                      <p className="num text-[9.5px] text-muted">
                        {formatINR(row.overdueAmount, { compact: true })} overdue · {row.loanAccount.dpd} DPD
                      </p>
                    </td>
                    <td className="px-3.5 py-3">
                      <RiskBadge category={row.riskCategory as RiskCategory} />
                      <p className="num mt-0.5 text-[9.5px] text-muted">score {Math.round(row.riskScore)}</p>
                    </td>
                    <td className="px-3.5 py-3">
                      <ChannelBadge channel={row.channel} />
                      <div className="mt-1 flex items-center gap-1.5">
                        {row.assignedAgent ? (
                          <Avatar name={row.assignedAgent.name} size={16} />
                        ) : (
                          <span aria-hidden className="h-4 w-4 rounded-full border border-dashed border-ink/20" />
                        )}
                        <span
                          className={cn(
                            "truncate text-[9.5px]",
                            row.assignedAgent ? "text-muted" : "text-muted/70"
                          )}
                        >
                          {row.assignedAgent?.name ?? "Unassigned"}
                        </span>
                      </div>
                    </td>
                    <td className="px-3.5 py-3">
                      <StatusBadge status={row.status as CaseStatus} />
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <span className="whitespace-nowrap text-[10px] text-muted">{timeAgo(row.lastActivityAt)}</span>
                        <Link
                          href={`/portfolio/${row.id}`}
                          className="inline-flex rounded-full border border-ink/10 p-1.5 text-muted transition-colors hover:border-ink hover:bg-ink hover:text-white"
                          aria-label={`Open ${row.caseCode}`}
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-4 py-3">
        <p className="num text-[10.5px] text-muted">
          {rangeStart}–{rangeEnd} of {formatNumber(total)} cases
        </p>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            Previous
          </Button>
          <span className="num px-1.5 text-[10.5px] text-muted">
            {page} / {totalPages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
