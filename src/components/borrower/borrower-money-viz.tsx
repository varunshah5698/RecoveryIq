import { cn, formatINR } from "@/lib/utils";

// Plain server-rendered SVG/div charts: the recharts cards collapse when their
// parent has no resolved height, and these pages need to render on sparse data.

export function MoneyDonut({
  principal,
  interest,
  total,
  size = 156,
  stroke = 15,
  className,
}: {
  principal: number;
  interest: number;
  total: number;
  size?: number;
  stroke?: number;
  className?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = Math.max(1, principal + interest);
  const principalLen = (principal / safeTotal) * circumference;
  const interestLen = (interest / safeTotal) * circumference;

  return (
    <div className={cn("relative", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(25,26,35,0.07)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#191A23"
          strokeWidth={stroke}
          strokeDasharray={`${principalLen} ${circumference}`}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#9BE84A"
          strokeWidth={stroke}
          strokeDasharray={`${interestLen} ${circumference}`}
          strokeDashoffset={-principalLen}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="num text-[19px] font-semibold leading-none">{formatINR(total, { compact: true })}</p>
        <p className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.12em] text-muted">total payable</p>
      </div>
    </div>
  );
}

export function StackedMonths({
  rows,
  height = 210,
}: {
  rows: { label: string; principal: number; interest: number }[];
  height?: number;
}) {
  const max = Math.max(...rows.map((row) => row.principal + row.interest), 1);

  return (
    <div>
      <div className="flex items-end gap-[5px]" style={{ height }}>
        {rows.map((row) => {
          const total = row.principal + row.interest;
          const barHeight = Math.max(4, (total / max) * 100);
          const interestShare = total > 0 ? (row.interest / total) * 100 : 0;
          return (
            <div key={row.label} className="group flex h-full flex-1 flex-col justify-end">
              <div
                className="relative w-full overflow-hidden rounded-t-[3px] bg-ink"
                style={{ height: `${barHeight}%` }}
                title={`${row.label} · principal ${formatINR(row.principal)} · interest ${formatINR(row.interest)}`}
              >
                <div
                  className="absolute inset-x-0 top-0 bg-lime-deep"
                  style={{ height: `${interestShare}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-[5px] border-t border-line-soft pt-1.5">
        {rows.map((row) => (
          <span key={row.label} className="flex-1 text-center font-mono text-[8px] leading-none text-muted">
            {row.label}
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="inline-flex items-center gap-1.5 text-[9.5px] text-muted">
          <span className="h-2 w-2 rounded-[2px] bg-ink" /> Principal
        </span>
        <span className="inline-flex items-center gap-1.5 text-[9.5px] text-muted">
          <span className="h-2 w-2 rounded-[2px] bg-lime-deep" /> Interest
        </span>
        <span className="ml-auto font-mono text-[8.5px] uppercase tracking-[0.06em] text-muted">
          EMI stays flat, the split shifts
        </span>
      </div>
    </div>
  );
}

export function SplitDonut({
  segments,
  centerValue,
  centerLabel,
  size = 156,
  stroke = 15,
  className,
}: {
  segments: { label: string; value: number; color: string }[];
  centerValue: string;
  centerLabel: string;
  size?: number;
  stroke?: number;
  className?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  let consumed = 0;

  return (
    <div className={cn("relative", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(25,26,35,0.07)"
          strokeWidth={stroke}
        />
        {total > 0
          ? segments
              .filter((segment) => segment.value > 0)
              .map((segment) => {
                const length = (segment.value / total) * circumference;
                const offset = consumed;
                consumed += length;
                return (
                  <circle
                    key={segment.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={segment.color}
                    strokeWidth={stroke}
                    strokeDasharray={`${length} ${circumference}`}
                    strokeDashoffset={-offset}
                  />
                );
              })
          : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <p className="num text-[18px] font-semibold leading-none">{centerValue}</p>
        <p className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.12em] text-muted">{centerLabel}</p>
      </div>
    </div>
  );
}


export function BalanceCurve({
  points,
  height = 182,
}: {
  points: { label: string; value: number }[];
  height?: number;
}) {
  const width = 640;
  const padX = 8;
  const padY = 16;
  const max = Math.max(...points.map((point) => point.value), 1);
  const step = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0;
  const coords = points.map((point, index) => ({
    x: padX + index * step,
    y: padY + (1 - point.value / max) * (height - padY * 2),
  }));
  const line = coords
    .map((coord, index) => `${index === 0 ? "M" : "L"}${coord.x.toFixed(1)},${coord.y.toFixed(1)}`)
    .join(" ");
  const first = coords[0];
  const last = coords[coords.length - 1];
  const area = `${line} L${last.x.toFixed(1)},${height - padY} L${first.x.toFixed(1)},${height - padY} Z`;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        style={{ height }}
        preserveAspectRatio="none"
        aria-hidden
      >
        <defs>
          <linearGradient id="riq-balance-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B9FF66" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#B9FF66" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((fraction) => (
          <line
            key={fraction}
            x1={padX}
            x2={width - padX}
            y1={padY + (height - padY * 2) * fraction}
            y2={padY + (height - padY * 2) * fraction}
            stroke="#191A23"
            strokeOpacity="0.08"
            strokeDasharray="4 5"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={area} fill="url(#riq-balance-fill)" />
        <path
          d={line}
          fill="none"
          stroke="#191A23"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <circle cx={first.x} cy={first.y} r={4} fill="#191A23" />
        <circle cx={last.x} cy={last.y} r={4} fill="#9BE84A" stroke="#191A23" strokeWidth={2} />
      </svg>
      <div className="mt-2 flex items-end justify-between gap-2 text-[8.5px] text-muted">
        <span>
          <span className="num block text-[10px] font-semibold text-ink">{formatINR(points[0]?.value ?? 0)}</span>
          Today
        </span>
        <span className="pb-0.5">{Math.max(0, points.length - 1)} EMIs left</span>
        <span className="text-right">
          <span className="num block text-[10px] font-semibold text-ink">
            {formatINR(points[points.length - 1]?.value ?? 0)}
          </span>
          Paid off
        </span>
      </div>
    </div>
  );
}
