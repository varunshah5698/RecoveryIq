"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Gauge, Star, Users, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Panel, Segmented } from "@/components/command/ui";
import type { FieldAgentRow, FieldBoardData } from "@/components/field/types";
import { workloadBand } from "@/lib/allocation";
import { cn, formatINR, formatNumber, formatPercent } from "@/lib/utils";

type SortKey = "load" | "recovery" | "rating";

function bandOf(agent: FieldAgentRow) {
  if (agent.status !== "ACTIVE") return "on leave";
  return workloadBand(agent.openCases, agent.capacity);
}

const bandStyles: Record<string, { dot: string; text: string; bar: string }> = {
  balanced: { dot: "bg-lime", text: "text-lime", bar: "bg-lime" },
  "near capacity": { dot: "bg-amber", text: "text-amber", bar: "bg-amber" },
  overloaded: { dot: "bg-coral", text: "text-[#F1A48F]", bar: "bg-coral" },
  underutilised: { dot: "bg-white/40", text: "text-white/55", bar: "bg-white/40" },
  "on leave": { dot: "bg-white/25", text: "text-white/35", bar: "bg-white/25" },
};

/* ------------------------------------------------------------- readiness */

function ForceDial({ active, total, load }: { active: number; total: number; load: number }) {
  const size = 176;
  const center = size / 2;
  const outerRadius = 76;
  const innerRadius = 58;
  const outerArc = Math.PI * outerRadius * 1.5;
  const innerArc = Math.PI * innerRadius * 1.5;
  const duty = active / Math.max(1, total);
  const loadRatio = Math.max(0, Math.min(1, load / 100));

  return (
    <div className="relative mx-auto" style={{ width: size, height: size * 0.86 }}>
      <svg width={size} height={size * 0.86} viewBox={`0 0 ${size} ${size * 0.86}`} aria-hidden>
        <g transform={`rotate(135 ${center} ${center})`}>
          <circle cx={center} cy={center} r={outerRadius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${outerArc} ${outerArc * 3}`} />
          <circle
            cx={center}
            cy={center}
            r={outerRadius}
            fill="none"
            stroke="#B9FF66"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${outerArc * duty} ${outerArc * 3}`}
            className="transition-[stroke-dasharray] duration-700"
          />
          <circle cx={center} cy={center} r={innerRadius} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${innerArc} ${innerArc * 3}`} />
          <circle
            cx={center}
            cy={center}
            r={innerRadius}
            fill="none"
            stroke="#E3B341"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={`${innerArc * loadRatio} ${innerArc * 3}`}
            className="transition-[stroke-dasharray] duration-700"
          />
        </g>
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-3">
        <span className="num text-[32px] font-medium leading-none tabular-nums text-white">
          {formatPercent(duty * 100, 0)}
        </span>
        <span className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-white/40">force on duty</span>
        <span className="mt-1 font-mono text-[8.5px] text-white/55">
          {active}/{total} agents
        </span>
      </div>
    </div>
  );
}

export function ReadinessPanel({
  data,
  selectedAgentId,
  onSelectAgent,
  className,
}: {
  data: FieldBoardData;
  selectedAgentId: string | null;
  onSelectAgent: (id: string) => void;
  className?: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const activeAgents = data.agents.filter((agent) => agent.status === "ACTIVE");
  const onLeave = data.agents.length - activeAgents.length;
  const counts = {
    spare: activeAgents.filter((agent) => bandOf(agent) === "underutilised").length,
    balanced: activeAgents.filter((agent) => bandOf(agent) === "balanced").length,
    near: activeAgents.filter((agent) => bandOf(agent) === "near capacity").length,
    over: activeAgents.filter((agent) => bandOf(agent) === "overloaded").length,
  };
  const tightest = [...activeAgents]
    .sort((a, b) => b.openCases / Math.max(1, b.capacity) - a.openCases / Math.max(1, a.capacity))
    .slice(0, 2);
  const inspected = data.agents.find((agent) => agent.id === (hover ?? selectedAgentId)) ?? null;

  return (
    <Panel
      id="readiness"
      eyebrow="Deployment"
      title="Force readiness, at a glance."
      description="On-duty coverage and where the load is actually sitting."
      dark
      className={className}
      footnote="Distance on the strip = workload against capacity. An agent beyond 100% is over-allocated."
    >
      <ForceDial active={activeAgents.length} total={data.agents.length} load={data.kpis.utilisation} />

      <div className="mt-1 grid grid-cols-2 gap-1.5">
        {[
          { label: "Room to spare", value: counts.spare, dot: "bg-white/40" },
          { label: "Balanced", value: counts.balanced, dot: "bg-lime" },
          { label: "Near capacity", value: counts.near, dot: "bg-amber" },
          { label: "At capacity", value: counts.over, dot: "bg-coral" },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5">
            <span className="flex items-center gap-1.5 font-mono text-[8.5px] text-white/50">
              <span className={cn("h-1.5 w-1.5 rounded-full", row.dot)} /> {row.label}
            </span>
            <span className="num font-mono text-[10.5px] font-semibold text-white">{row.value}</span>
          </div>
        ))}
      </div>
      <p className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.06em] text-white/30">
        {onLeave} on leave · {data.kpis.capacity} total slots
      </p>

      <div className="mt-3">
        <div className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.08em] text-white/35">
          <span className="flex items-center gap-1"><Gauge className="h-2.5 w-2.5" /> workload strip</span>
          <span>{activeAgents.length} agents</span>
        </div>
        <div className="relative mt-1.5 h-[62px] overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
          <div className="absolute inset-y-0 left-0 bg-lime/[0.05]" style={{ width: "61.5%" }} />
          <div className="absolute inset-y-0 bg-amber/[0.07]" style={{ left: "61.5%", width: "15.4%" }} />
          <div className="absolute inset-y-0 right-0 bg-coral/[0.08]" style={{ width: "23.1%" }} />
          {[0.615, 0.769].map((fraction) => (
            <span key={fraction} className="absolute inset-y-0 w-px bg-white/15" style={{ left: `${fraction * 100}%` }} />
          ))}
          {activeAgents.map((agent, index) => {
            const ratio = agent.openCases / Math.max(1, agent.capacity);
            const left = Math.max(1, Math.min(99, (ratio / 1.3) * 100));
            const top = 7 + (index % 4) * 12;
            const band = bandOf(agent);
            const styles = bandStyles[band] ?? bandStyles.balanced;
            const active = agent.id === selectedAgentId;
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => onSelectAgent(agent.id)}
                onMouseEnter={() => setHover(agent.id)}
                onMouseLeave={() => setHover(null)}
                aria-label={`${agent.name}: ${Math.round(ratio * 100)}% loaded`}
                title={`${agent.name} · ${agent.openCases}/${agent.capacity}`}
                className={cn(
                  "absolute h-2 w-2 -translate-x-1/2 rounded-full ring-2 transition-transform hover:scale-150",
                  styles.dot,
                  active ? "ring-white" : "ring-ink/60"
                )}
                style={{ left: `${left}%`, top }}
              />
            );
          })}
          <div className="absolute inset-x-2 bottom-1 flex justify-between font-mono text-[7px] text-white/25">
            <span>0%</span>
            <span style={{ marginLeft: "30%" }}>80%</span>
            <span>100%</span>
            <span>130%</span>
          </div>
        </div>
        <p className="mt-1 h-3 truncate font-mono text-[8px] text-white/40">
          {inspected
            ? `${inspected.name} · ${inspected.openCases}/${inspected.capacity} cases · ${inspected.visits45} visits · ${formatINR(inspected.recovery30, { compact: true })} 30d`
            : "each dot is an agent · click to focus"}
        </p>
      </div>

      <div className="mt-auto space-y-1.5 pt-3">
        <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-white/35">Closest to capacity</p>
        {tightest.map((agent) => {
          const ratio = agent.openCases / Math.max(1, agent.capacity);
          const band = bandOf(agent);
          const styles = bandStyles[band] ?? bandStyles.balanced;
          return (
            <button
              key={agent.id}
              type="button"
              onClick={() => onSelectAgent(agent.id)}
              className="flex w-full items-center gap-2 rounded-lg bg-white/[0.04] px-2 py-1.5 text-left transition-colors hover:bg-white/[0.08]"
            >
              <Avatar name={agent.name} size={22} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[10px] font-medium text-white">{agent.name}</span>
                  <span className={cn("num shrink-0 font-mono text-[9px]", styles.text)}>{Math.round(ratio * 100)}%</span>
                </span>
                <span className="mt-0.5 block h-0.5 overflow-hidden rounded-full bg-white/10">
                  <span className={cn("block h-full rounded-full", styles.bar)} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}

/* ----------------------------------------------------------------- roster */

export function RosterPanel({
  agents,
  query,
  onQuery,
  sort,
  onSort,
  city,
  selectedAgentId,
  onSelectAgent,
  total,
  className,
}: {
  agents: FieldAgentRow[];
  query: string;
  onQuery: (value: string) => void;
  sort: SortKey;
  onSort: (value: SortKey) => void;
  city: string | null;
  selectedAgentId: string | null;
  onSelectAgent: (id: string) => void;
  total: number;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const selected = agents.find((agent) => agent.id === selectedAgentId) ?? null;
  const showAll = expanded || Boolean(query) || Boolean(city);
  const visible = showAll ? agents : agents.slice(0, 6);

  return (
    <Panel
      id="force"
      eyebrow="Field force"
      title="The people actually on the street."
      description={
        city
          ? `Agents with territory in ${city}. Click a card to inspect; open the profile for the full case book.`
          : "Workload, recovery and territory for every agent in scope. Click a card to inspect."
      }
      className={className}
      action={
        <Segmented
          label="Sort agents"
          value={sort}
          onChange={onSort}
          options={[
            { value: "load", label: "Load" },
            { value: "recovery", label: "Recovered" },
            { value: "rating", label: "Rating" },
          ]}
        />
      }
      footnote={`${agents.length}${agents.length === total ? "" : ` of ${total}`} agents in view · ${formatNumber(agents.reduce((sum, agent) => sum + agent.openCases, 0))} open cases · ${formatINR(agents.reduce((sum, agent) => sum + agent.outstanding, 0), { compact: true })} outstanding`}
    >
      {selected ? (
        <div className="mb-2.5 rounded-xl border border-ink bg-lime px-3 py-2.5 text-ink">
          <div className="flex flex-wrap items-center gap-2.5">
            <Avatar name={selected.name} size={38} ring status={selected.status === "ACTIVE" ? "online" : undefined} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold leading-tight">{selected.name}</p>
              <p className="truncate font-mono text-[8.5px] text-ink/60">
                {selected.employeeCode} · {selected.branch} · {selected.cities.join(" · ") || "no territory"}
              </p>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[8.5px] text-ink/70">
                <span>{selected.openCases}/{selected.capacity} cases</span>
                <span>{formatINR(selected.recovery30, { compact: true })} 30d</span>
                <span>{selected.visits45} visits</span>
                <span>{selected.pincodes.length} PINs</span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Link
                href={`/field/agents/${selected.id}`}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-ink bg-ink px-3 text-[10.5px] font-medium text-white hover:bg-ink-soft"
              >
                Open profile <ArrowUpRight className="h-3 w-3" />
              </Link>
              <button
                type="button"
                onClick={() => onSelectAgent(selected.id)}
                className="rounded-full border border-ink/25 p-1.5 hover:bg-white/40"
                aria-label="Clear agent focus"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mb-2 flex items-center gap-2">
        <div className="relative flex-1">
          <Users className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Find an agent, branch or territory…"
            aria-label="Search agents"
            className="h-8 w-full rounded-full border border-ink/12 bg-mist/60 pl-8 pr-3 text-[10.5px] outline-none transition-colors placeholder:text-muted/70 focus:border-ink focus:bg-white"
          />
        </div>
        {query ? (
          <button
            type="button"
            onClick={() => onQuery("")}
            className="rounded-full border border-ink/15 px-2 py-1 font-mono text-[8.5px] text-muted hover:border-ink/40 hover:text-ink"
          >
            clear
          </button>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-ink/15 px-4 py-8 text-center text-[10.5px] text-muted">
          No agent matches this filter. Clear the search or pick another city.
        </div>
      ) : (
        <div className="grid flex-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3">
          {visible.map((agent) => {
            const ratio = agent.openCases / Math.max(1, agent.capacity);
            const band = bandOf(agent);
            const isSelected = agent.id === selectedAgentId;
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => onSelectAgent(agent.id)}
                aria-pressed={isSelected}
                className={cn(
                  "group flex w-full flex-col items-stretch rounded-xl border p-2.5 text-left transition-all",
                  isSelected
                    ? "border-ink bg-lime/15 shadow-[0_2px_0_#191a23]"
                    : "border-ink/12 bg-white hover:-translate-y-0.5 hover:border-ink/35 hover:shadow-[0_2px_0_rgba(25,26,35,0.14)]"
                )}
              >
                <div className="flex items-start gap-2">
                  <Avatar name={agent.name} size={32} status={agent.status === "ACTIVE" ? "online" : undefined} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-semibold leading-tight">{agent.name}</p>
                    <p className="truncate font-mono text-[8px] text-muted">
                      {agent.employeeCode} · {agent.cities[0] ?? agent.branch}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full",
                      band === "overloaded" ? "bg-coral" : band === "near capacity" ? "bg-amber" : band === "balanced" ? "bg-sage" : "bg-line-soft"
                    )}
                    title={band}
                  />
                </div>

                <div className="mt-2 flex items-baseline justify-between font-mono text-[8px] text-muted">
                  <span>load {Math.round(ratio * 100)}%</span>
                  <span className="num">
                    {agent.openCases}/{agent.capacity}
                  </span>
                </div>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink/[0.07]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-[width] duration-500",
                      band === "overloaded" ? "bg-coral" : band === "near capacity" ? "bg-amber" : "bg-ink"
                    )}
                    style={{ width: `${Math.min(100, ratio * 100)}%` }}
                  />
                </div>

                <div className="mt-2 grid grid-cols-3 gap-1 border-t border-ink/8 pt-1.5">
                  <div>
                    <p className="font-mono text-[7px] uppercase tracking-[0.04em] text-muted">30d</p>
                    <p className="num truncate text-[9.5px] font-semibold">{formatINR(agent.recovery30, { compact: true })}</p>
                  </div>
                  <div>
                    <p className="font-mono text-[7px] uppercase tracking-[0.04em] text-muted">Rating</p>
                    <p className="num flex items-center gap-0.5 text-[9.5px] font-semibold">
                      <Star className="h-2.5 w-2.5 text-amber" /> {agent.rating.toFixed(1)}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[7px] uppercase tracking-[0.04em] text-muted">Visits</p>
                    <p className="num text-[9.5px] font-semibold">{agent.visits45}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {agents.length > 6 && !showAll ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-2 w-full rounded-full border border-ink/15 py-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-muted transition-colors hover:border-ink/40 hover:text-ink"
        >
          Show all {agents.length} agents
        </button>
      ) : null}
    </Panel>
  );
}
