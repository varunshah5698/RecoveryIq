"use client";

import { useEffect, useState } from "react";
import { Keyboard } from "lucide-react";

const SHORTCUTS: { keys: string[]; label: string; group: string }[] = [
  { keys: ["⌘", "K"], label: "Jump anywhere", group: "Navigate" },
  { keys: ["G", "H"], label: "Back to the hero", group: "Navigate" },
  { keys: ["G", "L"], label: "Interaction lab", group: "Navigate" },
  { keys: ["G", "S"], label: "Scoring", group: "Navigate" },
  { keys: ["G", "C"], label: "Open the demo", group: "Navigate" },
  { keys: ["?"], label: "This panel", group: "Help" },
  { keys: ["⌘", "M"], label: "Toggle calm motion", group: "Playback" },
  { keys: ["Esc"], label: "Close any overlay", group: "Help" },
];

function scrollTo(id: string) {
  const el = document.querySelector(id);
  el?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function ShortcutOverlay() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let chord = false;
    let timer = 0;

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;

      if (e.key === "Escape") {
        setOpen(false);
        return;
      }

      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }

      if (e.key.toLowerCase() === "g" && !e.metaKey && !e.ctrlKey) {
        chord = true;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          chord = false;
        }, 900);
        return;
      }

      if (chord) {
        chord = false;
        const map: Record<string, string> = {
          h: "#trail",
          l: "#lab",
          s: "#scoring",
        };
        const id = map[e.key.toLowerCase()];
        if (id) {
          e.preventDefault();
          scrollTo(id);
        }
        return;
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Keyboard shortcuts"
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-ink/15 bg-white/90 text-ink/60 shadow-lg backdrop-blur transition-colors hover:border-ink/40 hover:text-ink"
      >
        <Keyboard className="h-4 w-4" />
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#05060a]/60 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard shortcuts"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-xl border border-ink/15 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink/45">Shortcuts</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="font-mono text-[9px] uppercase tracking-[0.06em] text-ink/40 hover:text-ink"
              >
                close
              </button>
            </div>
            <ul className="divide-y divide-ink/8 px-4">
              {SHORTCUTS.map((s) => (
                <li key={s.label} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-[12px] text-ink/75">{s.label}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {s.keys.map((k) => (
                      <kbd
                        key={k}
                        className="min-w-[22px] rounded border border-ink/15 bg-stock px-1.5 py-0.5 text-center font-mono text-[9.5px] text-ink/60"
                      >
                        {k}
                      </kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
            <p className="border-t border-ink/10 px-4 py-2.5 text-[9.5px] text-ink/35">
              Press <kbd className="rounded border border-ink/15 px-1 font-mono">?</kbd> any time to reopen.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
