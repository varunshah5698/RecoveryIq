"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Command, CornerDownLeft, Search } from "lucide-react";
import { cn } from "@/lib/utils";

interface Item {
  id: string;
  label: string;
  group: string;
  run: () => void;
  hint?: string;
}

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
  }, []);

  const go = useCallback(
    (href: string) => {
      close();
      if (href.startsWith("#")) {
        const el = document.querySelector(href);
        el?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        router.push(href);
      }
    },
    [close, router]
  );

  const items = useMemo<Item[]>(() => {
    const nav: Item[] = [
      { id: "demo", label: "Open the demo", group: "Go", run: () => go("/login"), hint: "login" },
      { id: "how", label: "How it works", group: "Go", run: () => go("#trail"), hint: "scroll engine" },
      { id: "platform", label: "Platform modules", group: "Go", run: () => go("#modules") },
      { id: "scoring", label: "Scoring", group: "Go", run: () => go("#scoring") },
      { id: "security", label: "Security & audit", group: "Go", run: () => go("#security") },
      { id: "dashboard", label: "Command centre", group: "Go", run: () => go("/dashboard"), hint: "requires sign-in" },
      { id: "portfolio", label: "Portfolio & cases", group: "Go", run: () => go("/portfolio") },
      { id: "risk", label: "Risk intelligence", group: "Go", run: () => go("/risk") },
      { id: "field", label: "Field operations", group: "Go", run: () => go("/field") },
      { id: "payments", label: "Payments & PTP", group: "Go", run: () => go("/payments") },
      { id: "sentiment", label: "Borrower sentiment", group: "Go", run: () => go("/sentiment") },
      { id: "compliance", label: "Compliance & audit", group: "Go", run: () => go("/compliance") },
    ];
    return nav;
  }, [go]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => i.label.toLowerCase().includes(q) || (i.hint ?? "").toLowerCase().includes(q));
  }, [items, query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(filtered.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      filtered[active]?.run();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open command palette"
        className="hidden h-10 w-10 items-center justify-center rounded-lg border border-ink/15 bg-white/90 text-ink/55 shadow-lg backdrop-blur transition-colors hover:border-ink/40 hover:text-ink lg:flex"
      >
        <Command className="h-4 w-4" />
        <span className="sr-only">Command palette</span>
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[110] flex items-start justify-center bg-[#05060a]/60 p-4 pt-[14vh] backdrop-blur-sm"
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-xl border border-ink/15 bg-white shadow-2xl"
          >
            <div className="flex items-center gap-2 border-b border-ink/10 px-3.5 py-3">
              <Search className="h-4 w-4 shrink-0 text-ink/35" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onKeyDown}
                placeholder="Jump to a page or section…"
                className="w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-ink/35"
              />
              <kbd className="shrink-0 rounded border border-ink/15 px-1.5 py-0.5 font-mono text-[9px] text-ink/40">
                esc
              </kbd>
            </div>

            <ul className="max-h-[52vh] overflow-y-auto p-1.5">
              {filtered.length === 0 ? (
                <li className="px-3 py-6 text-center text-[12px] text-muted">Nothing matches that.</li>
              ) : (
                filtered.map((item, i) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(i)}
                      onClick={item.run}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                        i === active ? "bg-ink text-white" : "text-ink hover:bg-mist"
                      )}
                    >
                      <span
                        className={cn(
                          "font-mono text-[8.5px] uppercase tracking-[0.08em]",
                          i === active ? "text-white/40" : "text-ink/30"
                        )}
                      >
                        {item.group}
                      </span>
                      <span className="flex-1 truncate text-[12.5px]">{item.label}</span>
                      {item.hint ? (
                        <span
                          className={cn(
                            "shrink-0 font-mono text-[9px] uppercase tracking-[0.04em]",
                            i === active ? "text-white/35" : "text-ink/25"
                          )}
                        >
                          {item.hint}
                        </span>
                      ) : null}
                      {i === active ? <CornerDownLeft className="h-3 w-3 shrink-0 text-white/40" /> : null}
                    </button>
                  </li>
                ))
              )}
            </ul>

            <div className="flex items-center justify-between border-t border-ink/10 px-3.5 py-2 font-mono text-[9px] uppercase tracking-[0.08em] text-ink/30">
              <span>↑↓ navigate · ↵ open</span>
              <span>esc to close</span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
