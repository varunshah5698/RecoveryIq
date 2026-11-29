"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { ArrowRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

const links = [
  { href: "#trail", label: "How it works" },
  { href: "#platform", label: "Platform" },
  { href: "#scoring", label: "Scoring" },
  { href: "#security", label: "Security" },
];

export function MarketingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [overDark, setOverDark] = useState(true);
  const [open, setOpen] = useState(false);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 26, restDelta: 0.001 });

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
      // Any dark band behind the header (the engine and the handoff rail) keeps
      // the nav inverted. Measure the header itself so the 1px border can't
      // make this miss by a pixel.
      const header = document.querySelector("header");
      const probe = header ? header.getBoundingClientRect().height : 64;
      const overDarkBand = Array.from(
        document.querySelectorAll<HTMLElement>("[data-nav-dark]")
      ).some((region) => {
        const rect = region.getBoundingClientRect();
        return rect.top <= probe && rect.bottom > 0;
      });
      setOverDark(overDarkBand);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300",
        overDark
          ? "border-b border-white/10 bg-[#0b0c11]/92 backdrop-blur-xl"
          : scrolled
            ? "border-b border-ink/10 bg-stock/80 backdrop-blur-xl"
            : "border-b border-transparent bg-transparent"
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-6 px-6 lg:px-10">
        <div className="flex items-center gap-8">
          <Logo inverse={overDark} />
          <span className={cn("hidden h-3.5 w-px lg:block", overDark ? "bg-white/20" : "bg-ink/15")} aria-hidden />
          <nav className="hidden items-center gap-7 lg:flex" aria-label="Main">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className={cn(
                  "link-line text-[12.5px] transition-colors",
                  overDark ? "text-white/60 hover:text-white" : "text-ink/60 hover:text-ink"
                )}
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="hidden items-center gap-5 lg:flex">
          <Link
            href="/login"
            className={cn(
              "link-line text-[12.5px] transition-colors",
              overDark ? "text-white/60 hover:text-white" : "text-ink/60 hover:text-ink"
            )}
          >
            Sign in
          </Link>
          <Link
            href="/login?next=/dashboard"
            className={cn(
              "group inline-flex h-9 items-center gap-2 rounded-[8px] px-4 text-[12.5px] font-medium transition-colors",
              overDark ? "bg-lime text-ink hover:bg-lime/90" : "bg-ink text-white hover:bg-ink-soft"
            )}
          >
            Open the demo
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "rounded-[8px] border p-2 transition-colors lg:hidden",
            overDark ? "border-white/25 text-white hover:border-white/50" : "border-ink/15 hover:border-ink/30"
          )}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      <motion.div
        className="absolute inset-x-0 bottom-0 h-px origin-left bg-lime-deep"
        style={{ scaleX: progress }}
        aria-hidden
      />

      <AnimatePresence>
        {open ? (
          <motion.div
            className="fixed inset-x-0 top-16 z-50 h-[calc(100dvh-4rem)] overflow-y-auto border-t border-ink/12 bg-stock px-6 pb-10 pt-4 text-ink lg:hidden"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <nav className="flex flex-col" aria-label="Mobile">
              {links.map((link, index) => (
                <motion.a
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="flex items-baseline justify-between border-b border-ink/12 py-4"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04 + index * 0.05, duration: 0.3 }}
                >
                  <span className="text-[18px] font-medium tracking-[-0.02em]">{link.label}</span>
                  <span className="font-mono text-[10px] text-muted">0{index + 1}</span>
                </motion.a>
              ))}
            </nav>
            <div className="mt-6 flex flex-col gap-2.5">
              <Link
                href="/login?next=/dashboard"
                onClick={() => setOpen(false)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-[10px] bg-ink px-5 text-[13.5px] font-medium text-white"
              >
                Open the demo <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="inline-flex h-12 items-center justify-center rounded-[10px] border border-ink/15 text-[13.5px] font-medium"
              >
                Sign in
              </Link>
            </div>
            <p className="mt-6 font-mono text-[10px] leading-relaxed text-muted">
              Demonstration product · all borrower, portfolio and payment data is synthetic
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
