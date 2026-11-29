import { db } from "./db";
import { branchScope, caseScope } from "./rbac";
import type { SessionUser } from "./auth";
import { DPD_BUCKETS, OPEN_CASE_STATUSES, RISK_CATEGORIES, dpdBucket } from "./constants";
import { addDays, monthSeries, resolvePeriod, startOfDay } from "./period";
import { pctChange } from "./utils";

export const DEMO_MONTHLY_TARGET = 12_500_000;
const VISIT_COST_ESTIMATE = 250;

function sum<T>(rows: T[], fn: (row: T) => number) {
  return rows.reduce((total, row) => total + fn(row), 0);
}

function within(date: Date | null | undefined, start: Date, end: Date) {
  if (!date) return false;
  const t = new Date(date).getTime();
  return t >= start.getTime() && t <= end.getTime();
}

export async function getDashboardData(user: SessionUser, periodKey?: string) {
  const now = new Date();
  const range = resolvePeriod(periodKey, now);
  const scope = caseScope(user);
  const months = monthSeries(now, 6);
  const sixStart = months[0].start;

  const [cases, payments, ptps, visits, disputes, campaigns, agents, calls, sentiment, branches, reconciliationExceptions] =
    await Promise.all([
    db.overdueCase.findMany({
      where: scope,
      include: {
        borrower: { select: { name: true, city: true, state: true, phoneMasked: true } },
        branch: { select: { name: true, region: true } },
        assignedAgent: { select: { id: true, name: true } },
        loanAccount: { select: { dpd: true, emiAmount: true } },
      },
      orderBy: { lastActivityAt: "desc" },
    }),
    db.paymentTransaction.findMany({
      where: {
        status: "VERIFIED",
        verifiedAt: { gte: sixStart },
        case: scope,
      },
      select: {
        id: true,
        amount: true,
        verifiedAt: true,
        channel: true,
        caseId: true,
        case: {
          select: {
            caseCode: true,
            channel: true,
            borrower: { select: { name: true, city: true, state: true } },
            assignedAgentId: true,
            assignedAgent: { select: { name: true } },
          },
        },
      },
    }),
    db.promiseToPay.findMany({
      where: { case: scope },
      select: {
        id: true,
        amount: true,
        status: true,
        promisedDate: true,
        brokenAt: true,
        fulfilledAt: true,
        caseId: true,
        case: { select: { caseCode: true, borrower: { select: { name: true } } } },
      },
    }),
    db.visit.findMany({
      where: { case: scope, checkInAt: { gte: sixStart } },
      select: { id: true, checkInAt: true, result: true, caseId: true, agent: { select: { name: true } } },
      orderBy: { checkInAt: "desc" },
    }),
    db.dispute.findMany({
      where: { case: scope },
      select: { id: true, category: true, raisedAt: true, status: true, caseId: true, case: { select: { caseCode: true } } },
      orderBy: { raisedAt: "desc" },
      take: 10,
    }),
    db.digitalCampaign.findMany({
      select: { id: true, name: true, status: true, cost: true, createdAt: true, recoveredAmount: true, channel: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.agent.findMany({
      where: { branch: branchScope(user) },
      select: { id: true, name: true, recoveryTotal: true, visitsCompleted: true, status: true, rating: true },
      orderBy: { recoveryTotal: "desc" },
    }),
    db.callLog.findMany({
      where: { case: scope, createdAt: { gte: sixStart } },
      select: { id: true, createdAt: true, outcome: true, durationSec: true, caseId: true },
    }),
    db.sentimentRecord.findMany({
      where: { case: scope, observedAt: { gte: sixStart } },
      select: { id: true, label: true, observedAt: true, state: true, city: true, confidence: true },
    }),
    db.branch.findMany({
      where: branchScope(user),
      select: { id: true, name: true, region: true },
    }),
    db.reconciliationRecord.count({
      where: { status: "EXCEPTION", transaction: { case: scope } },
    }),
  ]);

  const openCases = cases.filter((c) => OPEN_CASE_STATUSES.includes(c.status as (typeof OPEN_CASE_STATUSES)[number]));
  const openOverdue = sum(openCases, (c) => c.overdueAmount);
  const openOutstanding = sum(openCases, (c) => c.currentOutstanding);

  const periodPayments = payments.filter((p) => within(p.verifiedAt, range.start, range.end));
  const prevPayments = payments.filter((p) => within(p.verifiedAt, range.prevStart, range.prevEnd));
  const recovery = sum(periodPayments, (p) => p.amount);
  const prevRecovery = sum(prevPayments, (p) => p.amount);

  const todayStart = startOfDay(now);
  const yesterdayStart = addDays(todayStart, -1);
  const todayRecovery = sum(
    payments.filter((p) => p.verifiedAt && new Date(p.verifiedAt) >= todayStart),
    (p) => p.amount
  );
  const yesterdayRecovery = sum(
    payments.filter((p) => within(p.verifiedAt, yesterdayStart, new Date(todayStart.getTime() - 1))),
    (p) => p.amount
  );

  const mtd = resolvePeriod("mtd", now);
  const mtdRecovery = sum(payments.filter((p) => within(p.verifiedAt, mtd.start, mtd.end)), (p) => p.amount);
  const prevMtdRecovery = sum(payments.filter((p) => within(p.verifiedAt, mtd.prevStart, mtd.prevEnd)), (p) => p.amount);

  const periodVisits = visits.filter((v) => within(v.checkInAt, range.start, range.end));
  const prevVisits = visits.filter((v) => within(v.checkInAt, range.prevStart, range.prevEnd));
  const periodCampaigns = campaigns.filter((c) => within(c.createdAt, range.start, range.end));
  const prevCampaigns = campaigns.filter((c) => within(c.createdAt, range.prevStart, range.prevEnd));
  const outreachCost = sum(periodCampaigns, (c) => c.cost) + periodVisits.length * VISIT_COST_ESTIMATE;
  const prevOutreachCost = sum(prevCampaigns, (c) => c.cost) + prevVisits.length * VISIT_COST_ESTIMATE;

  const brokenInPeriod = ptps.filter((p) => within(p.brokenAt, range.start, range.end));
  const brokenPrev = ptps.filter((p) => within(p.brokenAt, range.prevStart, range.prevEnd));

  const digitalCases = cases.filter((c) => c.channel === "DIGITAL");
  const digitalRecovered = digitalCases.filter((c) => c.status === "PAID" || (c.status === "CLOSED" && c.currentOutstanding <= 1));
  const fieldCases = cases.filter((c) => c.channel === "FIELD");
  const fieldRecovered = fieldCases.filter((c) => c.status === "PAID" || (c.status === "CLOSED" && c.currentOutstanding <= 1));

  const costPerRecovery = periodPayments.length ? outreachCost / periodPayments.length : null;
  const prevCostPerRecovery = prevPayments.length ? prevOutreachCost / prevPayments.length : null;

  const kpis = {
    outstanding: { value: openOutstanding, previous: null, trend: null },
    overdue: { value: openOverdue, previous: null, trend: null },
    recoveryToday: {
      value: todayRecovery,
      previous: yesterdayRecovery,
      trend: pctChange(todayRecovery, yesterdayRecovery),
      previousLabel: "vs yesterday",
    },
    recoveryMtd: {
      value: mtdRecovery,
      previous: prevMtdRecovery,
      trend: pctChange(mtdRecovery, prevMtdRecovery),
      previousLabel: mtd.prevLabel,
    },
    efficiency: {
      value: recovery > 0 ? (recovery / (recovery + openOverdue)) * 100 : 0,
      previous: null,
      trend: null,
    },
    activeCases: { value: openCases.length, previous: null, trend: null },
    highRisk: {
      value: openCases.filter((c) => c.riskCategory === "HIGH" || c.riskCategory === "CRITICAL").length,
      previous: null,
      trend: null,
    },
    digitalSuccess: {
      value: digitalCases.length ? (digitalRecovered.length / digitalCases.length) * 100 : 0,
      previous: null,
      trend: null,
    },
    fieldSuccess: {
      value: fieldCases.length ? (fieldRecovered.length / fieldCases.length) * 100 : 0,
      previous: null,
      trend: null,
    },
    brokenPromises: {
      value: brokenInPeriod.length,
      previous: brokenPrev.length,
      trend: pctChange(brokenInPeriod.length, brokenPrev.length),
      previousLabel: range.prevLabel,
    },
    costPerRecovery: {
      value: costPerRecovery,
      previous: prevCostPerRecovery,
      trend: costPerRecovery != null && prevCostPerRecovery != null ? pctChange(costPerRecovery, prevCostPerRecovery) : null,
      previousLabel: range.prevLabel,
    },
    targetAchievement: {
      value: (mtdRecovery / DEMO_MONTHLY_TARGET) * 100,
      previous: null,
      trend: null,
    },
    recovery,
    prevRecovery,
    paymentCount: periodPayments.length,
    prevPaymentCount: prevPayments.length,
  };

  const monthly = months.map((month) => {
    const monthPayments = payments.filter((p) => within(p.verifiedAt, month.start, month.end));
    const monthVisits = visits.filter((v) => within(v.checkInAt, month.start, month.end));
    const monthCampaigns = campaigns.filter((c) => within(c.createdAt, month.start, month.end));
    const cost = sum(monthCampaigns, (c) => c.cost) + monthVisits.length * VISIT_COST_ESTIMATE;
    return {
      month: month.label,
      key: month.key,
      recovery: Math.round(sum(monthPayments, (p) => p.amount)),
      target: DEMO_MONTHLY_TARGET,
      field: Math.round(sum(monthPayments.filter((p) => p.case.channel === "FIELD"), (p) => p.amount)),
      digital: Math.round(sum(monthPayments.filter((p) => p.case.channel === "DIGITAL"), (p) => p.amount)),
      payments: monthPayments.length,
      cost: Math.round(cost),
      costPerRecovery: monthPayments.length ? Math.round(cost / monthPayments.length) : null,
    };
  });

  const dpd = DPD_BUCKETS.map((bucket) => {
    const bucketCases = openCases.filter((c) => dpdBucket(c.loanAccount?.dpd ?? 0) === bucket.key);
    return {
      bucket: bucket.label,
      cases: bucketCases.length,
      outstanding: Math.round(sum(bucketCases, (c) => c.currentOutstanding)),
    };
  });

  const risk = RISK_CATEGORIES.map((category) => {
    const categoryCases = openCases.filter((c) => c.riskCategory === category);
    return {
      category,
      cases: categoryCases.length,
      outstanding: Math.round(sum(categoryCases, (c) => c.currentOutstanding)),
    };
  });

  const ptpStatuses = ["ACTIVE", "FULFILLED", "BROKEN", "RESCHEDULED", "CANCELLED"];
  const ptp = ptpStatuses.map((status) => {
    const rows = ptps.filter((p) => p.status === status);
    return { status, count: rows.length, amount: Math.round(sum(rows, (p) => p.amount)) };
  });

  const channelPerf = ["FIELD", "DIGITAL"].map((channel) => {
    const channelCases = cases.filter((c) => c.channel === channel);
    const recovered = channelCases.filter((c) => c.status === "PAID" || (c.status === "CLOSED" && c.currentOutstanding <= 1));
    return {
      channel,
      cases: channelCases.length,
      recovered: recovered.length,
      successRate: channelCases.length ? (recovered.length / channelCases.length) * 100 : 0,
      recovery: Math.round(sum(periodPayments.filter((p) => p.case.channel === channel), (p) => p.amount)),
    };
  });

  const stateRecovery = new Map<string, { recovery: number; payments: number }>();
  const cityRecovery = new Map<string, { recovery: number; payments: number }>();
  for (const payment of periodPayments) {
    const state = payment.case.borrower.state;
    const city = payment.case.borrower.city;
    const s = stateRecovery.get(state) ?? { recovery: 0, payments: 0 };
    s.recovery += payment.amount;
    s.payments += 1;
    stateRecovery.set(state, s);
    const c = cityRecovery.get(city) ?? { recovery: 0, payments: 0 };
    c.recovery += payment.amount;
    c.payments += 1;
    cityRecovery.set(city, c);
  }

  const geo = [...stateRecovery.entries()]
    .map(([state, value]) => ({ state, recovery: Math.round(value.recovery), payments: value.payments }))
    .sort((a, b) => b.recovery - a.recovery);

  const cityMarkers = [...cityRecovery.entries()]
    .map(([city, value]) => ({ name: city, value: value.recovery, label: `${value.payments} verified payments` }))
    .sort((a, b) => b.value - a.value);

  const feed: {
    id: string;
    type: string;
    title: string;
    detail: string;
    at: Date;
    href: string;
    tone: "lime" | "coral" | "ink" | "amber" | "sage";
  }[] = [];

  for (const payment of [...periodPayments].sort((a, b) => (a.verifiedAt?.getTime() ?? 0) - (b.verifiedAt?.getTime() ?? 0)).slice(-4)) {
    feed.push({
      id: `pay-${payment.id}`,
      type: "Payment verified",
      title: payment.case.caseCode,
      detail: `${payment.case.borrower.name} · ₹${Math.round(payment.amount).toLocaleString("en-IN")} verified`,
      at: new Date(payment.verifiedAt!),
      href: `/portfolio/${payment.caseId}?tab=payments`,
      tone: "lime",
    });
  }
  for (const c of openCases.filter((x) => x.riskCategory === "CRITICAL").slice(0, 4)) {
    feed.push({
      id: `risk-${c.id}`,
      type: "High-risk case",
      title: c.caseCode,
      detail: `${c.borrower.name} · risk ${Math.round(c.riskScore)} · ${c.channel === "FIELD" ? "field" : "digital"}`,
      at: c.lastActivityAt,
      href: `/portfolio/${c.id}?tab=risk`,
      tone: "coral",
    });
  }
  for (const ptp of brokenInPeriod.slice(0, 3)) {
    feed.push({
      id: `ptp-${ptp.id}`,
      type: "Promise broken",
      title: ptp.case.caseCode,
      detail: `${ptp.case.borrower.name} missed a promise of ₹${Math.round(ptp.amount).toLocaleString("en-IN")}`,
      at: ptp.brokenAt!,
      href: `/portfolio/${ptp.caseId}?tab=ptp`,
      tone: "amber",
    });
  }
  for (const visit of visits.slice(0, 3)) {
    feed.push({
      id: `visit-${visit.id}`,
      type: "Agent check-in",
      title: visit.agent.name,
      detail: `Visit result: ${visit.result.replaceAll("_", " ").toLowerCase()}`,
      at: visit.checkInAt,
      href: `/field`,
      tone: "ink",
    });
  }
  for (const dispute of disputes.slice(0, 3)) {
    feed.push({
      id: `dispute-${dispute.id}`,
      type: "Dispute",
      title: dispute.case.caseCode,
      detail: `${dispute.category.replaceAll("_", " ").toLowerCase()} · ${dispute.status.toLowerCase()}`,
      at: dispute.raisedAt,
      href: `/portfolio/${dispute.caseId}?tab=disputes`,
      tone: "coral",
    });
  }
  for (const c of openCases.filter((x) => x.status === "UNASSIGNED").slice(0, 3)) {
    feed.push({
      id: `unassigned-${c.id}`,
      type: "Unassigned case",
      title: c.caseCode,
      detail: `${c.borrower.city} · ${c.riskCategory.toLowerCase()} risk · awaiting allocation`,
      at: c.openedAt,
      href: `/field`,
      tone: "amber",
    });
  }
  for (const campaign of campaigns.slice(0, 2)) {
    feed.push({
      id: `campaign-${campaign.id}`,
      type: "Campaign",
      title: campaign.name,
      detail: `${campaign.channel} · ${campaign.status.toLowerCase()}`,
      at: campaign.createdAt,
      href: `/digital`,
      tone: "sage",
    });
  }

  // ---------------------------------------------------------------- daily series
  const dailyDays = 30;
  const dailyStart = startOfDay(addDays(now, -(dailyDays - 1)));
  const daily = Array.from({ length: dailyDays }).map((_, index) => {
    const day = addDays(dailyStart, index);
    const dayEnd = addDays(day, 1);
    const rows = payments.filter((p) => within(p.verifiedAt, day, dayEnd));
    return {
      day: `${day.getDate()} ${day.toLocaleString("en-IN", { month: "short" })}`,
      iso: day.toISOString().slice(0, 10),
      recovery: Math.round(sum(rows, (p) => p.amount)),
      payments: rows.length,
    };
  });

  // ---------------------------------------------------------- day-of-week pattern
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => ({
    day: label,
    recovery: Math.round(
      sum(payments.filter((p) => p.verifiedAt && new Date(p.verifiedAt).getDay() === ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(label)), (p) => p.amount)
    ),
    payments: payments.filter((p) => p.verifiedAt && new Date(p.verifiedAt).getDay() === ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(label)).length,
  }));

  // ------------------------------------------------------- dpd x risk matrix
  const matrixRows = DPD_BUCKETS.map((bucket) => bucket.label);
  const matrixCols = RISK_CATEGORIES.map((category) => category.charAt(0) + category.slice(1).toLowerCase());
  const matrixCases: Record<string, Record<string, number>> = {};
  const matrixValue: Record<string, Record<string, number>> = {};
  for (const rowLabel of matrixRows) {
    matrixCases[rowLabel] = {};
    matrixValue[rowLabel] = {};
    for (const colLabel of matrixCols) {
      matrixCases[rowLabel][colLabel] = 0;
      matrixValue[rowLabel][colLabel] = 0;
    }
  }
  for (const record of openCases) {
    const rowKey = DPD_BUCKETS.find((b) => b.key === dpdBucket(record.loanAccount?.dpd ?? 0))?.label;
    const colKey = record.riskCategory.charAt(0) + record.riskCategory.slice(1).toLowerCase();
    if (!rowKey || !matrixCases[rowKey] || matrixCases[rowKey][colKey] === undefined) continue;
    matrixCases[rowKey][colKey] += 1;
    matrixValue[rowKey][colKey] += record.currentOutstanding;
  }

  // ------------------------------------------------------------- recovery bridge
  // Only quantities the data actually supports: the book falls by what was
  // collected. No invented write-off or inflow line.
  const closing = sum(openCases, (c) => c.currentOutstanding);
  const collected = sum(periodPayments, (p) => p.amount);
  const opening = closing + collected;
  const bridge = [
    { step: "Opening book", value: Math.round(opening), kind: "total" as const },
    { step: "Collected", value: -Math.round(collected), kind: "decrease" as const },
    { step: "Closing book", value: Math.round(closing), kind: "total" as const },
  ];

  // ------------------------------------------------------------------- funnel
  const contactedCases = new Set<string>([
    ...visits.map((v) => v.caseId),
    ...calls.map((c) => c.caseId),
  ]);
  const promisedCases = new Set(ptps.map((p) => p.caseId));
  const paidCaseIds = new Set(payments.map((p) => p.caseId));

  const funnelStages = [
    { stage: "In portfolio", match: () => true },
    { stage: "Contacted", match: (id: string) => contactedCases.has(id) },
    { stage: "Promised", match: (id: string) => promisedCases.has(id) },
    { stage: "Paid in part", match: (id: string) => paidCaseIds.has(id) },
  ];
  const funnel = funnelStages.map((stage) => {
    const rows = openCases.filter((c) => stage.match(c.id));
    return {
      stage: stage.stage,
      cases: rows.length,
      value: Math.round(sum(rows, (c) => c.currentOutstanding)),
    };
  });

  // -------------------------------------------------------- agent leaderboard
  const agentStats = agents.map((agent) => {
    const agentCases = cases.filter((c) => c.assignedAgent?.id === agent.id);
    const agentOpen = agentCases.filter((c) => OPEN_CASE_STATUSES.includes(c.status as (typeof OPEN_CASE_STATUSES)[number]));
    const agentPayments = payments.filter((p) => p.case.assignedAgentId === agent.id);
    const agentVisits = visits.filter((v) => agentCases.some((c) => c.id === v.caseId));
    const agentPtps = ptps.filter((p) => agentCases.some((c) => c.id === p.caseId));
    const fulfilled = agentPtps.filter((p) => p.status === "FULFILLED").length;
    const broken = agentPtps.filter((p) => p.status === "BROKEN").length;
    return {
      id: agent.id,
      name: agent.name,
      rating: agent.rating,
      status: agent.status,
      cases: agentCases.length,
      open: agentOpen.length,
      visits: agentVisits.length,
      recovery: Math.round(sum(agentPayments, (p) => p.amount)),
      payments: agentPayments.length,
      ptpRate: fulfilled + broken ? Math.round((fulfilled / (fulfilled + broken)) * 100) : null,
      highRisk: agentOpen.filter((c) => c.riskCategory === "HIGH" || c.riskCategory === "CRITICAL").length,
    };
  }).sort((a, b) => b.recovery - a.recovery);

  // ------------------------------------------------------------ branch compare
  const branchStats = branches.map((branch) => {
    const branchCases = cases.filter((c) => c.branchId === branch.id);
    const branchOpen = branchCases.filter((c) => OPEN_CASE_STATUSES.includes(c.status as (typeof OPEN_CASE_STATUSES)[number]));
    const branchPayments = payments.filter((p) => branchCases.some((c) => c.id === p.caseId));
    return {
      id: branch.id,
      name: branch.name,
      region: branch.region,
      open: branchOpen.length,
      outstanding: Math.round(sum(branchOpen, (c) => c.currentOutstanding)),
      recovery: Math.round(sum(branchPayments, (p) => p.amount)),
      payments: branchPayments.length,
    };
  }).sort((a, b) => b.recovery - a.recovery);

  // ------------------------------------------------------------------ sentiment
  const sentimentMix = ["POSITIVE", "NEUTRAL", "NEGATIVE", "UNKNOWN"].map((label) => ({
    label,
    count: sentiment.filter((s) => s.label === label).length,
  }));
  const sentimentTotal = sentiment.length || 1;
  const sentimentByState = new Map<string, { positive: number; neutral: number; negative: number }>();
  for (const row of sentiment) {
    const entry = sentimentByState.get(row.state) ?? { positive: 0, neutral: 0, negative: 0 };
    if (row.label === "POSITIVE") entry.positive += 1;
    else if (row.label === "NEGATIVE") entry.negative += 1;
    else entry.neutral += 1;
    sentimentByState.set(row.state, entry);
  }
  const sentimentStates = [...sentimentByState.entries()]
    .map(([state, value]) => ({
      state,
      total: value.positive + value.neutral + value.negative,
      negativeShare: (value.negative / Math.max(1, value.positive + value.neutral + value.negative)) * 100,
      ...value,
    }))
    .filter((row) => row.total >= 4)
    .sort((a, b) => b.negativeShare - a.negativeShare)
    .slice(0, 5);

  // ------------------------------------------------------------- scatter points
  const scatter = openCases.slice(0, 90).map((c) => ({
    risk: Math.round(c.riskScore),
    outstanding: Math.round(c.currentOutstanding),
    dpd: c.loanAccount?.dpd ?? 0,
    channel: c.channel,
    code: c.caseCode,
  }));

  // --------------------------------------------------------- rolling comparison
  const last7 = sum(payments.filter((p) => within(p.verifiedAt, addDays(startOfDay(now), -6), now)), (p) => p.amount);
  const prev7 = sum(payments.filter((p) => within(p.verifiedAt, addDays(startOfDay(now), -13), addDays(startOfDay(now), -7))), (p) => p.amount);

  const seenFeed = new Set<string>();
  const dedupedFeed = feed
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .filter((item) => {
      const key = `${item.type}:${item.title}`;
      if (seenFeed.has(key)) return false;
      seenFeed.add(key);
      return true;
    });

  // --------------------------------------------------- command-centre case rows
  const ptpByCase = new Map<string, { active: number; broken: number }>();
  for (const ptp of ptps) {
    const entry = ptpByCase.get(ptp.caseId) ?? { active: 0, broken: 0 };
    if (ptp.status === "ACTIVE") entry.active += 1;
    if (ptp.status === "BROKEN") entry.broken += 1;
    ptpByCase.set(ptp.caseId, entry);
  }

  const caseRows = [...openCases]
    .sort((a, b) => b.riskScore * b.currentOutstanding - a.riskScore * a.currentOutstanding)
    .slice(0, 160)
    .map((c) => ({
      id: c.id,
      code: c.caseCode,
      borrower: c.borrower.name,
      city: c.borrower.city,
      state: c.borrower.state,
      outstanding: Math.round(c.currentOutstanding),
      overdue: Math.round(c.overdueAmount),
      dpd: c.loanAccount?.dpd ?? 0,
      riskScore: Math.round(c.riskScore),
      riskCategory: c.riskCategory,
      channel: c.channel,
      status: c.status,
      lastActivityAt: new Date(c.lastActivityAt ?? c.openedAt).toISOString(),
      openedAt: new Date(c.openedAt).toISOString(),
      agent: c.assignedAgent?.name ?? null,
      agentId: c.assignedAgentId,
      activePromises: ptpByCase.get(c.id)?.active ?? 0,
      brokenPromises: ptpByCase.get(c.id)?.broken ?? 0,
    }));

  return {
    range,
    caseRows,
    kpis,
    monthly,
    dpd,
    risk,
    ptp,
    channelPerf,
    geo,
    cityMarkers,
    feed: dedupedFeed.slice(0, 10),
    agents: agents.slice(0, 8),
    unassigned: openCases.filter((c) => c.status === "UNASSIGNED").length,
    openDisputes: disputes.filter((d) => d.status !== "RESOLVED" && d.status !== "REJECTED").length,
    reconciliationExceptions,
    openCasesCount: openCases.length,
    totalCases: cases.length,
    daily,
    weekday,
    matrix: { rows: matrixRows, cols: matrixCols, cases: matrixCases, value: matrixValue },
    bridge,
    funnel,
    agentStats,
    branchStats,
    sentimentMix,
    sentimentStates,
    sentimentTotal,
    scatter,
    rolling: {
      last7: Math.round(last7),
      prev7: Math.round(prev7),
      change: pctChange(last7, prev7),
    },
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
