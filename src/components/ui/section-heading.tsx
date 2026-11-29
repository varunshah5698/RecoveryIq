import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  action,
  className,
  titleClassName,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center";
  action?: React.ReactNode;
  className?: string;
  titleClassName?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        align === "center" && "sm:flex-col sm:items-center sm:text-center",
        className
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow ? (
          <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-ink/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]">
            <span className="h-1.5 w-1.5 rounded-full bg-lime-deep" />
            {eyebrow}
          </span>
        ) : null}
        <h2 className={cn("text-[clamp(1.8rem,4vw,3.1rem)] font-medium leading-[1.05]", titleClassName)}>{title}</h2>
        {description ? <p className="mt-4 text-[14.5px] leading-relaxed text-muted sm:text-[15.5px]">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
