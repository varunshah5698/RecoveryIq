"use client";

import { useMemo, useState } from "react";
import { Check, Plus, Search, Users } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { useBoard } from "@/components/command/context";
import { Panel, Segmented } from "@/components/command/ui";
import { CHART_COLORS } from "@/lib/chart-colors";
import { cn, formatINR, formatNumber } from "@/lib/utils";

const compact = (value: number) => formatINR(value, { compact: true });

type AgentMetric = "recovery" | "visits" | "ptpRate" | "open";
type BranchMetric = "recovery" | "outstanding" | "payments";

const COMPARE_COLORS = [CHART_COLORS.ink, CHART_COLORS.limeDeep, CHART_COLORS.coral];

export function AgentsPanel() {
  const board = useBoard();
  const [localQuery, setLocalQuery] = useState("");
  const query = (board.agentQuery || localQuery).toLowerCase();

  const rows = useMemo(
    () =>
      board.data.agentStats
        .filter((agent) => agent.name.toLowerCase().includes(query))
        .sort((a, b) => ((b[board.agentMetric] ?? -1) as number) - ((a[board.agentMetric] ?? -1) as number))
        .slice(0, 8),
    [board.data.agentStats, board.agentMetric, query]
  );

  const metricValue = (agent: (typeof rows)[number]) => {
    if (board.agentMetric === "ptpRate") return agent.ptpRate;
    return agent[board.agentMetric];
  };
  const max = Math.max(1, ...rows.map((agent) => metricValue(agent) ?? 0));
  const compared = board.data.agentStats.filter((agent) => board.compareAgents.includes(agent.id));

  return (
    <Panel
      id="agents"
      className="xl:col-span-6"
      eyebrow="Field performance"
      title="Agent leaderboard"
      description="Ranked on the metric you choose. Select up to three to compare."
      action={
        <Segmented<AgentMetric>
          label="Agent metric"
          value={board.agentMetric}
          options={[
            { value: "recovery", label: "₹" },
            { value: "visits", label: "Visits" },
            { value: "ptpRate", label: "PTP" },
            { value: "open", label: "Open" },
          ]}
          onChange={board.setAgentMetric}
        />
      }
      footnote={`${board.data.agentStats.length} agents in scope · comparison shows the same metric across up to three people.`}
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted" />
        <input
          value={board.agentQuery || localQuery}
          onChange={(event) => {
            setLocalQuery(event.target.value);
            board.setAgentQuery(event.target.value);
          }}
          placeholder="Find an agent…"
          className="h-7 w-full rounded-full border border-ink/12 bg-white pl-7 pr-2 text-[10.5px] outline-none focus:border-ink"
          aria-label="Search agents"
        />
      </div>

      {compared.length > 0 ? (
        <div className="mt-2 rounded-lg border border-ink/10 bg-mist/60 p-2">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">
              comparing {compared.length} · {board.agentMetric === "ptpRate" ? "PTP kept" : board.agentMetric}
            </p>
            <button
              type="button"
              onClick={() => board.setCompareAgents([])}
              className="font-mono text-[7.5px] uppercase tracking-[0.05em] text-muted hover:text-ink"
            >
              clear
            </button>
          </div>
          <div className="mt-1.5 space-y-1">
            {compared.map((agent, index) => (
              <div key={agent.id} className="flex items-center gap-2">
                <span className="w-[74px] shrink-0 truncate text-[9.5px]">{agent.name}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink/[0.06]">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${Math.max(3, ((metricValue(agent) ?? 0) / Math.max(1, ...compared.map((entry) => metricValue(entry) ?? 0))) * 100)}%`,
                      background: COMPARE_COLORS[index % COMPARE_COLORS.length],
                    }}
                  />
                </div>
                <span className="num w-[58px] shrink-0 text-right font-mono text-[9px] tabular-nums">
                  {board.agentMetric === "recovery"
                    ? compact(agent.recovery)
                    : board.agentMetric === "ptpRate"
                      ? agent.ptpRate == null
                        ? "—"
                        : `${agent.ptpRate}%`
                      : formatNumber(agent[board.agentMetric])}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <ul className="mt-1.5 flex-1 divide-y divide-ink/8">
        {rows.map((agent, index) => {
          const value = metricValue(agent);
          const active = board.compareAgents.includes(agent.id);
          return (
            <li key={agent.id} className={cn("flex items-center gap-2", board.density === "compact" ? "py-1" : "py-1.5")}>
              <span className="w-3 shrink-0 font-mono text-[8.5px] tabular-nums text-muted">{index + 1}</span>
              <Avatar name={agent.name} size={24} status={agent.status === "ACTIVE" ? "online" : "idle"} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[10.5px] font-medium leading-tight">{agent.name}</p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-ink/[0.06]">
                    <div
                      className="h-full rounded-full bg-ink/70 transition-[width] duration-500"
                      style={{ width: `${Math.max(2, ((value ?? 0) / max) * 100)}%` }}
                    />
                  </div>
                  <span className="num shrink-0 font-mono text-[9px] tabular-nums text-ink/75">
                    {board.agentMetric === "recovery"
                      ? compact(agent.recovery)
                      : board.agentMetric === "ptpRate"
                        ? agent.ptpRate == null
                          ? "—"
                          : `${agent.ptpRate}%`
                        : formatNumber(agent[board.agentMetric])}
                  </span>
                </div>
              </div>
              <span className="hidden shrink-0 font-mono text-[8px] uppercase tracking-[0.04em] text-muted sm:block">
                {agent.open} open · {agent.visits} visits
              </span>
              <button
                type="button"
                onClick={() => board.toggleCompareAgent(agent.id)}
                aria-pressed={active}
                aria-label={active ? `Remove ${agent.name} from comparison` : `Compare ${agent.name}`}
                className={cn(
                  "grid h-4 w-4 shrink-0 place-items-center rounded-full border transition-colors",
                  active ? "border-ink bg-ink text-lime" : "border-ink/20 text-muted hover:border-ink"
                )}
              >
                {active ? <Check className="h-2.5 w-2.5" /> : <Plus className="h-2.5 w-2.5" />}
              </button>
            </li>
          );
        })}
        {rows.length === 0 ? (
          <li className="flex items-center justify-center gap-1.5 py-8 text-[10px] text-muted">
            <Users className="h-4 w-4 opacity-40" /> No agent matches "{board.agentQuery || localQuery}".
          </li>
        ) : null}
      </ul>
    </Panel>
  );
}

export function BranchesPanel() {
  const board = useBoard();
  const [localQuery, setLocalQuery] = useState("");
  const query = (board.branchQuery || localQuery).toLowerCase();

  const rows = useMemo(
    () =>
      board.data.branchStats
        .filter((branch) => `${branch.name} ${branch.region}`.toLowerCase().includes(query))
        .sort((a, b) => (b[board.branchMetric] ?? 0) - (a[board.branchMetric] ?? 0)),
    [board.data.branchStats, board.branchMetric, query]
  );

  const max = Math.max(1, ...rows.map((branch) => branch[board.branchMetric]));
  const compared = board.data.branchStats.filter((branch) => board.branchCompare.includes(branch.id));
  const totalRecovery = rows.reduce((sum, branch) => sum + branch.recovery, 0);

  return (
    <Panel
      id="branches"
      className="xl:col-span-6"
      eyebrow="Network"
      title="Branch comparison"
      description="Recovery, book and payment volume by branch."
      action={
        <Segmented<BranchMetric>
          label="Branch metric"
          value={board.branchMetric}
          options={[
            { value: "recovery", label: "₹" },
            { value: "outstanding", label: "Book" },
            { value: "payments", label: "Pmts" },
          ]}
          onChange={board.setBranchMetric}
        />
      }
      footnote={`${rows.length} branches · ${compact(totalRecovery)} verified in the current payments window`}
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted" />
        <input
          value={board.branchQuery || localQuery}
          onChange={(event) => {
            setLocalQuery(event.target.value);
            board.setBranchQuery(event.target.value);
          }}
          placeholder="Find a branch or region…"
          className="h-7 w-full rounded-full border border-ink/12 bg-white pl-7 pr-2 text-[10.5px] outline-none focus:border-ink"
          aria-label="Search branches"
        />
      </div>

      {compared.length > 0 ? (
        <div className="mt-2 grid gap-1 rounded-lg border border-ink/10 bg-mist/60 p-2">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">pinned branches</p>
            <button
              type="button"
              onClick={() => board.setBranchCompare([])}
              className="font-mono text-[7.5px] uppercase text-muted hover:text-ink"
            >
              clear
            </button>
          </div>
          <div className="flex gap-1.5">
            {compared.map((branch, index) => (
              <div key={branch.id} className="min-w-0 flex-1 rounded-md bg-white px-1.5 py-1">
                <p className="truncate font-mono text-[8px] uppercase tracking-[0.03em]" style={{ color: COMPARE_COLORS[index % 3] }}>
                  {branch.name}
                </p>
                <p className="num text-[11px] font-semibold tabular-nums">
                  {board.branchMetric === "recovery"
                    ? compact(branch.recovery)
                    : board.branchMetric === "outstanding"
                      ? compact(branch.outstanding)
                      : formatNumber(branch.payments)}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <ul className="mt-1.5 flex-1 divide-y divide-ink/8">
        {rows.slice(0, 8).map((branch) => {
          const active = board.branchCompare.includes(branch.id);
          const share = (branch[board.branchMetric] / max) * 100;
          return (
            <li key={branch.id} className={cn("flex items-center gap-2", board.density === "compact" ? "py-1" : "py-1.5")}>
              <button
                type="button"
                onClick={() => board.toggleCompareBranch(branch.id)}
                aria-pressed={active}
                aria-label={active ? `Unpin ${branch.name}` : `Pin ${branch.name}`}
                className={cn(
                  "grid h-4 w-4 shrink-0 place-items-center rounded-full border",
                  active ? "border-ink bg-ink text-lime" : "border-ink/20 text-muted hover:border-ink"
                )}
              >
                {active ? <Check className="h-2.5 w-2.5" /> : <Plus className="h-2.5 w-2.5" />}
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-[10.5px] font-medium">{branch.name}</p>
                  <span className="num shrink-0 font-mono text-[9px] tabular-nums">
                    {board.branchMetric === "recovery"
                      ? compact(branch.recovery)
                      : board.branchMetric === "outstanding"
                        ? compact(branch.outstanding)
                        : formatNumber(branch.payments)}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-ink/[0.06]">
                    <div className="h-full rounded-full bg-ink/60" style={{ width: `${Math.max(2, share)}%` }} />
                  </div>
                  <span className="shrink-0 font-mono text-[7.5px] uppercase tracking-[0.04em] text-muted">
                    {branch.region} · {branch.open} open
                  </span>
                </div>
              </div>
            </li>
          );
        })}
        {rows.length === 0 ? (
          <li className="py-8 text-center text-[10px] text-muted">No branch matches that search.</li>
        ) : null}
      </ul>
    </Panel>
  );
}
