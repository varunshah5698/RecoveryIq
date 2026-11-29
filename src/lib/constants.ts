export const ROLES = ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE", "BORROWER"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  AGENT: "Field Agent",
  L2_MANAGER: "Level-2 Manager",
  L1_MANAGER: "Level-1 Manager",
  EXECUTIVE: "Executive",
  BORROWER: "Borrower",
};

export const ROLE_SCOPE_LABELS: Record<Role, string> = {
  AGENT: "Assigned cases only",
  L2_MANAGER: "Branch portfolio",
  L1_MANAGER: "Regional portfolio",
  EXECUTIVE: "Portfolio-wide",
  BORROWER: "Own applications",
};

export const CASE_STATUSES = [
  "UNASSIGNED",
  "ASSIGNED",
  "IN_PROGRESS",
  "PTP_ACTIVE",
  "DISPUTED",
  "ESCALATED",
  "PAID",
  "CLOSED",
] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  UNASSIGNED: "Unassigned",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In progress",
  PTP_ACTIVE: "PTP active",
  DISPUTED: "Disputed",
  ESCALATED: "Escalated",
  PAID: "Paid",
  CLOSED: "Closed",
};

export const OPEN_CASE_STATUSES: CaseStatus[] = [
  "UNASSIGNED",
  "ASSIGNED",
  "IN_PROGRESS",
  "PTP_ACTIVE",
  "DISPUTED",
  "ESCALATED",
];

export const CHANNELS = ["FIELD", "DIGITAL", "UNDECIDED"] as const;
export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABELS: Record<Channel, string> = {
  FIELD: "Field recovery",
  DIGITAL: "Digital self-cure",
  UNDECIDED: "Not routed",
};

export const RISK_CATEGORIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export type RiskCategory = (typeof RISK_CATEGORIES)[number];

export const RISK_LABELS: Record<RiskCategory, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  CRITICAL: "Critical",
};

export const DPD_BUCKETS = [
  { key: "1-30", label: "1–30 DPD", min: 1, max: 30 },
  { key: "31-60", label: "31–60 DPD", min: 31, max: 60 },
  { key: "61-90", label: "61–90 DPD", min: 61, max: 90 },
  { key: "91-180", label: "91–180 DPD", min: 91, max: 180 },
  { key: "180+", label: "180+ DPD", min: 181, max: 100000 },
] as const;

export function dpdBucket(dpd: number) {
  return DPD_BUCKETS.find((b) => dpd >= b.min && dpd <= b.max)?.key ?? "1-30";
}

export const SENTIMENT_LABELS = ["POSITIVE", "NEUTRAL", "NEGATIVE", "UNKNOWN"] as const;
export type SentimentLabel = (typeof SENTIMENT_LABELS)[number];

export const SENTIMENT_REASONS = [
  "Temporary financial difficulty",
  "Job or income loss",
  "Medical expense",
  "Payment technical issue",
  "Disputes amount or charges",
  "Requests more time",
  "Communication problem",
  "Willing to pay",
] as const;

export const PAYMENT_STATUSES = [
  "INITIATED",
  "PENDING",
  "GATEWAY_CONFIRMED",
  "VERIFIED",
  "FAILED",
  "REFUNDED",
] as const;

export const PTP_STATUSES = ["ACTIVE", "FULFILLED", "BROKEN", "RESCHEDULED", "CANCELLED"] as const;

export const LOAN_STATUSES = ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "REPAID"] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

export const LOAN_STATUS_LABELS: Record<LoanStatus, string> = {
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  APPROVED: "Approved",
  REJECTED: "Not approved",
  REPAID: "Fully repaid",
};

export const AUDIT_ACTIONS = [
  "ACCOUNT_IMPORTED",
  "CASE_CREATED",
  "CASE_UPDATED",
  "CASE_ASSIGNED",
  "CASE_REASSIGNED",
  "STATUS_CHANGED",
  "RISK_SCORED",
  "CHANNEL_OVERRIDDEN",
  "VISIT_RECORDED",
  "CALL_LOGGED",
  "NOTE_CAPTURED",
  "PTP_CREATED",
  "PTP_BROKEN",
  "PTP_FULFILLED",
  "PAYMENT_INITIATED",
  "PAYMENT_CONFIRMED",
  "PAYMENT_VERIFIED",
  "PAYMENT_FAILED",
  "PAYMENT_REFUNDED",
  "DISPUTE_CREATED",
  "ESCALATION_CREATED",
  "CAMPAIGN_CREATED",
  "CAMPAIGN_APPROVED",
  "MESSAGE_SENT",
  "EXPORT_GENERATED",
  "LOGIN_SUCCESS",
  "LOGIN_FAILED",
  "LOGOUT",
  "PASSWORD_RESET_REQUESTED",
  "PERMISSION_DENIED",
  "LOAN_APPLICATION_CREATED",
  "LOAN_APPLICATION_DECIDED",
  "LOAN_REPAYMENT_VERIFIED",
] as const;

export const DEMO_NOTICE =
  "Synthetic demonstration data. No real borrower, bank or payment-provider records are used.";

export const SANDBOX_NOTICE =
  "Sandbox gateway. Payments are simulated locally with signed webhook events — no real money moves.";

export const PERMISSIONS = {
  "cases.view": ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "cases.assign": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "cases.export": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "cases.createDispute": ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "cases.escalate": ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "risk.view": ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "risk.recalculate": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "risk.override": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "risk.manageRules": ["EXECUTIVE"],
  "automation.run": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "field.view": ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "field.assign": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "field.recordVisit": ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "digital.view": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "digital.createCampaign": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "digital.approveCampaign": ["L1_MANAGER", "EXECUTIVE"],
  "payments.view": ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "payments.initiate": ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "payments.verify": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "payments.reconcile": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "sentiment.view": ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "sentiment.record": ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "compliance.view": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "compliance.export": ["L1_MANAGER", "EXECUTIVE"],
  "imports.run": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "analytics.executive": ["L1_MANAGER", "EXECUTIVE"],
  "notifications.manage": ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "applications.view": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "applications.decide": ["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"],
  "borrower.apply": ["BORROWER"],
  "borrower.repay": ["BORROWER"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly string[]).includes(role);
}
