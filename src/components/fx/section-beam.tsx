"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * A scanning beam that crosses the section from right to left as the section
 * travels through the viewport. It is purely visual: the content beneath stays
 * readable, while the beam gives the scroll a physical direction.
 */
export function SectionBeam({
  children,
  tone = "light",
  className,
}: {
  children: React.ReactNode;
  tone?: "light" | "dark";
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const left = useTransform(scrollYProgress, [0, 1], ["108%", "-8%"]);
  const opacity = useTransform(scrollYProgress, [0, 0.08, 0.92, 1], [0, 1, 1, 0]);

  return (
    <div ref={ref} className={cn("relative overflow-x-clip", className)}>
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 z-30 w-px -translate-x-1/2"
        style={{ left: reduced ? "50%" : left, opacity: reduced ? 0 : opacity }}
      >
        <span
          className={cn(
            "absolute inset-y-0 left-1/2 w-px -translate-x-1/2",
            tone === "dark" ? "bg-lime" : "bg-ink/70"
          )}
        />
        <span className="absolute inset-y-0 left-1/2 w-24 -translate-x-1/2 bg-gradient-to-r from-transparent via-lime/20 to-transparent" />
        <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 bg-lime shadow-[0_0_14px_rgba(185,255,102,.9)]" />
        <span className="absolute bottom-0 left-1/2 h-2 w-2 -translate-x-1/2 bg-lime shadow-[0_0_14px_rgba(185,255,102,.9)]" />
        <span className="absolute inset-y-0 left-1/2 w-2 -translate-x-1/2 bg-[repeating-linear-gradient(to_bottom,rgba(185,255,102,.5)_0_2px,transparent_2px_10px)] opacity-50" />
      </motion.div>
      {children}
    </div>
  );
}
