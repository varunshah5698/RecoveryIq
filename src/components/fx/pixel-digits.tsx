import { cn } from "@/lib/utils";

const FONT: Record<string, string[]> = {
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"],
  "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"],
  "7": ["111", "001", "001", "001", "001"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "111"],
};

const TONES = {
  lime: "bg-lime",
  ink: "bg-ink",
  white: "bg-white",
} as const;

/** Chunky 3×5 bitmap digits. The number is still read out by assistive tech. */
export function PixelDigits({
  value,
  size = 9,
  tone = "lime",
  className,
}: {
  value: number | string;
  size?: number;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  const text = String(value);
  return (
    <span
      role="img"
      aria-label={text}
      className={cn("inline-flex items-end gap-[0.45em] leading-none", className)}
    >
      {text.split("").map((char, index) => {
        const glyph = FONT[char];
        if (!glyph) return null;
        return (
          <span key={`${char}-${index}`} className="inline-grid grid-cols-3 gap-[2px]" aria-hidden>
            {glyph.flatMap((row, rowIndex) =>
              row.split("").map((bit, columnIndex) => (
                <span
                  key={`${rowIndex}-${columnIndex}`}
                  className={cn(bit === "1" ? TONES[tone] : "bg-transparent")}
                  style={{ width: size, height: size }}
                />
              ))
            )}
          </span>
        );
      })}
    </span>
  );
}

/** Segmented pixel bar. No smooth fills — the value snaps to discrete blocks. */
export function PixelBar({
  value,
  max = 100,
  blocks = 12,
  tone = "ink",
  className,
}: {
  value: number;
  max?: number;
  blocks?: number;
  tone?: "lime" | "ink" | "white";
  className?: string;
}) {
  const filled = Math.max(0, Math.min(blocks, Math.round((value / Math.max(1, max)) * blocks)));
  return (
    <span className={cn("flex gap-[2px]", className)} aria-hidden>
      {Array.from({ length: blocks }).map((_, index) => (
        <span
          key={index}
          className={cn(
            "h-1.5 flex-1",
            index < filled ? TONES[tone] : tone === "ink" ? "bg-ink/10" : "bg-white/15"
          )}
        />
      ))}
    </span>
  );
}
