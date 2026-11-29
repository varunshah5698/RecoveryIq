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
      <rect width="40" height="40" rx="12" fill="#191A23" />
      <path
        d="M11 27.5V12.5h9.2c4.1 0 6.8 2.4 6.8 6.1 0 3-1.8 5.2-4.7 5.9l5 3h-5.6l-4.3-2.8h-2v2.8H11Zm4.4-6.6h4.3c1.8 0 2.9-1 2.9-2.5s-1.1-2.4-2.9-2.4h-4.3v4.9Z"
        fill="#B9FF66"
      />
      <circle cx="29.5" cy="12.5" r="3" fill="#B9FF66" />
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
      <span className={cn("text-[19px] font-semibold tracking-[-0.04em]", inverse ? "text-white" : "text-ink")}>
        Recover<span className="relative">IQ</span>
      </span>
    </Link>
  );
}
