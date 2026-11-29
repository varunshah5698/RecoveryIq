import type { ReactNode } from "react";
import { cn, formatINR } from "@/lib/utils";
import type {
  PaymentPoint,
  RequestLoadRow,
  RequestSanctionRow,
  RequestStatusSlice,
  RequestTimelinePoint,
} from "@/lib/borrower-analytics";

export function PaymentBars({
  points,
  height = 168,
  showLabels = true,
}: {
  points: PaymentPoint[];
  height?: number;
  showLabels?: boolean;
}) {
  const max = Math.max(...points.map((point) => point.value), 1);

  return (
    <div>
      <div className="relative" style={{ height }}>
        <div className="absolute inset-0 flex flex-col justify-between" aria-hidden>
          {[0, 1, 2, 3].map((line) => (
            <span key={line} className="border-t border-dashed border-ink/[0.07]" />
          ))}
        </div>
        <div className="relative flex h-full items-end gap-2 sm:gap-3">
          {points.map((point) => (
            <div
              key={point.key}
              className="group flex h-full flex-1 flex-col items-center justify-end"
              title={`${point.label}: ${formatINR(point.value)}`}
            >
              <span className="mb-1 hidden text-[8.5px] font-semibold text-muted group-hover:block">
                {formatINR(point.value, { compact: point.value >= 100000 })}
              </span>
              <div
                className={cn(
                  "w-full rounded-t-[6px] transition-colors",
                  point.value === 0
                    ? "bg-ink/[0.08]"
                    : point.highlight
                      ? "bg-lime-deep"
                      : "bg-ink group-hover:bg-ink-soft"
                )}
                style={{ height: `${Math.max(2, (point.value / max) * 100)}%` }}
                role="img"
                aria-label={`${point.label}: ${formatINR(point.value)}`}
              />
            </div>
          ))}
        </div>
      </div>
      {showLabels ? (
        <div className="mt-2 flex gap-2 sm:gap-3">
          {points.map((point) => (
            <span
              key={point.key}
              className={cn(
                "flex-1 text-center text-[8.5px]",
                point.highlight ? "font-semibold text-ink" : "text-muted"
              )}
            >
              {point.label}
            </span>
          ))}
        </div>
      ) : null}
      <span className="sr-only">
        {points.map((point) => `${point.label}: ${formatINR(point.value)}`).join(". ")}
      </span>
    </div>
  );
}

