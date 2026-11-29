import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface KpiProps {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  trend?: { value: number | null; label: string; goodDirection?: "up" | "down" };
  href?: string;
  tone?: "default" | "lime" | "ink";
  note?: string;
  className?: string;
}

export function Kpi({
  label,
  value,
  sub,
  icon,
  trend,
  href,
  tone = "default",
  note,
  className,
}: KpiProps) {
  const trendGood =
    trend?.value == null ? null : (trend.goodDirection ?? "up") === "up" ? trend.value >= 0 : trend.value <= 0;

  const content = (
    <div
      className={cn(
        "group flex h-full flex-col justify-between rounded-[22px] border p-4 transition-all",
        tone === "lime"
          ? "border-ink bg-lime"
          : tone === "ink"
            ? "border-ink bg-ink text-white"
            : "border-ink/15 bg-white hover:border-ink/40",
        href && "hover:-translate-y-0.5 hover:shadow-[0_3px_0_rgba(25,26,35,0.9)]",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={cn("text-[11.5px] font-medium leading-snug", tone === "ink" ? "text-white/70" : "text-muted")}>
          {label}
        </p>
        {icon ? (
          <span
            className={cn(
              "rounded-xl p-1.5",
              tone === "lime" ? "bg-ink/10 text-ink" : tone === "ink" ? "bg-white/10 text-lime" : "bg-mist text-ink"
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div className="mt-3">
        <p className={cn("num text-[24px] font-semibold leading-none tracking-tight", tone === "ink" ? "text-white" : "text-ink")}>
          {value}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {trend ? (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold",
                trend.value == null
                  ? "bg-mist text-muted"
                  : trendGood
                    ? "bg-[#E9F5EC] text-sage"
                    : "bg-[#FBEAE4] text-coral",
                tone === "ink" && "bg-white/10 text-white/80"
              )}
            >
              {trend.value == null ? (
                <Minus className="h-3 w-3" />
              ) : trend.value >= 0 ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {trend.value == null ? "No prior data" : `${trend.value >= 0 ? "+" : ""}${trend.value.toFixed(1)}%`}
            </span>
          ) : null}
          {sub ? (
            <span className={cn("text-[10.5px]", tone === "ink" ? "text-white/60" : "text-muted")}>{sub}</span>
          ) : null}
        </div>
        {trend?.label ? (
          <p className={cn("mt-1 text-[10px]", tone === "ink" ? "text-white/50" : "text-muted/80")}>{trend.label}</p>
        ) : null}
        {note ? <p className={cn("mt-1 text-[10px]", tone === "ink" ? "text-white/50" : "text-muted/80")}>{note}</p> : null}
      </div>
    </div>
  );

  return href ? <Link href={href} className="block h-full">{content}</Link> : content;
}
