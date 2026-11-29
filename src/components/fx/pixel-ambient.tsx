"use client";

import { PixelCanvas } from "@/components/fx/pixel-canvas";
import { cn } from "@/lib/utils";
import type { PixelEffectId } from "@/lib/pixel-effects.generated";
import type { PixelPaletteName } from "@/lib/pixel-fx";

export interface PixelLayer {
  id: PixelEffectId;
  palette?: PixelPaletteName | string[];
  opacity?: number;
  blend?: "screen" | "plus-lighter" | "normal" | "soft-light" | "overlay" | "multiply" | "darken";
  speed?: number;
  resolution?: number;
  className?: string;
}

/**
 * Full-bleed ambient pixel weather. Each layer is its own low-resolution canvas
 * stretched over the section, so the whole thing costs a handful of tiny frames.
 */
export function PixelAmbient({
  layers,
  className,
}: {
  layers: PixelLayer[];
  className?: string;
}) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)} aria-hidden>
      {layers.map((layer, i) => (
        <PixelCanvas
          key={`${layer.id}-${i}`}
          id={layer.id}
          palette={layer.palette ?? "lime"}
          speed={layer.speed ?? 1}
          resolution={layer.resolution ?? 1}
          loop
          className={cn("absolute inset-0 h-full w-full", layer.className)}
          style={{
            opacity: layer.opacity ?? 0.5,
            mixBlendMode: layer.blend ?? "screen",
          }}
        />
      ))}
    </div>
  );
}
