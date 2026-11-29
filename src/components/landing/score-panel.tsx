"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { PixelBar, PixelDigits } from "@/components/fx/pixel-digits";
import { PixelScanlines } from "@/components/fx/pixel-scanlines";

const FACTORS = [
  { label: "Days past due", weight: 30, points: 30.0 },
  { label: "Missed EMIs", weight: 14, points: 8.2 },
  { label: "Promise fulfilment", weight: 10, points: 7.6 },
  { label: "Overdue share", weight: 12, points: 6.5 },
  { label: "Contact recency", weight: 9, points: 4.1 },
  { label: "Exposure band", weight: 8, points: 5.6 },
];

const TOTAL = FACTORS.reduce((sum, factor) => sum + factor.weight, 0);
const SCORE = 62;

const EASE = [0.16, 1, 0.3, 1] as const;

export function ScorePanel() {
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const inView = useInView(root, { once: true, margin: "-80px" });

  return (
    <div
      ref={root}
      className="relative overflow-hidden border border-white/10 bg-[#0b0c11] text-white"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(185,255,102,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(185,255,102,0.5) 1px, transparent 1px)",
          backgroundSize: "14px 14px",
        }}
      />
      <PixelScanlines opacity={0.06} period={4} />
      {!reduced ? (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-lime/15 to-transparent"
          initial={{ top: "-30%", opacity: 0 }}
          animate={inView ? { top: "112%", opacity: [0, 1, 0] } : undefined}
          transition={{ duration: 1.8, ease: "easeInOut", delay: 0.15 }}
        />
      ) : null}

      <div className="relative flex items-center justify-between border-b border-white/10 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="h-1.5 w-1.5 bg-lime ring-1 ring-white/20" />
          <span className="font-mono text-[10.5px] tracking-tight text-white/85">RIQ-2026-0115</span>
        </div>
        <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-white/30">
          rules v2.3
        </span>
      </div>

      <div className="relative flex items-end justify-between gap-6 px-5 pb-5 pt-4">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-white/40">Composite score</p>
          <div className="mt-2 flex items-end gap-2">
            <PixelDigits value={SCORE} size={10} tone="lime" />
            <span className="mb-0.5 font-mono text-[10px] text-white/30">/ 100</span>
          </div>
          <div className="mt-3 max-w-[180px]">
            <PixelBar value={SCORE} blocks={20} tone="lime" />
          </div>
        </div>
        <div className="text-right">
          <span className="inline-flex items-center gap-1.5 border border-lime/40 bg-lime/12 px-2 py-1 font-mono text-[8.5px] font-semibold uppercase tracking-[0.06em] text-lime">
            <span className="h-1 w-1 bg-lime" />
            High risk
          </span>
          <p className="mt-2 font-mono text-[9px] text-white/35">routed to field</p>
        </div>
      </div>

      <div className="relative border-t border-white/10 px-5 py-4">
        <div className="flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.08em] text-white/30">
          <span>Factor</span>
          <span>Points / weight</span>
        </div>

        <ul className="mt-3 space-y-2.5">
          {FACTORS.map((factor, index) => {
            const share = (factor.points / factor.weight) * 100;
            return (
              <li key={factor.label}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[11.5px] text-white/70">{factor.label}</span>
                  <span className="shrink-0 font-mono text-[9px] tabular-nums text-white/35">
                    {factor.points.toFixed(1)} / {factor.weight}
                  </span>
                </div>
                <motion.div
                  className="mt-1.5"
                  initial={reduced ? false : { opacity: 0 }}
                  whileInView={reduced ? undefined : { opacity: 1 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.5, delay: 0.1 + index * 0.06, ease: EASE }}
                >
                  <PixelBar value={share} blocks={14} tone={index === 0 ? "lime" : "white"} />
                </motion.div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="relative flex items-center justify-between gap-4 border-t border-white/10 bg-white/[0.02] px-5 py-3">
        <p className="font-mono text-[9px] leading-none text-white/30">
          Σ {TOTAL} points · threshold 55
        </p>
        <p className="font-mono text-[9px] leading-none text-white/50">stored 27 Nov 09:14</p>
      </div>
    </div>
  );
}
