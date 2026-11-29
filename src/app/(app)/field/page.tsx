import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ArrowUpRight, BadgeCheck, MapPin, Smartphone, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { branchScope, caseScope } from "@/lib/rbac";
import { OPEN_CASE_STATUSES, can } from "@/lib/constants";
import { rankAgentsForCase, type AgentCandidate } from "@/lib/allocation";
import { PageHeader } from "@/components/app/page-header";
import { Pill } from "@/components/ui/badge";
import { FieldBoard } from "@/components/field/field-board";
import type {
  DispatchCaseRow,
  FieldAgentRow,
  FieldBoardData,
  FieldBorrowerRow,
  FieldCityRow,
  FieldVisitDay,
  FieldVisitRow,
} from "@/components/field/types";
import { syntheticBorrowerPoint } from "@/lib/field-geo";
import { pctChange } from "@/lib/utils";

export const metadata: Metadata = { title: "Field operations" };

const OPEN_STATUS = new Set<string>(OPEN_CASE_STATUSES);
const POSITIVE_RESULTS = new Set(["MET_BORROWER", "PROMISE_COLLECTED", "PART_PAYMENT"]);
const NEGATIVE_RESULTS = new Set(["NOT_AVAILABLE", "REFUSED", "ADDRESS_NOT_FOUND"]);

const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const dayLabel = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" });

