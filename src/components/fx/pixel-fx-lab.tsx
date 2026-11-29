"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Shuffle, Sliders, X } from "lucide-react";
import { PixelCanvas } from "@/components/fx/pixel-canvas";
import {
  PIXEL_CATEGORIES,
  PIXEL_EFFECT_IDS,
  type PixelCategory,
  type PixelEffectId,
} from "@/lib/pixel-effects.generated";
import {
  PIXEL_CATEGORY_LABELS,
  PIXEL_PALETTES,
  PIXEL_PALETTE_NAMES,
  effectLabel,
  effectCategory,
  type PixelPaletteName,
} from "@/lib/pixel-fx";
import { cn } from "@/lib/utils";

/** Only tiles on screen animate, so 244 effects never all run at once. */
function useInView<T extends HTMLElement>(rootMargin = "160px") {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);

  return { ref, visible };
}

function Tile({
  id,
  palette,
  scale,
  onOpen,
}: {
  id: PixelEffectId;
  palette: PixelPaletteName;
  scale: number;
  onOpen: () => void;
}) {
  const { ref, visible } = useInView<HTMLButtonElement>();
  const label = effectLabel(id);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      className="group relative flex flex-col overflow-hidden rounded-lg border border-ink/10 bg-[#0b0c11] text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-lime/60 hover:shadow-[0_10px_30px_-12px_rgba(185,255,102,0.5)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      aria-label={`Preview ${label}`}
    >
      <span className="relative flex aspect-[16/10] items-center justify-center overflow-hidden">
        <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(185,255,102,0.13),transparent_70%)]" />
        {visible ? (
          <PixelCanvas
            id={id}
            palette={palette}
            resolution={scale}
            loop
            className="h-full w-full object-contain"
            style={{ width: "100%", height: "100%", objectFit: "contain" }}
          />
        ) : null}
      </span>
      <span className="flex items-center justify-between gap-2 border-t border-white/8 px-2.5 py-1.5">
        <span className="truncate text-[10.5px] font-medium text-white/75 group-hover:text-white">{label}</span>
        <span className="shrink-0 font-mono text-[8.5px] uppercase tracking-[0.08em] text-white/30">
          {effectCategory(id)}
        </span>
      </span>
    </button>
  );
}

function Stage({
  id,
  palette,
  speed,
  scale,
  actor,
  paused,
  flip,
  onClose,
  onNext,
}: {
  id: PixelEffectId;
  palette: PixelPaletteName;
  speed: number;
  scale: number;
  actor: boolean;
  paused: boolean;
  flip: boolean;
  onClose: () => void;
  onNext: () => void;
}) {
  return (
    <div
      data-pixel-stage=""
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#05060a]/85 p-4 backdrop-blur-md"
    >
      <div className="relative w-full max-w-3xl overflow-hidden rounded-xl border border-white/12 bg-[#0b0c11]">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-1.5 w-1.5 shrink-0 bg-lime" />
            <p className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-white/50">
              {id}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onNext}
              className="rounded-md px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-white/50 hover:bg-white/10 hover:text-white"
            >
              Next
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="rounded-md p-1.5 text-white/50 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative flex aspect-[16/9] items-center justify-center bg-[radial-gradient(circle_at_50%_60%,rgba(185,255,102,0.08),transparent_70%)]">
          <PixelCanvas
            id={id}
            palette={palette}
            resolution={scale}
            speed={speed}
            actor={actor}
            paused={paused}
            options={{ flip }}
            loop
            className="h-full w-full"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              transform: "scale(1.75)",
              transformOrigin: "center",
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 px-4 py-2.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-white/40">
          <span>{effectCategory(id)}</span>
          <span className="text-white/20">·</span>
          <span>{PIXEL_PALETTE_NAMES.indexOf(palette) >= 0 ? palette : "custom"}</span>
          <span className="text-white/20">·</span>
          <span>{speed.toFixed(2)}×</span>
          <span className="text-white/20">·</span>
          <span>{scale}× scale</span>
          {actor ? <span className="text-lime">· actor</span> : null}
        </div>
      </div>
    </div>
  );
}

