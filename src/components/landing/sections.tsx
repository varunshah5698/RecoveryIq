"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  motion,
  useInView,
  useReducedMotion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "framer-motion";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { Magnetic } from "@/components/fx/interactions";
import { useMediaQuery } from "@/hooks/use-media-query";
import { MaskLines, Reveal } from "./reveal";
import { ScorePanel } from "./score-panel";
import { PixelCanvas } from "@/components/fx/pixel-canvas";
import { PixelScanlines } from "@/components/fx/pixel-scanlines";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;

const MODULES = [
  {
    name: "Portfolio & case management",
    body: "One row per account, twelve case tabs, one audit trail.",
    meta: "12 tabs",
    href: "/portfolio",
  },
  {
    name: "Risk intelligence",
    body: "Explainable scores with factor contributions and a stored rule version.",
    meta: "8 factors",
    href: "/risk",
  },
  {
    name: "Allocation & field operations",
    body: "Territory-aware assignment, workload balance, GPS-verified visits.",
    meta: "Territory ranked",
    href: "/field",
  },
  {
    name: "Digital recovery",
    body: "SMS, WhatsApp and email with consent, quiet hours and frequency caps.",
    meta: "3 channels",
    href: "/digital",
  },
  {
    name: "Payments & promise to pay",
    body: "Signed webhooks, idempotent transactions, receipts and commitments.",
    meta: "5-state lifecycle",
    href: "/payments",
  },
  {
    name: "Borrower sentiment",
    body: "Verbatim multilingual statements and regional samples with their size.",
    meta: "Sample sizes shown",
    href: "/sentiment",
  },
  {
    name: "Compliance & audit",
    body: "Append-only events, least-privilege roles and export monitoring.",
    meta: "Append-only",
    href: "/compliance",
  },
  {
    name: "Executive command centre",
    body: "Recovery, risk and field performance computed from the same rows.",
    meta: "Portfolio-wide",
    href: "/dashboard",
  },
];

const CONTROLS = [
  {
    title: "Authorisation on the server",
    body: "Every API route re-checks the session and the role. Hiding a button is not a control.",
  },
  {
    title: "Scope by role",
    body: "Agents see assigned cases, managers their branch or region, executives the portfolio.",
  },
  {
    title: "Append-only audit",
    body: "Database triggers reject updates and deletes on audit events, so history cannot be rewritten.",
  },
  {
    title: "Verified payments only",
    body: "A case is marked paid after a signed gateway confirmation is matched, never before.",
  },
];

const MATRIX = [
  { capability: "View assigned cases", roles: [true, true, true, true] },
  { capability: "Assign and reassign", roles: [false, true, true, true] },
  { capability: "Override channel", roles: [false, true, true, true] },
  { capability: "Verify payments", roles: [false, true, true, true] },
  { capability: "Export portfolio", roles: [false, true, true, true] },
  { capability: "Manage scoring rules", roles: [false, false, false, true] },
];

const ROLE_HEADERS = ["Agent", "L2", "L1", "Exec"];