export default async function FieldPage() {
  const user = await requireUser("/field");
  const scope = caseScope(user);
  const now = Date.now();
  const since30 = new Date(now - 30 * 86_400_000);
  const since45 = new Date(now - 45 * 86_400_000);
  const since60 = new Date(now - 60 * 86_400_000);

  const [agents, fieldCases, visits, fieldPayments] = await Promise.all([
    db.agent.findMany({
      where: { branch: branchScope(user) },
      include: {
        branch: { select: { name: true, code: true, region: true, city: true } },
        territories: { select: { pincode: true, city: true, state: true } },
        cases: {
          where: { status: { in: OPEN_CASE_STATUSES }, channel: "FIELD" },
          select: { id: true, riskCategory: true, currentOutstanding: true },
        },
      },
      orderBy: { name: "asc" },
    }),
    db.overdueCase.findMany({
      where: { ...scope, channel: "FIELD" },
      include: {
        borrower: { select: { name: true, city: true, pincode: true, state: true } },
        assignedAgent: { select: { id: true, name: true } },
        loanAccount: { select: { dpd: true } },
      },
      orderBy: { riskScore: "desc" },
    }),
    db.visit.findMany({
      where: { case: scope, checkInAt: { gte: since45 } },
      include: {
        agent: { select: { id: true, name: true } },
        case: { select: { caseCode: true, borrower: { select: { name: true, city: true } } } },
      },
      orderBy: { checkInAt: "desc" },
      take: 200,
    }),
    db.paymentTransaction.findMany({
      where: {
        status: "VERIFIED",
        verifiedAt: { gte: since60 },
        case: { ...scope, channel: "FIELD" },
      },
      select: { amount: true, verifiedAt: true, case: { select: { assignedAgentId: true } } },
    }),
  ]);

  const openField = fieldCases.filter((record) => OPEN_STATUS.has(record.status));
  const unassigned = openField.filter((record) => !record.assignedAgentId);
  const highRisk = openField.filter((record) => record.riskCategory === "HIGH" || record.riskCategory === "CRITICAL");
  const activeAgents = agents.filter((agent) => agent.status === "ACTIVE");
  const totalCapacity = activeAgents.reduce((sum, agent) => sum + agent.capacity, 0);
  const totalWorkload = activeAgents.reduce((sum, agent) => sum + agent.cases.length, 0);

  const payments30 = fieldPayments.filter((payment) => payment.verifiedAt && payment.verifiedAt >= since30);
  const paymentsPrior = fieldPayments.filter((payment) => payment.verifiedAt && payment.verifiedAt < since30);
  const fieldRecovery30 = payments30.reduce((sum, payment) => sum + payment.amount, 0);
  const priorRecovery30 = paymentsPrior.reduce((sum, payment) => sum + payment.amount, 0);

  const recoveryByAgent = new Map<string, number>();
  for (const payment of payments30) {
    const agentId = payment.case.assignedAgentId;
    if (!agentId) continue;
    recoveryByAgent.set(agentId, (recoveryByAgent.get(agentId) ?? 0) + payment.amount);
  }

  const visitsByAgent = new Map<string, { count: number; last: Date | null }>();
  for (const visit of visits) {
    const entry = visitsByAgent.get(visit.agentId) ?? { count: 0, last: null };
    entry.count += 1;
    if (!entry.last || visit.checkInAt > entry.last) entry.last = visit.checkInAt;
    visitsByAgent.set(visit.agentId, entry);
  }

  const agentRows: FieldAgentRow[] = agents.map((agent) => {
    const visitStats = visitsByAgent.get(agent.id);
    return {
      id: agent.id,
      name: agent.name,
      employeeCode: agent.employeeCode,
      phone: agent.phone,
      branch: agent.branch.name,
      branchCode: agent.branch.code,
      region: agent.branch.region,
      city: agent.branch.city,
      capacity: agent.capacity,
      status: agent.status,
      rating: agent.rating,
      recoveryTotal: agent.recoveryTotal,
      visitsCompleted: agent.visitsCompleted,
      openCases: agent.cases.length,
      outstanding: agent.cases.reduce((sum, record) => sum + record.currentOutstanding, 0),
      highRisk: agent.cases.filter((record) => record.riskCategory === "HIGH" || record.riskCategory === "CRITICAL").length,
      recovery30: recoveryByAgent.get(agent.id) ?? 0,
      visits45: visitStats?.count ?? 0,
      lastVisitAt: visitStats?.last ? visitStats.last.toISOString() : null,
      cities: [...new Set(agent.territories.map((territory) => territory.city))],
      pincodes: [...new Set(agent.territories.map((territory) => territory.pincode))],
      lat: agent.lat,
      lng: agent.lng,
    };
  });

  // daily field recovery, 30 days ------------------------------------------------
  const dailyMap = new Map<string, { recovery: number; payments: number; date: Date }>();
  for (let index = 29; index >= 0; index -= 1) {
    const date = new Date(now - index * 86_400_000);
    dailyMap.set(dayKey(date), { recovery: 0, payments: 0, date });
  }
  for (const payment of payments30) {
    if (!payment.verifiedAt) continue;
    const entry = dailyMap.get(dayKey(payment.verifiedAt));
    if (!entry) continue;
    entry.recovery += payment.amount;
    entry.payments += 1;
  }
  const dailyRecovery = [...dailyMap.values()].map((entry) => ({
    day: dayKey(entry.date),
    label: dayLabel.format(entry.date),
    recovery: entry.recovery,
    payments: entry.payments,
  }));

  // visit rhythm, 35 days --------------------------------------------------------
  const visitDayMap = new Map<string, FieldVisitDay>();
  for (let index = 34; index >= 0; index -= 1) {
    const date = new Date(now - index * 86_400_000);
    const key = dayKey(date);
    visitDayMap.set(key, { date: key, label: dayLabel.format(date), count: 0, positive: 0, negative: 0 });
  }
  for (const visit of visits) {
    const entry = visitDayMap.get(dayKey(visit.checkInAt));
    if (!entry) continue;
    entry.count += 1;
    if (POSITIVE_RESULTS.has(visit.result)) entry.positive += 1;
    if (NEGATIVE_RESULTS.has(visit.result)) entry.negative += 1;
  }
  const visitDays = [...visitDayMap.values()];

  const visitRows: FieldVisitRow[] = visits.map((visit) => ({
    id: visit.id,
    caseId: visit.caseId,
    caseCode: visit.case.caseCode,
    borrower: visit.case.borrower.name,
    city: visit.case.borrower.city,
    agentId: visit.agent.id,
    agentName: visit.agent.name,
    checkInAt: visit.checkInAt.toISOString(),
    accuracy: visit.accuracy,
    result: visit.result,
    notes: visit.notes,
  }));

  const borrowerRows: FieldBorrowerRow[] = openField.map((record) => {
    const point = syntheticBorrowerPoint(record.borrower.city, record.borrower.pincode, record.id);
    return {
      caseId: record.id,
      caseCode: record.caseCode,
      borrower: record.borrower.name,
      city: record.borrower.city,
      state: record.borrower.state,
      pincode: record.borrower.pincode,
      lat: point.lat,
      lng: point.lng,
      riskCategory: record.riskCategory,
      riskScore: record.riskScore,
      outstanding: record.currentOutstanding,
      overdue: record.overdueAmount,
      dpd: record.loanAccount.dpd,
      status: record.status,
      agentName: record.assignedAgent?.name ?? null,
    };
  });

  const verifiedVisits = visits.filter((visit) => (visit.accuracy ?? 100) <= 50).length;
  const avgAccuracy = visits.length
    ? visits.reduce((sum, visit) => sum + (visit.accuracy ?? 0), 0) / visits.length
    : 0;
  const positiveVisits = visits.filter((visit) => POSITIVE_RESULTS.has(visit.result)).length;

  // city aggregation -------------------------------------------------------------
  const cityMap = new Map<
    string,
    {
      state: string;
      cases: number;
      outstanding: number;
      overdue: number;
      high: number;
      unassigned: number;
      dpd: number;
      casePins: Set<string>;
      agents: Set<string>;
      coveredPins: Set<string>;
      visits: number;
    }
  >();

  for (const record of openField) {
    const entry =
      cityMap.get(record.borrower.city) ?? {
        state: record.borrower.state,
        cases: 0,
        outstanding: 0,
        overdue: 0,
        high: 0,
        unassigned: 0,
        dpd: 0,
        casePins: new Set<string>(),
        agents: new Set<string>(),
        coveredPins: new Set<string>(),
        visits: 0,
      };
    entry.cases += 1;
    entry.outstanding += record.currentOutstanding;
    entry.overdue += record.overdueAmount;
    entry.dpd += record.loanAccount.dpd;
    if (record.riskCategory === "HIGH" || record.riskCategory === "CRITICAL") entry.high += 1;
    if (!record.assignedAgentId) entry.unassigned += 1;
    entry.casePins.add(record.borrower.pincode);
    cityMap.set(record.borrower.city, entry);
  }

  for (const agent of activeAgents) {
    for (const terrain of agent.territories) {
      const entry = cityMap.get(terrain.city);
      if (!entry) continue;
      entry.agents.add(agent.id);
      entry.coveredPins.add(terrain.pincode);
    }
  }

  for (const visit of visits) {
    const entry = cityMap.get(visit.case.borrower.city);
    if (entry) entry.visits += 1;
  }

  const cities: FieldCityRow[] = [...cityMap.entries()]
    .map(([city, entry]) => {
      const gap = [...entry.casePins].filter((pin) => !entry.coveredPins.has(pin)).length;
      return {
        city,
        state: entry.state,
        cases: entry.cases,
        outstanding: entry.outstanding,
        overdue: entry.overdue,
        high: entry.high,
        unassigned: entry.unassigned,
        agents: entry.agents.size,
        visits: entry.visits,
        avgDpd: entry.dpd / Math.max(1, entry.cases),
        casePins: entry.casePins.size,
        coveredPins: entry.coveredPins.size,
        gap,
      };
    })
    .sort((a, b) => b.cases - a.cases || b.outstanding - a.outstanding);

  const allCasePins = new Set(openField.map((record) => record.borrower.pincode));
  const allCoveredPins = new Set(agents.flatMap((agent) => agent.territories.map((terrain) => terrain.pincode)));
  const gapPins = [...allCasePins].filter((pin) => !allCoveredPins.has(pin)).length;

  // dispatch simulator ----------------------------------------------------------
  const candidates: AgentCandidate[] = agents.map((agent) => ({
    id: agent.id,
    name: agent.name,
    branchId: agent.branchId,
    branchCode: agent.branch.code,
    pincodes: [...new Set(agent.territories.map((terrain) => terrain.pincode))],
    cities: [...new Set(agent.territories.map((terrain) => terrain.city))],
    capacity: agent.capacity,
    workload: agent.cases.length,
    rating: agent.rating,
    status: agent.status,
  }));

  const dispatchPool = [...openField].sort((a, b) => {
    if (Boolean(a.assignedAgentId) !== Boolean(b.assignedAgentId)) {
      return a.assignedAgentId ? 1 : -1;
    }
    return b.riskScore - a.riskScore;
  });

  const dispatchCases: DispatchCaseRow[] = dispatchPool.map((record) => {
    const ranked = rankAgentsForCase(
      {
        pincode: record.borrower.pincode,
        city: record.borrower.city,
        branchId: record.branchId,
        riskCategory: record.riskCategory,
      },
      candidates
    )
      .filter((entry) => entry.available)
      .slice(0, 4);

    return {
      caseId: record.id,
      caseCode: record.caseCode,
      borrower: record.borrower.name,
      city: record.borrower.city,
      pincode: record.borrower.pincode,
      riskCategory: record.riskCategory,
      riskScore: record.riskScore,
      outstanding: record.currentOutstanding,
      overdue: record.overdueAmount,
      dpd: record.loanAccount.dpd,
      currentAgentId: record.assignedAgentId,
      currentAgentName: record.assignedAgent?.name ?? null,
      candidates: ranked.map((entry) => ({
        id: entry.agent.id,
        name: entry.agent.name,
        score: entry.score,
        reasons: entry.reasons,
        capacity: entry.agent.capacity,
        workload: entry.agent.workload,
        city: entry.agent.cities[0] ?? record.borrower.city,
        rating: entry.agent.rating,
      })),
    };
  });

  const data: FieldBoardData = {
    kpis: {
      fieldRecovery30,
      priorRecovery30,
      deltaPct: pctChange(fieldRecovery30, priorRecovery30),
      fieldPayments30: payments30.length,
      avgTicket: payments30.length ? fieldRecovery30 / payments30.length : 0,
      openCases: openField.length,
      unassigned: unassigned.length,
      highRisk: highRisk.length,
      outstanding: openField.reduce((sum, record) => sum + record.currentOutstanding, 0),
      overdue: openField.reduce((sum, record) => sum + record.overdueAmount, 0),
      agents: agents.length,
      activeAgents: activeAgents.length,
      onLeave: agents.length - activeAgents.length,
      capacity: totalCapacity,
      workload: totalWorkload,
      utilisation: (totalWorkload / Math.max(1, totalCapacity)) * 100,
      visits45: visits.length,
      verifiedVisits,
      avgAccuracy,
      positiveShare: (positiveVisits / Math.max(1, visits.length)) * 100,
      cities: cities.length,
      coveredPins: allCoveredPins.size,
      casePins: allCasePins.size,
      gapPins,
    },
    dailyRecovery,
    visitDays,
    agents: agentRows,
    cities,
    visits: visitRows,
    borrowers: borrowerRows,
    dispatchCases,
    scopeLabel: user.role === "EXECUTIVE" ? "All regions" : user.region ?? user.branchName ?? "Assigned scope",
    generatedAt: new Date().toISOString(),
  };

  return (
    <div>
      <PageHeader
        eyebrow="Field operations · live force"
        title="The right case, in the right hands."
        description="Territory-aware allocation, workload balancing and GPS-verified visits. Every assignment and check-in writes to the shared case trail."
        meta={
          <>
            <Pill tone="mist">{data.scopeLabel}</Pill>
            <Pill tone="lime">
              <Activity className="h-3 w-3" /> {data.kpis.visits45} check-ins · 45 days
            </Pill>
            <Pill tone="white">
              <BadgeCheck className="h-3 w-3" /> GPS verified
            </Pill>
            <Pill tone="white">
              <Sparkles className="h-3 w-3" /> Explainable allocation
            </Pill>
          </>
        }
        actions={
          <>
            <Link
              href="/agent"
              className="inline-flex h-9 items-center rounded-full border border-ink/15 bg-white px-3.5 text-[12px] font-medium hover:bg-mist"
            >
              <Smartphone className="mr-1.5 h-3.5 w-3.5" /> Agent mobile
            </Link>
            <Link
              href="/portfolio?status=UNASSIGNED"
              className="inline-flex h-9 items-center rounded-full border border-ink bg-lime px-4 text-[12.5px] font-medium"
            >
              Unassigned queue <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </>
        }
      />

      <FieldBoard data={data} canAssign={can(user.role, "field.assign")} />

      <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9.5px] text-muted">
        <MapPin className="h-3 w-3" />
        <span>
          Visit coordinates are synthetic. GPS capture, check-in/check-out and offline sync run in the agent workspace.
        </span>
        <span className="text-line-soft">·</span>
        <span>Allocation scores are deterministic territory heuristics, not a trained model.</span>
      </p>
    </div>
  );
}
