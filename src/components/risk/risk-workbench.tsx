"use client";

import { Fragment, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Crosshair,
  Radar,
  ShieldAlert,
} from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { ChannelBadge, Pill, RiskBadge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import {
  DPD_BUCKETS,
  RISK_CATEGORIES,
  RISK_LABELS,
  type RiskCategory,
} from "@/lib/constants";
import { CHART_COLORS } from "@/lib/chart-colors";
import { cn, formatINR, formatNumber, formatPercent } from "@/lib/utils";

export interface RiskCasePoint {
  id: string;
  code: string;
  borrower: string;
  city: string;
  state: string;
  branch: string;
  agent: string | null;
  score: number;
  category: RiskCategory;
  dpd: number;
  dpdKey: string;
  missedEmis: number;
  outstanding: number;
  channel: string;
  overridden: boolean;
  delta: number | null;
  history: number[];
  factors: { label: string; contribution: number }[];
}

export interface RiskEngineView {
  version: string | null;
  label: string | null;
  weights: Record<string, number>;
  thresholds: { low: number; medium: number; high: number };
  rules: { id: string; version: string; createdAt: string; active: boolean }[];
  outcomes: {
    verifiedPayments: number;
    fulfilled: number;
    broken: number;
    ptpRate: number | null;
  };
}

const CAT_COLOR: Record<RiskCategory, string> = {
  LOW: CHART_COLORS.sage,
  MEDIUM: CHART_COLORS.amber,
  HIGH: CHART_COLORS.coral,
  CRITICAL: CHART_COLORS.ink,
};

const CAT_ON_DARK: Record<RiskCategory, string> = {
  LOW: CHART_COLORS.sage,
  MEDIUM: CHART_COLORS.amber,
  HIGH: CHART_COLORS.coral,
  CRITICAL: CHART_COLORS.lime,
};

const WEIGHT_LABELS: Record<string, string> = {
  dpd: "Days past due",
  overdueRatio: "Overdue share",
  missedEmis: "Missed EMIs",
  repaymentHistory: "Repayment history",
  ptpFulfilment: "PTP fulfilment",
  contactability: "Contactability",
  recoveryHistory: "Recovery history",
  hardship: "Borrower hardship",
};

const WEIGHT_RAMP = [
  CHART_COLORS.limeDeep,
  "#191A23",
  "#3A3B47",
  "#555662",
  "#70717D",
  "#8B8C98",
  "#A6A7B1",
  "#C9C9CE",
];

function weightLabel(key: string) {
  return WEIGHT_LABELS[key] ?? key.replace(/([A-Z])/g, " $1").replace(/^\w/, (c) => c.toUpperCase());
}

function SectionLabel({ index, label, note }: { index: string; label: string; note?: string }) {
  return (
    <div className="mb-2.5 mt-6 flex items-center gap-3">
      <span className="font-mono text-[9px] tabular-nums tracking-[0.1em] text-ink/30">{index}</span>
      <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{label}</span>
      <span className="h-px flex-1 bg-ink/10" aria-hidden />
      {note ? <span className="font-mono text-[9px] tabular-nums text-muted">{note}</span> : null}
    </div>
  );
}

function ScoreSpark({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) {
    return <span className="font-mono text-[9px] text-muted">—</span>;
  }
  const width = 46;
  const height = 16;
  const pad = 2;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => {
    const x = pad + (index / (values.length - 1)) * (width - pad * 2);
    const y = height - pad - ((value - min) / span) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const last = values[values.length - 1];
  const lastY = height - pad - ((last - min) / span) * (height - pad * 2);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline points={points.join(" ")} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
      <circle cx={width - pad} cy={lastY} r={1.8} fill={color} />
    </svg>
  );
}

function Delta({ value }: { value: number | null }) {
  if (value == null) return <span className="font-mono text-[9px] text-muted">—</span>;
  if (value === 0) return <span className="font-mono text-[9px] text-muted">flat</span>;
  const up = value > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 font-mono text-[9px] tabular-nums",
        up ? "text-coral" : "text-sage"
      )}
      title={`${up ? "+" : ""}${value.toFixed(1)} pts since the previous score`}
    >
      {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {Math.abs(value).toFixed(1)}
    </span>
  );
}

