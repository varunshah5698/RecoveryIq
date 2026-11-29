import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  CheckCircle2,
  HandCoins,
  ReceiptIndianRupee,
  Wallet,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { caseScope } from "@/lib/rbac";
import { can, SANDBOX_NOTICE } from "@/lib/constants";
import { monthSeries } from "@/lib/period";
import { PageHeader } from "@/components/app/page-header";
import { Kpi } from "@/components/ui/kpi";
import { Card, CardHeader } from "@/components/ui/card";
import { Pill } from "@/components/ui/badge";
import { PanelTabs } from "@/components/ui/panel-tabs";
import { TransactionsTable, type PaymentRow } from "@/components/payments/transactions-table";
import {
  PtpTable,
  ReconciliationTable,
  WebhookTable,
  type PtpRow,
  type ReconciliationRow,
  type WebhookRow,
} from "@/components/payments/payments-tables";
import { ChartBlock } from "@/components/charts/chart-kit";
import { CHART_COLORS } from "@/lib/chart-colors";
import { RunAutomationButton } from "@/components/app/dashboard-controls";
import { formatINR, formatNumber, formatPercent } from "@/lib/utils";

export const metadata: Metadata = { title: "Payments & PTP" };

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const user = await requireUser("/payments");
  const scope = caseScope(user);
  const months = monthSeries(new Date(), 6);
  const sixStart = months[0].start;
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
  const isManager = user.role !== "AGENT";

  const [transactions, recentVerified, ptps, reconciliations, webhooks] = await Promise.all([
    db.paymentTransaction.findMany({
      where: { case: scope },
      include: {
        receipt: { select: { receiptNo: true } },
        reconciliation: { select: { status: true } },
        case: { select: { caseCode: true, borrower: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    db.paymentTransaction.findMany({
      where: { status: "VERIFIED", verifiedAt: { gte: sixStart }, case: scope },
      select: { amount: true, verifiedAt: true, channel: true },
    }),
    db.promiseToPay.findMany({
      where: { case: scope },
      include: {
        case: { select: { caseCode: true, borrower: { select: { name: true } } } },
        recordedBy: { select: { name: true } },
      },
      orderBy: { recordedAt: "desc" },
    }),
    db.reconciliationRecord.findMany({
      where: { transaction: { case: scope } },
      include: {
        transaction: {
          select: { txnRef: true, amount: true, caseId: true, case: { select: { caseCode: true, borrower: { select: { name: true } } } } },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    isManager
      ? db.paymentWebhookEvent.findMany({ orderBy: { receivedAt: "desc" }, take: 30 })
      : Promise.resolve([]),
  ]);

  const verified = transactions.filter((t) => t.status === "VERIFIED");
  const failed = transactions.filter((t) => t.status === "FAILED");
  const settled = verified.length + failed.length;
  const successRate = settled ? (verified.length / settled) * 100 : 0;
  const avgPayment = verified.length ? verified.reduce((sum, t) => sum + t.amount, 0) / verified.length : 0;
  const collections30 = recentVerified
    .filter((t) => t.verifiedAt && new Date(t.verifiedAt) >= thirtyDaysAgo)
    .reduce((sum, t) => sum + t.amount, 0);

  const fulfilled = ptps.filter((p) => p.status === "FULFILLED").length;
  const broken = ptps.filter((p) => p.status === "BROKEN").length;
  const ptpRate = fulfilled + broken ? (fulfilled / (fulfilled + broken)) * 100 : null;
  const brokenRate = fulfilled + broken ? (broken / (fulfilled + broken)) * 100 : null;
  const exceptions = reconciliations.filter((r) => r.status === "EXCEPTION");

  const monthly = months.map((month) => {
    const rows = recentVerified.filter((t) => t.verifiedAt && new Date(t.verifiedAt) >= month.start && new Date(t.verifiedAt) < month.end);
    return {
      month: month.label,
      collections: Math.round(rows.reduce((sum, t) => sum + t.amount, 0)),
      payments: rows.length,
    };
  });

  const channelMix = ["LINK", "SMS", "WHATSAPP", "EMAIL", "FIELD"].map((channel) => ({
    name: channel,
    value: recentVerified.filter((t) => t.channel === channel).reduce((sum, t) => sum + t.amount, 0),
    color:
      channel === "LINK" ? CHART_COLORS.ink :
      channel === "WHATSAPP" ? CHART_COLORS.sage :
      channel === "SMS" ? CHART_COLORS.lime :
      channel === "EMAIL" ? CHART_COLORS.amber : CHART_COLORS.grey,
  })).filter((row) => row.value > 0);

  const ptpStatus = ["ACTIVE", "FULFILLED", "BROKEN", "RESCHEDULED", "CANCELLED"].map((status) => ({
    name: status.charAt(0) + status.slice(1).toLowerCase(),
    value: ptps.filter((p) => p.status === status).length,
    color:
      status === "FULFILLED" ? CHART_COLORS.sage :
      status === "BROKEN" ? CHART_COLORS.coral :
      status === "ACTIVE" ? CHART_COLORS.amber : CHART_COLORS.grey,
  })).filter((row) => row.value > 0);

  const transactionRows: PaymentRow[] = transactions.map((t) => ({
    id: t.id,
    txnRef: t.txnRef,
    amount: t.amount,
    channel: t.channel,
    status: t.status,
    gatewayRef: t.gatewayRef,
    createdAt: t.createdAt.toISOString(),
    verifiedAt: t.verifiedAt?.toISOString() ?? null,
    caseId: t.caseId,
    caseCode: t.case.caseCode,
    borrower: t.case.borrower.name,
    receiptNo: t.receipt?.receiptNo ?? null,
    reconciliation: t.reconciliation?.status ?? null,
  }));

  const ptpRows: PtpRow[] = ptps.map((p) => ({
    id: p.id,
    caseId: p.caseId,
    caseCode: p.case.caseCode,
    borrower: p.case.borrower.name,
    amount: p.amount,
    promisedDate: p.promisedDate.toISOString(),
    recordedAt: p.recordedAt.toISOString(),
    status: p.status,
    recordedBy: p.recordedBy.name,
    statement: p.originalStatement,
  }));

  const reconciliationRows: ReconciliationRow[] = reconciliations.map((r) => ({
    id: r.id,
    status: r.status,
    notes: r.notes,
    createdAt: r.createdAt.toISOString(),
    resolvedAt: r.resolvedAt?.toISOString() ?? null,
    txnRef: r.transaction.txnRef,
    amount: r.transaction.amount,
    caseId: r.transaction.caseId,
    caseCode: r.transaction.case.caseCode,
    borrower: r.transaction.case.borrower.name,
  }));

  const webhookRows: WebhookRow[] = webhooks.map((w) => ({
    id: w.id,
    eventId: w.eventId,
    provider: w.provider,
    signatureValid: w.signatureValid,
    result: w.result,
    receivedAt: w.receivedAt.toISOString(),
    processedAt: w.processedAt?.toISOString() ?? null,
    payload: w.payload,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Payments & promise-to-pay intelligence"
        title="Money moves only when it is verified."
        description="Secure links, signed gateway webhooks, idempotent transactions and a verified case balance. Promise-to-pay commitments are tracked to fulfilment or escalation."
        meta={
          <>
            <Pill tone="lime"><BadgeCheck className="h-3 w-3" /> Verified lifecycle</Pill>
            <Pill tone="mist">Idempotency + unique gateway refs</Pill>
            <Pill tone="white">Sandbox gateway</Pill>
          </>
        }
        actions={
          <>
            <RunAutomationButton label="Check broken promises" />
            <Link href="/portfolio?status=OPEN" className="inline-flex h-9 items-center rounded-full border border-ink bg-lime px-4 text-[12.5px] font-medium">
              Create from a case <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-1.5 rounded-2xl border border-ink/10 bg-white px-3 py-2 text-[9.5px] text-muted">
        {["Initiated", "Pending", "Gateway confirmed", "Verified", "Balance updated"].map((step, i) => (
          <span key={step} className="inline-flex items-center gap-1.5">
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-semibold ${i === 4 ? "bg-lime text-ink" : "bg-mist text-ink"}`}>{i + 1}</span>
            {step}
            {i < 4 ? <span className="text-line-soft">→</span> : null}
          </span>
        ))}
        <span className="ml-auto">A case is never marked paid before verification.</span>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Collections · 30 days" value={formatINR(collections30, { compact: true })} sub={`${verified.length} verified`} icon={<HandCoins className="h-3.5 w-3.5" />} tone="lime" />
        <Kpi label="Payment success rate" value={formatPercent(successRate, 0)} sub={`${failed.length} failed`} icon={<CheckCircle2 className="h-3.5 w-3.5" />} note="Verified ÷ settled" />
        <Kpi label="Average payment" value={verified.length ? formatINR(avgPayment) : "—"} icon={<Banknote className="h-3.5 w-3.5" />} />
        <Kpi label="PTP fulfilment" value={ptpRate == null ? "—" : formatPercent(ptpRate, 0)} sub={`${fulfilled} fulfilled`} icon={<ReceiptIndianRupee className="h-3.5 w-3.5" />} href="/payments?tab=ptp" />
        <Kpi label="Broken promise rate" value={brokenRate == null ? "—" : formatPercent(brokenRate, 0)} sub={`${broken} broken`} icon={<AlertTriangle className="h-3.5 w-3.5" />} href="/payments?tab=ptp" />
        <Kpi label="Reconciliation exceptions" value={formatNumber(exceptions.length)} sub={`${reconciliations.length} records`} icon={<Wallet className="h-3.5 w-3.5" />} href="/payments?tab=reconciliation" tone={exceptions.length ? "ink" : "default"} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <ChartBlock
          title="Collections trend"
          description="Verified payments by month"
          className="xl:col-span-2"
          height={250}
          chart={{
            kind: "trend",
            data: monthly,
            xKey: "month",
            valueFormat: "inrCompact",
            series: [{ key: "collections", label: "Collections", color: CHART_COLORS.limeDeep }],
          }}
        />
        <ChartBlock
          title="Payment channel mix"
          description="Verified amount by initiating channel"
          height={250}
          chart={{ kind: "donut", data: channelMix, centerValue: formatINR(collections30, { compact: true }), centerLabel: "30-day" }}
        />
        <ChartBlock
          title="Promise outcomes"
          description="PTP status across the portfolio"
          height={230}
          chart={{ kind: "donut", data: ptpStatus, centerValue: formatNumber(ptps.length), centerLabel: "promises" }}
        />
        <ChartBlock
          title="Monthly verified payments"
          description="Volume and count of verified transactions"
          className="xl:col-span-2"
          height={250}
          chart={{
            kind: "bars",
            data: monthly,
            xKey: "month",
            valueFormat: "number",
            series: [{ key: "payments", label: "Payments", color: CHART_COLORS.ink }],
          }}
        />
      </div>

      <div className="mt-4">
        <PanelTabs
          initialTab={params.tab}
          tabs={[
            {
              id: "transactions",
              label: "Transactions",
              count: transactions.length,
              content: <TransactionsTable rows={transactionRows} canVerify={can(user.role, "payments.verify")} canExport={can(user.role, "cases.export")} canRefund={can(user.role, "payments.reconcile")} />,
            },
            {
              id: "ptp",
              label: "Promise to pay",
              count: ptps.length,
              content: <PtpTable rows={ptpRows} />,
            },
            {
              id: "reconciliation",
              label: "Reconciliation",
              count: reconciliations.length,
              content: <ReconciliationTable rows={reconciliationRows} canResolve={can(user.role, "payments.reconcile")} />,
            },
            ...(isManager
              ? [{
                  id: "webhooks",
                  label: "Webhook log",
                  count: webhookRows.length,
                  content: <WebhookTable rows={webhookRows} />,
                }]
              : []),
          ]}
        />
      </div>

      <p className="mt-4 text-[9.5px] leading-relaxed text-muted">
        {SANDBOX_NOTICE} Webhook signatures use HMAC-SHA256; duplicate event IDs, gateway references and idempotency keys are rejected.
      </p>
    </div>
  );
}
