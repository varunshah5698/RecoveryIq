"use client";

import { useEffect, useRef, useState } from "react";
import {
  clearFrame,
  composite,
  createFrame,
  createFx,
  drawActor,
  painterFor,
  stockActor,
  type PixelFrame,
  type PixelFxInstance,
  type PixelFxModule,
} from "pixelfx";
import { PIXEL_EFFECT_LOADERS, type PixelEffectId } from "@/lib/pixel-effects.generated";
import { PIXEL_PALETTES, type PixelPaletteName } from "@/lib/pixel-fx";
import { cn } from "@/lib/utils";

export interface PixelCanvasProps {
  id: PixelEffectId;
  palette?: PixelPaletteName | string[];
  /** Multiplies the effect's native resolution. 1 = one canvas pixel per effect pixel. */
  resolution?: number;
  /** Multiplies playback speed. */
  speed?: number;
  /** Overrides the effect's own loop flag. */
  loop?: boolean;
  /** Renders the stock character for effects drawn on a body. Off by default. */
  actor?: boolean;
  /** Freeze on a single frame (t in seconds). */
  seek?: number;
  paused?: boolean;
  /** Adds an extra CSS scale on top of the native pixel size. */
  pixelScale?: number;
  className?: string;
  style?: React.CSSProperties;
  onReady?: (meta: PixelFxModule["meta"]) => void;
  onDone?: () => void;
  /** Extra options handed to the effect (flip, angle, seed, effect-specific knobs). */
  options?: Record<string, unknown>;
}

/**
 * Runs one pixelfx effect on a small canvas and upscales it with nearest-neighbour
 * sampling, so it stays crisp pixel art at any size.
 */
export function PixelCanvas({
  id,
  palette = "lime",
  resolution = 1,
  speed = 1,
  loop,
  actor = false,
  seek,
  paused = false,
  pixelScale,
  className,
  style,
  onReady,
  onDone,
  options,
}: PixelCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [meta, setMeta] = useState<PixelFxModule["meta"] | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let raf = 0;
    let inst: PixelFxInstance | null = null;
    let frame: PixelFrame | null = null;
    let img: ImageData | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let mod: PixelFxModule | null = null;

    const colors = Array.isArray(palette) ? palette : PIXEL_PALETTES[palette];

    const draw = () => {
      if (!inst || !frame || !img || !ctx || !mod) return;
      const f = clearFrame(frame);
      inst.draw(f, "back");
      if (actor && mod.meta?.actor) {
        const a = stockActor(mod.meta.actor === 2 ? 2 : 1);
        drawActor(
          painterFor(f).place(inst.options.x ?? 0, inst.options.y ?? 0, !!inst.options.flip),
          a,
          1
        );
      }
      inst.draw(f, "front");
      composite(f, img.data, null);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.putImageData(img, 0, 0);
    };

    PIXEL_EFFECT_LOADERS[id]()
      .then((loaded) => {
        if (cancelled || !canvas) return;
        mod = loaded;
        const m = loaded.meta;
        if (!m) return;
        setMeta(m);
        onReady?.(m);

        const [nw, nh] = m.size;
        const W = Math.max(1, Math.round(nw * resolution));
        const H = Math.max(1, Math.round(nh * resolution));
        const k = resolution;
        const ox = m.origin[0] * k;
        const oy = m.origin[1] * k;

        canvas.width = W;
        canvas.height = H;
        ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.imageSmoothingEnabled = false;

        frame = createFrame(W, H);
        img = ctx.createImageData(W, H);

        inst = createFx(loaded, {
          x: Math.floor((W - nw * k) / 2) + ox,
          y: Math.floor((H - nh * k) / 2) + oy,
          palette: colors as string[],
          ...options,
        });

        const step = 1 / (m.fps ?? 30);
        const shouldLoop = loop ?? !!m.loop;

        if (seek != null) {
          inst.update(seek);
          draw();
          return;
        }

        if (paused) {
          draw();
          return;
        }

        let acc = 0;
        let last = performance.now();
        let waited = 0;
        let ended = false;

        const tick = (now: number) => {
          if (cancelled || !inst || !m) return;
          const dt = Math.min(0.1, (now - last) / 1000);
          last = now;
          acc = Math.min(acc + dt * speed, 0.25);
          let moved = false;

          while (acc >= step) {
            acc -= step;
            if (!shouldLoop && inst.done()) {
              waited += step;
              if (waited > 0.5) {
                if (ended) return;
                ended = true;
                onDone?.();
                return;
              }
            } else {
              inst.update(step);
            }
            moved = true;
          }

          if (moved) draw();
          raf = requestAnimationFrame(tick);
        };

        draw();
        raf = requestAnimationFrame(tick);
      })
      .catch(() => {
        /* an effect that fails to load simply stays invisible */
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, resolution, speed, loop, actor, seek, paused, Array.isArray(palette) ? palette.join(",") : palette]);

  return (
    <canvas
      ref={canvasRef}
      data-pixel-effect={id}
      aria-hidden
      className={cn("block", className)}
      style={{
        imageRendering: "pixelated",
        ...(pixelScale ? { width: meta ? meta.size[0] * pixelScale : undefined, height: meta ? meta.size[1] * pixelScale : undefined } : null),
        ...style,
      }}
    />
  );
}
