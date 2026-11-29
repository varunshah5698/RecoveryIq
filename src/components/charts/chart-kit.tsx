"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";

export type ValueFormat = "inr" | "inrCompact" | "number" | "percent" | "plain";

function formatValue(value: number, format?: ValueFormat) {
  if (format === "inr") {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
  }
  if (format === "inrCompact") {
    const abs = Math.abs(value);
    if (abs >= 1_00_00_000) return `₹${(value / 1_00_00_000).toFixed(2)} Cr`;
    if (abs >= 1_00_000) return `₹${(value / 1_00_000).toFixed(2)} L`;
    if (abs >= 1_000) return `₹${(value / 1_000).toFixed(1)}K`;
    return `₹${value}`;
  }
  if (format === "number") return new Intl.NumberFormat("en-IN").format(value);
  if (format === "percent") return `${value.toFixed(1)}%`;
  return String(value);
}

export { CHART_COLORS } from "@/lib/chart-colors";
import { CHART_COLORS as COLORS, CHART_COLORS } from "@/lib/chart-colors";

const axisStyle = { fontSize: 10.5, fill: "#6B6C78" } as const;

function ChartTooltip({ active, payload, label, formatter }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-ink/20 bg-white px-3 py-2 shadow-lg">
      {label ? <p className="mb-1 text-[11px] font-semibold text-ink">{label}</p> : null}
      {payload.map((entry: any) => (
        <p key={entry.dataKey ?? entry.name} className="flex items-center gap-1.5 text-[11px] text-muted">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: entry.color ?? entry.fill }} />
          <span>{entry.name}:</span>
          <span className="font-semibold text-ink num">
            {formatter ? formatter(entry.value, entry.name) : entry.value}
          </span>
        </p>
      ))}
    </div>
  );
}

