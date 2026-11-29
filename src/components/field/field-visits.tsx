"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Crosshair, MapPin, Radio, ShieldCheck } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Chip, Panel } from "@/components/command/ui";
import type { FieldBoardData, FieldVisitDay, FieldVisitRow } from "@/components/field/types";
import { cn, formatNumber, formatPercent } from "@/lib/utils";

type VisitCategory = "positive" | "followup" | "negative";

const RESULT_META: Record<string, { label: string; tone: "lime" | "amber" | "coral" | "ink"; category: VisitCategory }> = {
  MET_BORROWER: { label: "Met borrower", tone: "lime", category: "positive" },
  PROMISE_COLLECTED: { label: "Promise collected", tone: "lime", category: "positive" },
  PART_PAYMENT: { label: "Part payment", tone: "lime", category: "positive" },
  NOT_AVAILABLE: { label: "Not available", tone: "amber", category: "followup" },
  REFUSED: { label: "Refused", tone: "coral", category: "negative" },
  ADDRESS_NOT_FOUND: { label: "Address not found", tone: "coral", category: "negative" },
};

const toneClasses: Record<string, string> = {
  lime: "border-lime-deep/40 bg-lime/30 text-[#3E6B18]",
  amber: "border-amber/40 bg-[#FCF5E2] text-[#8A6A12]",
  coral: "border-coral/40 bg-[#FBEAE4] text-coral",
  ink: "border-line-soft bg-mist text-ink",
};

const localKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
const shortDateFormat = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" });

function precisionTone(accuracy: number | null) {
  if (accuracy == null) return "text-muted";
  if (accuracy <= 15) return "text-sage";
  if (accuracy <= 50) return "text-[#8A6A12]";
  return "text-coral";
}

/* ------------------------------------------------------------ visit rhythm */