export function SegmentedBar({
  segments,
  formatValue = true,
  className,
}: {
  segments: { key: string; label: string; value: number; share?: number; className: string }[];
  formatValue?: boolean;
  className?: string;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0) || 1;

  return (
    <div className={className}>
      <div
        className="flex h-3 overflow-hidden rounded-full bg-ink/[0.07]"
        role="img"
        aria-label={segments
          .map((segment) => `${segment.label}: ${formatINR(segment.value)}`)
          .join(", ")}
      >
        {segments.map((segment) =>
          segment.value > 0 ? (
            <span
              key={segment.key}
              className={segment.className}
              style={{ width: `${(segment.value / total) * 100}%` }}
            />
          ) : null
        )}
      </div>
      <div className="mt-3 space-y-2">
        {segments.map((segment) => (
          <div key={segment.key} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2 text-[10px] text-muted">
              <span className={cn("h-2 w-2 shrink-0 rounded-full", segment.className)} />
              <span className="truncate">{segment.label}</span>
            </span>
            <span className="num shrink-0 text-[10.5px] font-semibold">
              {formatValue ? formatINR(segment.value) : segment.value}
              {segment.share !== undefined ? (
                <span className="ml-1 font-normal text-muted">{segment.share}%</span>
              ) : null}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StatStrip({
  items,
}: {
  items: { label: string; value: string; note?: string; icon?: ReactNode }[];
}) {
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-ink/10 bg-white sm:grid-cols-4">
      {items.map((item, index) => (
        <div
          key={item.label}
          className={cn(
            "p-4",
            index % 2 === 1 && "border-l border-ink/10",
            index >= 2 && "border-t border-ink/10 sm:border-t-0",
            index > 0 && "sm:border-l sm:border-ink/10"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[8.5px] font-semibold uppercase tracking-[0.1em] text-muted">{item.label}</p>
            {item.icon ? <span className="text-ink/25">{item.icon}</span> : null}
          </div>
          <p className="num mt-2 text-[19px] font-semibold leading-none">{item.value}</p>
          {item.note ? <p className="mt-1 text-[9px] text-muted">{item.note}</p> : null}
        </div>
      ))}
    </div>
  );
}

export function RingGauge({
  value,
  label,
  sublabel,
  size = 168,
  stroke = 12,
  tone = "light",
  className,
}: {
  value: number;
  label?: string;
  sublabel?: string;
  size?: number;
  stroke?: number;
  tone?: "light" | "dark";
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value || 0)));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const arc = (clamped / 100) * circumference;
  const onDark = tone === "dark";

  return (
    <div className={cn("relative", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={onDark ? "rgba(255,255,255,0.12)" : "rgba(25,26,35,0.08)"}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={onDark ? "#B9FF66" : "#9BE84A"}
          strokeWidth={stroke}
          strokeDasharray={`${arc} ${circumference}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className={cn(
            "num text-[25px] font-semibold leading-none tracking-[-0.03em]",
            onDark ? "text-white" : "text-ink"
          )}
        >
          {clamped}%
        </span>
        {label ? (
          <span
            className={cn(
              "mt-1.5 text-[8.5px] font-semibold uppercase tracking-[0.1em]",
              onDark ? "text-white/45" : "text-muted"
            )}
          >
            {label}
          </span>
        ) : null}
        {sublabel ? (
          <span className={cn("mt-0.5 text-[8.5px]", onDark ? "text-white/30" : "text-muted")}>
            {sublabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function StatusDonut({
  slices,
  total,
  centerLabel = "requests",
  size = 168,
  stroke = 16,
}: {
  slices: (RequestStatusSlice & { label: string })[];
  total: number;
  centerLabel?: string;
  size?: number;
  stroke?: number;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const visible = slices.filter((slice) => slice.count > 0);
  const safeTotal = Math.max(1, total);
  const multi = visible.length > 1;
  let consumed = 0;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(25,26,35,0.07)"
          strokeWidth={stroke}
        />
        {visible.map((slice) => {
          const full = (slice.count / safeTotal) * circumference;
          const length = Math.max(2, full - (multi ? 4 : 0));
          const offset = consumed;
          consumed += full;
          return (
            <circle
              key={slice.key}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth={stroke}
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
              strokeLinecap={multi ? "butt" : "round"}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <p className="num text-[26px] font-semibold leading-none tracking-[-0.03em]">{total}</p>
        <p className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.12em] text-muted">{centerLabel}</p>
      </div>
    </div>
  );
}

export function SanctionBars({ rows }: { rows: RequestSanctionRow[] }) {
  if (!rows.length) {
    return <p className="py-6 text-center text-[10.5px] text-muted">No request data yet.</p>;
  }

  return (
    <div className="space-y-3.5">
      {rows.map((row) => (
        <div key={row.key}>
          <div className="flex items-baseline justify-between gap-2">
            <p className="min-w-0 truncate text-[11px] font-medium">{row.label}</p>
            <p className="num shrink-0 text-[10.5px] font-semibold">
              {row.rate}%
              <span className="ml-1 font-normal text-muted">sanctioned</span>
            </p>
          </div>
          <div className="mt-1.5 space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-11 shrink-0 font-mono text-[7.5px] uppercase tracking-[0.1em] text-muted">Asked</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.07]">
                <div className="h-full w-full rounded-full bg-ink/25" />
              </div>
              <span className="num w-[68px] shrink-0 text-right text-[9.5px] text-muted">
                {formatINR(row.requested, { compact: true })}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-11 shrink-0 font-mono text-[7.5px] uppercase tracking-[0.1em] text-muted">Sanct.</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.07]">
                <div
                  className="h-full rounded-full bg-lime-deep"
                  style={{ width: `${Math.max(1.5, row.rate)}%` }}
                />
              </div>
              <span className="num w-[68px] shrink-0 text-right text-[9.5px] font-semibold">
                {formatINR(row.sanctioned, { compact: true })}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function LoadBars({ rows }: { rows: RequestLoadRow[] }) {
  if (!rows.length) {
    return (
      <p className="py-6 text-center text-[10.5px] leading-relaxed text-muted">
        Add monthly income to a request to see how much of it the EMI takes.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {rows.map((row) => {
        const band =
          row.ratio <= 30
            ? { bar: "bg-sage", label: "Comfortable" }
            : row.ratio <= 40
              ? { bar: "bg-sky", label: "Healthy" }
              : row.ratio <= 50
                ? { bar: "bg-amber", label: "Stretch" }
                : { bar: "bg-coral", label: "Heavy" };
        return (
          <div key={row.key}>
            <div className="flex items-baseline justify-between gap-2">
              <p className="min-w-0 truncate text-[11px] font-medium">{row.label}</p>
              <p className="num shrink-0 text-[10.5px] font-semibold">
                {row.ratio}%
                <span className="ml-1 font-normal text-muted">of income</span>
              </p>
            </div>
            <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-ink/[0.07]">
              <div
                className={cn("h-full rounded-full", band.bar)}
                style={{ width: `${Math.min(100, Math.max(2, row.ratio))}%` }}
              />
              <span
                className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-ink/35"
                style={{ left: "40%" }}
                aria-hidden
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[9px] text-muted">
              <span className="num">
                EMI {formatINR(row.emi, { compact: true })} of {formatINR(row.income, { compact: true })}
              </span>
              <span className="font-semibold text-ink/60">{band.label}</span>
            </div>
          </div>
        );
      })}
      <p className="flex items-center gap-1.5 border-t border-line-soft pt-2 text-[9px] text-muted">
        <span className="h-3 w-px bg-ink/35" aria-hidden /> Marker at 40% — the usual comfort line for EMIs.
      </p>
    </div>
  );
}

export function RequestTimeline({
  points,
  height = 168,
}: {
  points: RequestTimelinePoint[];
  height?: number;
}) {
  const max = Math.max(...points.map((point) => Math.max(point.requested, point.sanctioned)), 1);
  const hasLine = points.some((point) => point.sanctioned > 0);
  const line = points
    .map((point, index) => {
      const x = ((index + 0.5) / points.length) * 100;
      const y = 100 - (point.sanctioned / max) * 100;
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <div>
      <div className="relative" style={{ height }}>
        <div className="absolute inset-0 flex flex-col justify-between" aria-hidden>
          {[0, 1, 2, 3].map((line) => (
            <span key={line} className="border-t border-dashed border-ink/[0.07]" />
          ))}
        </div>

        <div className="relative grid h-full grid-cols-6">
          {points.map((point) => (
            <div key={point.key} className="flex h-full items-end justify-center px-[6px]">
              <div
                className="relative w-full overflow-hidden rounded-t-[4px] bg-ink/85"
                style={{ height: `${Math.max(2, (point.requested / max) * 100)}%` }}
                title={`${point.label}: requested ${formatINR(point.requested)}`}
              >
                <div
                  className="absolute inset-x-0 bottom-0 bg-lime-deep"
                  style={{ height: `${point.requested ? (point.sanctioned / point.requested) * 100 : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {hasLine ? (
          <>
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden
            >
              <path
                d={line}
                fill="none"
                stroke="#9BE84A"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {points.map((point, index) => (
              <span
                key={`dot-${point.key}`}
                className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-white bg-lime-deep"
                style={{
                  left: `${((index + 0.5) / points.length) * 100}%`,
                  bottom: `${(point.sanctioned / max) * 100}%`,
                }}
                aria-hidden
              />
            ))}
          </>
        ) : null}
      </div>

      <div className="mt-2 grid grid-cols-6">
        {points.map((point) => (
          <span key={point.key} className="px-[6px] text-center font-mono text-[8px] leading-none text-muted">
            {point.label}
          </span>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="inline-flex items-center gap-1.5 text-[9.5px] text-muted">
          <span className="h-2 w-2 rounded-[2px] bg-ink/85" /> Requested
        </span>
        <span className="inline-flex items-center gap-1.5 text-[9.5px] text-muted">
          <span className="h-2 w-2 rounded-[2px] bg-lime-deep" /> Sanctioned
        </span>
        <span className="ml-auto font-mono text-[8.5px] uppercase tracking-[0.06em] text-muted">Last 6 months</span>
      </div>
    </div>
  );
}