function SectionHead({
  index,
  label,
  lines,
  description,
  meta,
  inverse = false,
}: {
  index: string;
  label: string;
  lines: string[];
  description: string;
  meta?: string;
  inverse?: boolean;
}) {
  return (
    <div
      className={cn(
        "grid gap-7 border-t pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.72fr)] lg:items-end lg:gap-16",
        inverse ? "border-white/15" : "border-ink/12"
      )}
    >
      <div className={inverse ? "text-white" : undefined}>
        <p className={cn("flex items-center gap-1.5 font-mono text-[11px] leading-none", inverse ? "text-white/50" : "text-muted")}>
          <span className={inverse ? "text-white/25" : "text-ink/30"}>{index}</span> / {label}
          <span className="inline-block h-1.5 w-1.5 animate-pulse-soft bg-lime" aria-hidden />
        </p>
        <MaskLines
          className="mt-5 max-w-[22ch] text-[clamp(1.85rem,3.2vw,2.7rem)] font-medium leading-[1.03] tracking-[-0.035em]"
          lines={lines}
        />
      </div>
      <div className="lg:pb-1">
        <p
          className={cn(
            "max-w-[46ch] text-[14px] leading-[1.65]",
            inverse ? "text-white/55" : "text-ink/60"
          )}
        >
          {description}
        </p>
        {meta ? (
          <p
            className={cn(
              "mt-4 font-mono text-[10px] leading-relaxed",
              inverse ? "text-white/35" : "text-muted"
            )}
          >
            {meta}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Handoff band: the dark engine turns into the product, via a rail.   */
/* ------------------------------------------------------------------ */

function MarqueeRow({
  items,
  duration,
  reverse = false,
  outline = false,
}: {
  items: string[];
  duration: string;
  reverse?: boolean;
  outline?: boolean;
}) {
  return (
    <div
      className={cn("flex w-max animate-marquee will-change-transform", reverse && "[animation-direction:reverse]")}
      style={{ animationDuration: duration }}
    >
      {[0, 1].map((copy) => (
        <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1}>
          {items.map((item) => (
            <span key={item} className="flex items-center">
              <span
                className={cn(
                  "px-5 text-[clamp(1.9rem,4.6vw,3.5rem)] font-medium uppercase leading-none tracking-[-0.04em] sm:px-7",
                  outline
                    ? "text-transparent [-webkit-text-stroke:1px_rgba(255,255,255,0.22)]"
                    : "text-white/85"
                )}
              >
                {item}
              </span>
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  outline ? "bg-white/20" : "bg-lime"
                )}
              />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function TrailHandoff() {
  const reduced = useReducedMotion();
  const band = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll();
  const velocity = useVelocity(scrollY);
  const smooth = useSpring(velocity, { stiffness: 140, damping: 32, restDelta: 0.001 });
  const skew = useTransform(smooth, [-1400, 0, 1400], [-3.5, 0, 3.5]);
  const { scrollYProgress } = useScroll({ target: band, offset: ["start end", "end start"] });
  const driftA = useTransform(scrollYProgress, [0, 1], ["-3%", "3%"]);
  const driftB = useTransform(scrollYProgress, [0, 1], ["3%", "-3%"]);

  return (
    <div
      ref={band}
      data-nav-dark
      className="relative isolate overflow-hidden bg-[#0b0c11] text-white"
      aria-hidden
    >
      <div className="pointer-events-none absolute -left-40 top-0 h-[420px] w-[420px] rounded-full bg-lime/[0.07] blur-[130px]" />
      <div className="grain-dark pointer-events-none absolute inset-0" />

      <div className="relative border-y border-white/10 py-6">
        <motion.div style={{ skewX: reduced ? 0 : skew, x: reduced ? 0 : driftA }}>
          <MarqueeRow items={["Import", "Score", "Route", "Visit", "Verify", "Close"]} duration="34s" />
        </motion.div>
        <motion.div
          className="mt-2"
          style={{ skewX: reduced ? 0 : skew, x: reduced ? 0 : driftB }}
        >
          <MarqueeRow
            items={["One case", "One trail", "One record"]}
            duration="26s"
            reverse
            outline
          />
        </motion.div>
      </div>

      <div className="relative mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-6 py-4 lg:px-10">
        <p className="font-mono text-[9.5px] uppercase leading-none tracking-[0.16em] text-white/35">
          This trail is a demo. Every screen below is part of it
        </p>
        <p className="font-mono text-[9.5px] uppercase leading-none tracking-[0.16em] text-white/25">
          Scroll to continue
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Chapter rail: a quiet marker of where the scroll has landed.        */
/* ------------------------------------------------------------------ */

const CHAPTERS = [
  { id: "platform", label: "Platform" },
  { id: "scoring", label: "Scoring" },
  { id: "security", label: "Security" },
  { id: "contact", label: "Demo" },
];

export function ChapterRail() {
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState("platform");
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const trail = document.getElementById("trail");
      const pastEngine = trail ? trail.getBoundingClientRect().bottom < window.innerHeight * 0.4 : true;
      setVisible(pastEngine);

      const line = window.innerHeight * 0.45;
      let current = CHAPTERS[0].id;
      for (const chapter of CHAPTERS) {
        const el = document.getElementById(chapter.id);
        if (el && el.getBoundingClientRect().top <= line) current = chapter.id;
      }
      setActive(current);

      const probe = window.innerHeight / 2;
      setDark(
        Array.from(document.querySelectorAll<HTMLElement>("[data-nav-dark]")).some((region) => {
          const rect = region.getBoundingClientRect();
          return rect.top <= probe && rect.bottom >= probe;
        })
      );
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <nav
      aria-label="Sections"
      className={cn(
        "fixed right-2 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end gap-4 transition-opacity duration-500 xl:flex",
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      )}
    >
      {CHAPTERS.map((chapter, index) => {
        const passed = CHAPTERS.findIndex((item) => item.id === active) >= index;
        return (
          <a
            key={chapter.id}
            href={`#${chapter.id}`}
            aria-current={active === chapter.id ? "true" : undefined}
            className="group relative flex h-4 w-9 items-center justify-end"
          >
            <span
              className={cn(
                "pointer-events-none absolute right-9 whitespace-nowrap font-mono text-[9px] uppercase leading-none tracking-[0.14em] transition-colors duration-300",
                dark ? "text-white/0 group-hover:text-white/60" : "text-ink/0 group-hover:text-ink/50"
              )}
            >
              {chapter.label}
            </span>
            <span className="flex items-center gap-[2px]" aria-hidden>
              {[0, 1, 2].map((block) => (
                <span
                  key={block}
                  className={cn(
                    "h-1.5 w-1.5 transition-colors duration-300",
                    passed
                      ? block === 2 && active === chapter.id
                        ? "bg-lime"
                        : dark
                          ? "bg-lime/80"
                          : "bg-ink/70"
                      : dark
                        ? "bg-white/15"
                        : "bg-ink/15"
                  )}
                />
              ))}
            </span>
          </a>
        );
      })}
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* 02 — Platform: the module grid, alive on scroll and on the pointer. */
/* ------------------------------------------------------------------ */

const PORTFOLIO_CELLS = (() => {
  const cells = [
    ...Array.from({ length: 97 }, () => "verified" as const),
    ...Array.from({ length: 32 }, () => "open" as const),
    ...Array.from({ length: 16 }, () => "watch" as const),
  ];
  // Deterministic interleave so the three states read as a portfolio, not three blocks.
  return cells.map((_, index) => cells[(index * 37) % cells.length]);
})();

function PortfolioWall() {
  const reduced = useReducedMotion();
  return (
    <div className="w-full max-w-[360px]">
      <div className="grid grid-cols-[repeat(29,minmax(0,1fr))] gap-[3px]" aria-hidden>
        {PORTFOLIO_CELLS.map((kind, index) => (
          <motion.span
            key={index}
            className={cn(
              "aspect-square",
              kind === "verified" ? "bg-lime" : kind === "watch" ? "bg-amber" : "bg-white/20"
            )}
            initial={reduced ? false : { opacity: 0, scale: 0.2 }}
            whileInView={reduced ? undefined : { opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.28, delay: Math.min(index * 0.003, 0.5), ease: EASE }}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-white/35">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 bg-lime" /> 97 verified
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 bg-white/20" /> 32 open
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 bg-amber" /> 16 watch
        </span>
      </div>
    </div>
  );
}

function ModuleCard({ module, index, rail = false }: { module: (typeof MODULES)[number]; index: number; rail?: boolean }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLAnchorElement>(null);

  const track = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    el.style.setProperty("--my", `${event.clientY - rect.top}px`);
  };

  return (
    <li className={cn("bg-[#0b0c11]", rail && "h-[min(64vh,500px)] w-[380px] shrink-0 border border-white/10")}>
      <motion.div
        className="h-full"
        style={{ transformPerspective: 1100 }}
        initial={rail || reduced ? false : { opacity: 0, y: 42, rotateX: 14, scale: 0.97 }}
        whileInView={rail || reduced ? undefined : { opacity: 1, y: 0, rotateX: 0, scale: 1 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.8, delay: (index % 3) * 0.07, ease: EASE }}
      >
        <Link
          ref={ref}
          href={`/login?next=${encodeURIComponent(module.href)}`}
          onMouseMove={track}
          className="group relative flex h-full min-h-[178px] flex-col justify-between gap-8 px-5 py-5 text-white transition-colors duration-300 hover:bg-white/[0.035] sm:px-6 sm:py-6"
        >
          <span
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            style={{
              background:
                "radial-gradient(240px circle at var(--mx, 50%) var(--my, 50%), rgba(185,255,102,0.16), transparent 68%)",
            }}
            aria-hidden
          />
          <span
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            style={{
              backgroundImage:
                "linear-gradient(rgba(185,255,102,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(185,255,102,0.14) 1px, transparent 1px)",
              backgroundSize: "12px 12px",
            }}
            aria-hidden
          />
          <span className="pointer-events-none absolute left-0 top-0 h-2 w-2 bg-lime opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
          <span className="pointer-events-none absolute right-0 top-0 h-2 w-2 bg-lime opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
          <span className="pointer-events-none absolute bottom-0 left-0 h-2 w-2 bg-lime opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
          <span className="pointer-events-none absolute bottom-0 right-0 h-2 w-2 bg-lime opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
          {rail ? (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-[0.06]"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(185,255,102,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(185,255,102,0.8) 1px, transparent 1px)",
                backgroundSize: "18px 18px",
              }}
            />
          ) : null}
          {rail ? (
            <span
              aria-hidden
              className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 select-none font-mono text-[8rem] leading-none tracking-[-0.06em] text-white/[0.03]"
            >
              {String(index + 1).padStart(2, "0")}
            </span>
          ) : null}

          <div className="relative flex items-start justify-between gap-4">
            <motion.span
              className="flex h-7 w-7 items-center justify-center border border-white/15 bg-white/[0.04] font-mono text-[10px] tabular-nums text-white/40 transition-colors duration-300 group-hover:border-lime group-hover:bg-lime group-hover:text-ink"
              whileHover={reduced ? undefined : { rotate: -6 }}
            >
              {String(index + 1).padStart(2, "0")}
            </motion.span>
            <ArrowUpRight className="h-4 w-4 text-white/25 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-lime" />
          </div>

          {rail ? (
            <div className="pointer-events-none mx-auto grid w-[236px] grid-cols-12 gap-1" aria-hidden>
              {Array.from({ length: 48 }).map((_, cell) => {
                const lit = (cell * 7 + index * 11) % 13 < 6;
                return <span key={cell} className={cn("h-2 w-2", lit ? "bg-lime/55" : "bg-white/[0.06]")} />;
              })}
            </div>
          ) : null}

          <div className="relative">
            <p className="max-w-[24ch] text-[14.5px] font-medium leading-snug text-white">{module.name}</p>
            <p className="mt-2 max-w-[36ch] text-[12.5px] leading-[1.55] text-white/55">{module.body}</p>
            <p className="mt-3.5 flex items-center gap-1.5 font-mono text-[9px] leading-none text-white/35">
              <span className="h-1 w-1 bg-white/30 transition-colors group-hover:bg-lime" aria-hidden />
              {module.meta}
            </p>
            <div className="mt-2 flex gap-[2px]" aria-hidden>
              {Array.from({ length: 10 }).map((_, cell) => (
                <span
                  key={cell}
                  className={cn(
                    "h-1 w-2",
                    cell < 5 + (index % 5) ? "bg-lime/65" : "bg-white/10"
                  )}
                />
              ))}
            </div>
          </div>

          <span
            className="absolute inset-x-0 bottom-0 h-[2px] origin-left scale-x-0 bg-lime-deep transition-transform duration-300 group-hover:scale-x-100"
            aria-hidden
          />
        </Link>
      </motion.div>
    </li>
  );
}

function DemoCard({ rail = false }: { rail?: boolean }) {
  const reduced = useReducedMotion();

  return (
    <li className={cn("bg-lime", rail && "h-[min(64vh,500px)] w-[380px] shrink-0 border border-ink/15")}>
              <motion.div
                className="h-full"
                initial={rail || reduced ? false : { opacity: 0, y: 42, rotateX: 14, scale: 0.97 }}
                whileInView={rail || reduced ? undefined : { opacity: 1, y: 0, rotateX: 0, scale: 1 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.8, delay: 0.14, ease: EASE }}
                style={{ transformPerspective: 1100 }}
              >
                <Link
                  href="/login?next=/dashboard"
                  className="group relative flex h-full min-h-[178px] flex-col justify-between gap-8 overflow-hidden px-5 py-5 text-ink transition-colors hover:bg-lime-deep sm:px-6 sm:py-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="font-mono text-[10px] tabular-nums text-ink/50">09</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                  </div>
                  <div>
                    <p className="max-w-[20ch] text-[15px] font-medium leading-snug">
                      Walk the whole trail in the demo
                    </p>
                    <p className="mt-2 max-w-[32ch] text-[12.5px] leading-[1.55] text-ink/65">
                      Four accounts, one per role. Import, score, assign, verify.
                    </p>
                  </div>
                  <span
                    className="pointer-events-none absolute -bottom-10 -right-8 h-32 w-32 rounded-full border border-ink/15 transition-transform duration-500 group-hover:scale-125"
                    aria-hidden
                  />
                </Link>
              </motion.div>
    </li>  );
}

export function ModulesSection() {
  const section = useRef<HTMLElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [distance, setDistance] = useState(0);
  const [railPct, setRailPct] = useState(0);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ["start end", "end start"] });
  const { scrollYProgress: gridProgress } = useScroll({ target: grid, offset: ["start end", "end start"] });
  const wordX = useTransform(scrollYProgress, [0, 1], [60, -80]);
  const wordY = useTransform(scrollYProgress, [0, 1], [40, -40]);
  const ruleScale = useTransform(scrollYProgress, [0.05, 0.45], [0, 1]);
  const scanTop = useTransform(gridProgress, [0.08, 0.92], ["-12%", "112%"]);
  const railX = useMotionValue(0);

  const setTrack = useCallback((node: HTMLUListElement | null) => {
    track.current = node;
    if (node) setDistance(Math.max(0, node.scrollWidth - window.innerWidth));
  }, []);

  useEffect(() => {
    const measure = () => {
      const el = track.current;
      if (el) setDistance(Math.max(0, el.scrollWidth - window.innerWidth));
    };
    const onScroll = () => {
      const el = rail.current;
      if (!el || !isDesktop) return;
      const rect = el.getBoundingClientRect();
      const total = Math.max(1, el.offsetHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -rect.top / total));
      railX.set(-progress * distance);
      setRailPct(Math.round(progress * 100));
    };
    measure();
    onScroll();
    window.addEventListener("resize", measure);
    window.addEventListener("resize", onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("scroll", onScroll);
    };
  }, [distance, isDesktop, railX]);

  return (
    <section id="platform" ref={section} className="relative scroll-mt-16 bg-stock">
      {/* The chapter plate: ink, so the engine hands off without a seam. */}
      <div data-nav-dark className="relative isolate overflow-hidden bg-[#0b0c11] text-white">
        <div className="grain-dark pointer-events-none absolute inset-0" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.055]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(185,255,102,0.75) 1px, transparent 1px), linear-gradient(90deg, rgba(185,255,102,0.75) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <PixelScanlines opacity={0.07} period={4} />
        <div className="pointer-events-none absolute -right-32 -top-32 h-[440px] w-[440px] rounded-full bg-lime/[0.06] blur-[130px]" />

        <div className="relative mx-auto max-w-[1200px] px-6 pb-8 pt-14 lg:px-10 lg:pb-10 lg:pt-16">
          <Reveal>
            <SectionHead
              inverse
              index="02"
              label="Platform"
              lines={["Seven modules on", "one case record"]}
              description="Plus the executive command centre. Every figure on every screen is computed from the same rows, so a visit, a reminder and a receipt never disagree."
              meta="Each module opens in the demo"
            />
          </Reveal>

          <Reveal delay={0.08}>
            <div className="mt-8 flex flex-wrap items-end justify-between gap-6 border-t border-white/10 pt-5">
              <PortfolioWall />
              <div className="max-w-[280px]">
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/30">One row per account</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
                  145 accounts on one shared record. The wall is the book: verified, open and watch.
                </p>
              </div>
            </div>
          </Reveal>
        </div>

        <div className="relative border-t border-white/10 py-6">
          <motion.div style={{ x: reduced ? 0 : wordX }}>
            <MarqueeRow items={["Intake", "Allocate", "Remind", "Visit", "Verify", "Report"]} duration="42s" />
          </motion.div>
        </div>

        <div className="relative mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-6 pb-5 lg:px-10">
          <p className="font-mono text-[9.5px] uppercase leading-none tracking-[0.14em] text-white/30">
            One case · one trail
          </p>
          <p className="font-mono text-[9.5px] uppercase leading-none tracking-[0.14em] text-white/30">
            08 modules + command centre
          </p>
        </div>
      </div>

      {/* The grid */}
      <div ref={grid} data-nav-dark className="relative overflow-x-clip bg-[#0b0c11] text-white">
        <div className="pointer-events-none absolute inset-0 opacity-[0.1]">
          <PixelCanvas
            id="scifi/scanner"
            palette="lime"
            loop
            className="h-full w-full"
            style={{ mixBlendMode: "screen", opacity: 0.7 }}
          />
        </div>
        <PixelScanlines opacity={0.06} period={4} />
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 z-10 h-24 bg-gradient-to-b from-transparent via-lime/10 to-transparent"
          style={{ top: reduced ? undefined : scanTop }}
        />
        <motion.span
          aria-hidden
          className="pointer-events-none absolute -right-10 top-4 select-none font-mono text-[16rem] leading-none tracking-[-0.06em] text-white/[0.035] lg:text-[22rem]"
          style={{ x: reduced ? 0 : wordY }}
        >
          09
        </motion.span>

        <div className="relative mx-auto max-w-[1200px] px-6 py-12 lg:hidden lg:px-10 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-3 border-t border-white/10 pt-5">
            <p className="font-mono text-[10px] uppercase leading-none tracking-[0.14em] text-white/35">
              What sits under each step
            </p>
            <p className="hidden font-mono text-[10px] leading-none text-white/35 sm:block">
              Hover to inspect · open to enter
            </p>
          </div>

          <motion.span
            className="mt-3 block h-px origin-left bg-white/20"
            style={{ scaleX: reduced ? 1 : ruleScale }}
            aria-hidden
          />

          <ul
            className="relative mt-8 grid gap-px border border-white/10 bg-white/10 sm:grid-cols-2"
            style={{ perspective: 1200 }}
          >
            {MODULES.map((module, index) => (
              <ModuleCard key={module.name} module={module} index={index} />
            ))}

            <DemoCard />
          </ul>
        </div>

        {/* Desktop: vertical scroll pans the module rail horizontally. */}
        <div ref={rail} data-distance={distance} className="relative hidden h-[260vh] lg:block">
          <div className="sticky top-16 flex h-[calc(100svh-4rem)] flex-col overflow-hidden bg-[#0b0c11]">
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-6 py-4 lg:px-10">
              <p className="font-mono text-[10px] uppercase leading-none tracking-[0.14em] text-white/35">
                What sits under each step
              </p>
              <p className="font-mono text-[10px] uppercase leading-none tracking-[0.14em] text-white/35">
                Scroll to pan <span className="text-lime">→</span> <span className="ml-2 text-white/20">{railPct}%</span>
              </p>
            </div>
            <div className="relative min-h-0 flex-1 overflow-hidden">
              <motion.ul
                ref={setTrack}
                style={{ x: reduced ? 0 : railX }}
                className="flex h-full items-center gap-3 pl-6 pr-[42vw] lg:pl-10"
              >
                {MODULES.map((module, index) => (
                  <ModuleCard key={module.name} module={module} index={index} rail />
                ))}
                <DemoCard rail />
              </motion.ul>
              <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#0b0c11] to-transparent" />
              <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-[#0b0c11] to-transparent" />
            </div>
            <div className="shrink-0 border-t border-white/10 px-6 py-3 lg:px-10">
              <div className="h-1.5 overflow-hidden bg-white/10">
                <motion.div
                  className="h-full origin-left bg-lime"
                  style={{
                    scaleX: railPct / 100,
                    backgroundImage: "repeating-linear-gradient(to right, #b9ff66 0 6px, transparent 6px 8px)",
                  }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.12em] text-white/30">
                <span>09 panels · one case record</span>
                <span>Vertical scroll drives the rail</span>
              </div>
            </div>
          </div>
        </div>

        <div aria-hidden className="relative flex h-2 w-full overflow-hidden">
          {Array.from({ length: 48 }).map((_, index) => (
            <span key={index} className={cn("h-full flex-1", index % 2 === 0 ? "bg-lime" : "bg-[#0b0c11]")} />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 03 — Scoring                                                       */
/* ------------------------------------------------------------------ */

function ThresholdStrip() {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });

  return (
    <div ref={ref} className="mt-6 rounded-[10px] border border-ink/12 bg-white px-4 py-4">
      <div className="flex items-baseline justify-between font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
        <span>Composite</span>
        <span>threshold 55</span>
      </div>
      <div className="relative mt-3 h-2 rounded-full bg-ink/[0.07]">
        <motion.span
          className="absolute inset-y-0 left-0 rounded-full bg-ink/40"
          initial={reduced ? false : { width: 0 }}
          animate={inView || reduced ? { width: "55%" } : undefined}
          transition={{ duration: 1, ease: EASE }}
        />
        <span className="absolute inset-y-0 right-0 w-[45%] rounded-r-full bg-lime/60" aria-hidden />
        <motion.span
          className="absolute -top-1 h-4 w-[2px] bg-ink"
          initial={reduced ? false : { left: "0%" }}
          animate={inView || reduced ? { left: "62%" } : undefined}
          transition={{ duration: 1.1, delay: 0.15, ease: EASE }}
          aria-hidden
        />
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-4 font-mono text-[9px] leading-relaxed text-muted">
        <span className="text-ink/70">62 lands above the line and goes to field</span>
        <span>Below 55 goes to digital</span>
      </div>
    </div>
  );
}

export function ScoringSection() {
  const section = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ["start end", "end start"] });
  const rotate = useTransform(scrollYProgress, [0, 1], [-20, 70]);
  const ghostY = useTransform(scrollYProgress, [0, 1], [70, -70]);

  return (
    <section
      id="scoring"
      ref={section}
      className="relative isolate scroll-mt-16 overflow-hidden border-t border-ink/10 bg-stock-deep/50"
    >
      {/* Radial rule behind the panel, driven by the scroll. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -left-40 top-24 h-[520px] w-[520px] opacity-[0.16] lg:opacity-25"
        style={{ rotate: reduced ? 0 : rotate }}
      >
        <svg viewBox="0 0 200 200" className="h-full w-full">
          {[92, 72, 52, 32].map((r) => (
            <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="rgba(25,26,35,0.55)" strokeWidth="0.4" strokeDasharray="2 5" />
          ))}
          {[0, 45, 90, 135].map((a) => (
            <line key={a} x1="100" y1="100" x2="100" y2="8" stroke="rgba(25,26,35,0.4)" strokeWidth="0.4" transform={`rotate(${a} 100 100)`} />
          ))}
          <circle cx="100" cy="100" r="2" fill="rgba(25,26,35,0.65)" />
        </svg>
      </motion.div>

      <motion.span
        aria-hidden
        className="pointer-events-none absolute -right-6 top-10 select-none font-mono text-[15rem] leading-none tracking-[-0.06em] text-ink/[0.04] lg:text-[20rem]"
        style={{ y: reduced ? 0 : ghostY }}
      >
        62
      </motion.span>

      <div className="relative mx-auto max-w-[1200px] px-6 py-16 lg:px-10 lg:py-24">
        <Reveal>
          <SectionHead
            index="03"
            label="Scoring"
            lines={["A score you", "can defend"]}
            description="A weighted rule set scores each account. Weights, thresholds and the rule version are stored with the score, so a manager can see why a case went to the field rather than a reminder."
            meta="Deterministic · no trained model claimed"
          />
        </Reveal>

        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
          <Reveal delay={0.04}>
            <ScorePanel />
          </Reveal>

          <Reveal delay={0.08}>
            <div className="lg:pt-2">
              <p className="max-w-[42ch] text-[14.5px] leading-[1.7] text-ink/65">
                Every point is attributable. Inspect each factor&apos;s contribution, override the routing
                with a reason, and compare outcomes against a stored rule version.
              </p>

              <dl className="mt-7 border-t border-ink/12">
                {[
                  ["Weights", "6 factors, fixed per version"],
                  ["Explanation", "Stored with every score"],
                  ["Routing", "Field above 55, digital below"],
                  ["Overrides", "Reason required, audited"],
                ].map(([term, value], index) => (
                  <motion.div
                    key={term}
                    className="flex items-baseline justify-between gap-4 border-b border-ink/12 py-3"
                    initial={reduced ? false : { opacity: 0, x: -12 }}
                    whileInView={reduced ? undefined : { opacity: 1, x: 0 }}
                    viewport={{ once: true, margin: "-50px" }}
                    transition={{ duration: 0.5, delay: index * 0.06, ease: EASE }}
                  >
                    <dt className="text-[12px] text-ink/55">{term}</dt>
                    <dd className="text-right font-mono text-[10.5px] text-ink/80">{value}</dd>
                  </motion.div>
                ))}
              </dl>

              <ThresholdStrip />

              <div className="mt-5 flex items-start gap-3 rounded-[10px] border border-ink/12 bg-white px-4 py-3.5">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] bg-lime">
                  <Check className="h-2.5 w-2.5 text-ink" />
                </span>
                <p className="text-[12px] leading-[1.55] text-ink/60">
                  Routing decisions are reversible. An override keeps the original score intact and records
                  who changed it, when, and why.
                </p>
              </div>

              <div className="mt-5 overflow-hidden rounded-[10px] border border-ink/12">
                <div className="flex items-center justify-between border-b border-ink/10 bg-white px-4 py-2.5">
                  <p className="font-mono text-[9px] leading-none text-muted">Same rule set, two accounts</p>
                  <p className="font-mono text-[9px] leading-none text-muted">rules-1.0.0</p>
                </div>
                <div className="divide-y divide-ink/10">
                  {[
                    { id: "RIQ-2026-0115", score: 62, route: "Field recovery", note: "Above 55" },
                    { id: "RIQ-2026-0104", score: 41, route: "Digital reminder", note: "Below 55" },
                  ].map((row, index) => (
                    <motion.div
                      key={row.id}
                      className="flex items-center gap-4 bg-white px-4 py-3"
                      initial={reduced ? false : { opacity: 0, y: 8 }}
                      whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: "-40px" }}
                      transition={{ duration: 0.45, delay: 0.1 + index * 0.08, ease: EASE }}
                    >
                      <span className="font-mono text-[9.5px] text-ink/45">{row.id}</span>
                      <span className="ml-auto font-mono text-[11px] tabular-nums text-ink/80">
                        {row.score}
                      </span>
                      <span
                        className={`w-[104px] shrink-0 rounded-[3px] px-1.5 py-1 text-center text-[9px] font-medium leading-none ${
                          row.score > 55 ? "bg-lime text-ink" : "bg-ink/[0.06] text-ink/60"
                        }`}
                      >
                        {row.route}
                      </span>
                      <span className="w-[54px] shrink-0 text-right font-mono text-[8.5px] text-muted">
                        {row.note}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 04 — Security                                                      */
/* ------------------------------------------------------------------ */

function PermissionMatrix() {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const scan = useTransform(scrollYProgress, [0.15, 0.85], ["-10%", "110%"]);
  const inView = useInView(ref, { once: true, margin: "-60px" });

  return (
    <div ref={ref} className="relative overflow-hidden border border-white/10 bg-[#0b0c11] text-white">
      <PixelScanlines opacity={0.06} period={4} />
      <div className="pointer-events-none absolute inset-0 opacity-[0.08]">
        <PixelCanvas
          id="scifi/force-field"
          palette="lime"
          loop
          className="h-full w-full"
          style={{ mixBlendMode: "screen" }}
        />
      </div>
      <div className="relative flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5">
        <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-lime">Permission matrix</p>
        <p className="font-mono text-[9px] text-white/30">least privilege</p>
      </div>

      <div className="relative">
        {!reduced ? (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 z-10 h-10 bg-gradient-to-b from-lime/0 via-lime/25 to-lime/0"
            style={{ top: scan, opacity: inView ? 1 : 0 }}
          />
        ) : null}

        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-white/10 bg-white/[0.03]">
              <th className="px-5 py-2.5 text-[9px] font-medium tracking-[0.02em] text-white/35">Capability</th>
              {ROLE_HEADERS.map((role) => (
                <th
                  key={role}
                  className="px-2 py-2.5 text-center font-mono text-[9px] font-medium tracking-[0.02em] text-white/35"
                >
                  {role}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MATRIX.map((row, rowIndex) => (
              <tr
                key={row.capability}
                className="group border-b border-white/10 transition-colors last:border-0 hover:bg-lime/[0.04]"
              >
                <td className="px-5 py-3 text-[11.5px] text-white/65">{row.capability}</td>
                {row.roles.map((allowed, columnIndex) =>
                  allowed ? (
                    <td key={columnIndex} className="px-2 py-3 text-center">
                      <motion.span
                        className="mx-auto flex h-3.5 w-3.5 items-center justify-center bg-lime shadow-[0_0_10px_rgba(185,255,102,0.35)]"
                        initial={reduced ? false : { opacity: 0, scale: 0.2, rotate: -35 }}
                        whileInView={reduced ? undefined : { opacity: 1, scale: 1, rotate: 0 }}
                        viewport={{ once: true, margin: "-50px" }}
                        transition={{
                          type: "spring",
                          stiffness: 320,
                          damping: 18,
                          delay: 0.08 + (rowIndex + columnIndex) * 0.045,
                        }}
                      >
                        <Check className="h-2.5 w-2.5 text-ink" aria-label="Allowed" />
                      </motion.span>
                    </td>
                  ) : (
                    <td key={columnIndex} className="px-2 py-3 text-center">
                      <span className="font-mono text-[10px] text-white/20" aria-label="Not allowed">
                        ·
                      </span>
                    </td>
                  )
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="relative border-t border-white/10 px-5 py-3 font-mono text-[9px] leading-relaxed text-white/30">
        Agents see assigned cases · L2 branch · L1 region · Exec portfolio
      </p>
    </div>
  );
}

export function SecuritySection() {
  const section = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: section, offset: ["start end", "end start"] });
  const ghostY = useTransform(scrollYProgress, [0, 1], [-70, 50]);

  return (
    <section
      id="security"
      ref={section}
      className="relative isolate scroll-mt-16 overflow-hidden bg-stock"
    >
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -left-8 bottom-0 select-none whitespace-nowrap font-mono text-[7rem] uppercase leading-none tracking-[-0.05em] text-ink/[0.025] lg:text-[11rem]"
        style={{ y: reduced ? 0 : ghostY }}
      >
        Least privilege
      </motion.span>

      <div className="relative mx-auto max-w-[1200px] px-6 py-16 lg:px-10 lg:py-24">
        <Reveal>
          <SectionHead
            index="04"
            label="Security"
            lines={["Recovery data", "is sensitive"]}
            description="The data model enforces role-aware access, masked identifiers and an append-only audit trail. These controls are not added only in the interface."
            meta="Least privilege, enforced at the API"
          />
        </Reveal>

        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <Reveal delay={0.04}>
            <dl className="border-t border-ink/12">
              {CONTROLS.map((control, index) => (
                <motion.div
                  key={control.title}
                  className="group border-b border-ink/12 py-5"
                  initial={reduced ? false : { opacity: 0, x: -18 }}
                  whileInView={reduced ? undefined : { opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.55, delay: index * 0.07, ease: EASE }}
                >
                  <dt className="flex items-baseline gap-3 text-[14.5px] font-medium">
                    <span className="mt-1 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[2px] border border-ink/25 transition-colors group-hover:border-ink group-hover:bg-lime">
                      <Check className="h-2.5 w-2.5 text-ink" />
                    </span>
                    {control.title}
                  </dt>
                  <dd className="mt-1.5 max-w-[46ch] pl-[26px] text-[12.5px] leading-relaxed text-ink/60">
                    {control.body}
                  </dd>
                </motion.div>
              ))}
            </dl>
          </Reveal>

          <Reveal delay={0.08}>
            <PermissionMatrix />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 05 — CTA / demo note                                               */
/* ------------------------------------------------------------------ */

export function CtaSection() {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const ring = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const lift = useTransform(scrollYProgress, [0, 0.55], [26, 0]);
  const fade = useTransform(scrollYProgress, [0, 0.4], [0.4, 1]);
  const arrowX = useTransform(scrollYProgress, [0, 1], [30, -50]);
  const arrowY = useTransform(scrollYProgress, [0, 1], [20, -20]);
  const stripX = useTransform(scrollYProgress, [0, 1], [0, -220]);
  const ARROW = ["0000010", "0000001", "1111111", "0000001", "0000010"];

  return (
    <section
      id="contact"
      ref={ref}
      className="relative isolate scroll-mt-16 overflow-hidden bg-lime text-ink"
    >
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-[380px] w-[380px] rounded-full border border-ink/15"
        style={{ rotate: reduced ? 0 : ring, scale: reduced ? 1 : undefined }}
      >
        <span className="absolute inset-8 rounded-full border border-ink/12" />
        <span className="absolute inset-20 rounded-full border border-ink/10" />
      </motion.span>
      <span className="dot-grid pointer-events-none absolute inset-0 opacity-25" aria-hidden />
      <span aria-hidden className="absolute left-4 top-4 h-3 w-3 border-l-2 border-t-2 border-ink/30" />
      <span aria-hidden className="absolute right-4 top-4 h-3 w-3 border-r-2 border-t-2 border-ink/30" />
      <span aria-hidden className="absolute bottom-4 left-4 h-3 w-3 border-b-2 border-l-2 border-ink/30" />
      <span aria-hidden className="absolute bottom-4 right-4 h-3 w-3 border-b-2 border-r-2 border-ink/30" />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            "linear-gradient(45deg, rgba(25,26,35,0.5) 25%, transparent 25%, transparent 75%, rgba(25,26,35,0.5) 75%), linear-gradient(45deg, rgba(25,26,35,0.5) 25%, transparent 25%, transparent 75%, rgba(25,26,35,0.5) 75%)",
          backgroundSize: "16px 16px",
          backgroundPosition: "0 0, 8px 8px",
          maskImage: "linear-gradient(90deg, transparent 40%, black 100%)",
          WebkitMaskImage: "linear-gradient(90deg, transparent 40%, black 100%)",
        }}
      />
      <PixelScanlines opacity={0.05} period={4} />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute right-[360px] top-1/2 hidden -translate-y-1/2 opacity-[0.18] lg:block"
        style={{ x: reduced ? 0 : arrowX, y: reduced ? 0 : arrowY }}
      >
        <div className="grid grid-cols-7 gap-1">
          {ARROW.flatMap((row, rowIndex) =>
            row.split("").map((bit, columnIndex) => (
              <span
                key={`${rowIndex}-${columnIndex}`}
                className={cn("h-4 w-4", bit === "1" ? "bg-ink" : "bg-transparent")}
              />
            ))
          )}
        </div>
      </motion.div>
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 flex h-2 overflow-hidden opacity-40"
        style={{ x: reduced ? 0 : stripX }}
      >
        {Array.from({ length: 120 }).map((_, index) => (
          <span key={index} className={cn("h-full w-3 shrink-0", index % 3 === 0 ? "bg-ink/30" : "bg-transparent")} />
        ))}
      </motion.div>

      <div className="relative mx-auto max-w-[1200px] px-6 py-14 lg:px-10 lg:py-16">
        <motion.div
          style={{ y: reduced ? 0 : lift, opacity: reduced ? 1 : fade }}
          className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <p className="font-mono text-[10.5px] leading-none text-ink/55">05 / Demo</p>
            <MaskLines
              className="mt-4 max-w-[24ch] text-[clamp(1.7rem,3.1vw,2.4rem)] font-medium leading-[1.06] tracking-[-0.03em]"
              lines={["Work a case end to end"]}
            />
            <p className="mt-3.5 max-w-[54ch] text-[13.5px] leading-[1.65] text-ink/70">
              Import a portfolio, score a case, assign an agent, verify a sandbox payment and read the audit
              trail. Four accounts, one per role.
            </p>
          </div>
          <Magnetic strength={10}>
            <Link
              href="/login?next=/dashboard"
              className="group relative inline-flex h-12 shrink-0 items-center gap-2.5 overflow-hidden border border-ink bg-ink px-6 text-[13.5px] font-medium text-white shadow-[4px_4px_0_rgba(25,26,35,0.18)] transition-all hover:-translate-y-0.5 hover:shadow-[6px_6px_0_rgba(25,26,35,0.28)]"
            >
              <span className="relative">Open the demo</span>
              <ArrowRight className="relative h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              <span className="absolute inset-y-0 -left-full w-1/2 skew-x-[-18deg] bg-white/10 transition-transform duration-700 group-hover:translate-x-[320%]" aria-hidden />
            </Link>
          </Magnetic>
        </motion.div>
      </div>
    </section>
  );
}

export function DemoNote() {
  return (
    <section className="border-b border-ink/10">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-2.5 px-6 py-7 font-mono text-[10px] leading-relaxed text-muted sm:flex-row sm:items-center sm:justify-between lg:px-10">
        <p className="max-w-[64ch]">
          RecoverIQ is a demonstration product. No real bank partnership, credit bureau connection or live
          payment provider is implied.
        </p>
        <p className="shrink-0">Synthetic portfolio · 145 accounts</p>
      </div>
    </section>
  );
}
