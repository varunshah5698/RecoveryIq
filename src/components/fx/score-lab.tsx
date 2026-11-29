"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { PixelCanvas } from "@/components/fx/pixel-canvas";
import { PixelScanlines } from "@/components/fx/pixel-scanlines";
import { PixelBar, PixelDigits } from "@/components/fx/pixel-digits";
import { cn } from "@/lib/utils";

interface Factor {
  key: string;
  label: string;
  weight: number;
  hint: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

const FACTORS: Factor[] = [
  { key: "dpd", label: "Days past due", weight: 30, hint: "30 dpd scores highest", min: 0, max: 180, step: 1, unit: "dpd" },
  { key: "missed", label: "Missed EMIs", weight: 14, hint: "3+ missed is high risk", min: 0, max: 6, step: 1, unit: "EMIs" },
  { key: "ptp", label: "Promise fulfilment", weight: 10, hint: "0% kept is worst", min: 0, max: 100, step: 5, unit: "%" },
  { key: "overdue", label: "Overdue share", weight: 12, hint: "Share of balance overdue", min: 0, max: 100, step: 5, unit: "%" },
  { key: "recency", label: "Contact recency", weight: 9, hint: "Days since last contact", min: 0, max: 90, step: 1, unit: "days" },
  { key: "exposure", label: "Exposure band", weight: 8, hint: "Outstanding in lakhs", min: 0, max: 10, step: 0.5, unit: "L" },
];

const DEFAULTS = { dpd: 61, missed: 2, ptp: 40, overdue: 55, recency: 14, exposure: 3.5 };

const THRESHOLD = 55;

function normalise(factor: Factor, value: number) {
  const k = (value - factor.min) / (factor.max - factor.min);
  switch (factor.key) {
    case "ptp":
      return 1 - k;
    default:
      return k;
  }
}

export function ScoreLab() {
  const [values, setValues] = useState<Record<string, number>>(DEFAULTS);

  const { score, points, band } = useMemo(() => {
    const points = FACTORS.map((f) => ({
      key: f.key,
      label: f.label,
      weight: f.weight,
      earned: normalise(f, values[f.key]) * f.weight,
    }));
    const raw = points.reduce((sum, p) => sum + p.earned, 0);
    const total = FACTORS.reduce((sum, f) => sum + f.weight, 0);
    const score = Math.round((raw / total) * 100);
    const band = score >= 75 ? "Critical" : score >= THRESHOLD ? "High" : score >= 35 ? "Medium" : "Low";
    return { score, points, band };
  }, [values]);

  const above = score >= THRESHOLD;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.62fr)]">
      {/* Inputs */}
      <div className="relative overflow-hidden border border-ink/15 bg-white p-4">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(25,26,35,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(25,26,35,0.6) 1px, transparent 1px)",
            backgroundSize: "12px 12px",
          }}
        />
        <div className="flex items-center justify-between gap-3 border-b border-ink/10 pb-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/45">
            Adjust the account, watch the score
          </p>
          <button
            type="button"
            onClick={() => setValues(DEFAULTS)}
            className="inline-flex items-center gap-1 rounded-md border border-ink/12 px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.06em] text-ink/50 transition-colors hover:border-ink/40 hover:text-ink"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        </div>

        <div className="mt-3 space-y-3.5">
          {FACTORS.map((factor) => {
            const v = values[factor.key];
            const k = normalise(factor, v);
            return (
              <div key={factor.key}>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor={`sl-${factor.key}`} className="text-[12px] font-medium text-ink">
                    {factor.label}
                    <span className="ml-1.5 font-mono text-[9px] uppercase tracking-[0.06em] text-ink/35">
                      w{factor.weight}
                    </span>
                  </label>
                  <span className="font-mono text-[10.5px] tabular-nums text-ink/60">
                    {v}
                    {factor.unit === "%" ? "%" : ` ${factor.unit}`}
                  </span>
                </div>
                <div className="relative mt-1 flex h-4 items-center gap-2">
                  <div className="pointer-events-none absolute inset-x-0">
                    <PixelBar value={k * 100} blocks={22} tone="ink" />
                  </div>
                  <input
                    id={`sl-${factor.key}`}
                    type="range"
                    min={factor.min}
                    max={factor.max}
                    step={factor.step}
                    value={v}
                    onChange={(e) => setValues((prev) => ({ ...prev, [factor.key]: Number(e.target.value) }))}
                    className="riq-range riq-range-pixel relative z-10 h-4 w-full cursor-pointer appearance-none bg-transparent"
                  />
                </div>
                <p className="mt-0.5 text-[9.5px] text-ink/30">{factor.hint}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Output */}
      <div className="flex flex-col gap-3">
        <div
          className={cn(
            "relative overflow-hidden border p-4 transition-colors duration-500",
            above ? "border-ink bg-ink text-white" : "border-ink/15 bg-stock text-ink"
          )}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)",
              backgroundSize: "12px 12px",
            }}
          />
          <PixelScanlines opacity={0.05} period={4} />
          <div className="relative z-10">
            <p
              className={cn(
                "font-mono text-[9.5px] uppercase tracking-[0.14em]",
                above ? "text-white/45" : "text-ink/45"
              )}
            >
              Risk score
            </p>
            <div className="mt-2 flex items-end gap-2">
              <PixelDigits value={score} size={9} tone={above ? "lime" : "ink"} />
              <span className={cn("mb-1 font-mono text-[10px] uppercase tracking-[0.08em]", above ? "text-white/40" : "text-ink/40")}>
                / 100
              </span>
            </div>
            <div className="mt-3 max-w-[190px]">
              <PixelBar value={score} blocks={20} tone={above ? "lime" : "ink"} />
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em]",
                  above ? "border-lime/40 bg-lime/15 text-lime" : "border-ink/20 bg-white text-ink/60"
                )}
              >
                {band}
              </span>
              <span className={cn("font-mono text-[9.5px] uppercase tracking-[0.06em]", above ? "text-white/35" : "text-ink/35")}>
                {above ? `above ${THRESHOLD}` : `below ${THRESHOLD}`}
              </span>
            </div>
          </div>

          <div className="pointer-events-none absolute inset-0 opacity-70">
            {above ? (
              <PixelCanvas
                id="scifi/energy-core"
                palette="lime"
                loop
                className="absolute -right-4 top-1/2 h-36 w-36 -translate-y-1/2"
                style={{ mixBlendMode: "screen", opacity: 0.5 }}
              />
            ) : null}
          </div>
        </div>

        <div className="relative overflow-hidden border border-ink/15 bg-white p-3">
          <PixelScanlines opacity={0.03} period={4} />
          <p className="relative font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink/45">Contribution</p>
          <ul className="relative mt-2 space-y-1.5">
            {points.map((p) => {
              const pct = (p.earned / p.weight) * 100;
              return (
                <li key={p.key} className="flex items-center gap-2">
                  <span className="w-[92px] shrink-0 truncate text-[10.5px] text-ink/60">{p.label}</span>
                  <PixelBar value={pct} blocks={10} tone="ink" className="flex-1" />
                  <span className="w-8 shrink-0 text-right font-mono text-[9.5px] tabular-nums text-ink/40">
                    {p.earned.toFixed(1)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div
          className={cn(
            "flex items-start gap-2 border p-3 text-[11px] leading-relaxed",
            above ? "border-lime/40 bg-lime/10 text-ink/70" : "border-ink/12 bg-white text-muted"
          )}
        >
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            {above
              ? "Escalates to L2 with a field visit suggested. The rule version is pinned to the case, so re-scoring never rewrites history."
              : "Stays with the L1 agent on the standard cadence. No escalation is raised."}
          </p>
        </div>
      </div>
    </div>
  );
}
