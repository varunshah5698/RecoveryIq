"use client";

import { useId } from "react";
import {
  Activity,
  BadgeCheck,
  CalendarClock,
  CircleDollarSign,
  Gauge,
  MapPin,
  MessageSquareText,
  Phone,
  Wallet,
} from "lucide-react";
import { CHART_COLORS } from "@/lib/chart-colors";
import { Sparkline, TrendArea } from "@/components/charts/chart-kit";
import { cn, formatINR } from "@/lib/utils";

const compact = (value: number) => formatINR(value, { compact: true });

const RISK_TONE: Record<string, string> = {
  LOW: CHART_COLORS.sage,
  MEDIUM: CHART_COLORS.amber,
  HIGH: CHART_COLORS.coral,
  CRITICAL: "#8FA93F",
};

/* ----------------------------------------------------------------- dial */

function Dial({
  value,
  size = 132,
  thickness = 9,
  tone = CHART_COLORS.ink,
  dark = false,
}: {
  value: number;
  size?: number;
  thickness?: number;
  tone?: string;
  dark?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const arc = circumference * 0.75;
  const ratio = Math.max(0, Math.min(1, value / 100));
  const cx = size / 2;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <defs>
          <linearGradient id={`dial-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={tone} stopOpacity={dark ? 1 : 0.85} />
            <stop offset="100%" stopColor={dark ? CHART_COLORS.lime : tone} />
          </linearGradient>
        </defs>
        <g transform={`rotate(135 ${cx} ${cx})`}>
          <circle
            cx={cx}
            cy={cx}
            r={radius}
            fill="none"
            stroke={dark ? "rgba(255,255,255,0.13)" : "rgba(25,26,35,0.08)"}
            strokeWidth={thickness}
            strokeLinecap="round"
            strokeDasharray={`${arc} ${circumference}`}
          />
          <circle
            cx={cx}
            cy={cx}
            r={radius}
            fill="none"
            stroke={`url(#dial-${id})`}
            strokeWidth={thickness}
            strokeLinecap="round"
            strokeDasharray={`${arc * ratio} ${circumference}`}
            className="origin-center animate-grow-x"
            style={{ transform: "rotate(-90deg)", animationDuration: "1.1s" }}
          />
        </g>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn("num text-[clamp(1.4rem,3vw,1.9rem)] font-semibold leading-none", dark && "text-white")}>
          {Math.round(value)}
        </span>
        <span className={cn("mt-1 font-mono text-[8px] uppercase tracking-[0.16em]", dark ? "text-white/40" : "text-muted")}>
          of 100
        </span>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- panels */

function Panel({
  label,
  title,
  action,
  children,
  className,
  footnote,
}: {
  label: string;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  footnote?: string;
}) {
  return (
    <section className={cn("relative flex flex-col overflow-hidden rounded-[24px] border border-ink/15 bg-white", className)}>
      <header className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted">{label}</p>
          <h3 className="mt-1 text-[13.5px] font-semibold leading-snug tracking-tight">{title}</h3>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>
      <div className="flex flex-1 flex-col p-4 pt-3">{children}</div>
      {footnote ? (
        <p className="line-clamp-2 border-t border-ink/10 px-4 py-2 font-mono text-[8.5px] leading-relaxed text-muted">
          {footnote}
        </p>
      ) : null}
    </section>
  );
}

/* ----------------------------------------------------------------- hero signal */

export function CaseSignal({
  score,
  riskCategory,
  recovered,
  outstanding,
  overdue,
  dpd,
  recoveryShare,
  spark,
  nextAction,
  owner,
  missedEmis,
}: {
  score: number;
  riskCategory: string;
  recovered: number;
  outstanding: number;
  overdue: number;
  dpd: number;
  recoveryShare: number;
  spark: number[];
  nextAction: string;
  owner: string;
  missedEmis: number;
}) {
  const tone = RISK_TONE[riskCategory] ?? CHART_COLORS.coral;

  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[22px] border border-white/12 bg-white/[0.03] p-4">
      <span aria-hidden className="pointer-events-none absolute left-0 top-0 h-5 w-px bg-lime/60" />
      <span aria-hidden className="pointer-events-none absolute left-0 top-0 h-px w-5 bg-lime/60" />
      <span aria-hidden className="pointer-events-none absolute bottom-0 right-0 h-5 w-px bg-lime/40" />
      <span aria-hidden className="pointer-events-none absolute bottom-0 right-0 h-px w-5 bg-lime/40" />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-white/40">Current outstanding</p>
          <p className="num mt-1 text-[clamp(1.5rem,3vw,1.95rem)] font-semibold leading-none text-lime">
            {formatINR(outstanding)}
          </p>
          <p className="num mt-1.5 text-[10px] text-white/45">{formatINR(overdue)} overdue</p>
        </div>
        <div className="flex flex-col items-center">
          <Dial value={score} size={88} thickness={6} tone={tone} dark />
          <span
            className="mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em]"
            style={{ borderColor: `${tone}66`, color: tone === CHART_COLORS.ink ? undefined : "#fff" }}
          >
            <span className="h-1 w-1 rounded-full" style={{ background: tone }} />
            {riskCategory.toLowerCase()}
          </span>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-[9.5px] text-white/45">
          <span>
            Recovered <span className="num text-white/80">{compact(recovered)}</span>
          </span>
          <span className="num">{recoveryShare}% of exposure</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/12">
          <div
            className="h-full origin-left animate-grow-x rounded-full bg-lime"
            style={{ width: `${Math.max(1, recoveryShare)}%` }}
          />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {[
          { label: "DPD", value: String(dpd), icon: CalendarClock },
          { label: "Late EMIs", value: String(missedEmis), icon: Wallet },
          { label: "Exposure", value: compact(outstanding + recovered), icon: CircleDollarSign },
        ].map((cell) => {
          const Icon = cell.icon;
          return (
            <div key={cell.label} className="rounded-xl border border-white/10 px-2 py-1.5">
              <p className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-white/35">
                <Icon className="h-2.5 w-2.5" /> {cell.label}
              </p>
              <p className="num mt-0.5 text-[11.5px] font-semibold text-white/85">{cell.value}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/12 px-2.5 py-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.12em] text-white/35">
            <CalendarClock className="h-2.5 w-2.5" /> Next action
          </p>
          <p className="mt-0.5 truncate text-[10px] font-medium text-white/80">{nextAction}</p>
        </div>
        <span className="shrink-0 text-[9px] text-white/45">{owner}</span>
      </div>

      {spark.length > 1 ? (
        <div className="mt-2 h-7" aria-hidden>
          <Sparkline data={spark} color={CHART_COLORS.lime} height={28} />
        </div>
      ) : null}
    </div>
  );
}

/* ----------------------------------------------------------------- intel board */

export interface CaseIntelProps {
  riskScore: number;
  riskCategory: string;
  riskExplanation: string;
  recovered: number;
  outstanding: number;
  overdue: number;
  disbursed: number;
  dpd: number;
  missedEmis: number;
  recoveryShare: number;
  openedAt: string;
  riskFactors: {
    id: string;
    label: string;
    contribution: number;
    weight: number;
    rawValue: string;
    direction: string;
  }[];
  riskHistory: { id: string; score: number }[];
  payments: { id: string; amount: number; status: string; createdAt: string }[];
  messages: { id: string; status: string; sentAt: string | null; deliveredAt: string | null; clickedAt: string | null }[];
  promises: { id: string; status: string }[];
  calls: { id: string; outcome: string; createdAt: string }[];
  visits: { id: string; checkInAt: string }[];
  sentiment: string[];
}

const WEEK = 7 * 86_400_000;

export function CaseIntel(props: CaseIntelProps) {
  const {
    riskScore,
    riskCategory,
    riskExplanation,
    recovered,
    outstanding,
    overdue,
    disbursed,
    dpd,
    missedEmis,
    recoveryShare,
    openedAt,
    riskFactors,
    riskHistory,
    payments,
    messages,
    promises,
    calls,
    visits,
    sentiment,
  } = props;

  const verified = payments
    .filter((p) => p.status === "VERIFIED")
    .slice()
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  let cumulative = 0;
  const trajectoryData = [
    { date: "#0", recovered: 0 },
    ...verified.map((payment, index) => {
      cumulative += payment.amount;
      return {
        date: `#${index + 1}`,
        recovered: Math.round(cumulative),
      };
    }),
  ];

  const booked = Math.max(1, disbursed);
  const gapShare = Math.max(0, 100 - recoveryShare);

  const delivered = messages.filter(
    (m) => m.deliveredAt || ["DELIVERED", "CLICKED"].includes(m.status)
  ).length;
  const clicked = messages.filter((m) => m.clickedAt || m.status === "CLICKED").length;
  const connected = calls.filter((c) => c.outcome === "CONNECTED").length;
  const openPromises = promises.filter((p) => p.status === "ACTIVE").length;
  const keptPromises = promises.filter((p) => p.status === "FULFILLED").length;
  const promiseRate = promises.length ? Math.round((keptPromises / promises.length) * 100) : 0;

  const funnel = [
    { label: "Messages sent", value: messages.length, tone: CHART_COLORS.ink },
    { label: "Delivered", value: delivered, tone: CHART_COLORS.sky },
    { label: "Clicked", value: clicked, tone: CHART_COLORS.limeDeep },
  ];

  const sentimentCounts = ["POSITIVE", "NEUTRAL", "NEGATIVE", "UNKNOWN"].map((label) => ({
    label,
    value: sentiment.filter((s) => s === label).length,
  }));
  const sentimentTotal = sentimentCounts.reduce((sum, row) => sum + row.value, 0);

  const eventDates: { at: number; kind: "calls" | "digital" | "field" | "payments" }[] = [
    ...calls.map((c) => ({ at: new Date(c.createdAt).getTime(), kind: "calls" as const })),
    ...messages
      .filter((m) => m.sentAt)
      .map((m) => ({ at: new Date(m.sentAt as string).getTime(), kind: "digital" as const })),
    ...visits.map((v) => ({ at: new Date(v.checkInAt).getTime(), kind: "field" as const })),
    ...verified.map((p) => ({ at: new Date(p.createdAt).getTime(), kind: "payments" as const })),
  ];
  const anchor = Math.max(...eventDates.map((e) => e.at), new Date(openedAt).getTime());
  const rhythm = Array.from({ length: 12 }, (_, index) => {
    const start = anchor - (11 - index) * WEEK;
    const end = start + WEEK;
    const bucket = eventDates.filter((e) => e.at >= start && e.at < end);
    return {
      label: new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(new Date(start)),
      calls: bucket.filter((e) => e.kind === "calls").length,
      digital: bucket.filter((e) => e.kind === "digital").length,
      field: bucket.filter((e) => e.kind === "field").length,
      payments: bucket.filter((e) => e.kind === "payments").length,
      total: bucket.length,
    };
  });
  const rhythmMax = Math.max(1, ...rhythm.map((w) => w.total));

  const topFactor = riskFactors.slice().sort((a, b) => b.contribution - a.contribution)[0];
  const maxContribution = Math.max(1, ...riskFactors.map((f) => f.contribution));
  const sortedScores = riskHistory.slice().reverse();
  const scoreTrail = sortedScores.map((s) => Math.round(s.score));
  const scoreDelta = sortedScores.length > 1 ? Math.round(scoreTrail[scoreTrail.length - 1] - scoreTrail[0]) : 0;
  const spark = trajectoryData.map((point) => point.recovered);

  return (
    <div className="space-y-3">
      {/* ------------------------------------------------ signal row */}
      <div className="grid gap-3 lg:grid-cols-12">
        <Panel
          label="Risk engine"
          title="Score and band"
          className="lg:col-span-3"
          action={<Gauge className="h-4 w-4 text-coral" />}
        >
          <div className="flex items-center gap-3">
            <Dial value={riskScore} tone={RISK_TONE[riskCategory] ?? CHART_COLORS.coral} />
            <div className="min-w-0">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Band</p>
              <p className="text-[15px] font-semibold capitalize">{riskCategory.toLowerCase()}</p>
              <p className="mt-1 text-[10px] leading-relaxed text-muted">
                {topFactor ? `Driver: ${topFactor.label}` : "No drivers recorded"}
              </p>
              {sortedScores.length > 1 ? (
                <p
                  className={cn(
                    "mt-2 inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-mono text-[8.5px]",
                    scoreDelta > 0 ? "border-coral/40 text-coral" : "border-sage/40 text-sage"
                  )}
                >
                  {scoreDelta > 0 ? "+" : ""}
                  {scoreDelta} pts since first score
                </p>
              ) : null}
            </div>
          </div>
        </Panel>

        <Panel
          label="Recovery"
          title="Collected against exposure"
          className="lg:col-span-5"
          action={
            <span className="rounded-full bg-lime px-2 py-0.5 font-mono text-[9px] font-semibold">{recoveryShare}%</span>
          }
        >
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="num text-[clamp(1.7rem,3.4vw,2.3rem)] font-semibold leading-none">{formatINR(recovered)}</p>
            <p className="num text-[10px] text-muted">
              of {compact(recovered + outstanding)} exposure
            </p>
          </div>
          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-mist">
            <div className="h-full bg-lime-deep" style={{ width: `${recoveryShare}%` }} />
            <div className="h-full bg-ink/80" style={{ width: `${gapShare}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-lime-deep" /> recovered
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-ink/80" /> outstanding
            </span>
          </div>
          <div className="mt-2 flex h-9">
            <Sparkline data={spark.length > 1 ? spark : [0, 0]} color={CHART_COLORS.limeDeep} height={36} />
          </div>
        </Panel>

        <Panel label="Book" title="Exposure split" className="lg:col-span-4" action={<Wallet className="h-4 w-4 text-muted" />}>
          <div className="grid grid-cols-2 gap-3 text-[10px]">
            {[
              { label: "Outstanding", value: outstanding, color: CHART_COLORS.ink },
              { label: "Overdue", value: overdue, color: CHART_COLORS.coral },
              { label: "Recovered", value: recovered, color: CHART_COLORS.limeDeep },
              { label: "Disbursed", value: disbursed, color: CHART_COLORS.grey },
            ].map((row) => (
              <div key={row.label}>
                <p className="flex items-center gap-1.5 text-muted">
                  <span className="h-1.5 w-1.5 rounded-sm" style={{ background: row.color }} />
                  {row.label}
                </p>
                <p className="num mt-0.5 text-[13px] font-semibold">{compact(row.value)}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-mist">
            {[
              { value: outstanding, color: CHART_COLORS.ink },
              { value: recovered, color: CHART_COLORS.limeDeep },
              { value: Math.max(0, disbursed - outstanding - recovered), color: CHART_COLORS.grey },
            ].map((row, index) => (
              <div
                key={index}
                style={{ width: `${(row.value / Math.max(1, disbursed)) * 100}%`, background: row.color }}
              />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[8px] text-muted">
            {[
              { label: "open", color: "bg-ink" },
              { label: "recovered", color: "bg-lime-deep" },
              { label: "cleared", color: "bg-[#C9C9CE]" },
            ].map((legend) => (
              <span key={legend.label} className="inline-flex items-center gap-1">
                <span className={cn("h-1.5 w-1.5 rounded-[1px]", legend.color)} /> {legend.label}
              </span>
            ))}
          </div>
          <p className="mt-2 font-mono text-[8.5px] text-muted">
            {Math.round((outstanding / booked) * 100)}% of {compact(disbursed)} disbursed still open · {dpd} DPD ·{" "}
            {missedEmis} missed EMIs
          </p>
        </Panel>
      </div>

      {/* ------------------------------------------------ trajectory + factors */}
      <div className="grid gap-3 xl:grid-cols-12">
        <Panel
          label="Cashflow"
          title="Recovery trajectory"
          className="xl:col-span-8"
          action={
            <span className="inline-flex items-center gap-1 rounded-full border border-ink/12 px-2 py-0.5 font-mono text-[8.5px] text-muted">
              <Activity className="h-2.5 w-2.5" /> {verified.length} verified payments
            </span>
          }
          footnote="Cumulative verified recovery in payment sequence. Unverified gateway events are excluded."
        >
          {verified.length ? (
            <div
              className="min-h-[230px] flex-1 pb-5 [&_.recharts-surface]:overflow-visible [&_.recharts-cartesian-axis-tick_text]:fill-muted"
              role="img"
              aria-label={`Recovery trajectory across ${verified.length} verified payments`}
            >
              <TrendArea
                data={trajectoryData}
                xKey="date"
                series={[{ key: "recovered", label: "Cumulative recovery", color: CHART_COLORS.limeDeep }]}
                valueFormat="inrCompact"
              />
            </div>
          ) : (
            <div className="dot-grid flex min-h-[230px] flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-ink/15">
              <CircleDollarSign className="h-5 w-5 text-muted" />
              <p className="mt-2 text-[11.5px] font-medium">No verified recovery yet</p>
              <p className="mt-0.5 text-[10px] text-muted">
                {formatINR(outstanding)} exposure awaits its first confirmed payment.
              </p>
            </div>
          )}
        </Panel>

        <Panel
          label="Explainability"
          title="Risk drivers"
          className="xl:col-span-4"
          action={<span className="font-mono text-[9px] text-muted">{riskFactors.length} factors</span>}
        >
          <div className="space-y-2.5">
            {riskFactors.slice(0, 7).map((factor) => {
              const width = Math.max(3, (factor.contribution / maxContribution) * 100);
              const increases = factor.direction === "INCREASES";
              return (
                <div key={factor.id}>
                  <div className="flex items-baseline justify-between gap-2 text-[10px]">
                    <span className="truncate text-ink/80">{factor.label}</span>
                    <span className="num shrink-0 font-semibold">{factor.contribution.toFixed(1)}</span>
                  </div>
                  <div className="relative mt-1 h-2 overflow-hidden rounded-full bg-mist">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${width}%`, background: increases ? CHART_COLORS.coral : CHART_COLORS.sage }}
                    />
                  </div>
                  <p className="mt-0.5 flex items-center justify-between gap-2 font-mono text-[8px] text-muted">
                    <span className="truncate">{factor.rawValue}</span>
                    <span className="shrink-0 whitespace-nowrap uppercase tracking-[0.06em]">
                      {increases ? "raises" : "reduces"} {Math.round(factor.weight * 100)}%
                    </span>
                  </p>
                </div>
              );
            })}
            {riskFactors.length === 0 ? (
              <p className="rounded-xl border border-dashed border-ink/15 px-3 py-6 text-center text-[10.5px] text-muted">
                No factor breakdown recorded.
              </p>
            ) : null}
          </div>
          {sortedScores.length ? (
            <div className="mt-3 border-t border-ink/10 pt-2">
              <div className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                <span>Score trail</span>
                <span>{sortedScores.length} runs</span>
              </div>
              <div className="mt-1 h-7">
                <Sparkline
                  data={scoreTrail.length > 1 ? scoreTrail : [scoreTrail[0] ?? 0, scoreTrail[0] ?? 0]}
                  color={CHART_COLORS.ink}
                  height={28}
                />
              </div>
            </div>
          ) : null}
        </Panel>
      </div>

      {/* ------------------------------------------------ engagement row */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-12">
        <Panel
          label="Digital"
          title="Engagement funnel"
          className="xl:col-span-4"
          action={<MessageSquareText className="h-4 w-4 text-muted" />}
          footnote="Sandbox provider events. Clicks are the last measurable step before a payment link."
        >
          <div className="space-y-2.5">
            {funnel.map((row, index) => {
              const share = funnel[0].value ? Math.round((row.value / funnel[0].value) * 100) : 0;
              const width = index === 0 ? (row.value ? 100 : 0) : Math.max(share, row.value ? 2 : 0);
              return (
                <div key={row.label}>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-muted">{row.label}</span>
                    <span className="num font-semibold">
                      {row.value}
                      {index > 0 ? <span className="ml-1 text-[8.5px] font-normal text-muted">{share}%</span> : null}
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 overflow-hidden rounded-[3px] bg-mist">
                    <div
                      className="h-full rounded-[3px]"
                      style={{ width: `${width}%`, background: row.tone }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {messages.length === 0 ? (
            <p className="mt-2 rounded-lg bg-mist px-2 py-1.5 text-[9.5px] text-muted">
              No digital messages sent to this borrower yet.
            </p>
          ) : null}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: "Calls", value: calls.length, sub: `${connected} connected`, icon: Phone },
              { label: "Visits", value: visits.length, sub: "field verified", icon: MapPin },
              {
                label: "Promises",
                value: promises.length,
                sub: `${openPromises} open · ${promiseRate}% kept`,
                icon: BadgeCheck,
              },
            ].map((cell) => {
              const Icon = cell.icon;
              return (
                <div key={cell.label} className="rounded-xl border border-ink/10 bg-mist/40 px-2 py-1.5">
                  <p className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                    <Icon className="h-2.5 w-2.5" /> {cell.label}
                  </p>
                  <p className="num mt-0.5 text-[13px] font-semibold leading-none">{cell.value}</p>
                  <p className="mt-0.5 truncate font-mono text-[7.5px] text-muted">{cell.sub}</p>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel
          label="Borrower sentiment"
          title="Sentiment mix"
          className="xl:col-span-3"
          action={<span className="font-mono text-[9px] text-muted">{sentimentTotal} reads</span>}
          footnote="Rule-based demo classifier. Sentiment is capped and never triggers action on its own."
        >
          {sentimentTotal ? (
            <>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-mist">
                {sentimentCounts.map((row) => (
                  <div
                    key={row.label}
                    style={{
                      width: `${(row.value / sentimentTotal) * 100}%`,
                      background:
                        row.label === "POSITIVE"
                          ? CHART_COLORS.sage
                          : row.label === "NEGATIVE"
                            ? CHART_COLORS.coral
                            : row.label === "NEUTRAL"
                              ? CHART_COLORS.ink
                              : CHART_COLORS.grey,
                    }}
                    title={`${row.label}: ${row.value}`}
                  />
                ))}
              </div>
              <div className="mt-3 space-y-1.5">
                {sentimentCounts.map((row) => (
                  <div key={row.label} className="flex items-center justify-between text-[10px]">
                    <span className="inline-flex items-center gap-1.5 capitalize text-muted">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          background:
                            row.label === "POSITIVE"
                              ? CHART_COLORS.sage
                              : row.label === "NEGATIVE"
                                ? CHART_COLORS.coral
                                : row.label === "NEUTRAL"
                                  ? CHART_COLORS.ink
                                  : CHART_COLORS.grey,
                        }}
                      />
                      {row.label.toLowerCase()}
                    </span>
                    <span className="num font-semibold">{row.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="dot-grid flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-ink/15 py-8">
              <p className="text-[11px] font-medium">No sentiment observations</p>
              <p className="mt-0.5 text-[9.5px] text-muted">Statements appear here after a call or visit.</p>
            </div>
          )}
        </Panel>

        <Panel
          label="Weekly activity"
          title="Last 12 weeks of activity"
          className="md:col-span-2 xl:col-span-5"
          action={<Activity className="h-4 w-4 text-muted" />}
          footnote={`${eventDates.length} logged touchpoints · calls, digital sends, field visits and verified payments`}
        >
          <div className="relative" role="img" aria-label="Activity by week">
            <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {[0, 1, 2, 3].map((line) => (
                <span key={line} className="border-t border-dashed border-ink/[0.07]" />
              ))}
            </div>
            <div className="relative flex items-end gap-1.5" style={{ height: 132 }}>
              {rhythm.map((week, index) => (
                <div
                  key={`${week.label}-${index}`}
                  className="group flex h-full flex-1 flex-col justify-end gap-[2px]"
                  title={`${week.label}: ${week.calls} calls · ${week.digital} digital · ${week.field} visits · ${week.payments} payments`}
                >
                  {week.payments ? (
                    <div
                      className="w-full rounded-t-[2px] bg-coral"
                      style={{ height: `${(week.payments / rhythmMax) * 100}%`, minHeight: 3 }}
                    />
                  ) : null}
                  {week.field ? (
                    <div
                      className="w-full bg-sky"
                      style={{ height: `${(week.field / rhythmMax) * 100}%`, minHeight: 3 }}
                    />
                  ) : null}
                  {week.digital ? (
                    <div
                      className="w-full bg-lime-deep"
                      style={{ height: `${(week.digital / rhythmMax) * 100}%`, minHeight: 3 }}
                    />
                  ) : null}
                  {week.calls ? (
                    <div
                      className="w-full rounded-b-[1px] bg-ink/85"
                      style={{ height: `${(week.calls / rhythmMax) * 100}%`, minHeight: 3 }}
                    />
                  ) : null}
                  {week.total === 0 ? <div className="h-[2px] w-full rounded-full bg-ink/10" /> : null}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex justify-between border-t border-ink/10 pt-1.5 font-mono text-[8px] text-muted">
            <span>{rhythm[0].label}</span>
            <span>{rhythm[6].label}</span>
            <span>{rhythm[11].label}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[8px] text-muted">
            {[
              { label: "calls", color: "bg-ink/85" },
              { label: "digital", color: "bg-lime-deep" },
              { label: "visits", color: "bg-sky" },
              { label: "payments", color: "bg-coral" },
            ].map((legend) => (
              <span key={legend.label} className="inline-flex items-center gap-1">
                <span className={cn("h-1.5 w-1.5 rounded-[1px]", legend.color)} /> {legend.label}
              </span>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
