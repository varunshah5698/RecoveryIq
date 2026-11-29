"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Crosshair, Gauge, Info, Target } from "lucide-react";
import { useBoard, type FocusKey } from "@/components/command/context";
import { Delta, Slider, useCountUp } from "@/components/command/ui";
import { cn, formatINR, formatNumber, formatPercent } from "@/lib/utils";

const compact = (value: number) => formatINR(value, { compact: true });

function ScrubSpark({
  data,
}: {
  data: { day: string; recovery: number; payments: number }[];
}) {
  const [hover, setHover] = useState<number | null>(null);
  const width = 640;
  const height = 88;
  const max = Math.max(...data.map((row) => row.recovery), 1);
  const x = (index: number) => (index / Math.max(1, data.length - 1)) * width;
  const y = (value: number) => height - (value / max) * (height - 6) - 3;
  const line = data.map((row, index) => `${index === 0 ? "M" : "L"} ${x(index).toFixed(1)} ${y(row.recovery).toFixed(1)}`).join(" ");
  const area = `${line} L ${width} ${height} L 0 ${height} Z`;
  const active = hover != null ? data[hover] : null;

  return (
    <div className="relative">
      <div
        className="relative h-[96px] w-full cursor-crosshair"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
          setHover(Math.round(ratio * (data.length - 1)));
        }}
      >
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id="hero-spark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B9FF66" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#B9FF66" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((fraction) => (
            <line key={fraction} x1="0" x2={width} y1={height * fraction} y2={height * fraction} stroke="rgba(255,255,255,0.07)" strokeDasharray="3 5" />
          ))}
          <path d={area} fill="url(#hero-spark)" />
          <path d={line} fill="none" stroke="#B9FF66" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          {hover != null ? (
            <>
              <line x1={x(hover)} x2={x(hover)} y1="0" y2={height} stroke="rgba(255,255,255,0.3)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <circle cx={x(hover)} cy={y(data[hover].recovery)} r="3.4" fill="#B9FF66" stroke="#191A23" strokeWidth="1.6" />
            </>
          ) : null}
        </svg>

        {active ? (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-white/15 bg-[#0E0F14] px-2.5 py-1.5 shadow-xl"
            style={{ left: `${Math.min(88, Math.max(12, ((hover ?? 0) / Math.max(1, data.length - 1)) * 100))}%` }}
          >
            <p className="font-mono text-[8.5px] uppercase tracking-[0.06em] text-white/45">{active.day}</p>
            <p className="num mt-0.5 text-[11px] font-semibold text-lime">{compact(active.recovery)}</p>
            <p className="font-mono text-[8.5px] text-white/40">{active.payments} payments</p>
          </div>
        ) : null}
      </div>

      <div className="mt-1 flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.06em] text-white/30">
        <span>{data[0]?.day}</span>
        <span className="flex items-center gap-1 text-white/40">
          <Crosshair className="h-2.5 w-2.5" /> drag to inspect
        </span>
        <span>{data[data.length - 1]?.day}</span>
      </div>
    </div>
  );
}

