"use client";

import { useEffect, useRef } from "react";
import {
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { cn } from "@/lib/utils";

const FACTORS = [
  { label: "Days past due", weight: 30, points: 30.0, tone: "ink" },
  { label: "Missed EMIs", weight: 14, points: 8.2, tone: "ink" },
  { label: "Promise fulfilment", weight: 10, points: 7.6, tone: "ink" },
  { label: "Overdue share", weight: 12, points: 6.5, tone: "ink" },
  { label: "Contact recency", weight: 9, points: 4.1, tone: "ink" },
  { label: "Exposure band", weight: 8, points: 5.6, tone: "lime" },
];

const TOTAL = FACTORS.reduce((sum, factor) => sum + factor.weight, 0);
const SCORE = 62;

const EASE = [0.16, 1, 0.3, 1] as const;

export function ScorePanel() {
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const inView = useInView(root, { once: true, margin: "-80px" });
  const target = useMotionValue(0);
  const spring = useSpring(target, { stiffness: 90, damping: 26, restDelta: 0.01 });
  const score = useTransform(spring, (value) => Math.round(value));

  useEffect(() => {
    if (inView) target.set(SCORE);
  }, [inView, target]);

  return (
    <div ref={root} className="relative overflow-hidden rounded-[10px] border border-ink/12 bg-white">
      {!reduced ? (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-lime/25 to-transparent"
          initial={{ top: "-30%", opacity: 0 }}
          animate={inView ? { top: "112%", opacity: [0, 1, 0] } : undefined}
          transition={{ duration: 1.7, ease: "easeInOut", delay: 0.15 }}
        />
      ) : null}
      <div className="flex items-center justify-between border-b border-ink/10 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="h-1.5 w-1.5 rounded-full bg-lime ring-1 ring-ink/40" />
          <span className="font-mono text-[10.5px] tracking-tight">RIQ-2026-0115</span>
        </div>
        <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
          rules v2.3
        </span>
      </div>

      <div className="flex items-end justify-between gap-6 px-5 pb-5 pt-4">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">Composite score</p>
          <p className="mt-2 flex items-baseline gap-2">
            <motion.span className="font-mono text-[44px] font-medium leading-none tabular-nums tracking-[-0.02em]">
              {score}
            </motion.span>
            <span className="font-mono text-[11px] text-muted">/ 100</span>
          </p>
        </div>
        <div className="text-right">
          <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-lime px-2 py-1 font-mono text-[8.5px] font-semibold uppercase tracking-[0.06em] text-ink">
            <span className="h-1 w-1 rounded-full bg-ink" />
            High risk
          </span>
          <p className="mt-2 font-mono text-[9px] text-muted">routed to field</p>
        </div>
      </div>

      <div className="border-t border-ink/10 px-5 py-4">
        <div className="flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
          <span>Factor</span>
          <span>Points / weight</span>
        </div>

        <ul className="mt-3 space-y-2.5">
          {FACTORS.map((factor, index) => {
            const share = (factor.points / factor.weight) * 100;
            return (
              <li key={factor.label} className="grid grid-cols-[1fr_auto] items-center gap-3">
                <div className="min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[11.5px] text-ink/75">{factor.label}</span>
                    <span className="shrink-0 font-mono text-[9px] tabular-nums text-muted">
                      {factor.points.toFixed(1)} / {factor.weight}
                    </span>
                  </div>
                  <span className="mt-1.5 flex h-[3px] w-full overflow-hidden rounded-full bg-ink/[0.07]">
                    <motion.span
                      className={cn("h-full rounded-full", factor.tone === "lime" ? "bg-lime-deep" : "bg-ink/60")}
                      style={{ transformOrigin: "left", width: `${share}%` }}
                      initial={reduced ? false : { scaleX: 0 }}
                      whileInView={reduced ? undefined : { scaleX: 1 }}
                      viewport={{ once: true, margin: "-40px" }}
                      transition={{ duration: 0.7, delay: 0.1 + index * 0.06, ease: EASE }}
                    />
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-ink/10 bg-stock/70 px-5 py-3">
        <p className="font-mono text-[9px] leading-none text-muted">
          Σ {TOTAL} points · threshold 55
        </p>
        <p className="font-mono text-[9px] leading-none text-ink/60">
          stored 27 Nov 09:14
        </p>
      </div>
    </div>
  );
}
