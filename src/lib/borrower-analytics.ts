import type { BorrowerApplication, BorrowerRepayment, RepaymentInstallment } from "./borrower-types";
import { CHART_COLORS } from "./chart-colors";

const MONTH = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  timeZone: "Asia/Kolkata",
});
const MONTH_KEY = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  timeZone: "Asia/Kolkata",
});

export interface PaymentPoint {
  key: string;
  label: string;
  value: number;
  highlight?: boolean;
}

export function monthlyPaymentSeries(
  payments: BorrowerRepayment[],
  count = 6,
  now = new Date()
): PaymentPoint[] {
  const buckets = Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1);
    return {
      key: MONTH_KEY.format(date),
      label: MONTH.format(date),
      value: 0,
      highlight: index === count - 1,
    };
  });
  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));

  for (const payment of payments) {
    if (payment.status !== "PAID") continue;
    const key = MONTH_KEY.format(new Date(payment.paidAt ?? payment.createdAt));
    const bucket = byKey.get(key);
    if (bucket) bucket.value += payment.amount;
  }

  return buckets;
}

const METHOD_LABELS: Record<string, string> = {
  UPI: "UPI",
  CARD: "Card",
  NETBANKING: "Netbanking",
  WALLET: "Wallet",
  EMI: "EMI",
  RAZORPAY: "Razorpay",
};

export function paymentMethodBreakdown(payments: BorrowerRepayment[]) {
  const totals = new Map<string, number>();
  for (const payment of payments) {
    if (payment.status !== "PAID") continue;
    const key = (payment.method ?? "RAZORPAY").toUpperCase();
    totals.set(key, (totals.get(key) ?? 0) + payment.amount);
  }
  const sum = [...totals.values()].reduce((total, value) => total + value, 0);
  return [...totals.entries()]
    .sort(([, a], [, b]) => b - a)
    .map(([key, value]) => ({
      key,
      label: METHOD_LABELS[key] ?? key,
      value,
      share: sum ? Math.round((value / sum) * 100) : 0,
    }));
}

export function loanComposition(loan: BorrowerApplication) {
  const principal = loan.summary.principal;
  const interest = Math.max(0, loan.summary.totalPayable - principal);
  return {
    principal,
    interest,
    paid: loan.summary.paid,
    outstanding: loan.summary.outstanding,
    totalPayable: loan.summary.totalPayable,
  };
}

export function projectBalance(
  loan: BorrowerApplication,
  schedule: RepaymentInstallment[]
): PaymentPoint[] {
  const pending = schedule.filter((installment) => installment.status !== "PAID");
  const points: PaymentPoint[] = [
    { key: "today", label: "Today", value: loan.summary.outstanding },
  ];
  let running = loan.summary.outstanding;
  for (const installment of pending) {
    running = Math.max(0, Math.round((running - installment.amount) * 100) / 100);
    points.push({
      key: `emi-${installment.number}`,
      label: `EMI ${installment.number}`,
      value: running,
    });
  }
  return points;
}

export function daysUntil(date: string | Date, now = new Date()) {
  return Math.ceil((new Date(date).getTime() - now.getTime()) / 86_400_000);
}

export function largestPayment(payments: BorrowerRepayment[]) {
  return payments
    .filter((payment) => payment.status === "PAID")
    .reduce<BorrowerRepayment | null>(
      (largest, payment) => (!largest || payment.amount > largest.amount ? payment : largest),
      null
    );
}

/* ------------------------------------------------------- request analysis */

export const REQUEST_STATUS_COLORS: Record<string, string> = {
  SUBMITTED: CHART_COLORS.amber,
  UNDER_REVIEW: "#356B9C",
  APPROVED: CHART_COLORS.ink,
  REJECTED: CHART_COLORS.coral,
  REPAID: CHART_COLORS.sage,
};

export interface RequestStatusSlice {
  key: string;
  count: number;
  share: number;
  color: string;
}

