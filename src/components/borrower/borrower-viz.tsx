"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import type { RepaymentInstallment } from "@/lib/borrower-types";
import { formatINR } from "@/lib/utils";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;

/* ------------------------------------------------------------- ring */

export function RepaymentRing({
  progress,
  outstanding,
  totalPayable,
}: {
  progress: number;
  outstanding: number;
  totalPayable: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduced = useReducedMotion();

  const size = 240;
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, progress));
  const offset = circumference * (1 - clamped / 100);

  return (
    <div ref={ref} className="relative flex items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d9ffa8" />
            <stop offset="55%" stopColor="#b9ff66" />
            <stop offset="100%" stopColor="#8fd93f" />
          </linearGradient>
          <filter id="ring-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth={stroke}
        />

        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#ring-grad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          filter="url(#ring-glow)"
          initial={{ strokeDashoffset: reduced ? offset : circumference }}
          animate={{ strokeDashoffset: inView ? offset : circumference }}
          transition={{ duration: 1.5, ease: EASE, delay: 0.2 }}
        />

        {/* tick marks around the track */}
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i / 12) * Math.PI * 2;
          const r1 = radius - stroke / 2 - 6;
          const r2 = radius - stroke / 2 - 11;
          const cx = size / 2;
          const cy = size / 2;
          return (
            <line
              key={i}
              x1={(cx + Math.cos(angle) * r1).toFixed(3)}
              y1={(cy + Math.sin(angle) * r1).toFixed(3)}
              x2={(cx + Math.cos(angle) * r2).toFixed(3)}
              y2={(cy + Math.sin(angle) * r2).toFixed(3)}
              stroke="rgba(255,255,255,0.16)"
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          );
        })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-white/40">Outstanding</p>
        <p className="num mt-1 text-[clamp(1.6rem,2.6vw,2.05rem)] font-medium leading-none text-white">
          {formatINR(outstanding)}
        </p>
        <p className="mt-1 font-mono text-[9px] tabular-nums text-white/35">
          of {formatINR(totalPayable)}
        </p>
        <p className="mt-2.5 rounded-full bg-lime/15 px-2 py-0.5 font-mono text-[9px] font-semibold tabular-nums text-lime">
          {clamped}% repaid
        </p>
      </div>
    </div>
  );
}

/* --------------------------------------------------------- journey */