export function PixelFxLab() {
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [palette, setPalette] = useState<PixelPaletteName>("lime");
  const [scale, setScale] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [actor, setActor] = useState(false);
  const [paused, setPaused] = useState(false);
  const [flip, setFlip] = useState(false);
  const [openId, setOpenId] = useState<PixelEffectId | null>(null);
  const [seed, setSeed] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PIXEL_EFFECT_IDS.filter((id) => {
      if (category !== "all" && effectCategory(id) !== category) return false;
      if (!q) return true;
      return id.includes(q) || effectLabel(id).toLowerCase().includes(q);
    });
  }, [category, query]);

  const shuffle = useCallback(() => {
    const pick = PIXEL_EFFECT_IDS[Math.floor(Math.random() * PIXEL_EFFECT_IDS.length)];
    setSeed((s) => s + 1);
    setOpenId(pick);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openIndex = openId ? filtered.indexOf(openId) : -1;

  return (
    <section id="fx" className="relative scroll-mt-28 border-t border-ink/10 bg-stock-deep">
      <div className="mx-auto max-w-[1240px] px-6 py-16 lg:px-10 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <p className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink/45">
              <span className="h-1.5 w-1.5 bg-ink" />
              Pixel effect lab · {PIXEL_EFFECT_IDS.length} live effects
            </p>
            <h2 className="mt-4 text-[clamp(1.9rem,3.4vw,2.9rem)] font-medium leading-[1.02] tracking-[-0.04em] text-ink">
              Every state change gets a frame.
            </h2>
            <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-muted">
              A verified payment, a broken promise, a case that escalates — each one fires a pixel
              effect instead of a toast. Pick a palette, scrub the speed, and watch it play.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={shuffle}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink/15 bg-white px-3 text-[12px] font-medium text-ink transition-colors hover:border-ink/40"
            >
              <Shuffle className="h-3.5 w-3.5" /> Surprise me
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink/15 bg-white px-3 text-[12px] font-medium text-ink transition-colors hover:border-ink/40"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? "Play" : "Pause"}
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="mt-8 rounded-xl border border-ink/12 bg-white p-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <label className="flex min-w-[180px] flex-1 items-center gap-2">
              <span className="sr-only">Search effects</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 244 effects…"
                className="h-9 w-full rounded-lg border border-ink/15 bg-stock px-3 text-[12.5px] text-ink outline-none placeholder:text-ink/35 focus:border-ink/45"
              />
            </label>

            <div className="flex items-center gap-1.5">
              <Sliders className="h-3.5 w-3.5 text-ink/40" />
              <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink/45">Palette</span>
              <div className="flex items-center gap-1">
                {PIXEL_PALETTE_NAMES.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setPalette(name)}
                    aria-label={`${name} palette`}
                    aria-pressed={palette === name}
                    className={cn(
                      "h-6 w-6 overflow-hidden rounded-md border transition-transform hover:scale-110",
                      palette === name ? "border-ink ring-1 ring-ink/25" : "border-ink/15"
                    )}
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${PIXEL_PALETTES[name].slice(1).join(", ")})`,
                    }}
                  />
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink/45">Speed</span>
              <input
                type="range"
                min={0.25}
                max={2.5}
                step={0.25}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="h-1 w-20 cursor-pointer appearance-none rounded-full bg-ink/15 accent-ink"
                aria-label="Playback speed"
              />
              <span className="w-9 font-mono text-[10px] tabular-nums text-ink/55">{speed.toFixed(2)}×</span>
            </label>

            <label className="flex items-center gap-2">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink/45">Scale</span>
              <input
                type="range"
                min={1}
                max={3}
                step={1}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="h-1 w-16 cursor-pointer appearance-none rounded-full bg-ink/15 accent-ink"
                aria-label="Pixel scale"
              />
              <span className="w-6 font-mono text-[10px] tabular-nums text-ink/55">{scale}×</span>
            </label>

            <button
              type="button"
              onClick={() => setActor((a) => !a)}
              aria-pressed={actor}
              className={cn(
                "h-7 rounded-md border px-2 font-mono text-[9.5px] uppercase tracking-[0.08em] transition-colors",
                actor ? "border-ink bg-lime text-ink" : "border-ink/15 text-ink/50 hover:border-ink/40"
              )}
            >
              Actor
            </button>
            <button
              type="button"
              onClick={() => setFlip((f) => !f)}
              aria-pressed={flip}
              className={cn(
                "h-7 rounded-md border px-2 font-mono text-[9.5px] uppercase tracking-[0.08em] transition-colors",
                flip ? "border-ink bg-lime text-ink" : "border-ink/15 text-ink/50 hover:border-ink/40"
              )}
            >
              Mirror
            </button>
          </div>

          {/* Categories */}
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-ink/8 pt-3">
            <button
              type="button"
              onClick={() => setCategory("all")}
              aria-pressed={category === "all"}
              className={cn(
                "h-7 rounded-md border px-2.5 font-mono text-[9.5px] uppercase tracking-[0.06em] transition-colors",
                category === "all"
                  ? "border-ink bg-ink text-white"
                  : "border-ink/12 text-ink/50 hover:border-ink/35 hover:text-ink"
              )}
            >
              All {PIXEL_EFFECT_IDS.length}
            </button>
            {PIXEL_CATEGORIES.map((cat: PixelCategory) => {
              const count = PIXEL_EFFECT_IDS.filter((id) => effectCategory(id) === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  aria-pressed={category === cat}
                  title={PIXEL_CATEGORY_LABELS[cat]?.blurb}
                  className={cn(
                    "h-7 rounded-md border px-2.5 font-mono text-[9.5px] uppercase tracking-[0.06em] transition-colors",
                    category === cat
                      ? "border-ink bg-ink text-white"
                      : "border-ink/12 text-ink/50 hover:border-ink/35 hover:text-ink"
                  )}
                >
                  {PIXEL_CATEGORY_LABELS[cat]?.name ?? cat}
                  <span className="ml-1 text-ink/30">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grid */}
        <div className="mt-5 flex items-center justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/40">
            {filtered.length} effect{filtered.length === 1 ? "" : "s"}
            {category !== "all" ? ` · ${PIXEL_CATEGORY_LABELS[category]?.blurb ?? category}` : ""}
          </p>
          <p className="hidden font-mono text-[10px] uppercase tracking-[0.12em] text-ink/30 sm:block">
            click any tile to enlarge
          </p>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filtered.slice(0, 120).map((id) => (
            <Tile key={id} id={id} palette={palette} scale={scale} onOpen={() => setOpenId(id)} />
          ))}
        </div>

        {filtered.length > 120 ? (
          <p className="mt-4 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-ink/35">
            Showing 120 of {filtered.length} — narrow the search to see more
          </p>
        ) : null}

        <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9.5px] text-muted">
          <span>Pixel effects by</span>
          <a
            href="https://github.com/patch-gg/pixelfx"
            target="_blank"
            rel="noreferrer noopener"
            className="underline decoration-ink/25 underline-offset-2 hover:text-ink"
          >
            pixelfx
          </a>
          <span>(MIT)</span>
          <span className="text-line-soft">·</span>
          <span>Rendered on canvas at native resolution, upscaled nearest-neighbour.</span>
        </p>
      </div>

      {openId ? (
        <Stage
          key={`${openId}-${seed}`}
          id={openId}
          palette={palette}
          speed={speed}
          scale={scale}
          actor={actor}
          paused={paused}
          flip={flip}
          onClose={() => setOpenId(null)}
          onNext={() => {
            const next = filtered[(Math.max(0, openIndex) + 1) % Math.max(1, filtered.length)];
            if (next) setOpenId(next);
          }}
        />
      ) : null}
    </section>
  );
}