export function RiskWorkbench({
  cases,
  engine,
  notice,
}: {
  cases: RiskCasePoint[];
  engine: RiskEngineView;
  notice: string;
}) {
  const [band, setBand] = useState<RiskCategory | "ALL">("ALL");
  const [dpd, setDpd] = useState<string | "ALL">("ALL");
  const [stateName, setStateName] = useState<string | "ALL">("ALL");
  const [scoreBucket, setScoreBucket] = useState<number | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [pulseHover, setPulseHover] = useState<number | null>(null);
  const [dpdHover, setDpdHover] = useState<string | null>(null);
  const [matrixHover, setMatrixHover] = useState<{ state: string; key: string } | null>(null);

  const distribution = useMemo(
    () =>
      RISK_CATEGORIES.map((category) => {
        const rows = cases.filter((record) => record.category === category);
        return {
          category,
          count: rows.length,
          outstanding: rows.reduce((sum, record) => sum + record.outstanding, 0),
        };
      }),
    [cases]
  );

  const byDpd = useMemo(
    () =>
      DPD_BUCKETS.map((bucket) => {
        const rows = cases.filter((record) => record.dpdKey === bucket.key);
        const counts = Object.fromEntries(
          RISK_CATEGORIES.map((category) => [category, rows.filter((record) => record.category === category).length])
        ) as Record<RiskCategory, number>;
        return {
          key: bucket.key,
          label: bucket.label,
          total: rows.length,
          outstanding: rows.reduce((sum, record) => sum + record.outstanding, 0),
          counts,
        };
      }),
    [cases]
  );

  const pulse = useMemo(
    () =>
      Array.from({ length: 10 }, (_, index) => {
        const rows = cases.filter(
          (record) => Math.min(9, Math.max(0, Math.floor(record.score / 10))) === index
        );
        const counts = Object.fromEntries(
          RISK_CATEGORIES.map((category) => [category, rows.filter((record) => record.category === category).length])
        ) as Record<RiskCategory, number>;
        return {
          index,
          from: index * 10,
          to: index * 10 + 9,
          total: rows.length,
          outstanding: rows.reduce((sum, record) => sum + record.outstanding, 0),
          counts,
        };
      }),
    [cases]
  );

  const stateRows = useMemo(() => {
    const map = new Map<
      string,
      {
        count: number;
        exposure: number;
        highExposure: number;
        buckets: Map<string, { cases: number; value: number }>;
      }
    >();
    for (const record of cases) {
      const entry =
        map.get(record.state) ?? { count: 0, exposure: 0, highExposure: 0, buckets: new Map() };
      entry.count += 1;
      entry.exposure += record.outstanding;
      if (record.category === "HIGH" || record.category === "CRITICAL") {
        entry.highExposure += record.outstanding;
        const cell = entry.buckets.get(record.dpdKey) ?? { cases: 0, value: 0 };
        cell.cases += 1;
        cell.value += record.outstanding;
        entry.buckets.set(record.dpdKey, cell);
      }
      map.set(record.state, entry);
    }
    return [...map.entries()]
      .map(([state, entry]) => ({ state, ...entry }))
      .sort((a, b) => b.highExposure - a.highExposure);
  }, [cases]);

  const factorPressure = useMemo(() => {
    const highRisk = cases.filter((record) => record.category === "HIGH" || record.category === "CRITICAL");
    const map = new Map<string, { cases: number; points: number }>();
    for (const record of highRisk) {
      for (const factor of record.factors) {
        if (factor.contribution <= 0) continue;
        const entry = map.get(factor.label) ?? { cases: 0, points: 0 };
        entry.cases += 1;
        entry.points += factor.contribution;
        map.set(factor.label, entry);
      }
    }
    return [...map.entries()]
      .map(([label, entry]) => ({ label, cases: entry.cases, avg: entry.points / entry.cases }))
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 7);
  }, [cases]);

  const highRisk = useMemo(
    () => cases.filter((record) => record.category === "HIGH" || record.category === "CRITICAL"),
    [cases]
  );
  const critical = useMemo(
    () => cases.filter((record) => record.category === "CRITICAL"),
    [cases]
  );
  const highExposure = highRisk.reduce((sum, record) => sum + record.outstanding, 0);
  const avgScore = cases.length ? cases.reduce((sum, record) => sum + record.score, 0) / cases.length : 0;
  const highShare = cases.length ? (highRisk.length / cases.length) * 100 : 0;
  const field = cases.filter((record) => record.channel === "FIELD").length;
  const digital = cases.filter((record) => record.channel === "DIGITAL").length;
  const overrides = cases.filter((record) => record.overridden).length;
  const unassignedHigh = highRisk.filter((record) => !record.agent).length;
  const largestCohort = [...distribution].sort((a, b) => b.count - a.count)[0];
  const totalOutstanding = distribution.reduce((sum, row) => sum + row.outstanding, 0);
  const topState = stateRows[0];

  const heatRows = stateRows.slice(0, 8);

  const focus = useMemo(
    () =>
      cases.filter(
        (record) =>
          (band === "ALL" || record.category === band) &&
          (dpd === "ALL" || record.dpdKey === dpd) &&
          (stateName === "ALL" || record.state === stateName) &&
          (scoreBucket === null ||
            Math.min(9, Math.max(0, Math.floor(record.score / 10))) === scoreBucket)
      ),
    [cases, band, dpd, stateName, scoreBucket]
  );

  const focusIds = useMemo(() => new Set(focus.map((record) => record.id)), [focus]);
  const focusExposure = focus.reduce((sum, record) => sum + record.outstanding, 0);
  const hasFocus = band !== "ALL" || dpd !== "ALL" || stateName !== "ALL" || scoreBucket !== null;
  const hoveredCase = hoverId ? cases.find((record) => record.id === hoverId) ?? null : null;
  const pinnedCase = pinnedId ? cases.find((record) => record.id === pinnedId) ?? null : null;
  const spotlight =
    hoveredCase ?? (pinnedCase && focusIds.has(pinnedCase.id) ? pinnedCase : null) ?? focus[0] ?? null;

  const resetHover = () => {
    setHoverId(null);
    setPinnedId(null);
  };

  const toggleBand = (category: RiskCategory) => {
    setBand((current) => (current === category ? "ALL" : category));
    resetHover();
  };

  const toggleDpd = (key: string) => {
    setDpd((current) => (current === key ? "ALL" : key));
    resetHover();
  };

  const toggleState = (state: string) => {
    setStateName((current) => (current === state ? "ALL" : state));
    resetHover();
  };

  const drillCell = (state: string, key: string) => {
    const same = stateName === state && dpd === key;
    setStateName(same ? "ALL" : state);
    setDpd(same ? "ALL" : key);
    resetHover();
  };

  const toggleBucket = (index: number) => {
    setScoreBucket((current) => (current === index ? null : index));
    resetHover();
  };

  const clearFocus = () => {
    setBand("ALL");
    setDpd("ALL");
    setStateName("ALL");
    setScoreBucket(null);
    resetHover();
  };

  const dpdBucketLabel = DPD_BUCKETS.find((bucket) => bucket.key === dpd)?.label ?? dpd;
  const queue = [...focus].sort((a, b) => b.score - a.score).slice(0, 12);
  const fieldShare = cases.length ? (field / cases.length) * 100 : 0;

  return (
    <div>
      {/* ---------------------------------------------------------------- deck */}
      <div className="relative overflow-hidden rounded-[26px] border border-ink bg-ink p-4 text-white sm:p-5">
        <div className="pointer-events-none absolute inset-0 field-grid-night opacity-70" aria-hidden />
        <div
          className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-lime/20 blur-[90px]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-coral/20 blur-[90px]"
          aria-hidden
        />

        <div className="relative grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.8fr)]">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.1em] text-white/50">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-lime" />
              </span>
              Exposure at high risk
            </p>
            <p className="num mt-2 whitespace-nowrap text-[clamp(2.4rem,4.4vw,3.5rem)] font-medium leading-none tracking-[-0.035em] tabular-nums">
              {formatINR(highExposure, { compact: true })}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px]">
                <span className="h-1.5 w-1.5 rounded-full bg-coral" aria-hidden />
                {formatNumber(highRisk.length)} high &amp; critical
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-lime/15 px-2 py-0.5 font-mono text-[10px] text-lime">
                <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden />
                {formatNumber(critical.length)} critical
              </span>
              <span className="font-mono text-[10px] text-white/45">open outstanding</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/10 pt-3 sm:grid-cols-4">
              {[
                { label: "Open cases", value: formatNumber(cases.length), note: "in scope" },
                { label: "Field routed", value: formatNumber(field), note: `${formatPercent(fieldShare, 0)} of book` },
                { label: "Digital routed", value: formatNumber(digital), note: "consent-aware" },
                { label: "Unassigned high", value: formatNumber(unassignedHigh), note: "needs an owner" },
              ].map((item) => (
                <div key={item.label}>
                  <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-white/45">{item.label}</p>
                  <p className="num mt-0.5 text-[15px] font-medium leading-none tabular-nums">{item.value}</p>
                  <p className="mt-0.5 text-[9px] leading-none text-white/35">{item.note}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center gap-3 border-t border-white/10 pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
            <RiskDial value={avgScore} />
            <div className="w-full">
              <div className="flex items-baseline justify-between font-mono text-[9px] uppercase tracking-[0.08em] text-white/45">
                <span>Risk mix</span>
                <span>{largestCohort && largestCohort.count > 0 ? `${RISK_LABELS[largestCohort.category].toLowerCase()} leads` : "no cases"}</span>
              </div>
              <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-white/10">
                {distribution.map((row) => (
                  <span
                    key={row.category}
                    style={{
                      width: `${cases.length ? (row.count / cases.length) * 100 : 0}%`,
                      background: CAT_ON_DARK[row.category],
                    }}
                    title={`${RISK_LABELS[row.category]}: ${row.count}`}
                  />
                ))}
              </div>
              <div className="mt-1.5 flex justify-between font-mono text-[8.5px] tabular-nums text-white/45">
                {distribution.map((row) => (
                  <span key={row.category}>
                    {RISK_LABELS[row.category].charAt(0)} {row.count}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="relative mt-5 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-white/45">
              Score distribution
              <span className="ml-2 normal-case tracking-normal text-white/30">click a bucket to focus</span>
            </p>
            <p className="font-mono text-[10px] tabular-nums text-white/60">
              {pulseHover != null
                ? `${pulse[pulseHover].from}–${pulse[pulseHover].to} · ${pulse[pulseHover].total} cases · ${formatINR(
                    pulse[pulseHover].outstanding,
                    { compact: true }
                  )}`
                : scoreBucket != null
                  ? `focused on ${pulse[scoreBucket].from}–${pulse[scoreBucket].to}`
                  : "every open case, ten-point buckets"}
            </p>
          </div>

          <div className="relative mt-2 h-[86px]" role="group" aria-label="Risk score distribution by ten point bucket">
            <div className="pointer-events-none absolute inset-x-0 inset-y-0 flex flex-col justify-between" aria-hidden>
              {[0, 1, 2, 3].map((line) => (
                <span key={line} className="h-px w-full bg-white/[0.06]" />
              ))}
            </div>
            <div className="relative flex h-full items-end gap-[3px]">
              {pulse.map((bucket) => {
                const max = Math.max(1, ...pulse.map((item) => item.total));
                const active = scoreBucket === bucket.index;
                const hovering = pulseHover === bucket.index;
                return (
                  <button
                    key={bucket.index}
                    type="button"
                    onClick={() => toggleBucket(bucket.index)}
                    onMouseEnter={() => setPulseHover(bucket.index)}
                    onMouseLeave={() => setPulseHover(null)}
                    onFocus={() => setPulseHover(bucket.index)}
                    onBlur={() => setPulseHover(null)}
                    aria-pressed={active}
                    aria-label={`${bucket.from} to ${bucket.to}: ${bucket.total} open cases, ${formatINR(
                      bucket.outstanding,
                      { compact: true }
                    )} outstanding`}
                    className={cn(
                      "group relative flex h-full flex-1 flex-col justify-end rounded-[2px] outline-offset-2 transition-opacity",
                      pulseHover != null && !hovering && !active ? "opacity-50" : "opacity-100"
                    )}
                  >
                    <span
                      className={cn(
                        "flex w-full flex-col-reverse overflow-hidden rounded-t-[2px] transition-[height] duration-300",
                        active && "ring-1 ring-lime ring-offset-2 ring-offset-ink"
                      )}
                      style={{ height: `${Math.max(3, (bucket.total / max) * 100)}%` }}
                    >
                      {RISK_CATEGORIES.map((category) =>
                        bucket.counts[category] > 0 ? (
                          <span
                            key={category}
                            style={{
                              height: `${(bucket.counts[category] / bucket.total) * 100}%`,
                              background: CAT_ON_DARK[category],
                              opacity: hovering || active ? 1 : 0.62 + bucket.index * 0.035,
                            }}
                          />
                        ) : null
                      )}
                    </span>
                    <span className="pointer-events-none mt-1 text-center font-mono text-[8px] tabular-nums text-white/35 group-hover:text-white/70">
                      {bucket.total || ""}
                    </span>
                  </button>
                );
              })}
            </div>
            {[engine.thresholds.low, engine.thresholds.medium, engine.thresholds.high].map((threshold) => (
              <span
                key={threshold}
                className="pointer-events-none absolute inset-y-0 bottom-4 border-l border-dashed border-white/20"
                style={{ left: `${threshold}%` }}
                title={`Category threshold at ${threshold}`}
                aria-hidden
              />
            ))}
          </div>
          <div className="mt-1 flex justify-between border-t border-white/10 pt-1.5 font-mono text-[8.5px] tabular-nums text-white/35">
            <span>0</span>
            <span>20</span>
            <span>40</span>
            <span>60</span>
            <span>80</span>
            <span>100</span>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------ attention */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-[16px] border border-ink/12 bg-white px-4 py-2.5 text-[10.5px]">
        <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">Needs attention</span>
        <Link href="#queue" className="inline-flex items-center gap-1.5 text-ink/70 hover:text-ink">
          <span className="h-1.5 w-1.5 rounded-full bg-lime-deep" /> {critical.length} critical cases
        </Link>
        <Link href="/field" className="inline-flex items-center gap-1.5 text-ink/70 hover:text-ink">
          <span className="h-1.5 w-1.5 rounded-full bg-amber" /> {unassignedHigh} high-risk unassigned
        </Link>
        <Link href="#routing" className="inline-flex items-center gap-1.5 text-ink/70 hover:text-ink">
          <span className="h-1.5 w-1.5 rounded-full bg-ink" /> {overrides} channel overrides
        </Link>
        {topState ? (
          <Link href="#exposure" className="inline-flex items-center gap-1.5 text-ink/70 hover:text-ink">
            <span className="h-1.5 w-1.5 rounded-full bg-coral" /> {topState.state} carries{" "}
            {formatINR(topState.highExposure, { compact: true })}
          </Link>
        ) : null}
        <span className="ml-auto font-mono text-[9.5px] text-muted">Weights frozen per score</span>
      </div>

      {/* ---------------------------------------------------------------- focus */}
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[16px] border border-ink/12 bg-white px-3.5 py-2.5">
        <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">Focus</span>
        {!hasFocus ? (
          <span className="text-[10.5px] text-muted">
            All open cases. Click a score bar, band chip, DPD column or matrix cell to narrow the book.
          </span>
        ) : (
          <>
            {band !== "ALL" ? (
              <FilterChip label={`${RISK_LABELS[band]} band`} onClear={() => setBand("ALL")} />
            ) : null}
            {dpd !== "ALL" ? <FilterChip label={dpdBucketLabel} onClear={() => setDpd("ALL")} /> : null}
            {stateName !== "ALL" ? (
              <FilterChip label={stateName} onClear={() => setStateName("ALL")} />
            ) : null}
            {scoreBucket !== null ? (
              <FilterChip
                label={`Scores ${pulse[scoreBucket].from}–${pulse[scoreBucket].to}`}
                onClear={() => setScoreBucket(null)}
              />
            ) : null}
          </>
        )}
        <span className="ml-auto flex items-center gap-2 font-mono text-[10px] tabular-nums text-muted">
          <span>
            {formatNumber(focus.length)} of {formatNumber(cases.length)} cases
          </span>
          <span className="h-3 w-px bg-ink/10" aria-hidden />
          <span>{formatINR(focusExposure, { compact: true })}</span>
        </span>
        {hasFocus ? (
          <button
            type="button"
            onClick={clearFocus}
            className="rounded-full border border-ink/15 px-2 py-0.5 font-mono text-[9px] text-muted transition-colors hover:border-ink/30 hover:text-ink"
          >
            Clear
          </button>
        ) : null}
      </div>

      {/* --------------------------------------------------------------- terrain */}
      <SectionLabel index="01" label="Where the risk sits" note={`${formatNumber(cases.length)} open cases`} />
      <div className="grid gap-3 xl:grid-cols-3">
        <Card className="flex min-w-0 flex-col xl:col-span-3">
          <CardHeader
            title="Risk distribution"
            description="Each bubble is an open case. Days past due run across, outstanding runs up, bubble size is the risk score and colour is the risk band."
            action={
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white px-2.5 py-1 font-mono text-[9px] text-muted">
                <Crosshair className="h-3 w-3" /> click a bubble to pin it
              </span>
            }
          />
          <div className="flex flex-wrap items-center gap-1.5 px-4 pb-1 pt-3">
            <button
              type="button"
              onClick={() => {
                setBand("ALL");
                resetHover();
              }}
              aria-pressed={band === "ALL"}
              className={cn(
                "rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.06em] transition-colors",
                band === "ALL" ? "border-ink bg-ink text-white" : "border-ink/12 text-muted hover:border-ink/30"
              )}
            >
              All {cases.length}
            </button>
            {RISK_CATEGORIES.map((category) => {
              const count = distribution.find((row) => row.category === category)?.count ?? 0;
              if (!count) return null;
              const active = band === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => toggleBand(category)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.06em] transition-colors",
                    active ? "border-ink bg-lime text-ink" : "border-ink/12 text-muted hover:border-ink/30"
                  )}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: active ? CHART_COLORS.ink : CAT_COLOR[category] }}
                    aria-hidden
                  />
                  {RISK_LABELS[category]} {count}
                </button>
              );
            })}
            <span className="ml-auto hidden items-center gap-3 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted sm:flex">
              <span className="flex items-center gap-[3px]">
                <span className="h-1.5 w-1.5 rounded-full border border-ink/40" />
                <span className="h-2.5 w-2.5 rounded-full border border-ink/40" />
                <span className="h-3.5 w-3.5 rounded-full border border-ink/40" />
              </span>
              size = score · colour = band
            </span>
          </div>

          <Terrain
            cases={cases}
            focusIds={focusIds}
            pinnedId={pinnedId}
            hoverId={hoverId}
            onHover={setHoverId}
            onPin={(id) => setPinnedId((current) => (current === id ? null : id))}
            onStep={(id) => setPinnedId(id)}
          />

          <div className="p-4 pt-1">
            <Spotlight record={spotlight} pinned={Boolean(spotlight && pinnedId === spotlight.id)} />
          </div>
        </Card>

        {/* ---------------------------------------------------------- distribution */}
        <Donut
          cases={cases}
          distribution={distribution}
          totalOutstanding={totalOutstanding}
          band={band}
          onToggle={toggleBand}
        />

        {/* ----------------------------------------------------------------- dpd */}
        <Card className="flex min-w-0 flex-col xl:col-span-2">
          <CardHeader
            title="Risk by days past due"
            description="Category mix inside each delinquency bucket. Click a column to focus."
            action={
              <span className="font-mono text-[9.5px] tabular-nums text-muted">
                {dpdHover
                  ? (() => {
                      const row = byDpd.find((item) => item.key === dpdHover);
                      return row
                        ? `${row.total} cases · ${formatINR(row.outstanding, { compact: true })}`
                        : "";
                    })()
                  : "counts · outstanding"}
              </span>
            }
          />
          <div className="flex-1 p-4 pt-4">
            <div className="relative h-[164px]">
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden>
                {[0, 1, 2, 3].map((line) => (
                  <span key={line} className="h-px w-full bg-ink/[0.05]" />
                ))}
              </div>
              <div className="absolute inset-0 flex items-end gap-2">
                {byDpd.map((row) => {
                  const max = Math.max(1, ...byDpd.map((item) => item.total));
                  const height = (row.total / max) * 100;
                  const active = dpd === row.key;
                  const hovering = dpdHover === row.key;
                  return (
                    <div key={row.key} className="relative h-full flex-1">
                      <span
                        className="pointer-events-none absolute inset-x-0 z-10 text-center font-mono text-[9px] tabular-nums text-ink/70"
                        style={{ bottom: `calc(${height}% + 4px)` }}
                      >
                        {row.total}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleDpd(row.key)}
                        onMouseEnter={() => setDpdHover(row.key)}
                        onMouseLeave={() => setDpdHover(null)}
                        onFocus={() => setDpdHover(row.key)}
                        onBlur={() => setDpdHover(null)}
                        aria-pressed={active}
                        aria-label={`${row.label}: ${row.total} cases, ${formatINR(row.outstanding, {
                          compact: true,
                        })} outstanding`}
                        className={cn(
                          "absolute inset-0 rounded-[6px] transition-colors",
                          active ? "bg-lime/20" : hovering ? "bg-mist" : "bg-transparent"
                        )}
                      >
                        <span
                          className="absolute inset-x-[26%] bottom-0 flex flex-col-reverse overflow-hidden rounded-t-[3px] transition-[height] duration-300"
                          style={{ height: `${Math.max(row.total ? 3 : 0, height)}%` }}
                        >
                          {RISK_CATEGORIES.map((category) =>
                            row.counts[category] > 0 ? (
                              <span
                                key={category}
                                style={{
                                  height: `${(row.counts[category] / row.total) * 100}%`,
                                  background: CAT_COLOR[category],
                                }}
                              />
                            ) : null
                          )}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-2 flex gap-2">
              {byDpd.map((row) => (
                <span
                  key={row.key}
                  className={cn(
                    "flex-1 text-center font-mono text-[8.5px] leading-tight",
                    dpd === row.key ? "text-ink" : "text-muted"
                  )}
                >
                  {row.label.replace(" DPD", "")}
                </span>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ink/10 pt-2">
              {RISK_CATEGORIES.map((category) => (
                <span key={category} className="inline-flex items-center gap-1.5 font-mono text-[8.5px] text-muted">
                  <span className="h-1.5 w-1.5 rounded-[1px]" style={{ background: CAT_COLOR[category] }} />
                  {RISK_LABELS[category].toLowerCase()}
                </span>
              ))}
              <span className="ml-auto font-mono text-[8.5px] text-muted">click to focus a bucket</span>
            </div>
          </div>
        </Card>

        {/* --------------------------------------------------------------- matrix */}
        <div id="exposure" className="min-w-0 xl:col-span-2">
          <Card className="flex h-full min-w-0 flex-col">
            <CardHeader
              title="Exposure matrix"
              description="High and critical cases by state and days past due. Click a cell to drill into state and bucket."
              action={<span className="font-mono text-[9.5px] text-muted">cases · outstanding</span>}
            />
            <div className="flex flex-1 flex-col p-4 pt-3">
              <Matrix
                rows={heatRows}
                stateName={stateName}
                dpd={dpd}
                hover={matrixHover}
                onHover={setMatrixHover}
                onRow={toggleState}
                onCol={toggleDpd}
                onCell={drillCell}
              />
              <p className="mt-3 border-t border-ink/10 pt-2 font-mono text-[9px] leading-relaxed text-muted">
                Counts, not rates. Darker cells carry more cases; the bottom-right corner is the recovery
                priority. Top eight states by high-risk exposure.
              </p>
            </div>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          {/* ------------------------------------------------------------ factors */}
          <Card className="flex flex-1 flex-col">
            <CardHeader
              title="Factor pressure"
              description="Average points each factor adds to a high-risk score"
              action={<span className="font-mono text-[9.5px] text-muted">avg pts</span>}
            />
            <div className="flex-1 p-4 pt-3">
              {factorPressure.length ? (
                <div className="space-y-2.5">
                  {factorPressure.map((factor, index) => {
                    const max = Math.max(1, ...factorPressure.map((row) => row.avg));
                    return (
                      <div key={factor.label} className="group">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-[10.5px] text-ink/75">
                            <span className="mr-1.5 font-mono text-[8px] tabular-nums text-ink/30">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            {factor.label}
                          </span>
                          <span className="num font-mono text-[10px] font-semibold tabular-nums">
                            {factor.avg.toFixed(1)}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.06]">
                            <div
                              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-coral/45 to-coral transition-[width] duration-500"
                              style={{ width: `${(factor.avg / max) * 100}%` }}
                            />
                          </div>
                          <span className="w-12 text-right font-mono text-[8.5px] tabular-nums text-muted">
                            {factor.cases} cases
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-[10px] border border-dashed border-ink/15 px-3 py-6 text-center text-[10.5px] text-muted">
                  No scored high-risk cases yet.
                </p>
              )}
            </div>
          </Card>

          {/* ------------------------------------------------------------ routing */}
          <Card className="flex flex-col" >
            <div id="routing">
              <CardHeader
                title="Channel routing"
                description="Explainable allocation, consent-aware"
                action={<span className="font-mono text-[9.5px] text-muted">live split</span>}
              />
              <div className="p-4 pt-3">
                <ChannelFlow field={field} digital={digital} undecided={cases.length - field - digital} />
                <p className="mt-3 rounded-[10px] bg-mist px-3 py-2 text-[9.5px] leading-relaxed text-muted">
                  High and critical → field. Medium or low with consent and contactability ≥60 → digital.
                  Missing consent or an opt-out forces field.
                </p>
                <Link
                  href="/portfolio"
                  className="mt-2 inline-flex items-center gap-1 font-mono text-[9.5px] text-muted hover:text-ink"
                >
                  Inspect a case decision <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* --------------------------------------------------------------- engine */}
      <SectionLabel index="02" label="How the engine decides" note={engine.version ?? "no active version"} />
      <div className="grid gap-3 xl:grid-cols-3">
        <Card className="flex min-w-0 flex-col xl:col-span-2">
          <CardHeader
            title="Active rule set"
            description={engine.label ?? "No active rule version"}
            action={<Pill tone="lime">{engine.version ?? "—"}</Pill>}
          />
          <div className="grid flex-1 gap-x-6 gap-y-5 p-4 pt-4 sm:grid-cols-2">
            <div>
              <p className="font-mono text-[8.5px] uppercase tracking-[0.06em] text-muted">Weight of each factor</p>
              <div className="mt-2 flex h-3 overflow-hidden rounded-[2px]">
                {Object.entries(engine.weights)
                  .sort((a, b) => b[1] - a[1])
                  .map(([key, value], index) => (
                    <span
                      key={key}
                      title={`${weightLabel(key)}: ${(value * 100).toFixed(0)}%`}
                      style={{ width: `${value * 100}%`, background: WEIGHT_RAMP[index % WEIGHT_RAMP.length] }}
                    />
                  ))}
              </div>
              <div className="mt-3 space-y-1.5">
                {Object.entries(engine.weights)
                  .sort((a, b) => b[1] - a[1])
                  .map(([key, value], index) => (
                    <div key={key} className="flex items-center gap-2 text-[10px]">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-[1px]"
                        style={{ background: WEIGHT_RAMP[index % WEIGHT_RAMP.length] }}
                      />
                      <span className="truncate text-muted">{weightLabel(key)}</span>
                      <span className="num ml-auto font-mono tabular-nums text-ink/70">
                        {(value * 100).toFixed(0)}%
                      </span>
                    </div>
                  ))}
                {Object.keys(engine.weights).length === 0 ? (
                  <p className="rounded-[10px] border border-dashed border-ink/15 px-3 py-4 text-center text-[10.5px] text-muted">
                    No weights stored for this rule version.
                  </p>
                ) : null}
              </div>
            </div>

            <div className="sm:border-l sm:border-ink/10 sm:pl-6">
              <p className="font-mono text-[8.5px] uppercase tracking-[0.06em] text-muted">Threshold scale</p>
              <div className="mt-2 flex h-2.5 overflow-hidden rounded-[2px]">
                {[
                  { label: "Low", from: 0, to: engine.thresholds.low, color: "bg-sage" },
                  { label: "Medium", from: engine.thresholds.low, to: engine.thresholds.medium, color: "bg-amber" },
                  { label: "High", from: engine.thresholds.medium, to: engine.thresholds.high, color: "bg-coral" },
                  { label: "Critical", from: engine.thresholds.high, to: 100, color: "bg-ink" },
                ].map((band) => (
                  <span
                    key={band.label}
                    className={band.color}
                    style={{ width: `${Math.max(0, band.to - band.from)}%` }}
                    title={`${band.label}: ${band.from}–${band.to}`}
                  />
                ))}
              </div>
              <div className="relative mt-1 h-3 font-mono text-[8px] tabular-nums text-muted">
                <span className="absolute left-0">0</span>
                <span className="absolute -translate-x-1/2" style={{ left: `${engine.thresholds.low}%` }}>
                  {engine.thresholds.low}
                </span>
                <span className="absolute -translate-x-1/2" style={{ left: `${engine.thresholds.medium}%` }}>
                  {engine.thresholds.medium}
                </span>
                <span className="absolute -translate-x-1/2" style={{ left: `${engine.thresholds.high}%` }}>
                  {engine.thresholds.high}
                </span>
                <span className="absolute right-0">100</span>
              </div>

              <div className="mt-3 rounded-[12px] bg-mist/70 p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.06em] text-muted">Book average</span>
                  <span className="num font-mono text-[12px] font-semibold tabular-nums">{avgScore.toFixed(1)}</span>
                </div>
                <div className="relative mt-2 h-1.5 rounded-full bg-ink/10">
                  <span
                    className="absolute -top-1 h-3.5 w-[2px] -translate-x-1/2 rounded-full bg-ink"
                    style={{ left: `${Math.min(100, Math.max(0, avgScore))}%` }}
                    aria-hidden
                  />
                </div>
                <p className="mt-2 text-[9px] leading-relaxed text-muted">
                  The average sits in the lower half of the current bands. Scores are deterministic; weights and
                  thresholds are frozen into every stored score.
                </p>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-1.5">
                {[
                  { label: "Low", from: 0, to: engine.thresholds.low, color: "bg-sage" },
                  { label: "Medium", from: engine.thresholds.low, to: engine.thresholds.medium, color: "bg-amber" },
                  { label: "High", from: engine.thresholds.medium, to: engine.thresholds.high, color: "bg-coral" },
                  { label: "Critical", from: engine.thresholds.high, to: 100, color: "bg-ink" },
                ].map((band) => (
                  <div key={band.label} className="flex items-center gap-1.5 text-[9.5px]">
                    <span className={cn("h-1.5 w-1.5 rounded-[1px]", band.color)} />
                    <span className="text-muted">{band.label}</span>
                    <span className="num ml-auto font-mono tabular-nums text-muted">
                      {band.from}–{band.to}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="border-t border-ink/10 px-4 py-2.5 font-mono text-[9px] leading-relaxed text-muted">
            Weights are stored with every score. Rules are deterministic, not learned.
          </p>
        </Card>

        <div className="flex flex-col gap-3">
          <Card className="flex-1">
            <CardHeader title="Rule versions" description="Immutable history, stored with every score" />
            <div className="space-y-1.5 p-4 pt-3">
              {engine.rules.map((rule) => (
                <div
                  key={rule.id}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-[10px] border px-3 py-2",
                    rule.active ? "border-ink/20 bg-lime/20" : "border-ink/10"
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-[10.5px] font-medium">{rule.version}</p>
                    <p className="font-mono text-[9px] text-muted">
                      {new Intl.DateTimeFormat("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        timeZone: "Asia/Kolkata",
                      }).format(new Date(rule.createdAt))}
                    </p>
                  </div>
                  <Pill tone={rule.active ? "lime" : "mist"}>{rule.active ? "active" : "archived"}</Pill>
                </div>
              ))}
              {engine.rules.length === 0 ? (
                <p className="rounded-[10px] border border-dashed border-ink/15 px-3 py-4 text-center text-[10.5px] text-muted">
                  No rule versions recorded.
                </p>
              ) : null}
            </div>
            <p className="border-t border-ink/10 px-4 py-2.5 font-mono text-[9px] leading-relaxed text-muted">
              A new version supersedes the previous one. History is never edited in place.
            </p>
          </Card>

          <Card className="flex flex-1 flex-col">
            <CardHeader title="Outcome feedback" description="Signals available for future calibration" />
            <div className="grid grid-cols-2 gap-2 p-4 pt-3">
              {[
                ["Verified payments", formatNumber(engine.outcomes.verifiedPayments)],
                ["PTP fulfilled", formatNumber(engine.outcomes.fulfilled)],
                ["PTP broken", formatNumber(engine.outcomes.broken)],
                [
                  "PTP fulfilment",
                  engine.outcomes.ptpRate == null ? "—" : formatPercent(engine.outcomes.ptpRate, 0),
                ],
              ].map(([label, value]) => (
                <div key={label} className="rounded-[10px] border border-ink/10 bg-mist/40 p-2.5">
                  <p className="font-mono text-[8.5px] uppercase leading-tight tracking-[0.06em] text-muted">
                    {label}
                  </p>
                  <p className="num mt-1 text-[16px] font-semibold leading-none tabular-nums">{value}</p>
                </div>
              ))}
            </div>
            <p className="mt-auto border-t border-ink/10 px-4 py-2.5 font-mono text-[9px] leading-relaxed text-muted">
              No trained model is active. Outcomes are retained for future calibration; no accuracy claim is made.
            </p>
          </Card>
        </div>
      </div>

      {/* ------------------------------------------------------------------ queue */}
      <div id="queue">
        <SectionLabel
          index="03"
          label="Work the queue"
          note={`${queue.length} of ${focus.length} matching cases`}
        />
        <Card>
          <CardHeader
            title="Priority queue"
            description="Highest-scoring open cases matching the current focus, with the factor driving each score and the routed channel."
            action={
              <Link
                href="/portfolio"
                className="inline-flex items-center gap-1 font-mono text-[9.5px] text-muted hover:text-ink"
              >
                Open explorer <ArrowUpRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="mt-3 overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-[980px] text-left">
              <thead>
                <tr className="border-y border-ink/10 bg-ink/[0.02]">
                  {["Case", "Borrower", "DPD", "Score", "Move", "Dominant factor", "Channel", "Agent", ""].map(
                    (header) => (
                      <th
                        key={header || "action"}
                        className={cn(
                          "px-4 py-2 font-mono text-[8.5px] uppercase tracking-[0.06em] text-muted",
                          ["DPD", "Score", "Move"].includes(header) && "text-right"
                        )}
                      >
                        {header}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {queue.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-[10.5px] text-muted">
                      No open cases match this focus.{" "}
                      <button type="button" onClick={clearFocus} className="font-medium text-ink underline decoration-lime-deep decoration-2 underline-offset-2">
                        Clear the focus
                      </button>
                    </td>
                  </tr>
                ) : (
                  queue.map((record, index) => {
                    const top = record.factors[0];
                    const active = pinnedId === record.id;
                    const hovering = hoverId === record.id;
                    return (
                      <tr
                        key={record.id}
                        onMouseEnter={() => setHoverId(record.id)}
                        onMouseLeave={() => setHoverId(null)}
                        className={cn(
                          "border-b border-ink/10 transition-colors last:border-0",
                          active ? "bg-lime/15" : hovering ? "bg-ink/[0.03]" : "hover:bg-ink/[0.015]"
                        )}
                      >
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[8.5px] tabular-nums text-ink/25">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <div>
                              <Link href={`/portfolio/${record.id}`} className="text-[11px] font-medium hover:underline">
                                {record.code}
                              </Link>
                              <p className="text-[9.5px] text-muted">{record.branch}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2">
                          <p className="text-[11px]">{record.borrower}</p>
                          <p className="text-[9.5px] text-muted">
                            {record.city}, {record.state}
                          </p>
                        </td>
                        <td className="px-4 py-2 text-right">
                          <span className="num font-mono text-[10px] tabular-nums">{record.dpd}</span>
                          <p className="font-mono text-[8.5px] text-muted">{record.missedEmis} missed</p>
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex items-center justify-end gap-1.5">
                            <span className="num font-mono text-[11px] font-semibold tabular-nums">
                              {Math.round(record.score)}
                            </span>
                            <RiskBadge category={record.category} />
                          </div>
                          <div className="ml-auto mt-1 h-0.5 w-16 overflow-hidden rounded-full bg-ink/10">
                            <span
                              className="block h-full rounded-full"
                              style={{ width: `${record.score}%`, background: CAT_COLOR[record.category] }}
                            />
                          </div>
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex items-center justify-end gap-1.5">
                            <ScoreSpark
                              values={record.history}
                              color={
                                record.delta == null || record.delta === 0
                                  ? CHART_COLORS.greyDark
                                  : record.delta > 0
                                    ? CHART_COLORS.coral
                                    : CHART_COLORS.sage
                              }
                            />
                            <Delta value={record.delta} />
                          </div>
                        </td>
                        <td className="px-4 py-2">
                          {top ? (
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-[10.5px] text-ink/70">{top.label}</span>
                              <span className="font-mono text-[9px] tabular-nums text-muted">
                                {top.contribution.toFixed(1)} pts
                              </span>
                            </div>
                          ) : (
                            <span className="text-[10.5px] text-muted">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2">
                          <ChannelBadge channel={record.channel} />
                        </td>
                        <td className="px-4 py-2 text-[10.5px] text-muted">{record.agent ?? "Unassigned"}</td>
                        <td className="px-4 py-2 text-right">
                          <Link
                            href={`/portfolio/${record.id}`}
                            className="inline-flex rounded-full border border-ink/10 p-1.5 hover:bg-mist"
                            aria-label={`Open case ${record.code}`}
                          >
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <p className="border-t border-ink/10 px-4 py-2.5 font-mono text-[9px] leading-relaxed text-muted">
            Sorted by current score. Move compares the latest score with the prior score stored for the same case.
          </p>
        </Card>
      </div>

      <div className="mt-3 flex flex-col gap-2 rounded-[16px] border border-ink/12 bg-white px-4 py-3 font-mono text-[9.5px] text-muted sm:flex-row sm:items-center sm:justify-between">
        <span className="inline-flex items-center gap-1.5">
          <ShieldAlert className="h-3 w-3" /> Deterministic engine · factor contributions stored with every score
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Radar className="h-3 w-3" /> {notice}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   pieces                                   */
/* -------------------------------------------------------------------------- */

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-ink px-2.5 py-1 font-mono text-[9px] text-white transition-opacity hover:opacity-80"
      aria-label={`Remove filter ${label}`}
    >
      {label}
      <span aria-hidden className="text-white/60">×</span>
    </button>
  );
}

function RiskDial({ value }: { value: number }) {
  const size = 148;
  const thickness = 9;
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const arc = circumference * 0.75;
  const filled = arc * Math.min(1, Math.max(0, value / 100));

  return (
    <div className="relative flex flex-col items-center" style={{ width: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <defs>
          <linearGradient id="risk-dial" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={CHART_COLORS.sage} />
            <stop offset="45%" stopColor={CHART_COLORS.amber} />
            <stop offset="100%" stopColor={CHART_COLORS.coral} />
          </linearGradient>
        </defs>
        <g transform={`rotate(135 ${size / 2} ${size / 2})`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth={thickness}
            strokeLinecap="round"
            strokeDasharray={`${arc} ${circumference}`}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="url(#risk-dial)"
            strokeWidth={thickness}
            strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference}`}
          />
        </g>
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-1">
        <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-white/40">Risk index</span>
        <span className="num mt-1 text-[30px] font-medium leading-none tabular-nums">{value.toFixed(1)}</span>
        <span className="mt-1 font-mono text-[8px] uppercase tracking-[0.08em] text-white/35">of 100</span>
      </div>
    </div>
  );
}

function Terrain({
  cases,
  focusIds,
  pinnedId,
  hoverId,
  onHover,
  onPin,
  onStep,
}: {
  cases: RiskCasePoint[];
  focusIds: Set<string>;
  pinnedId: string | null;
  hoverId: string | null;
  onHover: (id: string | null) => void;
  onPin: (id: string) => void;
  onStep: (id: string) => void;
}) {
  const maxDpd = Math.max(1, ...cases.map((record) => record.dpd));
  const dpdMax = Math.max(60, Math.ceil(maxDpd / 60) * 60);
  const maxOutstanding = Math.max(1, ...cases.map((record) => record.outstanding));
  const xPct = (dpd: number) => 4 + (dpd / dpdMax) * 92;
  const yPct = (value: number) => 3 + Math.sqrt(value / maxOutstanding) * 91;
  const radius = (score: number) => 4.5 + (Math.max(0, Math.min(100, score)) / 100) * 7.5;

  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => Math.round(fraction * dpdMax));
  // Equal vertical steps in the square-root space, so the grid reads evenly.
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => fraction * fraction * maxOutstanding);

  const focusList = cases.filter((record) => focusIds.has(record.id));
  const active = hoverId ?? pinnedId;

  if (!cases.length) {
    return (
      <div className="mx-4 flex min-h-[240px] items-center justify-center rounded-[12px] border border-dashed border-ink/15 text-[11px] text-muted">
        No open cases in scope.
      </div>
    );
  }

  return (
    <div className="px-4 pt-3">
      <div
        className="flex gap-2 outline-none"
        tabIndex={0}
        role="group"
        aria-label="Risk distribution. Use the left and right arrow keys to step through cases in the current focus."
        onKeyDown={(event) => {
          if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
          if (!focusList.length) return;
          event.preventDefault();
          const current = focusList.findIndex((record) => record.id === pinnedId);
          const nextIndex =
            (current + (event.key === "ArrowRight" ? 1 : -1) + focusList.length) % focusList.length;
          onStep(focusList[nextIndex].id);
        }}
      >
        <div className="relative w-11 shrink-0" aria-hidden>
          {yTicks.map((tick) => (
            <span
              key={tick}
              className="absolute right-1.5 -translate-y-1/2 whitespace-nowrap font-mono text-[8.5px] tabular-nums text-muted"
              style={{ bottom: `${yPct(tick)}%` }}
            >
              {tick === 0 ? "0" : formatINR(tick, { compact: true })}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative h-[260px] sm:h-[300px]">
            <span className="pointer-events-none absolute left-1 top-0 font-mono text-[8px] uppercase tracking-[0.1em] text-muted/60">
              Outstanding ↑
            </span>
            {yTicks.map((tick, index) => (
              <div
                key={`line-${tick}`}
                className="pointer-events-none absolute inset-x-0 border-t"
                style={{
                  bottom: `${yPct(tick)}%`,
                  borderColor:
                    index === 0 ? "rgba(25,26,35,0.18)" : "rgba(25,26,35,0.06)",
                }}
                aria-hidden
              />
            ))}
            {xTicks.map((tick, index) => (
              <div
                key={`col-${tick}`}
                className="pointer-events-none absolute inset-y-0 border-l"
                style={{
                  left: `${xPct(tick)}%`,
                  borderColor:
                    index === 0 || index === xTicks.length - 1
                      ? "rgba(25,26,35,0.14)"
                      : "rgba(25,26,35,0.05)",
                }}
                aria-hidden
              />
            ))}

            {[...cases]
              .sort((a, b) => b.outstanding - a.outstanding)
              .map((record) => {
              const diameter = radius(record.score) * 2;
              const inFocus = focusIds.has(record.id);
              const isActive = active === record.id;
              const isPinned = pinnedId === record.id;
              const dim = active !== null && !isActive;
              return (
                <button
                  key={record.id}
                  type="button"
                  tabIndex={-1}
                  onClick={() => {
                    onHover(record.id);
                    onPin(record.id);
                  }}
                  onMouseEnter={() => onHover(record.id)}
                  onMouseLeave={() => onHover(null)}
                  aria-pressed={isPinned}
                  aria-label={`${record.code}, ${record.borrower}, score ${Math.round(record.score)}, ${
                    record.dpd
                  } days past due, ${formatINR(record.outstanding, { compact: true })} outstanding`}
                  className="absolute grid place-items-center rounded-full outline-none"
                  style={{
                    left: `${xPct(record.dpd)}%`,
                    bottom: `${yPct(record.outstanding)}%`,
                    width: Math.max(24, diameter),
                    height: Math.max(24, diameter),
                    transform: "translate(-50%, 50%)",
                    opacity: inFocus ? (dim ? 0.22 : 1) : 0.09,
                    pointerEvents: inFocus ? "auto" : "none",
                    zIndex: isActive || isPinned ? 20 : undefined,
                  }}
                >
                  <span
                    className="rounded-full transition-all duration-150"
                    style={{
                      width: diameter,
                      height: diameter,
                      background: `color-mix(in srgb, ${CAT_COLOR[record.category]} ${
                        isActive ? 92 : isPinned ? 52 : 36
                      }%, transparent)`,
                      border: `${isPinned ? 2 : 1}px solid ${
                        isActive || isPinned ? CAT_COLOR[record.category] : `${CAT_COLOR[record.category]}cc`
                      }`,
                      boxShadow: isActive ? `0 0 0 3px ${CAT_COLOR[record.category]}22` : undefined,
                    }}
                  />
                </button>
              );
            })}

            {focusList.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <p className="rounded-full border border-ink/12 bg-white/95 px-3 py-1.5 text-[10.5px] text-muted">
                  No cases in this focus. Clear a filter to bring the field back.
                </p>
              </div>
            ) : null}
          </div>

          <div className="relative mt-1.5 h-4">
            {xTicks.map((tick, index) => (
              <span
                key={tick}
                className={cn(
                  "absolute font-mono text-[8.5px] tabular-nums text-muted",
                  index === 0 ? "" : index === xTicks.length - 1 ? "-translate-x-full" : "-translate-x-1/2"
                )}
                style={{ left: `${xPct(tick)}%` }}
              >
                {tick}
              </span>
            ))}
            <span className="absolute right-0 top-3 font-mono text-[8px] uppercase tracking-[0.1em] text-muted/60">
              Days past due →
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-2">
            <span className="font-mono text-[8.5px] text-muted">
              {focusList.length ? `${formatNumber(focusList.length)} cases in focus` : "no cases in focus"}
              <span className="mx-1.5 text-ink/15">|</span>
              ← → to step
            </span>
            <span className="flex items-center gap-3 font-mono text-[8.5px] text-muted">
              {RISK_CATEGORIES.map((category) => (
                <span key={category} className="inline-flex items-center gap-1">
                  <span
                    className="h-2 w-2 rounded-full border"
                    style={{ borderColor: CAT_COLOR[category], background: `${CAT_COLOR[category]}22` }}
                  />
                  {RISK_LABELS[category].toLowerCase()}
                </span>
              ))}
            </span>
          </div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {pinnedId
          ? `Selected case ${
              cases.find((record) => record.id === pinnedId)?.code ?? ""
            }, use the open case link in the focus panel to view it.`
          : ""}
      </p>
    </div>
  );
}

function Spotlight({ record, pinned }: { record: RiskCasePoint | null; pinned: boolean }) {
  if (!record) {
    return (
      <div className="rounded-[14px] border border-dashed border-ink/15 px-4 py-5 text-center text-[10.5px] text-muted">
        No case to inspect. Adjust the focus to bring cases back into view.
      </div>
    );
  }
  const top = record.factors[0];
  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-ink/10 bg-mist/50 p-3 lg:flex-row lg:items-center">
      <div className="min-w-0 lg:flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">In focus</span>
          {pinned ? <Pill tone="lime">Pinned</Pill> : <span className="font-mono text-[8.5px] text-muted/70">hover to inspect</span>}
        </div>
        <p className="mt-1 truncate text-[12px] font-semibold">
          <Link href={`/portfolio/${record.id}`} className="hover:underline">
            {record.code}
          </Link>
          <span className="ml-2 font-normal text-muted">{record.borrower}</span>
        </p>
        <p className="truncate text-[9.5px] text-muted">
          {record.city}, {record.state} · {record.branch}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4 lg:min-w-[430px]">
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">Score</p>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="num font-mono text-[16px] font-semibold tabular-nums">{Math.round(record.score)}</span>
            <RiskBadge category={record.category} className="px-1.5 text-[8.5px]" />
          </div>
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">Delinquency</p>
          <p className="num mt-0.5 font-mono text-[13px] tabular-nums">{record.dpd} DPD</p>
          <p className="font-mono text-[8.5px] text-muted">{record.missedEmis} missed</p>
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">Outstanding</p>
          <p className="num mt-0.5 font-mono text-[13px] tabular-nums">
            {formatINR(record.outstanding, { compact: true })}
          </p>
          <p className="font-mono text-[8.5px] text-muted">current balance</p>
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">Top factor</p>
          <p className="mt-0.5 truncate text-[10.5px]">{top ? top.label : "Not scored"}</p>
          <p className="font-mono text-[8.5px] text-muted">
            {top ? `+${top.contribution.toFixed(1)} pts` : "no contribution stored"}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 lg:shrink-0">
        <div className="flex flex-col items-end gap-0.5">
          <ChannelBadge channel={record.channel} />
          <span className="font-mono text-[8.5px] text-muted">{record.agent ?? "Unassigned"}</span>
        </div>
        <Link href={`/portfolio/${record.id}`} className={buttonStyles("dark", "sm", "h-8 px-3 text-[11px]")}>
          Open <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}

function Donut({
  cases,
  distribution,
  totalOutstanding,
  band,
  onToggle,
}: {
  cases: RiskCasePoint[];
  distribution: { category: RiskCategory; count: number; outstanding: number }[];
  totalOutstanding: number;
  band: RiskCategory | "ALL";
  onToggle: (category: RiskCategory) => void;
}) {
  const [hover, setHover] = useState<RiskCategory | null>(null);
  const total = cases.length;
  const radius = 76;
  const circumference = 2 * Math.PI * radius;
  const active = hover ?? (band === "ALL" ? null : band);
  const activeRow = active ? distribution.find((row) => row.category === active) : null;
  const centerValue = activeRow ? activeRow.count : total;
  const centerLabel = activeRow ? RISK_LABELS[activeRow.category].toLowerCase() : "open cases";
  const centerSub = activeRow
    ? formatINR(activeRow.outstanding, { compact: true })
    : formatINR(totalOutstanding, { compact: true });

  let offset = 0;

  return (
    <Card className="flex h-full min-w-0 flex-col">
      <CardHeader
        title="Risk distribution"
        description="Open cases by category"
        action={<span className="font-mono text-[9.5px] text-muted">click to focus</span>}
      />
      <div className="flex flex-1 flex-col items-center gap-1 p-4 pt-2">
        <div className="relative h-[172px] w-[172px]">
          <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden>
            <circle cx="100" cy="100" r={radius} fill="none" stroke="rgba(25,26,35,0.06)" strokeWidth={24} />
            {distribution.map((row) => {
              const share = total ? row.count / total : 0;
              const length = Math.max(0, share * circumference - 3);
              const dash = `${length} ${circumference - length}`;
              const currentOffset = offset;
              offset += share * circumference;
              if (row.count === 0) return null;
              const isActive = active === row.category;
              const dim = active !== null && !isActive;
              return (
                <circle
                  key={row.category}
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke={CAT_COLOR[row.category]}
                  strokeWidth={isActive ? 31 : 24}
                  strokeDasharray={dash}
                  strokeDashoffset={-currentOffset}
                  transform="rotate(-90 100 100)"
                  opacity={dim ? 0.35 : 1}
                  onMouseEnter={() => setHover(row.category)}
                  onMouseLeave={() => setHover(null)}
                  style={{ transition: "stroke-width 160ms ease, opacity 160ms ease" }}
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="num text-[30px] font-semibold leading-none tabular-nums">{centerValue}</span>
            <span className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">{centerLabel}</span>
            <span className="mt-0.5 font-mono text-[9px] tabular-nums text-muted/80">{centerSub}</span>
          </div>
        </div>

        <div className="w-full space-y-0.5">
          {distribution.map((row) => {
            const share = total ? (row.count / total) * 100 : 0;
            const isActive = band === row.category;
            return (
              <button
                key={row.category}
                type="button"
                onClick={() => onToggle(row.category)}
                onMouseEnter={() => setHover(row.category)}
                onMouseLeave={() => setHover(null)}
                aria-pressed={isActive}
                className={cn(
                  "flex w-full items-center gap-2 rounded-[8px] px-1.5 py-1 text-left transition-colors",
                  isActive ? "bg-lime/25" : "hover:bg-mist"
                )}
              >
                <span className="h-2 w-2 shrink-0 rounded-[1px]" style={{ background: CAT_COLOR[row.category] }} />
                <span className="text-[10.5px] text-ink/75">{RISK_LABELS[row.category]}</span>
                <span className="num ml-auto font-mono text-[9.5px] font-semibold tabular-nums">{row.count}</span>
                <span className="w-9 text-right font-mono text-[8.5px] tabular-nums text-muted">
                  {formatPercent(share, 0)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="border-t border-ink/10 px-4 py-2.5 font-mono text-[9px] leading-relaxed text-muted">
        Outstanding is the current balance on open cases, not forecast recovery.
      </p>
    </Card>
  );
}

function Matrix({
  rows,
  stateName,
  dpd,
  hover,
  onHover,
  onRow,
  onCol,
  onCell,
}: {
  rows: {
    state: string;
    count: number;
    exposure: number;
    highExposure: number;
    buckets: Map<string, { cases: number; value: number }>;
  }[];
  stateName: string | "ALL";
  dpd: string | "ALL";
  hover: { state: string; key: string } | null;
  onHover: (value: { state: string; key: string } | null) => void;
  onRow: (state: string) => void;
  onCol: (key: string) => void;
  onCell: (state: string, key: string) => void;
}) {
  const allCounts = rows.flatMap((row) => DPD_BUCKETS.map((bucket) => row.buckets.get(bucket.key)?.cases ?? 0));
  const max = Math.max(1, ...allCounts);
  const hoverRow = hover ? rows.find((row) => row.state === hover.state) : null;
  const hoverCell = hoverRow?.buckets.get(hover?.key ?? "");

  return (
    <div>
      <div className="mb-2 flex min-h-[16px] flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[9px] tabular-nums text-muted">
          {hover && hoverCell
            ? `${hover.state} · ${DPD_BUCKETS.find((bucket) => bucket.key === hover.key)?.label ?? hover.key} · ${
                hoverCell.cases
              } cases · ${formatINR(hoverCell.value, { compact: true })}`
            : `${rows.length} states · ${formatNumber(
                rows.reduce((sum, row) => sum + row.count, 0)
              )} open cases in view`}
        </p>
        <span className="flex items-center gap-1 font-mono text-[8px] text-muted">
          fewer
          <span className="flex gap-[2px]">
            {[0.12, 0.3, 0.5, 0.7, 0.9].map((alpha) => (
              <span key={alpha} className="h-1.5 w-3 rounded-[1px]" style={{ background: `rgba(25,26,35,${alpha})` }} />
            ))}
          </span>
          more
        </span>
      </div>

      <div className="overflow-x-auto scrollbar-thin">
        <div
          className="grid min-w-[520px] gap-1"
          style={{ gridTemplateColumns: `94px repeat(${DPD_BUCKETS.length}, minmax(0,1fr))` }}
        >
          <div />
          {DPD_BUCKETS.map((bucket) => (
            <button
              key={bucket.key}
              type="button"
              onClick={() => onCol(bucket.key)}
              aria-pressed={dpd === bucket.key}
              className={cn(
                "pb-1 text-center font-mono text-[8.5px] uppercase tracking-[0.04em] transition-colors",
                dpd === bucket.key ? "text-ink" : "text-muted hover:text-ink"
              )}
            >
              {bucket.label.replace(" DPD", "")}
            </button>
          ))}

          {rows.map((row) => (
            <Fragment key={row.state}>
              <button
                type="button"
                onClick={() => onRow(row.state)}
                aria-pressed={stateName === row.state}
                className={cn(
                  "flex items-center pr-2 text-left font-mono text-[9.5px] transition-colors",
                  stateName === row.state ? "font-semibold text-ink" : "text-muted hover:text-ink"
                )}
              >
                <span className="relative truncate">
                  {row.state}
                  {stateName === row.state ? (
                    <span className="absolute -bottom-1 left-0 h-[2px] w-full bg-lime-deep" aria-hidden />
                  ) : null}
                </span>
              </button>
              {DPD_BUCKETS.map((bucket) => {
                const cell = row.buckets.get(bucket.key);
                const count = cell?.cases ?? 0;
                const value = cell?.value ?? 0;
                const intensity = count / max;
                const isHover = hover?.state === row.state && hover.key === bucket.key;
                const isActive = stateName === row.state && dpd === bucket.key;
                return (
                  <button
                    key={bucket.key}
                    type="button"
                    onClick={() => onCell(row.state, bucket.key)}
                    onMouseEnter={() => onHover({ state: row.state, key: bucket.key })}
                    onMouseLeave={() => onHover(null)}
                    aria-pressed={isActive}
                    aria-label={`${row.state}, ${bucket.label}: ${count} high or critical cases, ${formatINR(value, {
                      compact: true,
                    })} outstanding`}
                    className={cn(
                      "flex h-11 flex-col items-center justify-center rounded-[4px] border border-white/70 leading-none transition-transform",
                      isHover && "scale-[1.03]",
                      isActive && "ring-2 ring-lime-deep ring-offset-1"
                    )}
                    style={{
                      background: count === 0 ? "rgba(25,26,35,0.035)" : `rgba(25,26,35,${0.1 + intensity * 0.82})`,
                      color: intensity > 0.5 ? "#fff" : "#191a23",
                    }}
                  >
                    <span className="num text-[11px] font-semibold tabular-nums">{count > 0 ? count : "·"}</span>
                    {count > 0 ? (
                      <span className="mt-0.5 text-[8px] leading-none opacity-75">
                        {formatINR(value, { compact: true })}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}

function ChannelFlow({ field, digital, undecided }: { field: number; digital: number; undecided: number }) {
  const streams = [
    { key: "field", label: "Field", count: field, color: CHART_COLORS.ink },
    { key: "digital", label: "Digital", count: digital, color: CHART_COLORS.limeDeep },
    ...(undecided > 0
      ? [{ key: "undecided", label: "Not routed", count: undecided, color: CHART_COLORS.greyDark }]
      : []),
  ];
  const total = streams.reduce((sum, stream) => sum + stream.count, 0);
  const top = 24;
  const height = 96;
  const gap = 8;
  const available = height - gap * (streams.length - 1);
  let sourceY = top;
  let targetY = top;

  const bands = streams.map((stream) => {
    const thickness = total ? (stream.count / total) * available : 0;
    const band = { ...stream, sourceY, targetY, thickness };
    sourceY += thickness;
    targetY += thickness + gap;
    return band;
  });

  return (
    <div>
      <svg
        viewBox="0 0 390 148"
        className="w-full"
        role="img"
        aria-label={`Open cases routed: ${streams.map((stream) => `${stream.label} ${stream.count}`).join(", ")}`}
      >
        <text x="8" y="14" fontSize="9" fontFamily="var(--font-mono)" fill="#5F606D">
          Open · {total}
        </text>
        <rect x="8" y={top} width="10" height={height} rx="3" fill={CHART_COLORS.ink} opacity="0.32" />
        {bands.map((band) => {
          const x0 = 18;
          const x1 = 300;
          const mid = (x0 + x1) / 2;
          const path = `M ${x0} ${band.sourceY} C ${mid} ${band.sourceY}, ${mid} ${band.targetY}, ${x1} ${
            band.targetY
          } L ${x1} ${band.targetY + band.thickness} C ${mid} ${band.targetY + band.thickness}, ${mid} ${
            band.sourceY + band.thickness
          }, ${x0} ${band.sourceY + band.thickness} Z`;
          const labelY = band.targetY + band.thickness / 2 - 2;
          return (
            <g key={band.key}>
              <path
                d={path}
                fill={band.color}
                opacity={band.key === "digital" ? 0.42 : band.key === "undecided" ? 0.18 : 0.2}
              >
                <title>{`${band.label}: ${band.count}`}</title>
              </path>
              <rect
                x="300"
                y={band.targetY}
                width="10"
                height={Math.max(2, band.thickness)}
                rx="3"
                fill={band.color}
              />
              <text
                x="316"
                y={labelY}
                fontSize="9"
                fontFamily="var(--font-mono)"
                fill={CHART_COLORS.ink}
              >
                {band.label}
              </text>
              <text
                x="316"
                y={labelY + 10}
                fontSize="8"
                fontFamily="var(--font-mono)"
                fill="#5F606D"
              >
                {band.count} · {total ? Math.round((band.count / total) * 100) : 0}%
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
