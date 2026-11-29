import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={cn("shrink-0", className)}
      aria-hidden
    >
      <rect width="40" height="40" rx="11.5" fill="#191A23" />
      <rect x="10.5" y="10.5" width="4.3" height="19" rx="2.15" fill="#B9FF66" />
      <path
        d="M14.8 11.6h5.8c4 0 6.3 2.3 6.3 5.2 0 2.8-1.8 4.8-4.8 5.2"
        fill="none"
        stroke="#B9FF66"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M22.1 22 28.2 28.1" stroke="#B9FF66" strokeWidth="4" strokeLinecap="round" />
      <path d="M30.1 30 24.5 28.3l3.8-3.8z" fill="#B9FF66" />
    </svg>
  );
}

export function Logo({
  href = "/",
  className,
  compact = false,
  inverse = false,
}: {
  href?: string;
  className?: string;
  compact?: boolean;
  inverse?: boolean;
}) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)} aria-label="RecoverIQ home">
      <LogoMark size={compact ? 30 : 34} />
      <span
        className={cn(
          "text-[19px] font-semibold leading-none tracking-[-0.045em]",
          inverse ? "text-white" : "text-ink"
        )}
      >
        Recover<span className="font-mono text-[0.86em] font-medium tracking-[-0.02em]">IQ</span>
      </span>
    </Link>
  );
}
