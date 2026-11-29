import { cn } from "@/lib/utils";
import { CASE_STATUS_LABELS, RISK_LABELS, type CaseStatus, type RiskCategory } from "@/lib/constants";

const base =
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap";

const riskStyles: Record<RiskCategory, string> = {
  LOW: "border-sage/30 bg-[#EDF6EF] text-sage",
  MEDIUM: "border-amber/40 bg-[#FCF5E2] text-[#8A6A12]",
  HIGH: "border-coral/40 bg-[#FBEAE4] text-coral",
  CRITICAL: "border-ink bg-ink text-white",
};

const riskDots: Record<RiskCategory, string> = {
  LOW: "bg-sage",
  MEDIUM: "bg-amber",
  HIGH: "bg-coral",
  CRITICAL: "bg-lime",
};

const statusStyles: Record<CaseStatus, string> = {
  UNASSIGNED: "border-line-soft bg-mist text-ink",
  ASSIGNED: "border-ink/30 bg-white text-ink",
  IN_PROGRESS: "border-[#BBD2E6] bg-[#EDF3F9] text-[#356B9C]",
  PTP_ACTIVE: "border-amber/40 bg-[#FCF5E2] text-[#8A6A12]",
  DISPUTED: "border-[#D9C3E3] bg-[#F5EDF8] text-[#7A4B8C]",
  ESCALATED: "border-coral/40 bg-[#FBEAE4] text-coral",
  PAID: "border-lime-deep bg-lime text-ink",
  CLOSED: "border-line-soft bg-mist text-muted",
};

export function RiskBadge({ category, className }: { category: RiskCategory; className?: string }) {
  return (
    <span className={cn(base, riskStyles[category], className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", riskDots[category])} aria-hidden />
      {RISK_LABELS[category]}
    </span>
  );
}

export function StatusBadge({ status, className }: { status: CaseStatus | string; className?: string }) {
  const style = statusStyles[status as CaseStatus] ?? "border-line-soft bg-mist text-ink";
  const label = CASE_STATUS_LABELS[status as CaseStatus] ?? status;
  return <span className={cn(base, style, className)}>{label}</span>;
}

export function ChannelBadge({ channel, className }: { channel: string; className?: string }) {
  const styles: Record<string, string> = {
    FIELD: "border-ink bg-white text-ink",
    DIGITAL: "border-lime-deep bg-lime-soft text-[#3E6B18]",
    UNDECIDED: "border-line-soft bg-mist text-muted",
  };
  const labels: Record<string, string> = {
    FIELD: "Field",
    DIGITAL: "Digital",
    UNDECIDED: "Not routed",
  };
  return (
    <span className={cn(base, styles[channel] ?? styles.UNDECIDED, className)}>
      {labels[channel] ?? channel}
    </span>
  );
}

export function SentimentBadge({ label, className }: { label: string; className?: string }) {
  const styles: Record<string, string> = {
    POSITIVE: "border-sage/30 bg-[#EDF6EF] text-sage",
    NEUTRAL: "border-line-soft bg-mist text-ink",
    NEGATIVE: "border-coral/40 bg-[#FBEAE4] text-coral",
    UNKNOWN: "border-line-soft bg-white text-muted",
  };
  return (
    <span className={cn(base, styles[label] ?? styles.UNKNOWN, className)}>
      {label.charAt(0) + label.slice(1).toLowerCase()}
    </span>
  );
}

export function Pill({
  children,
  tone = "mist",
  className,
}: {
  children: React.ReactNode;
  tone?: "mist" | "lime" | "ink" | "white" | "coral";
  className?: string;
}) {
  const tones = {
    mist: "bg-mist text-ink border-transparent",
    lime: "bg-lime text-ink border-transparent",
    ink: "bg-ink text-white border-transparent",
    white: "bg-white text-ink border-line-soft",
    coral: "bg-[#FBEAE4] text-coral border-transparent",
  };
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium", tones[tone], className)}>
      {children}
    </span>
  );
}
