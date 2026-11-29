"use client";

import { useEffect, useState } from "react";
import { Palette } from "lucide-react";
import { cn } from "@/lib/utils";

const THEMES = [
  { id: "lime", name: "Lime", accent: "#b9ff66", deep: "#9be84a", soft: "#e9ffd1" },
  { id: "ice", name: "Ice", accent: "#8fe3f0", deep: "#5cc9dd", soft: "#dcf7fc" },
  { id: "ember", name: "Ember", accent: "#fbb03b", deep: "#e8912a", soft: "#fdedd2" },
  { id: "bloom", name: "Bloom", accent: "#e07ce8", deep: "#c45ccc", soft: "#f9e2fb" },
  { id: "gold", name: "Gold", accent: "#f7d763", deep: "#e2bf3d", soft: "#fdf6d8" },
] as const;

type ThemeId = (typeof THEMES)[number]["id"];
const KEY = "riq-accent";

export function AccentSwitcher() {
  const [theme, setTheme] = useState<ThemeId>("lime");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const saved = (localStorage.getItem(KEY) as ThemeId | null) ?? "lime";
    if (THEMES.some((t) => t.id === saved)) apply(saved);
  }, []);

  function apply(id: ThemeId) {
    const t = THEMES.find((x) => x.id === id);
    if (!t) return;
    const root = document.documentElement;
    root.style.setProperty("--color-lime", t.accent);
    root.style.setProperty("--color-lime-deep", t.deep);
    root.style.setProperty("--color-lime-soft", t.soft);
    setTheme(id);
    localStorage.setItem(KEY, id);
  }

  return (
    <div className="hidden lg:block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Change accent colour"
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-ink/15 bg-white/90 text-ink/60 shadow-lg backdrop-blur transition-colors hover:border-ink/40 hover:text-ink"
      >
        <Palette className="h-4 w-4" />
      </button>

      {open ? (
        <div className="absolute bottom-0 right-12 w-44 rounded-xl border border-ink/15 bg-white p-2 shadow-xl">
          <p className="px-1 pb-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink/35">Accent</p>
          <ul className="space-y-0.5">
            {THEMES.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => apply(t.id)}
                  aria-pressed={theme === t.id}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left transition-colors",
                    theme === t.id ? "bg-ink text-white" : "text-ink hover:bg-mist"
                  )}
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-sm border border-ink/20"
                    style={{ background: t.accent }}
                  />
                  <span className="text-[11.5px]">{t.name}</span>
                  {theme === t.id ? (
                    <span className="ml-auto font-mono text-[8.5px] uppercase tracking-[0.06em] text-white/40">on</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
