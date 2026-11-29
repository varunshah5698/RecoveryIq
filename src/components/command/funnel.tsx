"use client";

import { useState } from "react";
import { ArrowDown, Filter } from "lucide-react";
import { useBoard } from "@/components/command/context";
import { Panel, Segmented } from "@/components/command/ui";
import { CHART_COLORS } from "@/lib/chart-colors";
import { cn, formatINR, formatNumber } from "@/lib/utils";

type FunnelMetric = "cases" | "value";

export function FunnelPanel() {
  const board = useBoard();
  const [metric, setMetric] = useState<FunnelMetric>("cases");
  const [hover, setHover] = useState<number | null>(null);
  const stages = board.data.funnel;
  const max = Math.max(1, ...stages.map((stage) => stage[metric]));
  const activeIndex = hover ?? stages.length - 1;
  const active = stages[activeIndex];

  const width = 190;
  const height = 212;
  const gap = 10;
  const bandHeight = (height - gap * (stages.length - 1)) / Math.max(1, stages.length);
  const widths = stages.map((stage) => Math.max(0.18, stage[metric] / max));

  return (
    <Panel
      id="funnel"
      className="xl:col-span-5"
      eyebrow="Conversion"
      title="Contact to cash"
      description="Each stage counts distinct open cases."
      action={
        <Segmented<FunnelMetric>
          label="Funnel metric"
          value={metric}
          options={[
            { value: "cases", label: "Cases" },
            { value: "value", label: "₹ value" },
          ]}
          onChange={setMetric}
        />
      }
      footnote="Stages overlap by case, not by event. A promised case that pays stays counted in both rows."
    >
      <div className="flex flex-1 items-center gap-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[212px] w-[150px] shrink-0"
          role="img"
          aria-label="Recovery funnel from portfolio to payment"
          onMouseLeave={() => setHover(null)}
        >
          {stages.map((stage, index) => {
            const top = index * (bandHeight + gap);
            const bottom = top + bandHeight;
            const topWidth = widths[index] * width;
            const bottomWidth = (widths[index + 1] ?? widths[index] * 0.86) * width;
            const cx = width / 2;
            const isActive = activeIndex === index;
            return (
              <g key={stage.stage} onMouseEnter={() => setHover(index)}>
                <path
                  d={`M ${cx - topWidth / 2} ${top} L ${cx + topWidth / 2} ${top} L ${cx + bottomWidth / 2} ${bottom} L ${cx - bottomWidth / 2} ${bottom} Z`}
                  fill={
                    index === 0
                      ? CHART_COLORS.ink
                      : index === stages.length - 1
                        ? CHART_COLORS.limeDeep
                        : `rgba(25,26,35,${0.62 - index * 0.14})`
                  }
                  opacity={isActive ? 1 : 0.72}
                  className="cursor-pointer transition-opacity"
                />
                <text
                  x={cx}
                  y={top + bandHeight / 2 + 3}
                  textAnchor="middle"
                  fill={index === 0 || index >= 2 ? "#fff" : "#191a23"}
                  fontSize="10"
                  fontWeight="600"
                  className="pointer-events-none"
                >
                  {metric === "cases" ? stage.cases : formatINR(stage.value, { compact: true })}
                </text>
                {index < stages.length - 1 ? (
                  <text x={cx} y={bottom + gap - 1} textAnchor="middle" fill="#8A8B96" fontSize="7" className="pointer-events-none">
                    {Math.round((stages[index + 1].cases / Math.max(1, stage.cases)) * 100)}%
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>

        <div className="min-w-0 flex-1 space-y-1">
          {stages.map((stage, index) => {
            const conversion = index === 0 ? 100 : (stage.cases / Math.max(1, stages[index - 1].cases)) * 100;
            return (
              <button
                key={stage.stage}
                type="button"
                onMouseEnter={() => setHover(index)}
                onMouseLeave={() => setHover(null)}
                className={cn(
                  "w-full rounded-lg px-1.5 py-1 text-left transition-colors",
                  activeIndex === index ? "bg-mist" : "hover:bg-mist/60"
                )}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[10px] font-medium text-ink/75">{stage.stage}</span>
                  <span className="num shrink-0 font-mono text-[9px] tabular-nums text-muted">
                    {formatNumber(stage.cases)}
                  </span>
                </span>
                <span className="mt-0.5 flex items-center gap-1 font-mono text-[8px] text-muted">
                  <Filter className="h-2 w-2" />
                  {index === 0 ? "start" : `${conversion.toFixed(0)}% step`}
                  <span className="ml-auto">{formatINR(stage.value, { compact: true })}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2 rounded-lg bg-ink px-2.5 py-2 text-white">
        <ArrowDown className="h-3 w-3 shrink-0 text-lime" />
        <p className="min-w-0 flex-1 text-[9.5px] leading-snug">
          <span className="font-semibold">{active.stage}:</span>{" "}
          {formatNumber(active.cases)} cases · {formatINR(active.value, { compact: true })}
          {activeIndex > 0 ? (
            <span className="text-white/50">
              {" "}
              · {formatNumber(stages[activeIndex - 1].cases - active.cases)} dropped from the stage above
            </span>
          ) : (
            <span className="text-white/50"> · whole open book</span>
          )}
        </p>
      </div>
    </Panel>
  );
}
