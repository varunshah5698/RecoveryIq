export interface FieldDailyRecovery {
  day: string;
  label: string;
  recovery: number;
  payments: number;
}

export interface FieldVisitDay {
  date: string;
  label: string;
  count: number;
  positive: number;
  negative: number;
}

export interface FieldAgentRow {
  id: string;
  name: string;
  employeeCode: string;
  phone: string;
  branch: string;
  branchCode: string;
  region: string;
  city: string;
  capacity: number;
  status: string;
  rating: number;
  recoveryTotal: number;
  visitsCompleted: number;
  openCases: number;
  outstanding: number;
  highRisk: number;
  recovery30: number;
  visits45: number;
  lastVisitAt: string | null;
  cities: string[];
  pincodes: string[];
  lat: number;
  lng: number;
}

export interface FieldCityRow {
  city: string;
  state: string;
  cases: number;
  outstanding: number;
  overdue: number;
  high: number;
  unassigned: number;
  agents: number;
  visits: number;
  avgDpd: number;
  casePins: number;
  coveredPins: number;
  gap: number;
}

export interface FieldBorrowerRow {
  caseId: string;
  caseCode: string;
  borrower: string;
  city: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  riskCategory: string;
  riskScore: number;
  outstanding: number;
  overdue: number;
  dpd: number;
  status: string;
  agentName: string | null;
}

export interface FieldVisitRow {
  id: string;
  caseId: string;
  caseCode: string;
  borrower: string;
  city: string;
  agentId: string;
  agentName: string;
  checkInAt: string;
  accuracy: number | null;
  result: string;
  notes: string | null;
}

export interface DispatchCandidate {
  id: string;
  name: string;
  score: number;
  reasons: string[];
  capacity: number;
  workload: number;
  city: string;
  rating: number;
}

export interface DispatchCaseRow {
  caseId: string;
  caseCode: string;
  borrower: string;
  city: string;
  pincode: string;
  riskCategory: string;
  riskScore: number;
  outstanding: number;
  overdue: number;
  dpd: number;
  currentAgentId: string | null;
  currentAgentName: string | null;
  candidates: DispatchCandidate[];
}

export interface FieldKpis {
  fieldRecovery30: number;
  priorRecovery30: number;
  deltaPct: number | null;
  fieldPayments30: number;
  avgTicket: number;
  openCases: number;
  unassigned: number;
  highRisk: number;
  outstanding: number;
  overdue: number;
  agents: number;
  activeAgents: number;
  onLeave: number;
  capacity: number;
  workload: number;
  utilisation: number;
  visits45: number;
  verifiedVisits: number;
  avgAccuracy: number;
  positiveShare: number;
  cities: number;
  coveredPins: number;
  casePins: number;
  gapPins: number;
}

export interface FieldBoardData {
  kpis: FieldKpis;
  dailyRecovery: FieldDailyRecovery[];
  visitDays: FieldVisitDay[];
  agents: FieldAgentRow[];
  cities: FieldCityRow[];
  visits: FieldVisitRow[];
  borrowers: FieldBorrowerRow[];
  dispatchCases: DispatchCaseRow[];
  scopeLabel: string;
  generatedAt: string;
}
