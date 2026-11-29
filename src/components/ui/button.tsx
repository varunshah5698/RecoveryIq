import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "dark" | "outline" | "ghost" | "danger" | "soft";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary:
    "bg-lime text-ink border-ink hover:-translate-y-0.5 hover:shadow-[0_4px_0_#191a23] active:translate-y-0 active:shadow-none",
  dark: "bg-ink text-white border-ink hover:-translate-y-0.5 hover:shadow-[0_4px_0_#b9ff66] active:translate-y-0 active:shadow-none",
  outline: "bg-white text-ink border-ink hover:bg-mist",
  ghost: "bg-transparent text-ink border-transparent hover:bg-mist",
  danger: "bg-white text-coral border-coral hover:bg-[#FBEAE4]",
  soft: "bg-mist text-ink border-transparent hover:bg-mist-deep",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[13px] gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-[52px] px-6 text-[15px] gap-2.5",
  icon: "h-10 w-10 p-0 justify-center",
};

export function buttonStyles(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center rounded-full border font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap",
    variants[variant],
    sizes[size],
    className
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", loading, disabled, children, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      className={buttonStyles(variant, size, className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
});
