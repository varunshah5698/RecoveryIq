import type { ReactNode } from "react";
import { CheckCircle2, Clock3, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export const STATUS_META: Record<string, { label: string; className: string; dot: string }> = {
  SUBMITTED: {
    label: "New request",
    className: "border-amber/40 bg-[#FCF5E2] text-[#8A6A12]",
    dot: "bg-amber",
  },
  UNDER_REVIEW: {
    label: "Under review",
    className: "border-[#BBD2E6] bg-[#EDF3F9] text-[#356B9C]",
    dot: "bg-[#356B9C]",
  },
  APPROVED: {
    label: "Approved",
    className: "border-lime-deep bg-lime text-ink",
    dot: "bg-ink",
  },
  REJECTED: {
    label: "Not approved",
    className: "border-coral/40 bg-[#FBEAE4] text-coral",
    dot: "bg-coral",
  },
  REPAID: {
    label: "Fully repaid",
    className: "border-sage/30 bg-[#EDF6EF] text-sage",
    dot: "bg-sage",
  },
};

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{eyebrow}</p>
        <h1 className="mt-1.5 text-[clamp(1.8rem,3vw,2.4rem)] font-medium leading-[1.03]">{title}</h1>
        <p className="mt-1.5 max-w-xl text-[12px] leading-relaxed text-muted">{description}</p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const meta = STATUS_META[status] ?? STATUS_META.SUBMITTED;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
        meta.className,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} aria-hidden />
      {meta.label}
    </span>
  );
}

export function Progress({
  value,
  className,
  barClassName,
}: {
  value: number;
  className?: string;
  barClassName?: string;
}) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn("h-1.5 overflow-hidden rounded-full bg-ink/10", className)}
      role="progressbar"
      aria-valuenow={width}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full rounded-full bg-lime-deep transition-[width] duration-700", barClassName)}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

export function MetricCard({
  label,
  value,
  note,
  icon,
  className,
}: {
  label: string;
  value: string;
  note?: string;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-2xl border border-ink/12 bg-white p-3.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[9.5px] uppercase tracking-[0.08em] text-muted">{label}</p>
        {icon ? <span className="text-ink/30">{icon}</span> : null}
      </div>
      <p className="num mt-1.5 text-[18px] font-semibold leading-none">{value}</p>
      {note ? <p className="mt-1 text-[9px] text-muted">{note}</p> : null}
    </div>
  );
}

export function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line-soft py-2 last:border-0 last:pb-0">
      <span className="shrink-0 text-[10.5px] text-muted">{label}</span>
      <span className="min-w-0 truncate text-right text-[11.5px] font-medium">{value}</span>
    </div>
  );
}

export function ApplicationTimeline({ status }: { status: string }) {
  const steps = [
    { label: "Submitted", done: true },
    { label: "Review", done: status !== "SUBMITTED" },
    { label: "Decision", done: ["APPROVED", "REJECTED", "REPAID"].includes(status) },
    { label: "Repaid", done: status === "REPAID" },
  ];

  return (
    <div className="flex items-center">
      {steps.map((step, index) => (
        <div key={step.label} className="flex flex-1 items-center last:flex-none">
          <div className="flex flex-col items-center gap-1">
            <span
              className={cn(
                "flex h-5 w-5 items-center justify-center rounded-full border text-[8px]",
                step.done ? "border-ink bg-ink text-lime" : "border-ink/20 bg-white text-muted"
              )}
            >
              {step.done ? <CheckCircle2 className="h-3 w-3" /> : index + 1}
            </span>
            <span className={cn("text-[8.5px]", step.done ? "font-semibold text-ink" : "text-muted")}>
              {step.label}
            </span>
          </div>
          {index < steps.length - 1 ? (
            <span
              className={cn(
                "mx-1 mb-4 h-px flex-1",
                steps[index + 1].done ? "bg-ink/50" : "bg-ink/12"
              )}
              aria-hidden
            />
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function EmptyPanel({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-[24px] border border-dashed border-ink/20 bg-white/70 p-8 text-center sm:p-10">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lime">
        {icon}
      </span>
      <h2 className="mt-3 text-[17px] font-semibold">{title}</h2>
      <p className="mx-auto mt-1 max-w-sm text-[11.5px] leading-relaxed text-muted">{body}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function PaymentStatus({ status }: { status: string }) {
  if (status === "PAID") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-sage/25 bg-[#EDF6EF] px-2 py-0.5 text-[9px] font-semibold text-sage">
        <CheckCircle2 className="h-2.5 w-2.5" /> Paid
      </span>
    );
  }
  if (status === "FAILED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-coral/25 bg-[#FBEAE4] px-2 py-0.5 text-[9px] font-semibold text-coral">
        <XCircle className="h-2.5 w-2.5" /> Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber/30 bg-[#FCF5E2] px-2 py-0.5 text-[9px] font-semibold text-[#8A6A12]">
      <Clock3 className="h-2.5 w-2.5" /> Processing
    </span>
  );
}

export function BorrowerProfileMissing() {
  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-10 lg:px-6">
      <div className="rounded-[24px] border border-ink/15 bg-white p-8 text-center">
        <h1 className="text-xl font-medium">Your borrower profile is not linked</h1>
        <p className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-muted">
          This login has no borrower record. Create a borrower account from the login page, or contact your
          branch.
        </p>
      </div>
    </div>
  );
}
