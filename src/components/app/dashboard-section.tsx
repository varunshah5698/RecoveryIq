import { cn } from "@/lib/utils";

export function DashboardSection({
  id,
  index,
  title,
  description,
  action,
  className,
  children,
}: {
  id: string;
  index: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={cn("scroll-mt-28", className)}>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-t border-ink/12 pt-3">
        <div className="flex items-start gap-3">
          <span className="mt-[3px] font-mono text-[10px] leading-none tabular-nums text-ink/35">{index}</span>
          <div className="min-w-0">
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-ink">{title}</h2>
            {description ? <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{description}</p> : null}
          </div>
        </div>
        {action ? <div className="shrink-0 pb-0.5">{action}</div> : null}
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">{children}</div>
    </section>
  );
}

export function Metric({
  label,
  value,
  note,
  tone = "default",
}: {
  label: string;
  value: string;
  note?: string;
  tone?: "default" | "light";
}) {
  return (
    <div>
      <p
        className={cn(
          "font-mono text-[9.5px] uppercase tracking-[0.08em]",
          tone === "light" ? "text-white/40" : "text-muted"
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          "num mt-1 text-[14px] font-medium leading-none tabular-nums",
          tone === "light" ? "text-white" : "text-ink"
        )}
      >
        {value}
      </p>
      {note ? (
        <p className={cn("mt-1 text-[10px] leading-none", tone === "light" ? "text-white/35" : "text-muted/80")}>
          {note}
        </p>
      ) : null}
    </div>
  );
}

export function MiniBar({ value, tone = "ink" }: { value: number; tone?: "ink" | "lime" | "coral" }) {
  return (
    <div className="h-1 overflow-hidden rounded-full bg-ink/[0.07]">
      <div
        className={cn(
          "h-full rounded-full",
          tone === "lime" ? "bg-lime-deep" : tone === "coral" ? "bg-coral" : "bg-ink"
        )}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
