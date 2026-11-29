import { cn } from "@/lib/utils";

/**
 * A crisp CRT scanline veil. Uses a repeating gradient at an integer pixel
 * period so it stays sharp on every display instead of shimmering.
 */
export function PixelScanlines({
  className,
  opacity = 0.16,
  period = 4,
}: {
  className?: string;
  opacity?: number;
  period?: number;
}) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0", className)}
      style={{
        opacity,
        backgroundImage: `repeating-linear-gradient(to bottom, rgba(255,255,255,0.5) 0px, rgba(255,255,255,0.5) 1px, transparent 1px, transparent ${period}px)`,
        backgroundSize: `100% ${period}px`,
        mixBlendMode: "overlay",
      }}
    />
  );
}
