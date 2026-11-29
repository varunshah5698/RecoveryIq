"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Link2, Minus, type LucideIcon } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ panel */

export function Panel({
  id,
  eyebrow,
  title,
  description,
  action,
  footnote,
  className,
  dark,
  children,
}: {
  id: string;
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  footnote?: React.ReactNode;
  className?: string;
  dark?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={cn(
        "relative flex h-full scroll-mt-[118px] flex-col overflow-hidden rounded-[20px] border",
        dark ? "border-ink bg-ink text-white" : "border-ink/10 bg-white",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div className="min-w-0">
          {eyebrow ? (
            <p
              className={cn(
                "mb-1 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em]",
                dark ? "text-white/40" : "text-muted"
              )}
            >
              <span className={cn("h-1 w-1 rounded-full", dark ? "bg-lime" : "bg-lime-deep")} aria-hidden />
              {eyebrow}
            </p>
          ) : null}
          <h2 className="text-[15px] font-semibold leading-snug tracking-tight">{title}</h2>
          {description ? (
            <p className={cn("mt-1 text-[11px] leading-relaxed", dark ? "text-white/45" : "text-muted")}>
              {description}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {action}
          <AnchorButton id={id} dark={dark} />
        </div>
      </div>
      <div className="flex flex-1 flex-col px-4 pb-4 pt-3">{children}</div>
      {footnote ? (
        <p
          className={cn(
            "border-t px-4 py-2 text-[9.5px] leading-relaxed",
            dark ? "border-white/10 text-white/35" : "border-ink/10 text-muted"
          )}
        >
          {footnote}
        </p>
      ) : null}
    </section>
  );
}

export function AnchorButton({ id, dark }: { id: string; dark?: boolean }) {
  const toast = useToast();
  return (
    <button
      type="button"
      onClick={async () => {
        const url = `${window.location.origin}${window.location.pathname}#${id}`;
        history.replaceState(null, "", `#${id}`);
        try {
          await navigator.clipboard.writeText(url);
          toast.success("Panel link copied", `#${id}`);
        } catch {
          toast.info("Section anchored", `#${id}`);
        }
      }}
      className={cn(
        "rounded-full border p-1.5 transition-colors",
        dark
          ? "border-white/15 text-white/50 hover:border-white/30 hover:text-white"
          : "border-ink/10 text-muted hover:border-ink/30 hover:text-ink"
      )}
      aria-label={`Copy link to ${id}`}
      title="Copy link to this panel"
    >
      <Link2 className="h-3 w-3" />
    </button>
  );
}

/* ------------------------------------------------------------------- chips */

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  dark,
  className,
}: {
  value: T;
  options: { value: T; label: string; icon?: LucideIcon }[];
  onChange: (value: T) => void;
  label: string;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full border p-0.5",
        dark ? "border-white/15 bg-white/5" : "border-ink/10 bg-mist/70",
        className
      )}
    >
      {options.map((option) => {
        const Icon = option.icon;
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.04em] transition-colors",
              active
                ? dark
                  ? "bg-lime text-ink"
                  : "bg-ink text-white"
                : dark
                  ? "text-white/55 hover:text-white"
                  : "text-muted hover:text-ink"
            )}
          >
            {Icon ? <Icon className="h-3 w-3" /> : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
  count,
  tone,
  className,
}: {
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  count?: number;
  tone?: "lime" | "coral" | "sage" | "amber";
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9.5px] transition-colors",
        active
          ? "border-ink bg-ink text-white"
          : "border-ink/12 bg-white text-ink/65 hover:border-ink/35 hover:text-ink",
        className
      )}
    >
      {tone ? (
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            tone === "lime" && "bg-lime-deep",
            tone === "coral" && "bg-coral",
            tone === "sage" && "bg-sage",
            tone === "amber" && "bg-amber"
          )}
          aria-hidden
        />
      ) : null}
      {children}
      {count != null ? <span className="tabular-nums opacity-60">{count}</span> : null}
    </button>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  dark,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  dark?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.04em]",
        dark ? "text-white/60" : "text-muted"
      )}
    >
      <span
        className={cn(
          "relative h-4 w-7 rounded-full border transition-colors",
          checked
            ? dark
              ? "border-lime bg-lime"
              : "border-ink bg-ink"
            : dark
              ? "border-white/25 bg-white/10"
              : "border-ink/20 bg-mist-deep"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-2.5 w-2.5 rounded-full transition-transform",
            checked ? (dark ? "translate-x-3.5 bg-ink" : "translate-x-3.5 bg-lime") : "translate-x-0.5 bg-white",
            !checked && (dark ? "bg-white/60" : "bg-ink/40")
          )}
        />
      </span>
      {label}
    </button>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
  tone,
  dark,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: string;
  tone?: "lime" | "ink" | "coral";
  dark?: boolean;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2">
        <span className={cn("text-[10.5px] font-medium", dark ? "text-white/60" : "text-ink/70")}>{label}</span>
        <span
          className={cn(
            "num rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
            dark ? "bg-white/10 text-white" : "bg-mist text-ink"
          )}
        >
          {format ? format(value) : value}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className={cn(
          "mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full outline-none",
          dark
            ? "[&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-ink [&::-webkit-slider-thumb]:bg-lime [&::-webkit-slider-thumb]:shadow-[0_1px_6px_rgba(0,0,0,0.45)]"
            : "[&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-ink [&::-webkit-slider-thumb]:shadow-[0_1px_4px_rgba(25,26,35,0.35)]"
        )}
        style={{
          background: `linear-gradient(to right, ${
            tone === "lime" || dark ? "#B9FF66" : tone === "coral" ? "#D9644A" : "#191A23"
          } ${pct}%, ${dark ? "rgba(255,255,255,0.12)" : "rgba(25,26,35,0.1)"} ${pct}%)`,
        }}
      />
      {hint ? (
        <span className={cn("mt-1 block font-mono text-[8.5px] leading-snug", dark ? "text-white/35" : "text-muted")}>
          {hint}
        </span>
      ) : null}
    </label>
  );
}

