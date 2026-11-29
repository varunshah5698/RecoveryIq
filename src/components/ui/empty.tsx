import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  body,
  action,
  compact,
  icon,
  className,
}: {
  title: string;
  body?: string;
  action?: React.ReactNode;
  compact?: boolean;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 text-center", compact ? "py-8" : "py-14", className)}>
      <div className="mb-3 rounded-2xl border border-ink/10 bg-mist p-2.5 text-muted">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <p className="text-[14px] font-semibold">{title}</p>
      {body ? <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted">{body}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-xl", className)} />;
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}