export function VisitRhythmPanel({
  data,
  visits,
  dayFilter,
  onDayFilter,
  className,
}: {
  data: FieldBoardData;
  visits: FieldVisitRow[];
  dayFilter: string | null;
  onDayFilter: (date: string | null) => void;
  className?: string;
}) {
  const [hover, setHover] = useState<string | null>(null);

  const days: FieldVisitDay[] = useMemo(() => {
    const counts = new Map<string, { count: number; positive: number; negative: number }>();
    for (const visit of visits) {
      const key = localKey(new Date(visit.checkInAt));
      const entry = counts.get(key) ?? { count: 0, positive: 0, negative: 0 };
      entry.count += 1;
      const meta = RESULT_META[visit.result];
      if (meta?.category === "positive") entry.positive += 1;
      if (meta?.category === "negative") entry.negative += 1;
      counts.set(key, entry);
    }
    return data.visitDays.map((day) => ({ ...day, ...(counts.get(day.date) ?? {}) }));
  }, [data.visitDays, visits]);

  const max = Math.max(1, ...days.map((day) => day.count));
  const lead = days.length ? new Date(`${days[0].date}T12:00:00`).getDay() : 0;
  const cells: (FieldVisitDay | null)[] = [...Array(lead).fill(null), ...days];
  const hovered = days.find((day) => day.date === (hover ?? dayFilter)) ?? null;
  const verified = visits.filter((visit) => (visit.accuracy ?? 100) <= 50).length;
  const avgAccuracy = visits.length
    ? visits.reduce((sum, visit) => sum + (visit.accuracy ?? 0), 0) / visits.length
    : 0;
  const positive = visits.filter((visit) => RESULT_META[visit.result]?.category === "positive").length;
  const buckets = [
    { label: "≤10m", value: visits.filter((visit) => (visit.accuracy ?? 999) <= 10).length, color: "#4F8A63" },
    { label: "11–20m", value: visits.filter((visit) => (visit.accuracy ?? 999) > 10 && (visit.accuracy ?? 999) <= 20).length, color: "#9BE84A" },
    { label: "21m+", value: visits.filter((visit) => (visit.accuracy ?? 999) > 20).length, color: "#E3B341" },
  ];
  const outcomes = Object.entries(RESULT_META)
    .map(([key, meta]) => ({ key, ...meta, count: visits.filter((visit) => visit.result === key).length }))
    .filter((outcome) => outcome.count > 0)
    .sort((a, b) => b.count - a.count);
  const maxOutcome = Math.max(1, ...outcomes.map((outcome) => outcome.count));

  return (
    <Panel
      id="visits"
      eyebrow="Field rhythm"
      title="Visits, and whether we trust them."
      description="Every check-in in the last 35 days, coloured by volume. Click a day to filter the check-in stream."
      className={className}
      action={
        dayFilter ? (
          <button
            type="button"
            onClick={() => onDayFilter(null)}
            className="rounded-full border border-ink bg-ink px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-lime"
          >
            clear day
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-mist px-2 py-1 font-mono text-[8px] uppercase tracking-[0.06em] text-muted">
            <Radio className="h-2.5 w-2.5 text-sage" /> 35 days
          </span>
        )
      }
      footnote={`${formatNumber(data.kpis.visits45)} visits · ${formatPercent((verified / Math.max(1, visits.length)) * 100, 0)} GPS verified · ${formatPercent((positive / Math.max(1, visits.length)) * 100, 0)} positive outcome`}
    >
      <div className="flex gap-2">
        <div className="flex shrink-0 flex-col justify-between pb-[15px] pt-0.5 font-mono text-[7.5px] uppercase text-muted/70">
          {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
            <span key={`${day}-${index}`} className="flex h-[22px] items-center">
              {day}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="grid grid-flow-col grid-rows-7 gap-1">
            {cells.map((day, index) =>
              day ? (
                <button
                  key={day.date}
                  type="button"
                  onMouseEnter={() => setHover(day.date)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => onDayFilter(dayFilter === day.date ? null : day.date)}
                  aria-label={`${day.label}: ${day.count} visits`}
                  aria-pressed={dayFilter === day.date}
                  className={cn(
                    "h-[22px] w-full min-w-[16px] rounded-[4px] transition-all hover:scale-[1.08]",
                    dayFilter === day.date && "ring-2 ring-ink ring-offset-1",
                    hover === day.date && dayFilter !== day.date && "ring-1 ring-ink/40"
                  )}
                  style={{
                    background:
                      day.count === 0 ? "rgba(25,26,35,0.055)" : `rgba(155,232,74,${0.2 + (day.count / max) * 0.72})`,
                  }}
                  title={`${day.label} · ${day.count} visits · ${day.positive} positive · ${day.negative} no-contact`}
                />
              ) : (
                <span key={`blank-${index}`} className="h-[22px] w-full min-w-[16px]" />
              )
            )}
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <p className="truncate font-mono text-[8.5px] text-muted">
              {hovered ? (
                <>
                  <span className="font-semibold text-ink">{hovered.label}</span> · {hovered.count} visits ·{" "}
                  {hovered.positive} positive · {hovered.negative} no-contact
                </>
              ) : (
                `${visits.length} visits in view · ${days.filter((day) => day.count > 0).length} active days`
              )}
            </p>
            <span className="flex shrink-0 items-center gap-1 font-mono text-[7px] text-muted">
              less
              <span className="flex gap-0.5">
                {[0.15, 0.35, 0.55, 0.8].map((opacity) => (
                  <span key={opacity} className="h-2 w-2 rounded-[2px]" style={{ background: `rgba(155,232,74,${opacity})` }} />
                ))}
              </span>
              more
            </span>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <div className="rounded-xl border border-ink/10 bg-mist/40 px-2 py-1.5">
          <p className="flex items-center gap-1 font-mono text-[7.5px] uppercase tracking-[0.04em] text-muted">
            <ShieldCheck className="h-2.5 w-2.5" /> verified
          </p>
          <p className="num mt-0.5 text-[15px] font-semibold leading-none">
            {formatPercent((verified / Math.max(1, visits.length)) * 100, 0)}
          </p>
          <p className="font-mono text-[7px] text-muted">{verified}/{visits.length}</p>
        </div>
        <div className="rounded-xl border border-ink/10 bg-mist/40 px-2 py-1.5">
          <p className="flex items-center gap-1 font-mono text-[7.5px] uppercase tracking-[0.04em] text-muted">
            <Crosshair className="h-2.5 w-2.5" /> accuracy
          </p>
          <p className="num mt-0.5 text-[15px] font-semibold leading-none">±{avgAccuracy.toFixed(0)}m</p>
          <p className="font-mono text-[7px] text-muted">avg radius</p>
        </div>
        <div className="rounded-xl border border-ink/10 bg-mist/40 px-2 py-1.5">
          <p className="flex items-center gap-1 font-mono text-[7.5px] uppercase tracking-[0.04em] text-muted">
            <MapPin className="h-2.5 w-2.5" /> positive
          </p>
          <p className="num mt-0.5 text-[15px] font-semibold leading-none">
            {formatPercent((positive / Math.max(1, visits.length)) * 100, 0)}
          </p>
          <p className="font-mono text-[7px] text-muted">{positive} outcomes</p>
        </div>
      </div>

      <div className="mt-auto pt-3">
        <div className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
          <span>Outcome mix</span>
          <span>{visits.length} visits</span>
        </div>
        <ul className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1">
          {outcomes.map((outcome) => (
            <li key={outcome.key}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1 truncate text-[9px]">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      outcome.tone === "lime" ? "bg-sage" : outcome.tone === "coral" ? "bg-coral" : outcome.tone === "amber" ? "bg-amber" : "bg-ink"
                    )}
                  />
                  <span className="truncate text-muted">{outcome.label}</span>
                </span>
                <span className="num shrink-0 font-mono text-[8.5px] font-semibold">{outcome.count}</span>
              </div>
              <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-ink/[0.06]">
                <div
                  className={cn(
                    "h-full rounded-full",
                    outcome.tone === "lime" ? "bg-sage" : outcome.tone === "coral" ? "bg-coral" : outcome.tone === "amber" ? "bg-amber" : "bg-ink"
                  )}
                  style={{ width: `${(outcome.count / maxOutcome) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-2">
        <div className="flex items-center justify-between font-mono text-[7.5px] uppercase tracking-[0.08em] text-muted">
          <span>GPS precision</span>
          <span>{visits.length} points</span>
        </div>
        <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
          {buckets.map((bucket) => (
            <span
              key={bucket.label}
              className="h-full"
              style={{ width: `${(bucket.value / Math.max(1, visits.length)) * 100}%`, background: bucket.color }}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between font-mono text-[7px] text-muted">
          {buckets.map((bucket) => (
            <span key={bucket.label} className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: bucket.color }} /> {bucket.label} {bucket.value}
            </span>
          ))}
        </div>
      </div>
    </Panel>
  );
}

/* --------------------------------------------------------------- feed */

export function VisitFeedPanel({
  visits,
  dayFilter,
  onDayFilter,
  className,
}: {
  visits: FieldVisitRow[];
  dayFilter: string | null;
  onDayFilter: (date: string | null) => void;
  className?: string;
}) {
  const [filter, setFilter] = useState<"all" | VisitCategory>("all");

  const counts = {
    all: visits.length,
    positive: visits.filter((visit) => RESULT_META[visit.result]?.category === "positive").length,
    followup: visits.filter((visit) => RESULT_META[visit.result]?.category === "followup").length,
    negative: visits.filter((visit) => RESULT_META[visit.result]?.category === "negative").length,
  };

  const filtered = visits.filter((visit) => {
    if (dayFilter && localKey(new Date(visit.checkInAt)) !== dayFilter) return false;
    if (filter !== "all" && RESULT_META[visit.result]?.category !== filter) return false;
    return true;
  });

  const dayLabel = dayFilter
    ? shortDateFormat.format(new Date(`${dayFilter}T12:00:00`))
    : null;

  return (
    <Panel
      id="stream"
      eyebrow="Check-in stream"
      title="What the street is telling us."
      description="GPS-tagged visit outcomes, newest first. Every entry is already on the case trail."
      className={className}
      action={
        <span className="inline-flex items-center gap-1.5 rounded-full bg-mist px-2 py-1 font-mono text-[8px] uppercase tracking-[0.06em] text-muted">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sage opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-sage" />
          </span>
          live
        </span>
      }
      footnote="Result labels are captured by the agent app. GPS accuracy above 50m is flagged for review."
    >
      <div className="mb-2 flex flex-wrap items-center gap-1">
        {(
          [
            { key: "all", label: "All", count: counts.all },
            { key: "positive", label: "Positive", count: counts.positive },
            { key: "followup", label: "Follow-up", count: counts.followup },
            { key: "negative", label: "No contact", count: counts.negative },
          ] as const
        ).map((option) => (
          <Chip
            key={option.key}
            active={filter === option.key}
            onClick={() => setFilter(option.key)}
            count={option.count}
            tone={option.key === "positive" ? "sage" : option.key === "negative" ? "coral" : option.key === "followup" ? "amber" : undefined}
          >
            {option.label}
          </Chip>
        ))}
        {dayLabel ? (
          <button
            type="button"
            onClick={() => onDayFilter(null)}
            className="ml-auto rounded-full border border-ink bg-lime px-2 py-1 font-mono text-[8.5px] uppercase tracking-[0.04em]"
          >
            {dayLabel} ×
          </button>
        ) : null}
      </div>

      <div className="scrollbar-thin -mr-1 max-h-[384px] flex-1 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <div className="flex h-full min-h-[200px] items-center justify-center rounded-xl border border-dashed border-ink/15 px-4 text-center text-[10.5px] text-muted">
            No check-ins match this filter.
          </div>
        ) : (
          <ul>
            {filtered.map((visit) => {
              const meta = RESULT_META[visit.result] ?? { label: visit.result.replaceAll("_", " ").toLowerCase(), tone: "ink" as const, category: "followup" as const };
              const at = new Date(visit.checkInAt);
              return (
                <li key={visit.id} className="flex gap-2">
                  <div className="w-[52px] shrink-0 pt-0.5 text-right">
                    <p className="font-mono text-[8.5px] tabular-nums text-ink/70">{timeFormat.format(at)}</p>
                    <p className="font-mono text-[7px] uppercase text-muted/70">{shortDateFormat.format(at)}</p>
                  </div>
                  <div className="flex w-2 shrink-0 flex-col items-center">
                    <span
                      className={cn(
                        "mt-1 h-1.5 w-1.5 shrink-0 rounded-full",
                        meta.tone === "lime" ? "bg-sage" : meta.tone === "coral" ? "bg-coral" : "bg-amber"
                      )}
                    />
                    <span className="mt-1 w-px flex-1 bg-ink/10" />
                  </div>
                  <div className="min-w-0 flex-1 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/portfolio/${visit.caseId}`} className="truncate text-[10.5px] font-semibold hover:underline">
                        {visit.caseCode}
                      </Link>
                      <span className={cn("shrink-0 font-mono text-[8px] tabular-nums", precisionTone(visit.accuracy))}>
                        ±{visit.accuracy ?? "—"}m
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <Avatar name={visit.agentName} size={16} />
                      <p className="truncate font-mono text-[8px] text-muted">
                        {visit.agentName} · {visit.city}
                      </p>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className={cn("rounded-full border px-1.5 py-0.5 font-mono text-[8px] font-medium", toneClasses[meta.tone])}>
                        {meta.label}
                      </span>
                      <span className="truncate font-mono text-[8px] text-muted">{visit.borrower}</span>
                    </div>
                    {visit.notes ? (
                      <p className="mt-0.5 line-clamp-2 text-[9px] leading-snug text-muted/90">{visit.notes}</p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Panel>
  );
}