export function ChartCard({
  title,
  description,
  action,
  children,
  className,
  footnote,
  height = 240,
  ariaLabel,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  footnote?: string;
  height?: number;
  ariaLabel?: string;
}) {
  return (
    <div className={cn("flex h-full flex-col rounded-2xl border border-ink/12 bg-white", className)}>
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <h3 className="text-[14.5px] font-semibold leading-snug tracking-tight">{title}</h3>
          {description ? <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div
        style={{ minHeight: height }}
        className="flex flex-1 flex-col px-2 pb-2 pt-3"
        role="img"
        aria-label={ariaLabel ?? title}
      >
        {children}
      </div>
      {footnote ? (
        <p className="border-t border-ink/10 px-4 py-2 text-[10px] leading-relaxed text-muted">{footnote}</p>
      ) : null}
    </div>
  );
}

interface Series {
  key: string;
  label: string;
  color: string;
}

export function TrendArea({
  data,
  xKey,
  series,
  valueFormat,
}: {
  data: Record<string, string | number | null>[];
  xKey: string;
  series: Series[];
  valueFormat?: ValueFormat;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke="#EDEDF0" vertical={false} />
        <XAxis dataKey={xKey} tick={axisStyle} axisLine={false} tickLine={false} dy={6} />
        <YAxis
          tick={axisStyle}
          axisLine={false}
          tickLine={false}
          width={62}
          tickMargin={4}
          tickFormatter={(v) => formatValue(v, valueFormat)}
        />
        <Tooltip content={<ChartTooltip formatter={(v: number) => formatValue(v, valueFormat)} />} />
        {series.map((s) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={s.color}
            strokeWidth={2}
            fill={`url(#grad-${s.key})`}
            dot={false}
            activeDot={{ r: 3 }}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BarSeries({
  data,
  xKey,
  series,
  stacked,
  horizontal,
  valueFormat,
}: {
  data: Record<string, string | number | null>[];
  xKey: string;
  series: Series[];
  stacked?: boolean;
  horizontal?: boolean;
  valueFormat?: ValueFormat;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        layout={horizontal ? "vertical" : "horizontal"}
        margin={{ top: 8, right: 16, left: horizontal ? 8 : 0, bottom: 0 }}
        barCategoryGap={horizontal ? "26%" : "34%"}
      >
        <CartesianGrid stroke="#EDEDF0" vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tick={axisStyle} axisLine={false} tickLine={false} tickFormatter={(v) => formatValue(v, valueFormat)} />
            <YAxis type="category" dataKey={xKey} tick={axisStyle} axisLine={false} tickLine={false} width={96} />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} tick={axisStyle} axisLine={false} tickLine={false} dy={6} interval={0} />
            <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={62} tickMargin={4} tickFormatter={(v) => formatValue(v, valueFormat)} />
          </>
        )}
        <Tooltip cursor={{ fill: "rgba(25,26,35,0.04)" }} content={<ChartTooltip formatter={(v: number) => formatValue(v, valueFormat)} />} />
        {series.map((s, index) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            fill={s.color}
            stackId={stacked ? "stack" : undefined}
            radius={stacked && index !== series.length - 1 ? [0, 0, 0, 0] : horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]}
            maxBarSize={38}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ComposedTarget({
  data,
  xKey,
  actualKey,
  targetKey,
  valueFormat,
}: {
  data: Record<string, string | number | null>[];
  xKey: string;
  actualKey: string;
  targetKey: string;
  valueFormat?: ValueFormat;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#EDEDF0" vertical={false} />
        <XAxis dataKey={xKey} tick={axisStyle} axisLine={false} tickLine={false} dy={6} />
        <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={64} tickMargin={4} tickFormatter={(v) => formatValue(v, valueFormat)} />
        <Tooltip content={<ChartTooltip formatter={(v: number) => formatValue(v, valueFormat)} />} />
        <Bar dataKey={actualKey} name="Actual" fill={COLORS.lime} radius={[6, 6, 0, 0]} maxBarSize={30} />
        <Line type="monotone" dataKey={targetKey} name="Target" stroke={COLORS.ink} strokeWidth={2} strokeDasharray="5 4" dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({
  data,
  centerLabel,
  centerValue,
}: {
  data: { name: string; value: number; color: string }[];
  centerLabel?: string;
  centerValue?: string;
}) {
  return (
    <div className="relative h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="62%"
            outerRadius="88%"
            paddingAngle={2}
            stroke="#ffffff"
            strokeWidth={2}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      {centerValue ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="num text-[22px] font-semibold leading-none">{centerValue}</p>
          {centerLabel ? <p className="mt-1 text-[10px] uppercase tracking-wider text-muted">{centerLabel}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

export function HeatGrid({
  rows,
  columns,
  values,
  formatter,
  label,
}: {
  rows: string[];
  columns: string[];
  values: Record<string, Record<string, number>>;
  formatter?: (value: number) => string;
  label: string;
}) {
  const all = Object.values(values).flatMap((r) => Object.values(r));
  const max = Math.max(1, ...all);
  return (
    <div className="overflow-x-auto" role="img" aria-label={label}>
      <div className="min-w-[560px]">
        <div className="grid" style={{ gridTemplateColumns: `120px repeat(${columns.length}, minmax(0,1fr))` }}>
          <div />
          {columns.map((col) => (
            <div key={col} className="pb-1.5 text-center text-[10px] font-medium text-muted">
              {col}
            </div>
          ))}
          {rows.map((row) => (
            <div key={row} className="contents">
              <div className="flex items-center pr-2 text-[10.5px] font-medium text-ink">{row}</div>
              {columns.map((col) => {
                const value = values[row]?.[col] ?? 0;
                const intensity = value / max;
                return (
                  <div key={col} className="p-0.5">
                    <div
                      className="flex h-9 items-center justify-center rounded-md border border-white text-[10px] font-semibold"
                      style={{
                        background: value === 0 ? "#F5F5F5" : `rgba(217,100,74,${0.12 + intensity * 0.75})`,
                        color: intensity > 0.55 ? "#fff" : "#191A23",
                      }}
                      title={`${row} · ${col}: ${value}`}
                    >
                      {value > 0 ? (formatter ? formatter(value) : value) : "—"}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MiniBars({
  data,
  valueFormat,
}: {
  data: { label: string; value: number; color?: string }[];
  valueFormat?: ValueFormat;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-2.5">
      {data.map((item) => (
        <div key={item.label}>
          <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
            <span className="truncate text-muted">{item.label}</span>
            <span className="num font-semibold text-ink">{formatValue(item.value, valueFormat)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-mist">
            <div
              className="h-full rounded-full"
              style={{ width: `${(item.value / max) * 100}%`, background: item.color ?? COLORS.limeDeep }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export type ChartSpec =
  | {
      kind: "trend";
      data: Record<string, string | number | null>[];
      xKey: string;
      series: Series[];
      valueFormat?: ValueFormat;
    }
  | {
      kind: "bars";
      data: Record<string, string | number | null>[];
      xKey: string;
      series: Series[];
      stacked?: boolean;
      horizontal?: boolean;
      valueFormat?: ValueFormat;
    }
  | {
      kind: "composed";
      data: Record<string, string | number | null>[];
      xKey: string;
      actualKey: string;
      targetKey: string;
      valueFormat?: ValueFormat;
    }
  | {
      kind: "donut";
      data: { name: string; value: number; color: string }[];
      centerLabel?: string;
      centerValue?: string;
    };

/**
 * ChartBlock renders chart primitives inside a client component so the chart
 * elements are created on the client. Passing chart JSX across the server/client
 * boundary drops SVG style props (recharts), which renders shapes without fill.
 */
export function ChartBlock({
  title,
  description,
  action,
  className,
  footnote,
  height = 240,
  ariaLabel,
  chart,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  footnote?: string;
  height?: number;
  ariaLabel?: string;
  chart: ChartSpec;
}) {
  return (
    <ChartCard
      title={title}
      description={description}
      action={action}
      className={className}
      footnote={footnote}
      height={height}
      ariaLabel={ariaLabel}
    >
      {renderSpec(chart)}
    </ChartCard>
  );
}

export function DonutBlock({
  data,
  centerLabel,
  centerValue,
  height = 220,
  className,
}: {
  data: { name: string; value: number; color: string }[];
  centerLabel?: string;
  centerValue?: string;
  height?: number;
  className?: string;
}) {
  return (
    <div className={className} style={{ height }}>
      <DonutChart data={data} centerLabel={centerLabel} centerValue={centerValue} />
    </div>
  );
}

function renderSpec(chart: ChartSpec) {
  switch (chart.kind) {
    case "trend":
      return <TrendArea data={chart.data} xKey={chart.xKey} series={chart.series} valueFormat={chart.valueFormat} />;
    case "bars":
      return (
        <BarSeries
          data={chart.data}
          xKey={chart.xKey}
          series={chart.series}
          stacked={chart.stacked}
          horizontal={chart.horizontal}
          valueFormat={chart.valueFormat}
        />
      );
    case "composed":
      return (
        <ComposedTarget
          data={chart.data}
          xKey={chart.xKey}
          actualKey={chart.actualKey}
          targetKey={chart.targetKey}
          valueFormat={chart.valueFormat}
        />
      );
    case "donut":
      return <DonutChart data={chart.data} centerLabel={chart.centerLabel} centerValue={chart.centerValue} />;
  }
}

/* ---------------------------------------------------------------------------
 * Analytical primitives added for the command centre.
 * All are client components and take plain serialisable props.
 * ------------------------------------------------------------------------ */

export function Sparkline({
  data,
  color = CHART_COLORS.ink,
  height = 28,
  fill = true,
}: {
  data: number[];
  color?: string;
  height?: number;
  fill?: boolean;
}) {
  const width = 120;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const step = data.length > 1 ? width / (data.length - 1) : width;
  const points = data.map((value, index) => {
    const x = index * step;
    const y = height - ((value - min) / span) * (height - 3) - 1.5;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = `M ${points.join(" L ")}`;
  const area = `${line} L ${width},${height} L 0,${height} Z`;
  const id = `spark-${color.replace("#", "")}-${data.length}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="h-full w-full"
      aria-hidden
    >
      {fill ? (
        <>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#${id})`} />
        </>
      ) : null}
      <path d={line} fill="none" stroke={color} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function RadialGauge({
  value,
  max,
  label,
  caption,
  size = 148,
  thickness = 8,
  color = CHART_COLORS.ink,
  format,
}: {
  value: number;
  max: number;
  label: string;
  caption?: string;
  size?: number;
  thickness?: number;
  color?: string;
  format?: ValueFormat;
}) {
  const ratio = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const radius = (size - thickness) / 2;
  const circumference = Math.PI * radius * 1.5;
  const dash = circumference * ratio;
  const cx = size / 2;
  const cy = size / 2;

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size * 0.82} viewBox={`0 0 ${size} ${size * 0.82}`} aria-hidden>
        <g transform={`rotate(135 ${cx} ${cy})`}>
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="rgba(25,26,35,0.09)"
            strokeWidth={thickness}
            strokeDasharray={`${circumference} ${circumference * 3}`}
            strokeLinecap="round"
          />
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={thickness}
            strokeDasharray={`${dash} ${circumference * 3}`}
            strokeLinecap="round"
          />
        </g>
      </svg>
      <div className="-mt-[calc(50%)] flex flex-col items-center pb-2">
        <span className="num text-[26px] font-semibold leading-none tabular-nums">
          {format ? formatValue(value, format) : value}
        </span>
        <span className="mt-1 text-[10px] text-muted">{label}</span>
        {caption ? <span className="mt-0.5 font-mono text-[9px] text-muted/70">{caption}</span> : null}
      </div>
    </div>
  );
}

export function WaterfallChart({
  data,
  valueFormat = "inrCompact",
  height = 200,
}: {
  data: { step: string; value: number; kind: "total" | "increase" | "decrease" }[];
  valueFormat?: ValueFormat;
  height?: number;
}) {
  const bars: { start: number; end: number; kind: string; step: string; value: number }[] = [];
  let running = 0;
  for (const row of data) {
    if (row.kind === "total") {
      bars.push({ start: 0, end: row.value, kind: row.kind, step: row.step, value: row.value });
      running = row.value;
    } else {
      const start = running;
      const end = running + row.value;
      bars.push({
        start: Math.min(start, end),
        end: Math.max(start, end),
        kind: row.kind,
        step: row.step,
        value: row.value,
      });
      running = end;
    }
  }
  const max = Math.max(...bars.map((b) => b.end), 1);

  return (
    <div>
      <div className="relative flex items-end gap-3" style={{ height }}>
        {/* Baseline grid */}
        {[0, 0.5, 1].map((fraction) => (
          <div
            key={fraction}
            className="absolute inset-x-0 border-t border-dashed border-ink/10"
            style={{ bottom: `${fraction * 100}%` }}
            aria-hidden
          />
        ))}
        {bars.map((bar) => {
          const bottom = (bar.start / max) * 100;
          const top = (bar.end / max) * 100;
          const isTotal = bar.kind === "total";
          return (
            <div key={bar.step} className="relative flex h-full min-w-0 flex-1 flex-col justify-end">
              <span className="relative z-10 mb-1 text-center font-mono text-[9px] tabular-nums text-ink/70">
                {isTotal ? "" : "−"}
                {formatValue(Math.abs(bar.value), valueFormat)}
              </span>
              <div
                className={cn("relative z-0 w-full rounded-t-[2px]", isTotal ? "bg-ink" : "bg-sage")}
                style={{ height: `${Math.max(2, top - bottom)}%` }}
                title={`${bar.step}: ${formatValue(bar.value, valueFormat)}`}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-3 border-t border-ink/10 pt-1.5">
        {bars.map((bar) => (
          <div key={bar.step} className="min-w-0 flex-1 text-center">
            <p className="truncate font-mono text-[8.5px] leading-tight text-muted">{bar.step}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FunnelChart({
  data,
  valueFormat = "inrCompact",
}: {
  data: { stage: string; cases: number; value: number }[];
  valueFormat?: ValueFormat;
}) {
  const top = Math.max(data[0]?.cases ?? 1, 1);
  return (
    <div className="space-y-2.5">
      {data.map((row, index) => {
        const share = (row.cases / top) * 100;
        return (
          <div key={row.stage}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[10.5px] text-ink/70">{row.stage}</span>
              <span className="flex items-baseline gap-2">
                <span className="num font-mono text-[10px] font-semibold tabular-nums">{row.cases}</span>
                <span className="font-mono text-[9px] tabular-nums text-muted">
                  {formatValue(row.value, valueFormat)}
                </span>
              </span>
            </div>
            <div className="mt-1 h-3.5 overflow-hidden rounded-[1px] bg-ink/[0.05]">
              <div
                className="h-full rounded-[1px]"
                style={{
                  width: `${Math.max(3, share)}%`,
                  background:
                    index === 0
                      ? CHART_COLORS.ink
                      : index === data.length - 1
                        ? CHART_COLORS.limeDeep
                        : `rgba(25,26,35,${0.55 - index * 0.1})`,
                }}
              />
            </div>
            <p className="mt-0.5 font-mono text-[8.5px] text-muted">
              {Math.round(share)}% of the open book
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function MatrixHeat({
  rows,
  cols,
  cases,
  values,
  valueFormat = "inrCompact",
  label,
}: {
  rows: string[];
  cols: string[];
  cases: Record<string, Record<string, number>>;
  values: Record<string, Record<string, number>>;
  valueFormat?: ValueFormat;
  label: string;
}) {
  const all = Object.values(cases).flatMap((row) => Object.values(row));
  const max = Math.max(1, ...all);

  return (
    <div role="img" aria-label={label}>
      <div className="grid" style={{ gridTemplateColumns: `72px repeat(${cols.length}, minmax(0, 1fr))` }}>
        <div />
        {cols.map((col) => (
          <div key={col} className="pb-1.5 text-center font-mono text-[9px] uppercase tracking-[0.05em] text-muted">
            {col}
          </div>
        ))}
        {rows.map((row) => (
          <div key={row} className="contents">
            <div className="flex items-center pr-2 font-mono text-[9.5px] text-muted">{row}</div>
            {cols.map((col) => {
              const count = cases[row]?.[col] ?? 0;
              const intensity = count / max;
              return (
                <div key={col} className="p-0.5">
                  <div
                    className="flex h-11 flex-col items-center justify-center rounded-[3px] border border-white/70"
                    style={{
                      background: count === 0 ? "rgba(25,26,35,0.03)" : `rgba(25,26,35,${0.1 + intensity * 0.82})`,
                      color: intensity > 0.5 ? "#fff" : "#191a23",
                    }}
                    title={`${row} · ${col}: ${count} cases · ${formatValue(values[row]?.[col] ?? 0, valueFormat)}`}
                  >
                    <span className="num text-[11px] font-semibold leading-none tabular-nums">
                      {count > 0 ? count : "·"}
                    </span>
                    {count > 0 ? (
                      <span className="mt-0.5 text-[8px] leading-none opacity-70">
                        {formatValue(values[row]?.[col] ?? 0, valueFormat)}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ScatterRisk({
  data,
  height = 240,
}: {
  data: { risk: number; outstanding: number; dpd: number; channel: string; code: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 10, right: 14, bottom: 6, left: 0 }}>
        <CartesianGrid stroke="#EDEDF0" />
        <XAxis
          type="number"
          dataKey="risk"
          name="Risk score"
          domain={[0, 100]}
          tick={axisStyle}
          axisLine={false}
          tickLine={false}
          dy={4}
        />
        <YAxis
          type="number"
          dataKey="outstanding"
          name="Outstanding"
          tick={axisStyle}
          axisLine={false}
          tickLine={false}
          width={62}
          tickMargin={4}
          tickFormatter={(v) => formatValue(v, "inrCompact")}
        />
        <Tooltip
          cursor={{ strokeDasharray: "3 3" }}
          content={({ active, payload }: any) => {
            if (!active || !payload?.length) return null;
            const point = payload[0].payload;
            return (
              <div className="rounded-xl border border-ink/20 bg-white px-3 py-2 shadow-lg">
                <p className="text-[11px] font-semibold">{point.code}</p>
                <p className="text-[10px] text-muted">Risk {point.risk} · {point.dpd} DPD</p>
                <p className="text-[10px] font-medium">{formatValue(point.outstanding, "inrCompact")} outstanding</p>
              </div>
            );
          }}
        />
        <Scatter data={data} fill={CHART_COLORS.ink} fillOpacity={0.55}>
          {data.map((point) => (
            <Cell
              key={point.code}
              fill={point.channel === "DIGITAL" ? CHART_COLORS.limeDeep : CHART_COLORS.ink}
              fillOpacity={point.channel === "DIGITAL" ? 0.9 : 0.5}
            />
          ))}
        </Scatter>
      </ScatterChart>
    </ResponsiveContainer>
  );
}

export function StackedShare({
  data,
  height = 18,
}: {
  data: { label: string; value: number; color: string }[];
  height?: number;
}) {
  const total = data.reduce((sum, row) => sum + row.value, 0) || 1;
  return (
    <div>
      <div className="flex overflow-hidden rounded-[2px]" style={{ height }}>
        {data.map((row) => (
          <div
            key={row.label}
            style={{ width: `${(row.value / total) * 100}%`, background: row.color }}
            title={`${row.label}: ${row.value}`}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {data.map((row) => (
          <span key={row.label} className="inline-flex items-center gap-1.5 font-mono text-[9px] text-muted">
            <span className="h-1.5 w-1.5 rounded-[1px]" style={{ background: row.color }} />
            {row.label.toLowerCase()} {Math.round((row.value / total) * 100)}%
          </span>
        ))}
      </div>
    </div>
  );
}

export function BarTable({
  rows,
  valueFormat = "inrCompact",
  barColor = CHART_COLORS.ink,
}: {
  rows: { label: string; sub?: string; value: number; secondary?: string }[];
  valueFormat?: ValueFormat;
  barColor?: string;
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="space-y-1.5">
      {rows.map((row) => (
        <div key={row.label} className="group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[3px] px-1.5 py-1.5">
          <div
            className="absolute inset-y-0 left-0 rounded-[3px]"
            style={{ width: `${Math.max(2, (row.value / max) * 100)}%`, background: `${barColor}0f` }}
            aria-hidden
          />
          <div className="relative min-w-0">
            <p className="truncate text-[11px] font-medium leading-tight">{row.label}</p>
            {row.sub ? <p className="truncate font-mono text-[9px] leading-tight text-muted">{row.sub}</p> : null}
          </div>
          <span className="relative num text-[11px] font-semibold tabular-nums">
            {formatValue(row.value, valueFormat)}
            {row.secondary ? <span className="ml-1.5 text-[9px] font-normal text-muted">{row.secondary}</span> : null}
          </span>
        </div>
      ))}
    </div>
  );
}

export function HeatStrip({
  data,
  valueFormat = "inrCompact",
  height = 132,
}: {
  data: { day: string; recovery: number; payments: number }[];
  valueFormat?: ValueFormat;
  height?: number;
}) {
  const max = Math.max(...data.map((d) => d.recovery), 1);
  const peakIndex = data.reduce((best, row, i) => (row.recovery > data[best].recovery ? i : best), 0);

  return (
    <div>
      <div className="flex items-end gap-[3px]" style={{ height }}>
        {data.map((row, index) => {
          const ratio = row.recovery / max;
          const isPeak = index === peakIndex;
          return (
            <div key={row.day} className="group relative flex flex-1 items-end" style={{ height }}>
              <div
                className="w-full rounded-t-[2px] transition-colors"
                style={{
                  height: `${Math.max(3, ratio * 100)}%`,
                  background: row.recovery === 0
                    ? "rgba(25,26,35,0.06)"
                    : isPeak
                      ? CHART_COLORS.limeDeep
                      : `rgba(25,26,35,${0.18 + ratio * 0.6})`,
                }}
                title={`${row.day}: ${formatValue(row.recovery, valueFormat)} · ${row.payments} payments`}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between border-t border-ink/10 pt-1.5 font-mono text-[8.5px] text-muted">
        <span>{data[0]?.day}</span>
        <span>{data[Math.floor(data.length / 2)]?.day}</span>
        <span>{data[data.length - 1]?.day}</span>
      </div>
    </div>
  );
}
