"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Settings2, Volume2, VolumeX } from "lucide-react";
import { usePrefs, useTick } from "@/components/fx/prefs";
import { cn } from "@/lib/utils";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-[11.5px] text-ink/70">{label}</span>
      {children}
    </div>
  );
}

function Seg({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  label: string;
}) {
  return (
    <div className="flex overflow-hidden rounded-md border border-ink/15" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          aria-pressed={value === o.id}
          className={cn(
            "px-2 py-1 font-mono text-[9px] uppercase tracking-[0.06em] transition-colors",
            value === o.id ? "bg-ink text-white" : "text-ink/45 hover:text-ink"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SettingsDock() {
  const prefs = usePrefs();
  const tick = useTick();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="hidden lg:block">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          tick(720);
        }}
        aria-expanded={open}
        aria-label="Display settings"
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-ink/15 bg-white/90 text-ink/60 shadow-lg backdrop-blur transition-colors hover:border-ink/40 hover:text-ink"
      >
        <Settings2 className="h-4 w-4" />
      </button>

      {open ? (
        <div className="absolute bottom-0 right-12 w-60 rounded-xl border border-ink/15 bg-white p-3 shadow-xl">
          <div className="mb-1 flex items-center justify-between">
            <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink/35">Display</p>
            <button
              type="button"
              onClick={prefs.reset}
              className="inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.06em] text-ink/40 hover:text-ink"
            >
              <RotateCcw className="h-2.5 w-2.5" /> reset
            </button>
          </div>

          <Row label="Density">
            <Seg
              label="Density"
              value={prefs.density}
              onChange={(id) => prefs.set("density", id as "comfortable" | "compact")}
              options={[
                { id: "comfortable", label: "Roomy" },
                { id: "compact", label: "Tight" },
              ]}
            />
          </Row>

          <Row label="Motion">
            <Seg
              label="Motion"
              value={prefs.motion}
              onChange={(id) => prefs.set("motion", id as "full" | "calm")}
              options={[
                { id: "full", label: "Full" },
                { id: "calm", label: "Calm" },
              ]}
            />
          </Row>

          <Row label="Grain">
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={prefs.grain}
              onChange={(e) => prefs.set("grain", Number(e.target.value))}
              aria-label="Grain intensity"
              className="riq-range h-1 w-24 cursor-pointer appearance-none rounded-full"
              style={{
                background: `linear-gradient(to right, var(--color-ink) ${prefs.grain * 100}%, rgba(25,26,35,0.12) ${prefs.grain * 100}%)`,
              }}
            />
          </Row>

          <Row label="Pixel cursor">
            <button
              type="button"
              onClick={() => prefs.set("cursor", !prefs.cursor)}
              aria-pressed={prefs.cursor}
              className={cn(
                "h-6 w-11 rounded-full border transition-colors",
                prefs.cursor ? "border-ink bg-ink" : "border-ink/20 bg-mist"
              )}
            >
              <span
                className={cn(
                  "block h-3.5 w-3.5 rounded-full bg-white transition-transform",
                  prefs.cursor ? "translate-x-[22px]" : "translate-x-[3px]"
                )}
              />
            </button>
          </Row>

          <Row label="Sound">
            <button
              type="button"
              onClick={() => prefs.set("sound", !prefs.sound)}
              aria-pressed={prefs.sound}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[9px] uppercase tracking-[0.06em] transition-colors",
                prefs.sound ? "border-ink bg-lime text-ink" : "border-ink/15 text-ink/45"
              )}
            >
              {prefs.sound ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
              {prefs.sound ? "on" : "off"}
            </button>
          </Row>

          <p className="mt-2 border-t border-ink/8 pt-2 text-[9.5px] leading-snug text-ink/35">
            Preferences persist in this browser only.
          </p>
        </div>
      ) : null}
    </div>
  );
}
