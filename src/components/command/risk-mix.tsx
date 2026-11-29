"use client";

import { useState } from "react";
import { Filter, RotateCcw } from "lucide-react";
import { useBoard } from "@/components/command/context";
import { Panel } from "@/components/command/ui";
import { CHART_COLORS } from "@/lib/chart-colors";
import { cn, formatINR, formatNumber } from "@/lib/utils";

const COLORS: Record<string, string> = {
  LOW: CHART_COLORS.sage,
  MEDIUM: CHART_COLORS.amber,
  HIGH: CHART_COLORS.coral,
  CRITICAL: CHART_COLORS.ink,
};

const LABELS: Record<string, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  CRITICAL: "Critical",
};

export function RiskMixPanel() {
  const board = useBoard();
  const rows = board.data.risk;
  const total = rows.reduce((sum, row) => sum + row.cases, 0) || 1;
  const [hover, setHover] = useState<string | null>(null);
  const activeKey = hover ?? board.risk;
  const activeRow = rows.find((row) => row.category === activeKey) ?? null;

  const size = 168;
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <Panel
      id="risk-mix"
      className="xl:col-span-4"
      eyebrow="Concentration"
      title="Risk mix"
      description="Click a band to filter the matrix, queue and brief."
      action={
        board.risk ? (
          <button
            type="button"
            onClick={() => board.setRisk(null)}
            className="inline-flex items-center gap-1 rounded-full border border-ink bg-ink px-2 py-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-lime"
          >
            <RotateCcw className="h-2.5 w-2.5" /> clear
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-muted">
            <Filter className="h-3 w-3" /> live filter
          </span>
        )
      }
      footnote="Risk categories are the model's deterministic bands. No band is inferred from payment behaviour after the score is set."
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-2 sm:flex-row sm:gap-4">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Open cases by risk category">
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(25,26,35,0.05)" strokeWidth="18" />
            <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
              {rows.map((row) => {
                const length = (row.cases / total) * circumference;
                const dash = Math.max(0, length - 3);
                const element = (
                  <circle
                    key={row.category}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={COLORS[row.category] ?? CHART_COLORS.grey}
                    strokeWidth={activeKey === row.category ? 24 : 18}
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={-offset}
                    strokeLinecap="butt"
                    className="cursor-pointer transition-[stroke-width,opacity] duration-200"
                    opacity={board.risk && board.risk !== row.category ? 0.28 : 1}
                    onMouseEnter={() => setHover(row.category)}
                    onMouseLeave={() => setHover(null)}
                    onClick={() => board.setRisk(board.risk === row.category ? null : row.category)}
                    tabIndex={0}
                    role="button"
                    aria-label={`${LABELS[row.category]} risk, ${row.cases} cases`}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        board.setRisk(board.risk === row.category ? null : row.category);
                      }
                    }}
                  />
                );
                offset += length;
                return element;
              })}
            </g>
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="num text-[26px] font-semibold leading-none tabular-nums">
              {activeRow ? formatNumber(activeRow.cases) : formatNumber(total)}
            </span>
            <span className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
              {activeRow ? LABELS[activeRow.category] : "open cases"}
            </span>
            <span className="mt-0.5 num font-mono text-[9px] tabular-nums text-ink/50">
              {activeRow ? formatINR(activeRow.outstanding, { compact: true }) : formatINR(rows.reduce((sum, row) => sum + row.outstanding, 0), { compact: true })}
            </span>
          </div>
        </div>

        <div className="w-full min-w-0 space-y-1">
          {rows.map((row) => {
            const share = (row.cases / total) * 100;
            const selected = board.risk === row.category;
            return (
              <button
                key={row.category}
                type="button"
                onClick={() => board.setRisk(selected ? null : row.category)}
                onMouseEnter={() => setHover(row.category)}
                onMouseLeave={() => setHover(null)}
                aria-pressed={selected}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors",
                  selected ? "bg-ink text-white" : "hover:bg-mist"
                )}
              >
                <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: COLORS[row.category] }} />
                <span className={cn("min-w-0 flex-1 truncate text-[10.5px]", selected ? "text-white" : "text-ink/70")}>
                  {LABELS[row.category]}
                </span>
                <span className="num shrink-0 font-mono text-[9.5px] tabular-nums">
                  {formatNumber(row.cases)}
                  <span className={cn("ml-1", selected ? "text-white/50" : "text-muted")}>{share.toFixed(0)}%</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 space-y-1.5 border-t border-ink/10 pt-2.5">
        <p className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.06em] text-muted">
          <span>Exposure by band</span>
          <span>{formatINR(rows.reduce((sum, row) => sum + row.outstanding, 0), { compact: true })}</span>
        </p>
        <div className="flex h-2 overflow-hidden rounded-[2px]">
          {rows.map((row) => (
            <div
              key={row.category}
              className="transition-opacity"
              style={{
                width: `${(row.outstanding / Math.max(1, rows.reduce((sum, entry) => sum + entry.outstanding, 0))) * 100}%`,
                background: COLORS[row.category],
                opacity: board.risk && board.risk !== row.category ? 0.3 : 1,
              }}
              title={`${LABELS[row.category]}: ${formatINR(row.outstanding, { compact: true })}`}
            />
          ))}
        </div>
      </div>
    </Panel>
  );
}