export interface RequestSanctionRow {
  key: string;
  reference: string;
  label: string;
  requested: number;
  sanctioned: number;
  rate: number;
}

export interface RequestLoadRow {
  key: string;
  reference: string;
  label: string;
  emi: number;
  income: number;
  ratio: number;
}

export interface RequestTimelinePoint {
  key: string;
  label: string;
  requested: number;
  sanctioned: number;
  count: number;
}

export interface RequestAnalytics {
  total: number;
  requested: number;
  sanctioned: number;
  open: number;
  approved: number;
  approvalRate: number;
  sanctionRate: number;
  avgDecisionDays: number | null;
  slices: RequestStatusSlice[];
  sanctions: RequestSanctionRow[];
  loads: RequestLoadRow[];
  timeline: RequestTimelinePoint[];
}

export function requestAnalytics(
  applications: BorrowerApplication[],
  now = new Date()
): RequestAnalytics {
  const requested = applications.reduce((sum, application) => sum + application.amount, 0);
  const sanctioned = applications.reduce(
    (sum, application) => sum + (application.sanctionedAmount ?? 0),
    0
  );
  const approved = applications.filter((application) =>
    ["APPROVED", "REPAID"].includes(application.status)
  ).length;
  const open = applications.filter((application) =>
    ["SUBMITTED", "UNDER_REVIEW"].includes(application.status)
  ).length;

  const counts = new Map<string, number>();
  for (const application of applications) {
    counts.set(application.status, (counts.get(application.status) ?? 0) + 1);
  }
  const slices: RequestStatusSlice[] = [...counts.entries()]
    .map(([key, count]) => ({
      key,
      count,
      share: applications.length ? Math.round((count / applications.length) * 100) : 0,
      color: REQUEST_STATUS_COLORS[key] ?? CHART_COLORS.greyDark,
    }))
    .sort((a, b) => b.count - a.count);

  const decided = applications.filter((application) => application.decidedAt);
  const avgDecisionDays = decided.length
    ? Math.round(
        decided.reduce(
          (sum, application) =>
            sum +
            (new Date(application.decidedAt as string).getTime() -
              new Date(application.createdAt).getTime()) /
              86_400_000,
          0
        ) / decided.length
      )
    : null;

  const sanctions: RequestSanctionRow[] = applications.map((application) => ({
    key: application.id,
    reference: application.reference,
    label: application.purpose,
    requested: application.amount,
    sanctioned: application.sanctionedAmount ?? 0,
    rate: application.amount
      ? Math.round(((application.sanctionedAmount ?? 0) / application.amount) * 100)
      : 0,
  }));

  const loads: RequestLoadRow[] = applications
    .filter((application) => application.emiAmount && application.monthlyIncome > 0)
    .map((application) => ({
      key: application.id,
      reference: application.reference,
      label: application.purpose,
      emi: application.emiAmount ?? 0,
      income: application.monthlyIncome,
      ratio: Math.round(((application.emiAmount ?? 0) / application.monthlyIncome) * 100),
    }))
    .sort((a, b) => b.ratio - a.ratio);

  const buckets: RequestTimelinePoint[] = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    return {
      key: MONTH_KEY.format(date),
      label: MONTH.format(date),
      requested: 0,
      sanctioned: 0,
      count: 0,
    };
  });
  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  for (const application of applications) {
    const bucket = byKey.get(MONTH_KEY.format(new Date(application.createdAt)));
    if (!bucket) continue;
    bucket.requested += application.amount;
    bucket.sanctioned += application.sanctionedAmount ?? 0;
    bucket.count += 1;
  }

  return {
    total: applications.length,
    requested,
    sanctioned,
    open,
    approved,
    approvalRate: applications.length ? Math.round((approved / applications.length) * 100) : 0,
    sanctionRate: requested ? Math.round((sanctioned / requested) * 100) : 0,
    avgDecisionDays,
    slices,
    sanctions,
    loads,
    timeline: buckets,
  };
}
