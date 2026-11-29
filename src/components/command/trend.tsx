"use client";

import { useMemo, useState } from "react";
import { ChartSpline, Sparkles } from "lucide-react";
import { useBoard, type Granularity } from "@/components/command/context";
import { Panel, Segmented, Switch } from "@/components/command/ui";
import { CHART_COLORS } from "@/lib/chart-colors";
import { cn, formatINR } from "@/lib/utils";

const compact = (value: number) => formatINR(value, { compact: true });

const SERIES_META = [
  { key: "total" as const, label: "Total", color: CHART_COLORS.ink },
  { key: "field" as const, label: "Field", color: CHART_COLORS.coral },
  { key: "digital" as const, label: "Digital", color: CHART_COLORS.sage },
];

export function TrendPanel() {
  const board = useBoard();
  const { data } = board;
  const [hover, setHover] = useState<number | null>(null);

  const points = useMemo(() => {
    if (board.granularity === "monthly") {
      const rows = data.monthly.map((month) => ({
        label: month.month,
        total: month.recovery,
        field: month.field,
        digital: month.digital,
        projected: false,
      }));
      if (!board.forecast || rows.length < 2) return rows;
      const recent = data.monthly.slice(-3);
      const earlier = data.monthly.slice(0, Math.max(1, data.monthly.length - 3));
      const recentAvg = recent.reduce((sum, row) => sum + row.recovery, 0) / Math.max(1, recent.length);
      const earlierAvg = earlier.reduce((sum, row) => sum + row.recovery, 0) / Math.max(1, earlier.length);
      const momentum = earlierAvg > 0 ? recentAvg / earlierAvg - 1 : 0;
      const clip = Math.max(-0.25, Math.min(0.35, momentum));
      const last = data.monthly[data.monthly.length - 1];
      const scale = 1 + clip;
      return [
        ...rows,
        {
          label: "Next",
          total: Math.round(last.recovery * scale),
          field: Math.round(last.field * scale),
          digital: Math.round(last.digital * scale),
          projected: true,
        },
      ];
    }

    const window = board.rangeDaily;
    const rolling = window.map((row, index) => {
      const slice = window.slice(Math.max(0, index - 6), index + 1);
      return Math.round(slice.reduce((sum, entry) => sum + entry.recovery, 0) / Math.max(1, slice.length));
    });
    return window.map((row, index) => ({
      label: row.day,
      total: row.recovery,
      field: 0,
      digital: 0,
      projected: false,
      rolling: rolling[index],
    }));
  }, [board.granularity, board.forecast, board.rangeDaily, data.monthly]);

  const showField = board.granularity === "monthly" && board.series.field;
  const showDigital = board.granularity === "monthly" && board.series.digital;
  const showTotal = board.granularity === "daily" || board.series.total || (!showField && !showDigital);

  const max = Math.max(
    1,
    ...points.map((point) =>
      Math.max(
        showTotal ? point.total : 0,
        showField ? point.field : 0,
        showDigital ? point.digital : 0,
        board.forecast && board.granularity === "daily" ? (point as { rolling?: number }).rolling ?? 0 : 0
      )
    ),
    board.granularity === "monthly" ? board.target : 0,
    ...(board.granularity === "monthly" ? points.map(() => board.target) : [])
  );

  const width = 780;
  const height = 244;
  const padL = 52;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const x = (index: number) =>
    padL + (index / Math.max(1, points.length - 1)) * (width - padL - padR);
  const y = (value: number) => height - padB - (value / max) * (height - padT - padB);

  const lineFor = (key: "total" | "field" | "digital" | "rolling") =>
    points
      .map((point, index) => {
        const value = key === "rolling" ? (point as { rolling?: number }).rolling ?? 0 : point[key];
        return `${index === 0 ? "M" : "L"} ${x(index).toFixed(1)} ${y(value).toFixed(1)}`;
      })
      .join(" ");

  const area = showTotal ? `${lineFor("total")} L ${x(points.length - 1)} ${height - padB} L ${padL} ${height - padB} Z` : "";
  const active = hover != null ? points[hover] : null;
  const targetY = y(board.target);
  const monthlyAverage = data.monthly.length
    ? data.monthly.reduce((sum, row) => sum + row.recovery, 0) / data.monthly.length
    : 0;
  const best = data.monthly.reduce((top, row) => (row.recovery > top.recovery ? row : top), data.monthly[0] ?? { month: "—", recovery: 0 });

  return (
    <Panel
      id="trend"
      className="xl:col-span-8"
      eyebrow="Flow analysis"
      title="Recovery trend"
      description={
        board.granularity === "monthly"
          ? "Verified payments by month, against the live target."
          : `Verified payments over the last ${board.rangeDays} days.`
      }
      action={
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Segmented<Granularity>
            label="Trend granularity"
            value={board.granularity}
            options={[
              { value: "monthly", label: "Monthly" },
              { value: "daily", label: "Daily" },
            ]}
            onChange={board.setGranularity}
          />
          <Switch
            checked={board.forecast}
            onChange={board.setForecast}
            label={board.granularity === "monthly" ? "Projection" : "7d avg"}
          />
        </div>
      }
      footnote={
        board.granularity === "monthly"
          ? "Projection extends the trailing three-month momentum; it is a run-rate, not a booked forecast."
          : "The rolling line is the seven-day mean of verified payments inside the selected window."
      }
    >
      {board.granularity === "monthly" ? (
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {SERIES_META.map((series) => {
            const activeSeries = series.key === "total" ? showTotal : series.key === "field" ? showField : showDigital;
            return (
              <button
                key={series.key}
                type="button"
                aria-pressed={activeSeries}
                onClick={() =>
                  board.setSeries({
                    ...board.series,
                    [series.key]: !board.series[series.key],
                  })
                }
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[9px] transition-colors",
                  activeSeries ? "border-ink/20 bg-white text-ink" : "border-ink/10 bg-mist/60 text-muted line-through"
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: series.color }} />
                {series.label}
              </button>
            );
          })}
          <span className="ml-auto flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.05em] text-muted">
            <span className="h-px w-3 border-t border-dashed border-ink/50" /> target {compact(board.target)}
          </span>
        </div>
      ) : (
        <div className="mb-2 flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.05em] text-muted">
          <ChartSpline className="h-3 w-3" />
          {board.rangeDaily.length} day window
          <span className="ml-auto flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-ink" /> daily
            {board.forecast ? (
              <>
                <span className="ml-2 h-1.5 w-1.5 rounded-full bg-lime-deep" /> 7-day mean
              </>
            ) : null}
          </span>
        </div>
      )}

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full"
          role="img"
          aria-label={`Recovery trend, ${board.granularity} view`}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
            const plotStart = padL / width;
            const plotEnd = (width - padR) / width;
            const within = (ratio - plotStart) / Math.max(0.0001, plotEnd - plotStart);
            setHover(Math.round(Math.min(1, Math.max(0, within)) * (points.length - 1)));
          }}
        >
          <defs>
            <linearGradient id="trend-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART_COLORS.ink} stopOpacity="0.16" />
              <stop offset="100%" stopColor={CHART_COLORS.ink} stopOpacity="0" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
            const value = max * fraction;
            return (
              <g key={fraction}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={y(value)}
                  y2={y(value)}
                  stroke="#EDEDF0"
                  strokeDasharray={fraction === 0 ? undefined : "3 5"}
                />
                <text x={padL - 8} y={y(value) + 3} textAnchor="end" className="fill-[#8A8B96] font-mono" fontSize="8.5">
                  {compact(value)}
                </text>
              </g>
            );
          })}

          {board.granularity === "monthly" ? (
            <g>
              <line
                x1={padL}
                x2={width - padR}
                y1={targetY}
                y2={targetY}
                stroke={CHART_COLORS.ink}
                strokeWidth="1.4"
                strokeDasharray="6 5"
                opacity="0.55"
              />
              <text x={width - padR} y={targetY - 5} textAnchor="end" className="fill-[#191A23] font-mono" fontSize="8" opacity="0.55">
                TARGET
              </text>
            </g>
          ) : null}

          {showTotal ? <path d={area} fill="url(#trend-area)" /> : null}

          {showField ? (
            <path d={lineFor("field")} fill="none" stroke={CHART_COLORS.coral} strokeWidth="1.7" strokeLinejoin="round" />
          ) : null}
          {showDigital ? (
            <path d={lineFor("digital")} fill="none" stroke={CHART_COLORS.sage} strokeWidth="1.7" strokeLinejoin="round" />
          ) : null}
          {showTotal ? (
            <path
              d={lineFor("total")}
              fill="none"
              stroke={CHART_COLORS.ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : null}
          {board.granularity === "daily" && board.forecast ? (
            <path
              d={lineFor("rolling")}
              fill="none"
              stroke={CHART_COLORS.limeDeep}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeDasharray="5 4"
            />
          ) : null}

          {points.map((point, index) => (
            <g key={`${point.label}-${index}`}>
              {index % Math.ceil(points.length / 8) === 0 || index === points.length - 1 ? (
                <text x={x(index)} y={height - 8} textAnchor="middle" className="fill-[#8A8B96] font-mono" fontSize="8">
                  {point.label}
                </text>
              ) : null}
              {point.projected ? (
                <circle cx={x(index)} cy={y(point.total)} r="3.2" fill="#fff" stroke={CHART_COLORS.ink} strokeDasharray="2 2" />
              ) : null}
            </g>
          ))}

          {hover != null ? (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={padT} y2={height - padB} stroke="rgba(25,26,35,0.22)" strokeWidth="1" />
              {showTotal ? <circle cx={x(hover)} cy={y(points[hover].total)} r="4" fill="#fff" stroke={CHART_COLORS.ink} strokeWidth="2" /> : null}
              {showField ? <circle cx={x(hover)} cy={y(points[hover].field)} r="3.4" fill="#fff" stroke={CHART_COLORS.coral} strokeWidth="2" /> : null}
              {showDigital ? <circle cx={x(hover)} cy={y(points[hover].digital)} r="3.4" fill="#fff" stroke={CHART_COLORS.sage} strokeWidth="2" /> : null}
            </g>
          ) : null}
        </svg>

        {active ? (
          <div
            className="pointer-events-none absolute top-1 z-10 w-[152px] -translate-x-1/2 rounded-xl border border-ink/15 bg-white/95 px-2.5 py-2 shadow-lg backdrop-blur"
            style={{ left: `${Math.min(84, Math.max(16, (x(hover ?? 0) / width) * 100))}%` }}
          >
            <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">{active.label}</p>
            {showTotal ? (
              <p className="mt-1 flex items-center justify-between text-[10px]">
                <span className="text-ink/60">Total</span>
                <span className="num font-semibold tabular-nums">{compact(active.total)}</span>
              </p>
            ) : null}
            {showField ? (
              <p className="flex items-center justify-between text-[10px]">
                <span className="text-ink/60">Field</span>
                <span className="num font-semibold tabular-nums">{compact(active.field)}</span>
              </p>
            ) : null}
            {showDigital ? (
              <p className="flex items-center justify-between text-[10px]">
                <span className="text-ink/60">Digital</span>
                <span className="num font-semibold tabular-nums">{compact(active.digital)}</span>
              </p>
            ) : null}
            {active.projected ? (
              <p className="mt-1 flex items-center gap-1 font-mono text-[8px] uppercase text-coral">
                <Sparkles className="h-2.5 w-2.5" /> projected
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2 border-t border-ink/10 pt-2">
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">Best month</p>
          <p className="num text-[11.5px] font-medium tabular-nums">
            {compact(best.recovery)} <span className="text-[9px] font-normal text-muted">{best.month}</span>
          </p>
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">6-month mean</p>
          <p className="num text-[11.5px] font-medium tabular-nums">{compact(monthlyAverage)}</p>
        </div>
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">Last vs target</p>
          <p className={cn("num text-[11.5px] font-medium tabular-nums", (data.monthly.at(-1)?.recovery ?? 0) >= board.target ? "text-sage" : "text-coral")}>
            {data.monthly.at(-1) ? `${Math.round((data.monthly.at(-1)!.recovery / Math.max(1, board.target)) * 100)}%` : "—"}
          </p>
        </div>
      </div>
    </Panel>
  );
}
