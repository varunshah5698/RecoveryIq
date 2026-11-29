"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Minus, Plus } from "lucide-react";
import { PixelScanlines } from "@/components/fx/pixel-scanlines";
import { cn } from "@/lib/utils";

const FAQ = [
  {
    q: "What exactly is a case?",
    a: "One overdue loan account. The case is the single record every role works from — the borrower, the balance, the promises, the visits, the calls and the audit trail all hang off it. There is never a second copy of the account anywhere in the system.",
  },
  {
    q: "How is the risk score produced?",
    a: "Six weighted factors: days past due, missed EMIs, promise fulfilment, overdue share, contact recency and exposure band. The weights and the threshold live in a stored rule version. Re-scoring a case pins the version it used, so history is never rewritten.",
  },
  {
    q: "What stops two agents working the same account?",
    a: "The case row is the lock. Assignment is a state transition on that row with an append-only audit event behind it, and a unique constraint guarantees one case per loan account.",
  },
  {
    q: "What happens when a payment arrives?",
    a: "The sandbox gateway posts to a webhook, the transaction is reconciled, a receipt is issued, the case balance drops and the trail records it. Nothing is edited in place — the receipt and the event are both immutable.",
  },
  {
    q: "Can I see the raw trail?",
    a: "Yes. Compliance and audit exposes every event with actor, before and after state, and a hash chain. Database triggers reject updates and deletes on the audit table outright.",
  },
  {
    q: "Is any of this real money?",
    a: "No. The payment page is a sandbox with illustrative accounts. Card details are never collected, and the gateway is a stub that verifies a signed token.",
  },
];

export function FaqAccordion() {
  const [open, setOpen] = useState<number | null>(0);
  const reduced = useReducedMotion();

  return (
    <section id="faq" className="relative scroll-mt-28 overflow-hidden border-t border-ink/10 bg-stock">
      <PixelScanlines opacity={0.025} period={4} />
      <div className="relative mx-auto max-w-[1240px] px-6 py-16 lg:px-10 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div>
            <p className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink/45">
              <span className="h-1.5 w-1.5 bg-ink" />
              Questions
              <span className="ml-1 h-3 w-1.5 animate-pulse-soft bg-lime-deep" aria-hidden />
            </p>
            <h2 className="mt-4 text-[clamp(1.9rem,3.2vw,2.7rem)] font-medium leading-[1.03] tracking-[-0.04em] text-ink">
              The parts people ask about first.
            </h2>
            <p className="mt-3 max-w-sm text-[13.5px] leading-relaxed text-muted">
              Short answers, no marketing. If something is still unclear, the demo is the fastest
              way to see it.
            </p>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between border border-ink/15 bg-ink px-3 py-2 font-mono text-[9px] uppercase tracking-[0.1em] text-white/40">
              <span className="text-lime">faq.log</span>
              <span>{FAQ.length} entries · read-only</span>
            </div>
            <ul className="divide-y divide-ink/12 border-y border-ink/12">
            {FAQ.map((item, i) => {
              const isOpen = open === i;
              return (
                <motion.li
                  key={item.q}
                  initial={reduced ? false : { opacity: 0, x: -10 }}
                  whileInView={reduced ? undefined : { opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.45, delay: i * 0.04, ease: [0.16, 1, 0.3, 1] }}
                >
                  <h3>
                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? null : i)}
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${i}`}
                      className="flex w-full items-start justify-between gap-4 py-4 text-left"
                    >
                      <span className="flex items-start gap-3">
                        <span className="mt-1 font-mono text-[9.5px] tabular-nums text-ink/30">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="text-[13.5px] font-medium leading-snug text-ink">{item.q}</span>
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border transition-colors",
                          isOpen ? "border-ink bg-ink text-lime" : "border-ink/20 text-ink/45"
                        )}
                      >
                        {isOpen ? <Minus className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                      </span>
                    </button>
                  </h3>
                  <div
                    id={`faq-panel-${i}`}
                    hidden={!isOpen}
                    className="pb-4 pl-[26px] pr-8 text-[12.5px] leading-relaxed text-muted"
                  >
                    {item.a}
                  </div>
                </motion.li>
              );
            })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
