import type { ReactNode } from "react";
import { cn, formatINR } from "@/lib/utils";
import type { PaymentPoint } from "@/lib/borrower-analytics";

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