export function EmiJourney({ installments }: { installments: RepaymentInstallment[] }) {
  const reduced = useReducedMotion();

  if (!installments.length) return null;

  const paidCount = installments.filter((i) => i.status === "PAID").length;

  return (
    <div>
      <div className="flex items-end gap-1.5 overflow-x-auto pb-1 sm:gap-2" role="list">
        {installments.map((inst, index) => {
          const paid = inst.status === "PAID";
          const next = inst.status === "NEXT";
          const overdue = inst.status === "OVERDUE";
          const month = new Date(inst.dueDate).toLocaleDateString("en-IN", { month: "short" });

          return (
            <motion.div
              key={inst.number}
              role="listitem"
              className="group relative flex min-w-[26px] flex-1 flex-col items-center gap-2"
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE, delay: index * 0.035 }}
              title={`EMI ${inst.number} · ${formatINR(inst.amount)} · due ${new Date(inst.dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`}
            >
              <div
                className={cn(
                  "relative flex h-24 w-full items-center justify-center rounded-md border transition-colors sm:h-28",
                  paid && "border-lime-deep bg-lime",
                  next && "border-lime-deep bg-lime/15",
                  overdue && "border-coral/50 bg-coral/10",
                  !paid && !next && !overdue && "border-ink/10 bg-ink/[0.03]"
                )}
              >
                {paid ? (
                  <Check className="h-3.5 w-3.5 text-ink" strokeWidth={3} />
                ) : next ? (
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime-deep opacity-70" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-lime-deep" />
                  </span>
                ) : (
                  <span className="font-mono text-[9px] tabular-nums text-ink/25">{inst.number}</span>
                )}
              </div>
              <span
                className={cn(
                  "font-mono text-[8.5px] uppercase tracking-[0.04em]",
                  paid ? "text-ink/60" : next ? "font-semibold text-ink" : "text-ink/30"
                )}
              >
                {month}
              </span>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-ink/8 pt-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[9px] uppercase tracking-[0.06em] text-ink/40">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-lime" /> paid
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] border border-lime-deep bg-lime/20" /> next
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] border border-ink/15 bg-ink/[0.03]" /> upcoming
          </span>
        </div>
        <p className="font-mono text-[9.5px] tabular-nums text-ink/45">
          {paidCount} / {installments.length} paid
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------- money split */

export function MoneySplit({
  principal,
  interest,
  paid,
  outstanding,
  totalPayable,
}: {
  principal: number;
  interest: number;
  paid: number;
  outstanding: number;
  totalPayable: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  const rawPaid = totalPayable > 0 ? (paid / totalPayable) * 100 : 0;
  const paidPct = rawPaid > 0 ? Math.max(2.5, rawPaid) : 0;
  const interestPct = totalPayable > 0 ? (interest / totalPayable) * 100 : 0;

  return (
    <div ref={ref} className="space-y-4">
      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <p className="text-[10px] font-medium text-ink/60">Repaid so far</p>
          <p className="font-mono text-[10px] tabular-nums text-ink/45">
            {formatINR(paid)} <span className="text-ink/25">/ {formatINR(totalPayable)}</span>
          </p>
        </div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-ink/[0.07]">
          <motion.div
            className="h-full rounded-full bg-lime"
            initial={reduced ? false : { width: 0 }}
            animate={{ width: `${paidPct}%` }}
            transition={{ duration: 1.1, ease: EASE, delay: 0.15 }}
          />
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <p className="text-[10px] font-medium text-ink/60">What you borrowed vs interest</p>
          <p className="font-mono text-[10px] tabular-nums text-ink/45">
            {interestPct.toFixed(1)}% interest
          </p>
        </div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-ink/[0.07]">
          <motion.div
            className="h-full bg-ink"
            initial={reduced ? false : { width: 0 }}
            animate={{ width: `${100 - interestPct}%` }}
            transition={{ duration: 1.1, ease: EASE, delay: 0.2 }}
          />
          <motion.div
            className="h-full bg-ink/25"
            initial={reduced ? false : { width: 0 }}
            animate={{ width: `${interestPct}%` }}
            transition={{ duration: 1.1, ease: EASE, delay: 0.3 }}
          />
        </div>
        <div className="mt-2 flex items-center gap-4 font-mono text-[9px] uppercase tracking-[0.05em] text-ink/40">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-ink" /> principal {formatINR(principal)}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-ink/25" /> interest {formatINR(interest)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-ink/8 pt-3">
        <div>
          <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink/35">Cleared</p>
          <p className="num mt-0.5 text-[13px] font-semibold text-ink">{formatINR(paid)}</p>
        </div>
        <div>
          <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink/35">Remaining</p>
          <p className="num mt-0.5 text-[13px] font-semibold text-ink">{formatINR(outstanding)}</p>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------- payment bars */

export function PaymentBars({
  installments,
  height = 88,
}: {
  installments: RepaymentInstallment[];
  height?: number;
}) {
  const reduced = useReducedMotion();

  if (!installments.length) return null;
  const max = Math.max(...installments.map((i) => i.amount), 1);

  return (
    <div className="flex items-end gap-[3px]" style={{ height }} aria-hidden>
      {installments.map((inst, index) => {
        const h = Math.max(6, (inst.paidAmount / max) * height);
        const paid = inst.paidAmount > 0;
        return (
          <motion.div
            key={inst.number}
            className={cn("flex-1 rounded-[2px]", paid ? "bg-lime-deep" : "bg-ink/[0.08]")}
            style={{ height: paid ? h : height * 0.35 }}
            initial={reduced ? false : { height: 0 }}
            animate={{ height: paid ? h : height * 0.35 }}
            transition={{ duration: 0.5, ease: EASE, delay: index * 0.03 }}
          />
        );
      })}
    </div>
  );
}
