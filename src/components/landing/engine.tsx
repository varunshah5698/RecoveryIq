"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, ArrowUpRight, MousePointerClick } from "lucide-react";
import { ENGINE_STAGES } from "@/components/three/recovery-world";
import { PixelAmbient } from "@/components/fx/pixel-ambient";
import { PixelScanlines } from "@/components/fx/pixel-scanlines";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";

const RecoveryWorld = dynamic(
  () => import("@/components/three/recovery-world").then((m) => m.RecoveryWorld),
  { ssr: false, loading: () => <div className="h-full w-full bg-[#0b0c11]" /> }
);

const CHAPTERS = [
  {
    tag: "Scattered",
    title: "One case file per overdue account",
    copy: "Every account arrives as a loose record: a name, a balance, a phone number and no shared history.",
  },
  {
    tag: "Intake",
    title: "The book lands in one place",
    copy: "One import, validated row by row. Duplicates collapse, bad rows are rejected with a reason.",
  },
  {
    tag: "One record",
    title: "One borrower, one balance",
    copy: "The scattered rows resolve into a clean book: a single case per account, with one timeline.",
  },
  {
    tag: "Scored",
    title: "A scan reads every factor",
    copy: "Days past due, missed EMIs, promise history and exposure are scored against a stored rule version.",
  },
  {
    tag: "Routed",
    title: "Routing splits at 55.",
    copy: "The book splits into two lanes. Both read and write the same case, so nothing forks into a parallel file.",
  },
  {
    tag: "Verified",
    title: "A case closes on a verified payment",
    copy: "A field visit or a payment link both end the same way: a verified transaction against the case.",
  },
  {
    tag: "Portfolio",
    title: "Every case keeps one trail",
    copy: "Pull back and the whole book is visible: 145 accounts, each with a state, an owner and a next step.",
  },
];

const SPECS = [
  { term: "Roles", value: "Agent, L2, L1, Exec" },
  { term: "Modules", value: "Seven + command centre" },
  { term: "Case rule", value: "One per account" },
  { term: "Payments", value: "Sandbox gateway" },
];