function TargetDial({ achievement, target, dark }: { achievement: number; target: number; dark?: boolean }) {
  const size = 132;
  const thickness = 9;
  const radius = (size - thickness) / 2;
  const circumference = Math.PI * radius * 1.5;
  const ratio = Math.max(0, Math.min(1, achievement / 100));
  const cx = size / 2;

  return (
    <div className="relative" style={{ width: size, height: size * 0.84 }}>
      <svg width={size} height={size * 0.84} viewBox={`0 0 ${size} ${size * 0.84}`} aria-hidden>
        <g transform={`rotate(135 ${cx} ${cx})`}>
          <circle
            cx={cx}
            cy={cx}
            r={radius}
            fill="none"
            stroke={dark ? "rgba(255,255,255,0.12)" : "rgba(25,26,35,0.08)"}
            strokeWidth={thickness}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference * 3}`}
          />
          <circle
            cx={cx}
            cy={cx}
            r={radius}
            fill="none"
            stroke={achievement >= 100 ? "#7BD69A" : dark ? "#B9FF66" : "#191A23"}
            strokeWidth={thickness}
            strokeLinecap="round"
            strokeDasharray={`${circumference * ratio} ${circumference * 3}`}
            className="transition-[stroke-dasharray] duration-700"
          />
        </g>
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-2">
        <span className={cn("num text-[24px] font-semibold leading-none tabular-nums", dark && "text-white")}>
          {achievement.toFixed(1)}%
        </span>
        <span className={cn("mt-1 font-mono text-[8px] uppercase tracking-[0.08em]", dark ? "text-white/40" : "text-muted")}>
          of {compact(target)}
        </span>
      </div>
    </div>
  );
}

export function Hero() {
  const board = useBoard();
  const { data } = board;
  const { kpis } = data;
  const recovery = useCountUp(board.rangeRecovery);
  const achievement = (kpis.recoveryMtd.value / Math.max(1, board.target)) * 100;

  const today = new Date();
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(1, daysInMonth - today.getDate());
  const gap = board.target - kpis.recoveryMtd.value;
  const dailyPace = gap > 0 ? gap / daysLeft : 0;

  const focusOptions = useMemo(
    () =>
      [
        {
          key: "recovery" as FocusKey,
          label: "Recovery this month",
          value: compact(kpis.recoveryMtd.value),
          note: `${formatNumber(kpis.paymentCount)} verified payments`,
          delta: kpis.recoveryMtd.trend,
        },
        {
          key: "outstanding" as FocusKey,
          label: "Outstanding",
          value: compact(kpis.outstanding.value),
          note: `${formatNumber(kpis.activeCases.value)} open cases`,
          delta: null,
        },
        {
          key: "overdue" as FocusKey,
          label: "Overdue",
          value: compact(kpis.overdue.value),
          note: `${formatPercent((kpis.overdue.value / Math.max(1, kpis.outstanding.value)) * 100, 0)} of book`,
          delta: null,
        },
        {
          key: "highRisk" as FocusKey,
          label: "High risk",
          value: formatNumber(kpis.highRisk.value),
          note: "High and critical",
          delta: null,
        },
      ],
    [kpis]
  );

  return (
    <div id="overview" className="scroll-mt-[118px]">
      <section className="relative overflow-hidden rounded-[24px] border border-ink bg-ink px-5 py-5 text-white sm:px-6">
        <div className="pointer-events-none absolute -right-32 -top-40 h-[380px] w-[380px] rounded-full bg-lime/10 blur-3xl animate-glow" aria-hidden />
        <div className="pointer-events-none absolute inset-0 opacity-[0.14] field-grid-night" aria-hidden />

        <div className="relative grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-lime">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime opacity-70" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-lime" />
                </span>
                Recovered · last {board.rangeDays} days
              </p>
              <span className="rounded-full border border-white/15 px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-white/45">
                {board.scope}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-1">
              <p className="num text-[clamp(2.6rem,4.6vw,3.6rem)] font-medium leading-none tracking-[-0.04em] tabular-nums">
                {compact(recovery)}
              </p>
              <Delta value={board.rangeDelta} className="mb-2" />
              <span className="mb-2 font-mono text-[9.5px] text-white/40">vs prior {board.rangeDays} days</span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9.5px] text-white/45">
              <span>{formatNumber(board.rangePayments)} verified payments</span>
              <span className="h-2.5 w-px bg-white/15" aria-hidden />
              <span>
                avg ticket{" "}
                {board.rangePayments > 0 ? compact(board.rangeRecovery / board.rangePayments) : "—"}
              </span>
              <span className="h-2.5 w-px bg-white/15" aria-hidden />
              <span>cost / recovery {kpis.costPerRecovery.value == null ? "—" : formatINR(kpis.costPerRecovery.value)}</span>
            </div>

            <div className="mt-3">
              <ScrubSpark data={board.rangeDaily} />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 sm:grid-cols-4">
              {focusOptions.map((option) => {
                const active = board.focus === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => board.setFocus(active ? null : option.key)}
                    aria-pressed={active}
                    className={cn(
                      "relative min-w-0 bg-ink p-2.5 text-left transition-colors",
                      active ? "bg-lime text-ink" : "hover:bg-white/[0.06]"
                    )}
                  >
                    <span className="flex items-center justify-between gap-1">
                      <span
                        className={cn(
                          "font-mono text-[8.5px] uppercase tracking-[0.06em]",
                          active ? "text-ink/60" : "text-white/40"
                        )}
                      >
                        {option.label}
                      </span>
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          active ? "bg-ink" : board.focus === null ? "bg-white/15" : "bg-white/10"
                        )}
                        aria-hidden
                      />
                    </span>
                    <span className={cn("num mt-1 block text-[16px] font-medium leading-none tabular-nums", active ? "text-ink" : "text-white")}>
                      {option.value}
                    </span>
                    <span className={cn("mt-1 flex items-center gap-1 font-mono text-[8.5px]", active ? "text-ink/55" : "text-white/35")}>
                      {option.delta != null ? (
                        <>
                          {option.delta >= 0 ? "▲" : "▼"} {Math.abs(option.delta).toFixed(1)}%
                        </>
                      ) : (
                        option.note
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 border-t border-white/10 pt-4 xl:border-l xl:border-t-0 xl:pl-6 xl:pt-0">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-white/50">
                    <Gauge className="h-3 w-3" /> Target pacing
                  </p>
                  <p className="mt-1 text-[11px] text-white/40">Month-to-date against a target you can move.</p>
                </div>
                <Target className="h-4 w-4 text-white/25" />
              </div>

              <div className="flex items-center gap-3 py-2">
                <TargetDial achievement={achievement} target={board.target} dark />
                <dl className="min-w-0 space-y-2">
                  <div>
                    <dt className="font-mono text-[8.5px] uppercase tracking-[0.06em] text-white/40">MTD recovered</dt>
                    <dd className="num text-[14px] font-medium tabular-nums text-white">{compact(kpis.recoveryMtd.value)}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[8.5px] uppercase tracking-[0.06em] text-white/40">Gap to target</dt>
                    <dd className={cn("num text-[14px] font-medium tabular-nums", gap > 0 ? "text-coral" : "text-sage")}>
                      {gap > 0 ? compact(gap) : "closed"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[8.5px] uppercase tracking-[0.06em] text-white/40">Pace needed / day</dt>
                    <dd className="num text-[14px] font-medium tabular-nums text-white">
                      {dailyPace > 0 ? compact(dailyPace) : "—"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <Slider
              dark
              label="Monthly target"
              value={board.target}
              min={5_000_000}
              max={30_000_000}
              step={500_000}
              onChange={board.setTarget}
              format={(value) => compact(value)}
              hint={`${daysLeft} collection days left this month`}
            />
          </div>
        </div>
      </section>

      <div className="mt-3 flex flex-col gap-2 rounded-[16px] border border-ink/10 bg-white px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink">Needs attention</p>
          <span className="rounded-full bg-[#FBEAE4] px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-coral">
            {board.alerts.length} signals
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {board.alerts.length === 0 ? (
            <span className="text-[10.5px] text-muted">Nothing above threshold. Board is clear.</span>
          ) : (
            board.alerts.slice(0, 4).map((alert) => (
              <Link
                key={alert.id}
                href={alert.href}
                className="flex items-center gap-1.5 text-[10.5px] text-ink/70 transition-colors hover:text-ink"
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 shrink-0 rounded-full",
                    alert.tone === "coral" ? "bg-coral" : alert.tone === "amber" ? "bg-amber" : alert.tone === "sage" ? "bg-sage" : "bg-lime-deep"
                  )}
                />
                <span>{alert.label}</span>
              </Link>
            ))
          )}
          <Link href="/portfolio" className="flex items-center gap-1 text-[10.5px] font-medium text-ink">
            All signals <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {board.focus ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-full border border-ink/15 bg-lime/25 px-3 py-1.5 text-[10.5px]">
          <Info className="h-3 w-3" />
          <span className="font-medium">
            Focus: {focusOptions.find((option) => option.key === board.focus)?.label}
          </span>
          <span className="text-muted">the queue and matrix are filtered to this lens.</span>
          <button
            type="button"
            onClick={() => board.setFocus(null)}
            className="ml-auto rounded-full bg-ink px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.06em] text-lime"
          >
            Clear focus
          </button>
        </div>
      ) : null}
    </div>
  );
}