/* ------------------------------------------------------------------ number */

export function useCountUp(value: number, duration = 720) {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }
    const from = fromRef.current;
    const start = performance.now();
    let raf = 0;
    const tick = (time: number) => {
      const progress = Math.min(1, (time - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (value - from) * eased);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      fromRef.current = value;
    };
  }, [value, duration]);

  return display;
}

export function Delta({
  value,
  invert,
  suffix = "",
  className,
}: {
  value: number | null | undefined;
  invert?: boolean;
  suffix?: string;
  className?: string;
}) {
  if (value == null || !Number.isFinite(value)) {
    return (
      <span className={cn("inline-flex items-center gap-1 font-mono text-[9.5px] text-muted", className)}>
        <Minus className="h-2.5 w-2.5" /> no prior period
      </span>
    );
  }
  const good = invert ? value < 0 : value > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums",
        good ? "bg-[#EDF6EF] text-sage" : "bg-[#FBEAE4] text-coral",
        className
      )}
    >
      {value >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {Math.abs(value).toFixed(1)}%{suffix}
    </span>
  );
}

export function Progress({ value, tone = "ink", height = 6 }: { value: number; tone?: "ink" | "lime" | "coral"; height?: number }) {
  return (
    <div className="w-full overflow-hidden rounded-full bg-ink/[0.07]" style={{ height }}>
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-500",
          tone === "ink" && "bg-ink",
          tone === "lime" && "bg-lime-deep",
          tone === "coral" && "bg-coral"
        )}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-ink/15 px-4 py-8 text-center">
      <p className="text-[10.5px] text-muted">{children}</p>
    </div>
  );
}

export function MetricLabel({ children, hint }: { children: React.ReactNode; hint: string }) {
  return (
    <span className="group/tip relative inline-flex items-center gap-1">
      {children}
      <span
        className="grid h-3 w-3 cursor-help place-items-center rounded-full border border-ink/20 font-mono text-[7px] text-muted"
        aria-hidden
      >
        i
      </span>
      <span className="pointer-events-none absolute left-0 top-4 z-30 w-[190px] rounded-lg border border-ink/15 bg-ink px-2 py-1.5 text-[9.5px] font-normal leading-snug text-white opacity-0 shadow-lg transition-opacity group-hover/tip:opacity-100 group-focus-within/tip:opacity-100">
        {hint}
      </span>
    </span>
  );
}
