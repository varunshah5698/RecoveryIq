"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

/** A page-level beam head travelling down the left edge as the page scrolls. */
export function PageBeam() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(false);
  const { scrollYProgress } = useScroll();
  const top = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  useEffect(() => {
    const onScroll = () => {
      const trail = document.getElementById("trail");
      setActive(trail ? trail.getBoundingClientRect().bottom < window.innerHeight * 0.45 : false);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  if (reduced || !active) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-y-0 left-0 z-40 hidden w-px bg-gradient-to-b from-transparent via-ink/10 to-transparent lg:block"
    >
      <motion.span
        className="absolute -left-[2px] h-12 w-[5px] bg-lime shadow-[0_0_24px_5px_rgba(185,255,102,.45)]"
        style={{ top }}
      />
    </div>
  );
}