export function RecoveryEngine() {
  const reduced = useReducedMotion();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const wrapper = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const [stage, setStage] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!wrapper.current) return;
    gsap.registerPlugin(ScrollTrigger);

    const trigger = ScrollTrigger.create({
      trigger: wrapper.current,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.6,
      snap: reduced
        ? undefined
        : {
            snapTo: (value: number) => Math.round(value * (ENGINE_STAGES - 1)) / (ENGINE_STAGES - 1),
            duration: { min: 0.2, max: 0.6 },
            delay: 0.06,
            ease: "power2.inOut",
          },
      onUpdate: (self) => {
        progressRef.current = self.progress;
        setProgress(self.progress);
        const next = Math.min(ENGINE_STAGES - 1, Math.round(self.progress * (ENGINE_STAGES - 1)));
        setStage((prev) => (prev === next ? prev : next));
      },
    });

    return () => trigger.kill();
  }, [reduced]);

  const chapter = CHAPTERS[stage];
  const isHero = stage === 0;

  return (
    <section id="trail" data-nav-dark className="relative isolate bg-[#0b0c11] text-white">
      <div
        ref={wrapper}
        className="relative"
        style={{ height: `${ENGINE_STAGES * 88}vh` }}
      >
        <div className="sticky top-0 h-[calc(100svh-4rem)] overflow-hidden">
          {/* The world */}
          <div className="absolute inset-0">
            <RecoveryWorld progressRef={progressRef} dense={isDesktop} />
          </div>

          {/* Pixel weather over the 3D world: fireflies drift, aurora breathes */}
          <PixelAmbient
            layers={[
              { id: "weather/aurora", palette: "lime", opacity: 0.22, blend: "screen", speed: 0.6, className: "hidden sm:block" },
              { id: "weather/fireflies", palette: "lime", opacity: 0.75, blend: "plus-lighter", speed: 0.9 },
            ]}
          />
          <PixelScanlines opacity={0.1} period={4} />

          {/* Legibility scrim: the copy sits on calm ink, the world on the right. */}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(92deg,rgba(11,12,17,0.97)_0%,rgba(11,12,17,0.95)_26%,rgba(11,12,17,0.78)_38%,rgba(11,12,17,0.3)_48%,rgba(11,12,17,0)_55%)]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0b0c11] via-[#0b0c11]/70 to-transparent" />

          {/* Grain + a soft lime bloom in the corner */}
          <div className="grain-dark pointer-events-none absolute inset-0" aria-hidden />
          <div className="pointer-events-none absolute -right-32 top-1/4 h-[520px] w-[520px] rounded-full bg-lime/[0.05] blur-[140px]" />

          <div className="relative mx-auto flex h-full max-w-[1240px] flex-col px-6 lg:px-10">
            {/* Top rail */}
            <div className="flex shrink-0 items-center justify-between border-b border-white/12 py-4">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/45">
                <span className="text-white/25">01</span> / The recovery trail
              </p>
              <div className="flex items-center gap-4">
                <span className="hidden font-mono text-[10px] uppercase tracking-[0.14em] text-white/30 sm:inline">
                  {chapter.tag}
                </span>
                <span className="font-mono text-[10.5px] tabular-nums text-white/50">
                  {String(stage + 1).padStart(2, "0")} / {String(ENGINE_STAGES).padStart(2, "0")}
                </span>
              </div>
            </div>

            {/* Copy */}
            <div className="flex min-h-0 flex-1 flex-col justify-center py-8">
              <div className="max-w-[36rem]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={stage}
                    initial={reduced ? false : { opacity: 0, y: 18, filter: "blur(8px)" }}
                    animate={reduced ? undefined : { opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={reduced ? undefined : { opacity: 0, y: -14, filter: "blur(8px)" }}
                    transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {isHero ? (
                      <p className="flex items-center gap-2.5 font-mono text-[10.5px] leading-none text-white/50">
                        <span className="h-2 w-2 bg-lime ring-1 ring-white/25" aria-hidden />
                        Recovery intelligence for lenders
                      </p>
                    ) : (
                      <p className="font-mono text-[10.5px] uppercase leading-none tracking-[0.16em] text-lime">
                        {String(stage).padStart(2, "0")} · {chapter.tag}
                      </p>
                    )}

                    <h1
                      className={cn(
                        "mt-6 font-medium tracking-[-0.045em]",
                        isHero
                          ? "text-[clamp(2.6rem,5.4vw,4.3rem)] leading-[0.95]"
                          : "text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.04]"
                      )}
                    >
                      {chapter.title}
                    </h1>

                    <p
                      className={cn(
                        "mt-6 max-w-[42ch] leading-[1.62] text-white/60",
                        isHero ? "text-[16px] sm:text-[17px]" : "text-[14px]"
                      )}
                    >
                      {chapter.copy}
                    </p>
                  </motion.div>
                </AnimatePresence>

                {/* Hero actions */}
                <motion.div
                  animate={{ opacity: isHero ? 1 : 0, y: isHero ? 0 : -8 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className={cn("mt-9 flex flex-wrap items-center gap-x-7 gap-y-4", !isHero && "pointer-events-none")}
                  aria-hidden={!isHero}
                >
                  <Link
                    href="/login?next=/dashboard"
                    tabIndex={isHero ? undefined : -1}
                    className="group inline-flex h-12 items-center gap-2.5 rounded-[10px] bg-lime px-6 text-[13.5px] font-medium text-ink transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    Open the demo
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                  <a
                    href="#scoring"
                    tabIndex={isHero ? undefined : -1}
                    className="group inline-flex items-center gap-2 text-[13.5px] font-medium text-white/70 transition-colors hover:text-white"
                  >
                    See how scoring works
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </a>
                </motion.div>

                {/* Spec strip, hero only */}
                <motion.dl
                  animate={{ opacity: isHero ? 1 : 0 }}
                  transition={{ duration: 0.3 }}
                  className={cn(
                    "mt-10 hidden max-w-[32rem] grid-cols-2 gap-x-8 gap-y-4 border-t border-white/12 pt-5 sm:grid",
                    !isHero && "pointer-events-none"
                  )}
                  aria-hidden={!isHero}
                >
                  {SPECS.map((spec) => (
                    <div key={spec.term} className="min-w-0">
                      <dt className="font-mono text-[9px] tracking-[0.04em] text-white/35">{spec.term}</dt>
                      <dd className="mt-1.5 truncate text-[11.5px] leading-snug text-white/70">{spec.value}</dd>
                    </div>
                  ))}
                </motion.dl>
              </div>
            </div>

            {/* Bottom rail */}
            <div className="shrink-0 border-t border-white/12 py-4">
              <div className="flex items-end justify-between gap-8">
                <div className="flex-1">
                  <div className="flex gap-1.5">
                    {CHAPTERS.map((item, index) => (
                      <button
                        key={item.tag}
                        onClick={() => {
                          const el = wrapper.current;
                          if (!el) return;
                          const top = window.scrollY + el.getBoundingClientRect().top;
                          const scrollable = el.offsetHeight - window.innerHeight;
                          window.scrollTo({
                            top: top + scrollable * (index / (ENGINE_STAGES - 1)),
                            behavior: "smooth",
                          });
                        }}
                        aria-label={`Go to ${item.tag}`}
                        aria-current={index === stage ? "step" : undefined}
                        className="group relative h-6 flex-1"
                      >
                        <span
                          className={cn(
                            "absolute inset-x-0 top-1/2 h-px -translate-y-1/2 transition-colors duration-300",
                            index <= stage ? "bg-lime" : "bg-white/15"
                          )}
                        />
                        <span
                          className={cn(
                            "absolute left-0 top-1/2 h-1 w-1 -translate-y-1/2 rounded-full transition-colors duration-300",
                            index === stage ? "bg-lime" : index < stage ? "bg-lime/50" : "bg-white/20"
                          )}
                        />
                        <span
                          className={cn(
                            "absolute -top-1 left-0 hidden whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.1em] transition-opacity duration-300 lg:block",
                            index === stage ? "text-white/70" : "text-white/0 group-hover:text-white/40"
                          )}
                        >
                          {item.tag}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="hidden shrink-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-white/35 sm:flex">
                  {isHero ? (
                    <>
                      <MousePointerClick className="h-3.5 w-3.5" />
                      Scroll to run the engine
                    </>
                  ) : (
                    <>
                      <span className="tabular-nums text-white/60">{Math.round(progress * 100)}%</span>
                      <span>of the trail</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
