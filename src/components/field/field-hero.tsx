"use client";

import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, BadgeCheck, Crosshair, MapPin, Radar, Route, Users } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { useCountUp } from "@/components/command/ui";
import type { FieldAgentRow, FieldBoardData } from "@/components/field/types";
import { cn, formatINR, formatNumber, formatPercent } from "@/lib/utils";

const compact = (value: number) => formatINR(value, { compact: true });

function bandOf(agent: FieldAgentRow) {
  if (agent.status !== "ACTIVE") return "leave" as const;
  const ratio = agent.openCases / Math.max(1, agent.capacity);
  if (ratio >= 1) return "over" as const;
  if (ratio >= 0.8) return "near" as const;
  return "band" as const;
}

const BAND_COLOR = {
  band: "#B9FF66",
  near: "#E3B341",
  over: "#D9644A",
  leave: "#6B6C78",
} as const;

/* ------------------------------------------------------------------ spark */

function RecoverySpark({ data }: { data: FieldBoardData["dailyRecovery"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const width = 720;
  const height = 96;
  const max = Math.max(...data.map((row) => row.recovery), 1);
  const x = (index: number) => (index / Math.max(1, data.length - 1)) * width;
  const y = (value: number) => height - 4 - (value / max) * (height - 12);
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
            <linearGradient id="field-spark-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B9FF66" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#B9FF66" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((fraction) => (
            <line
              key={fraction}
              x1="0"
              x2={width}
              y1={height * fraction}
              y2={height * fraction}
              stroke="rgba(255,255,255,0.07)"
              strokeDasharray="3 6"
            />
          ))}
          <path d={area} fill="url(#field-spark-fill)" />
          <path d={line} fill="none" stroke="#B9FF66" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
          {data.map((row, index) =>
            row.payments > 0 ? (
              <circle
                key={row.day}
                cx={x(index)}
                cy={y(row.recovery)}
                r="2"
                fill="#B9FF66"
                opacity={hover === index ? 1 : 0.45}
              />
            ) : null
          )}
          {hover != null ? (
            <>
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1="0"
                y2={height}
                stroke="rgba(255,255,255,0.32)"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
              <circle cx={x(hover)} cy={y(data[hover].recovery)} r="3.6" fill="#B9FF66" stroke="#191A23" strokeWidth="1.6" />
            </>
          ) : null}
        </svg>

        {active ? (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-white/15 bg-[#0E0F14] px-2.5 py-1.5 shadow-xl"
            style={{ left: `${Math.min(90, Math.max(10, ((hover ?? 0) / Math.max(1, data.length - 1)) * 100))}%` }}
          >
            <p className="font-mono text-[8.5px] uppercase tracking-[0.06em] text-white/45">{active.label}</p>
            <p className="num mt-0.5 text-[11px] font-semibold text-lime">{compact(active.recovery)}</p>
            <p className="font-mono text-[8.5px] text-white/40">
              {active.payments} payment{active.payments === 1 ? "" : "s"}
            </p>
          </div>
        ) : null}
      </div>
      <div className="mt-1 flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.08em] text-white/30">
        <span>{data[0]?.label}</span>
        <span className="flex items-center gap-1 text-white/40">
          <Crosshair className="h-2.5 w-2.5" /> scrub the last 30 days
        </span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ radar */

function DispatchRadar({
  agents,
  selectedAgentId,
  onSelectAgent,
}: {
  agents: FieldAgentRow[];
  selectedAgentId: string | null;
  onSelectAgent: (id: string) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const size = 320;
  const center = size / 2;
  const onDuty = agents.filter((agent) => agent.status === "ACTIVE");
  const activeLoad =
    (onDuty.reduce((sum, agent) => sum + agent.openCases, 0) /
      Math.max(1, onDuty.reduce((sum, agent) => sum + agent.capacity, 0))) *
    100;
  const branches = [...new Set(agents.map((agent) => agent.branchCode))].sort();
  const heaviest = Math.max(1, ...agents.map((agent) => agent.openCases));
  const counters = new Map<string, number>();

  const blips = agents.map((agent) => {
    const branchIndex = Math.max(0, branches.indexOf(agent.branchCode));
    const nth = counters.get(agent.branchCode) ?? 0;
    counters.set(agent.branchCode, nth + 1);
    const angle =
      (branchIndex / Math.max(1, branches.length)) * Math.PI * 2 - Math.PI / 2 + (nth - (branches.length ? 1 : 0)) * 0.2;
    const utilisation = agent.openCases / Math.max(1, agent.capacity);
    const radius = 40 + Math.sqrt(agent.openCases / heaviest) * 106;
    return {
      agent,
      x: center + Math.cos(angle) * radius,
      y: center + Math.sin(angle) * radius,
      utilisation,
      band: bandOf(agent),
    };
  });

  const inspectedId = hover ?? selectedAgentId;
  const inspected = blips.find((blip) => blip.agent.id === inspectedId) ?? null;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-white/45">
          <Radar className="h-3 w-3" /> Dispatch radar
        </p>
        <span className="inline-flex items-center gap-1 rounded-full border border-white/15 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.08em] text-white/45">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime opacity-70" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-lime" />
          </span>
          live
        </span>
      </div>

      <div className="relative mx-auto mt-1 aspect-square w-full max-w-[318px]">
        <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full" role="img" aria-label="Agent workload radar">
          <defs>
            <radialGradient id="field-radar-core" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#B9FF66" stopOpacity="0.14" />
              <stop offset="70%" stopColor="#B9FF66" stopOpacity="0.02" />
              <stop offset="100%" stopColor="#B9FF66" stopOpacity="0" />
            </radialGradient>
          </defs>

          <circle cx={center} cy={center} r="150" fill="url(#field-radar-core)" />

          {[46, 80, 114, 148].map((radius, index) => (
            <circle
              key={radius}
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="1"
              strokeDasharray={index === 3 ? undefined : "2 6"}
            />
          ))}

          {[0, 45, 90, 135].map((degrees) => {
            const radians = (degrees * Math.PI) / 180;
            return (
              <line
                key={degrees}
                x1={center - Math.cos(radians) * 148}
                y1={center - Math.sin(radians) * 148}
                x2={center + Math.cos(radians) * 148}
                y2={center + Math.sin(radians) * 148}
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="1"
              />
            );
          })}

          <g>
            <path
              d={`M ${center} ${center} L ${center + 148} ${center} A 148 148 0 0 1 ${
                center + 148 * Math.cos(0.62)
              } ${center + 148 * Math.sin(0.62)} Z`}
              fill="#B9FF66"
              opacity="0.055"
            />
            <line
              x1={center}
              y1={center}
              x2={center + 148}
              y2={center}
              stroke="#B9FF66"
              strokeOpacity="0.35"
              strokeWidth="1"
            />
            <animateTransform
              attributeName="transform"
              type="rotate"
              from={`0 ${center} ${center}`}
              to={`360 ${center} ${center}`}
              dur="16s"
              repeatCount="indefinite"
            />
          </g>

          <text x={center} y={center - 12} textAnchor="middle" fill="#B9FF66" fontSize="10" fontFamily="var(--font-mono)">
            force load
          </text>
          <text
            x={center}
            y={center + 12}
            textAnchor="middle"
            fill="#ffffff"
            fontSize="24"
            fontWeight="600"
            fontFamily="var(--font-mono)"
          >
            {Math.round(activeLoad)}
            <tspan fontSize="11" fill="rgba(255,255,255,0.5)">
              %
            </tspan>
          </text>

          {blips.map((blip) => {
            const selected = blip.agent.id === selectedAgentId;
            const hovered = blip.agent.id === hover;
            const color = BAND_COLOR[blip.band];
            return (
              <g
                key={blip.agent.id}
                role="button"
                tabIndex={0}
                aria-label={`${blip.agent.name}, ${Math.round(blip.utilisation * 100)}% loaded`}
                className="cursor-pointer outline-none"
                onClick={() => onSelectAgent(blip.agent.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelectAgent(blip.agent.id);
                  }
                }}
                onMouseEnter={() => setHover(blip.agent.id)}
                onMouseLeave={() => setHover(null)}
              >
                <circle
                  cx={blip.x}
                  cy={blip.y}
                  r={hovered || selected ? 13 : 10}
                  fill={color}
                  opacity={hovered || selected ? 0.22 : 0.1}
                />
                <circle
                  cx={blip.x}
                  cy={blip.y}
                  r={selected ? 5.4 : 4}
                  fill={color}
                  stroke="#0E0F14"
                  strokeWidth="1.4"
                />
                {selected ? (
                  <circle cx={blip.x} cy={blip.y} r="9" fill="none" stroke={color} strokeWidth="1" opacity="0.75" />
                ) : null}
                <title>{`${blip.agent.name} · ${blip.agent.openCases}/${blip.agent.capacity} cases · ${blip.agent.branch}`}</title>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono text-[8px] uppercase tracking-[0.06em] text-white/35">
        <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: BAND_COLOR.band }} /> in band</span>
        <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: BAND_COLOR.near }} /> near</span>
        <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: BAND_COLOR.over }} /> over</span>
        <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: BAND_COLOR.leave }} /> leave</span>
      </div>

      <div className="mt-2 flex min-h-[48px] items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2">
        {inspected ? (
          <>
            <Avatar name={inspected.agent.name} size={28} ring />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-semibold">{inspected.agent.name}</p>
              <p className="truncate font-mono text-[8.5px] text-white/40">
                {inspected.agent.branch} · {inspected.agent.openCases}/{inspected.agent.capacity} cases · {inspected.agent.visits45} visits
              </p>
            </div>
            <span
              className="num shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold"
              style={{ background: `${BAND_COLOR[inspected.band]}22`, color: BAND_COLOR[inspected.band] }}
            >
              {Math.round(inspected.utilisation * 100)}%
            </span>
          </>
        ) : (
          <>
            <Users className="h-4 w-4 text-white/30" />
            <p className="font-mono text-[9px] leading-snug text-white/35">
              Hover a blip to inspect. Distance from centre = workload.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- hero */

export function FieldHero({
  data,
  selectedAgentId,
  onSelectAgent,
  onSelectCity,
}: {
  data: FieldBoardData;
  selectedAgentId: string | null;
  onSelectAgent: (id: string) => void;
  onSelectCity: (city: string) => void;
}) {
  const { kpis } = data;
  const recovery = useCountUp(kpis.fieldRecovery30);
  const topCity = data.cities[0];
  const atCapacity = data.agents.filter((agent) => agent.status === "ACTIVE" && agent.openCases >= agent.capacity).length;

  const deltaClasses =
    kpis.deltaPct == null
      ? "border-white/15 text-white/50"
      : kpis.deltaPct >= 0
        ? "border-lime/30 bg-lime/10 text-lime"
        : "border-coral/40 bg-coral/10 text-[#F1A48F]";

  return (
    <section className="relative overflow-hidden rounded-[26px] border border-ink bg-ink text-white">
      <div className="pointer-events-none absolute -right-24 -top-32 h-[360px] w-[360px] rounded-full bg-lime/15 blur-3xl animate-glow" aria-hidden />
      <div className="pointer-events-none absolute inset-0 opacity-[0.18] field-grid-night" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-lime/60 to-transparent" aria-hidden />

      <div className="relative grid gap-5 p-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)] lg:p-6">
        <div className="flex min-w-0 flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-white/50">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime opacity-70" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-lime" />
                </span>
                Field recovery · last 30 days
              </p>
              <span className="rounded-full border border-white/15 px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-white/45">
                {data.scopeLabel}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-2">
              <p className="num text-[clamp(2.6rem,5.4vw,4rem)] font-medium leading-none tracking-[-0.04em] tabular-nums">
                {compact(recovery)}
              </p>
              <span
                className={cn(
                  "mb-1.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                  deltaClasses
                )}
              >
                {kpis.deltaPct == null ? (
                  "no prior period"
                ) : (
                  <>
                    {kpis.deltaPct >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {Math.abs(kpis.deltaPct).toFixed(1)}%
                  </>
                )}
              </span>
              <span className="mb-1.5 font-mono text-[9.5px] text-white/40">vs prior 30 days</span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9.5px] text-white/45">
              <span>{formatNumber(kpis.fieldPayments30)} verified field payments</span>
              <span className="h-2.5 w-px bg-white/15" aria-hidden />
              <span>avg ticket {kpis.avgTicket > 0 ? compact(kpis.avgTicket) : "—"}</span>
              <span className="h-2.5 w-px bg-white/15" aria-hidden />
              <span>{formatINR(kpis.overdue, { compact: true })} overdue in play</span>
            </div>
          </div>

          <div className="mt-4">
            <RecoverySpark data={data.dailyRecovery} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 sm:grid-cols-4">
            {[
              { label: "Visits · 45d", value: formatNumber(kpis.visits45), note: `${formatPercent(kpis.positiveShare, 0)} positive` },
              { label: "GPS verified", value: formatPercent((kpis.verifiedVisits / Math.max(1, kpis.visits45)) * 100, 0), note: `±${kpis.avgAccuracy.toFixed(0)}m avg` },
              { label: "Active force", value: formatNumber(kpis.activeAgents), note: `${kpis.onLeave} on leave` },
              { label: "Force load", value: formatPercent(kpis.utilisation, 0), note: `${kpis.workload}/${kpis.capacity} slots` },
            ].map((stat) => (
              <div key={stat.label} className="bg-ink p-2.5">
                <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-white/40">{stat.label}</p>
                <p className="num mt-1 text-[15px] font-medium leading-none tabular-nums text-white">{stat.value}</p>
                <p className="mt-1 truncate font-mono text-[8px] text-white/30">{stat.note}</p>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {topCity ? (
              <button
                type="button"
                onClick={() => onSelectCity(topCity.city)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-white/55 transition-colors hover:border-lime/40 hover:text-lime"
              >
                <MapPin className="h-2.5 w-2.5" /> busiest · {topCity.city} {topCity.cases}
              </button>
            ) : null}
            <a
              href="#readiness"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-white/55 transition-colors hover:border-amber/50 hover:text-amber"
            >
              <Route className="h-2.5 w-2.5" /> {atCapacity} at capacity
            </a>
            <a
              href="#territory"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-white/55 transition-colors hover:border-coral/50 hover:text-[#F1A48F]"
            >
              <BadgeCheck className="h-2.5 w-2.5" /> {kpis.gapPins} uncovered PINs
            </a>
          </div>
        </div>

        <div className="relative rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <DispatchRadar agents={data.agents} selectedAgentId={selectedAgentId} onSelectAgent={onSelectAgent} />
        </div>
      </div>
    </section>
  );
}
