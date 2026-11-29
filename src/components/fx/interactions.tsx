"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------ magnetic */

export function Magnetic({
  children,
  strength = 18,
  className,
}: {
  children: React.ReactNode;
  strength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    setOffset({ x: dx * strength, y: dy * strength });
  };

  return (
    <span
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={() => setOffset({ x: 0, y: 0 })}
      className={cn("inline-block", className)}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition: offset.x === 0 && offset.y === 0 ? "transform 420ms cubic-bezier(0.16,1,0.3,1)" : "transform 90ms linear",
      }}
    >
      {children}
    </span>
  );
}

/* --------------------------------------------------------------- tilt */

export function Tilt({
  children,
  max = 8,
  glare = true,
  className,
}: {
  children: React.ReactNode;
  max?: number;
  glare?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [t, setT] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, on: false });

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    setT({
      rx: (0.5 - py) * max * 2,
      ry: (px - 0.5) * max * 2,
      gx: px * 100,
      gy: py * 100,
      on: true,
    });
  };

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={() => setT({ rx: 0, ry: 0, gx: 50, gy: 50, on: false })}
      className={cn("relative [transform-style:preserve-3d]", className)}
      style={{
        transform: `perspective(900px) rotateX(${t.rx}deg) rotateY(${t.ry}deg) scale(${t.on ? 1.015 : 1})`,
        transition: t.on ? "transform 90ms linear" : "transform 500ms cubic-bezier(0.16,1,0.3,1)",
      }}
    >
      {children}
      {glare ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300"
          style={{
            opacity: t.on ? 0.5 : 0,
            background: `radial-gradient(320px circle at ${t.gx}% ${t.gy}%, rgba(185,255,102,0.22), transparent 62%)`,
          }}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------ counter */

export function CountUp({
  to,
  from = 0,
  duration = 1400,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
}: {
  to: number;
  from?: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(from);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(to);
      return;
    }
    let raf = 0;
    let started = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || started) return;
        started = true;
        const t0 = performance.now();
        const step = (now: number) => {
          const k = Math.min(1, (now - t0) / duration);
          const eased = 1 - Math.pow(1 - k, 3);
          setValue(from + (to - from) * eased);
          if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to, from, duration]);

  const shown = value.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {prefix}
      {shown}
      {suffix}
    </span>
  );
}

/* ------------------------------------------------------------ ticker */

export function PixelTicker({
  items,
  speed = 42,
  tone = "light",
  className,
}: {
  items: string[];
  speed?: number;
  tone?: "light" | "dark";
  className?: string;
}) {
  const [paused, setPaused] = useState(false);
  const row = [...items, ...items];
  const dark = tone === "dark";

  return (
    <div
      className={cn(
        "relative overflow-hidden border-y",
        dark ? "border-white/10 bg-transparent" : "border-ink/10 bg-white",
        className
      )}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
    >
      <div
        className="flex w-max items-center gap-6 py-2"
        style={{
          animation: `riq-marquee ${speed}s linear infinite`,
          animationPlayState: paused ? "paused" : "running",
        }}
      >
        {row.map((item, i) => (
          <span
            key={i}
            className={cn(
              "flex shrink-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.1em]",
              dark ? "text-white/45" : "text-ink/45"
            )}
          >
            <span className={cn("h-1 w-1 bg-lime", dark ? "ring-1 ring-white/20" : "ring-1 ring-ink/20")} />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- progress */

export function PixelProgress() {
  const [blocks, setBlocks] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      setBlocks(h > 0 ? Math.round((window.scrollY / h) * 40) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div aria-hidden className="fixed left-0 top-0 z-[95] flex w-full gap-px px-0">
      {Array.from({ length: 40 }).map((_, i) => (
        <span
          key={i}
          className="h-[3px] flex-1 transition-colors duration-150"
          style={{ background: i < blocks ? "var(--color-lime)" : "rgba(25,26,35,0.1)" }}
        />
      ))}
    </div>
  );
}

/* -------------------------------------------------------------- copy */

export function CopyChip({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard blocked */
    }
  }, [value]);

  return (
    <button
      type="button"
      onClick={copy}
      className="group inline-flex items-center gap-1.5 rounded-md border border-ink/12 bg-white px-2 py-1 font-mono text-[10px] text-ink/60 transition-colors hover:border-ink/40 hover:text-ink"
      aria-live="polite"
    >
      <span className="truncate">{label ?? value}</span>
      <span className={cn("text-[9px] uppercase tracking-[0.06em]", copied ? "text-ink" : "text-ink/35")}>
        {copied ? "copied" : "copy"}
      </span>
    </button>
  );
}
