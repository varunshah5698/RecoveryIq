import type { BorrowerApplication, RepaymentInstallment } from "./borrower-types";

function addMonths(date: Date, months: number) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, date.getUTCDate()));
}

// Pure so the client components and the portal service share one definition.
export function buildSchedule(
  application: BorrowerApplication,
  now = new Date()
): RepaymentInstallment[] {
  const { months, emi, totalPayable, paid } = application.summary;
  if (!months || !emi) return [];

  const base = new Date(application.decidedAt ?? application.createdAt);
  let allocated = paid;
  let nextAssigned = false;

  return Array.from({ length: months }, (_, index) => {
    const amount = index === months - 1 ? Math.max(0, totalPayable - emi * (months - 1)) : emi;
    const paidAmount = Math.min(amount, Math.max(0, allocated));
    allocated -= paidAmount;
    const dueDate = addMonths(base, index + 1);
    const isPaid = paidAmount >= amount - 0.5;

    let status: RepaymentInstallment["status"] = "UPCOMING";
    if (isPaid) {
      status = "PAID";
    } else if (dueDate.getTime() < now.getTime()) {
      status = "OVERDUE";
    } else if (!nextAssigned) {
      status = "NEXT";
      nextAssigned = true;
    }

    return {
      number: index + 1,
      dueDate: dueDate.toISOString(),
      amount,
      paidAmount: Math.round(paidAmount * 100) / 100,
      status,
    };
  });
}

export interface AmortizationRow {
  number: number;
  interest: number;
  principal: number;
  balance: number;
}

/** Reducing-balance split of each EMI, matching the flat total payable. */
export function amortization(application: BorrowerApplication): AmortizationRow[] {
  const { principal, months, rate, emi } = application.summary;
  if (!principal || !months || !emi) return [];

  const rows: AmortizationRow[] = [];
  let balance = principal;
  for (let number = 1; number <= months; number += 1) {
    const interest = Math.round(balance * (rate / 100 / 12) * 100) / 100;
    const principalPart = Math.min(balance, Math.max(0, Math.round((emi - interest) * 100) / 100));
    balance = Math.max(0, Math.round((balance - principalPart) * 100) / 100);
    rows.push({ number, interest, principal: principalPart, balance });
  }
  return rows;
}

export function monthLabel(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}
