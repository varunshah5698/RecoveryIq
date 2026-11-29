export interface BorrowerRepayment {
  id: string;
  amount: number;
  status: string;
  receipt: string;
  paymentId: string | null;
  method: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface BorrowerLoanSummary {
  principal: number;
  months: number;
  rate: number;
  emi: number;
  totalPayable: number;
  paid: number;
  outstanding: number;
  progress: number;
}

export interface BorrowerApplication {
  id: string;
  reference: string;
  amount: number;
  purpose: string;
  tenureMonths: number;
  monthlyIncome: number;
  employment: string;
  status: string;
  sanctionedAmount: number | null;
  interestRate: number | null;
  tenureApproved: number | null;
  emiAmount: number | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  summary: BorrowerLoanSummary;
  repayments: BorrowerRepayment[];
}

export interface BorrowerProfile {
  name: string;
  email: string | null;
  city: string;
  state: string;
  pincode: string;
  address: string | null;
  phoneMasked: string;
  language: string;
  createdAt: string;
}

export interface BorrowerTotals {
  approved: number;
  paid: number;
  outstanding: number;
  open: number;
  progress: number;
}

export interface RepaymentInstallment {
  number: number;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: "PAID" | "NEXT" | "UPCOMING" | "OVERDUE";
}

export interface BorrowerPortalData {
  user: { name: string; email: string };
  borrower: BorrowerProfile | null;
  applications: BorrowerApplication[];
  activeLoan: BorrowerApplication | null;
  closedLoan: BorrowerApplication | null;
  latestLoan: BorrowerApplication | null;
  openApplication: BorrowerApplication | null;
  nextPayment: RepaymentInstallment | null;
  totals: BorrowerTotals;
}
