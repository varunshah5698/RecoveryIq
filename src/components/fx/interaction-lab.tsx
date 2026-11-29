"use client";

import Link from "next/link";
import { ArrowUpRight, Fingerprint, Gauge, ShieldCheck, Zap } from "lucide-react";
import { ScoreLab } from "@/components/fx/score-lab";
import { Magnetic, PixelTicker, Tilt } from "@/components/fx/interactions";
import { PixelCanvas } from "@/components/fx/pixel-canvas";
import { PixelDigits } from "@/components/fx/pixel-digits";
import { PixelScanlines } from "@/components/fx/pixel-scanlines";

const STATS = [
  { label: "Cases on the shared record", value: 145, suffix: "", icon: Fingerprint },
  { label: "Verified payments", value: 97, suffix: "", icon: ShieldCheck },
  { label: "Promises tracked", value: 32, suffix: "", icon: Gauge },
  { label: "Audit events", value: 520, suffix: "", icon: Zap },
];

const TICKER = [
  "RIQ-2026-0115 · verified",
  "RIQ-2026-0087 · escalated L2",
  "RIQ-2026-0231 · PTP kept",
  "RIQ-2026-0442 · field visit",
  "RIQ-2026-0196 · settled",
  "RIQ-2026-0308 · SMS sent",
  "RIQ-2026-0122 · legal notice",
  "RIQ-2026-0405 · call logged",
];

export function InteractionLab() {
  return (
    <section id="lab" className="relative scroll-mt-28 overflow-hidden border-t border-ink/10 bg-stock">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.55]"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(25,26,35,0.16) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
          maskImage: "radial-gradient(ellipse 70% 55% at 50% 0%, black, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse 70% 55% at 50% 0%, black, transparent 75%)",
        }}
      />

      <div className="relative mx-auto max-w-[1240px] px-6 py-16 lg:px-10 lg:py-24">
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink/45">
            <span className="h-1.5 w-1.5 bg-ink" />
            Interaction lab
            <span className="ml-1 h-3 w-1.5 animate-pulse-soft bg-lime-deep" aria-hidden />
          </p>
          <h2 className="mt-4 text-[clamp(1.9rem,3.4vw,2.9rem)] font-medium leading-[1.02] tracking-[-0.04em] text-ink">
            Move something. The score moves with it.
          </h2>
          <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-muted">
            The risk engine is a real weighted model, not a picture of one. Drag any factor and the
            score, the band and the escalation all recompute live against the same rule version.
          </p>
        </div>

        <div className="mt-8">
          <ScoreLab />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {STATS.map((stat) => (
            <Tilt key={stat.label} max={6}>
              <div className="relative h-full overflow-hidden border border-white/10 bg-[#0b0c11] p-4 text-white">
                <PixelScanlines opacity={0.05} period={4} />
                <stat.icon className="relative h-4 w-4 text-lime/70" />
                <div className="relative mt-3">
                  <PixelDigits value={stat.value} size={5} tone="lime" />
                  {stat.suffix ? <span className="ml-1 font-mono text-[10px] text-white/35">{stat.suffix}</span> : null}
                </div>
                <p className="relative mt-1.5 text-[10.5px] leading-snug text-white/45">{stat.label}</p>
              </div>
            </Tilt>
          ))}
        </div>

        <div className="mt-6 overflow-hidden rounded-[10px] border border-ink/12 bg-ink">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/40">
                Live case trail
              </p>
              <p className="mt-0.5 text-[13px] text-white/85">Every state change is an event, not an overwrite.</p>
            </div>
            <Magnetic strength={10}>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-lime px-3 py-1.5 text-[12px] font-medium text-ink"
              >
                Open the demo <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Magnetic>
          </div>
          <div className="relative overflow-hidden border-t border-white/10 bg-[#0b0c11]">
            <div className="pointer-events-none absolute inset-0 opacity-60">
              <PixelCanvas
                id="scifi/laser-grid"
                palette="lime"
                loop
                className="h-full w-full"
                style={{ mixBlendMode: "screen", opacity: 0.35 }}
              />
            </div>
            <div className="relative">
              <PixelTicker items={TICKER} speed={38} tone="dark" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
