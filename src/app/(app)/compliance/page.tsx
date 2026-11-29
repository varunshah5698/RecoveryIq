import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { AlertTriangle, ArrowUpRight, Check, Clock, Database, Download, Eye, FileLock2, KeyRound, ShieldCheck, Users } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { caseScope } from "@/lib/rbac";
import { can, PERMISSIONS, ROLE_LABELS, ROLES, type Permission, type Role } from "@/lib/constants";
import { PageHeader } from "@/components/app/page-header";
import { Kpi } from "@/components/ui/kpi";
import { Card, CardHeader } from "@/components/ui/card";
import { Pill } from "@/components/ui/badge";
import { AuditTable, type AuditRow } from "@/components/compliance/audit-table";
import { ChartBlock } from "@/components/charts/chart-kit";
import { CHART_COLORS } from "@/lib/chart-colors";
import { formatDate, formatDateTime, formatNumber, formatPercent } from "@/lib/utils";

export const metadata: Metadata = { title: "Compliance & audit" };

function auditScope(user: { role: string; region: string | null; branchId: string | null }): Prisma.AuditEventWhereInput {
  if (user.role === "EXECUTIVE") return {};
  if (user.role === "L1_MANAGER") {
    return {
      OR: [
        { case: { branch: { region: user.region ?? "__none__" } } },
        { actor: { branch: { region: user.region ?? "__none__" } } },
      ],
    };
  }
  if (user.role === "L2_MANAGER") {
    return {
      OR: [{ case: { branchId: user.branchId ?? "__none__" } }, { actor: { branchId: user.branchId ?? "__none__" } }],
    };
  }
  return { id: "__none__" };
}

const CAPABILITIES: Permission[] = [
  "cases.view",
  "cases.assign",
  "cases.export",
  "risk.override",
  "risk.manageRules",
  "payments.verify",
  "digital.approveCampaign",
  "imports.run",
  "compliance.view",
  "compliance.export",
];

export default async function CompliancePage() {
  const user = await requireRole(["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"], "/compliance");
  const scope = auditScope(user);
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000);

  const [events, actionGroups, roleGroups, recentDates, prefs, recentMessages, openDisputes, exportCount, failedLogins, deniedCount] = await Promise.all([
    db.auditEvent.findMany({
      where: scope,
      include: { actor: { select: { name: true } }, case: { select: { caseCode: true } } },
      orderBy: { createdAt: "desc" },
      take: 400,
    }),
    db.auditEvent.groupBy({ by: ["action"], where: scope, _count: { _all: true }, orderBy: { _count: { action: "desc" } }, take: 10 }),
    db.auditEvent.groupBy({ by: ["actorRole"], where: scope, _count: { _all: true } }),
    db.auditEvent.findMany({ where: { ...scope, createdAt: { gte: sevenDaysAgo } }, select: { createdAt: true } }),
    db.communicationPreference.findMany({ where: { borrower: { cases: { some: caseScope(user) } } } }),
    db.outboundMessage.findMany({
      where: { case: caseScope(user), createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true, case: { select: { borrowerId: true } } },
    }),
    db.dispute.count({ where: { case: caseScope(user), status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
    db.auditEvent.count({ where: { ...scope, action: "EXPORT_GENERATED" } }),
    db.auditEvent.count({ where: { ...scope, action: "LOGIN_FAILED" } }),
    db.auditEvent.count({ where: { ...scope, action: "PERMISSION_DENIED" } }),
  ]);

  const totalEvents = actionGroups.reduce((sum, row) => sum + row._count._all, 0);
  const consentCoverage = prefs.length ? (prefs.filter((p) => p.consent && !p.optOut).length / prefs.length) * 100 : 0;
  const optedOut = prefs.filter((p) => p.optOut).length;

  const hourInIst = (date: Date) =>
    Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(date)) % 24;
  const quietViolations = recentMessages.filter((m) => {
    const hour = hourInIst(m.createdAt);
    return hour >= 20 || hour < 9;
  }).length;

  const messageCounts = new Map<string, number>();
  for (const message of recentMessages) {
    const id = message.case.borrowerId;
    messageCounts.set(id, (messageCounts.get(id) ?? 0) + 1);
  }
  const capBreaches = prefs.filter((pref) => (messageCounts.get(pref.borrowerId) ?? 0) > pref.maxPerWeek).length;

  const daily = Array.from({ length: 7 }).map((_, index) => {
    const day = new Date(Date.now() - (6 - index) * 86400000);
    const label = day.toLocaleDateString("en-IN", { weekday: "short" });
    const count = recentDates.filter((row) => row.createdAt.toDateString() === day.toDateString()).length;
    return { day: label, events: count };
  });

  const roleData = roleGroups.map((row) => ({
    name: row.actorRole === "SYSTEM" ? "System" : ROLE_LABELS[row.actorRole as Role] ?? row.actorRole,
    value: row._count._all,
    color:
      row.actorRole === "EXECUTIVE" ? CHART_COLORS.ink :
      row.actorRole === "L1_MANAGER" ? CHART_COLORS.lime :
      row.actorRole === "L2_MANAGER" ? CHART_COLORS.amber :
      row.actorRole === "AGENT" ? CHART_COLORS.sage : CHART_COLORS.grey,
  }));

  const actionData = actionGroups.map((row) => ({
    action: row.action.replaceAll("_", " ").toLowerCase(),
    count: row._count._all,
  }));

  const auditRows: AuditRow[] = events.map((event) => ({
    id: event.id,
    eventId: event.eventId,
    actor: event.actor?.name ?? "System",
    actorRole: event.actorRole,
    action: event.action,
    entityType: event.entityType,
    entityId: event.entityId,
    caseId: event.caseId,
    caseCode: event.case?.caseCode ?? null,
    source: event.source,
    correlationId: event.correlationId,
    createdAt: event.createdAt.toISOString(),
    prevValue: event.prevValue,
    newValue: event.newValue,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Compliance, audit & security centre"
        title="Every action leaves a mark."
        description="Append-only audit events, least-privilege permissions, contact restrictions and export monitoring across the recovery operation."
        meta={
          <>
            <Pill tone="lime"><ShieldCheck className="h-3 w-3" /> Server-enforced RBAC</Pill>
            <Pill tone="mist">Audit protected by database triggers</Pill>
            <Pill tone="white">Synthetic demo data</Pill>
          </>
        }
        actions={
          can(user.role, "compliance.export") ? (
            <a href="/api/export/audit" className="inline-flex h-9 items-center rounded-full border border-ink bg-lime px-4 text-[12.5px] font-medium">
              <Download className="mr-1.5 h-3.5 w-3.5" /> Export audit
            </a>
          ) : null
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Audit events" value={formatNumber(totalEvents)} sub={`${events.length} in view`} icon={<Database className="h-3.5 w-3.5" />} />
        <Kpi label="Consent coverage" value={formatPercent(consentCoverage, 0)} sub={`${optedOut} opted out`} icon={<Users className="h-3.5 w-3.5" />} />
        <Kpi label="Quiet-hour violations" value={formatNumber(quietViolations)} sub="last 7 days" icon={<Clock className="h-3.5 w-3.5" />} tone={quietViolations ? "ink" : "default"} />
        <Kpi label="Frequency-cap breaches" value={formatNumber(capBreaches)} sub="last 7 days" icon={<AlertTriangle className="h-3.5 w-3.5" />} />
        <Kpi label="Exports recorded" value={formatNumber(exportCount)} icon={<Download className="h-3.5 w-3.5" />} note="All-time audit events" />
        <Kpi label="Open disputes" value={formatNumber(openDisputes)} icon={<Eye className="h-3.5 w-3.5" />} note={`${failedLogins} failed logins · ${deniedCount} denied`} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <ChartBlock
          title="Audit activity"
          description="Events recorded per day · last 7 days"
          className="xl:col-span-2"
          height={220}
          chart={{
            kind: "trend",
            data: daily,
            xKey: "day",
            valueFormat: "number",
            series: [{ key: "events", label: "Events", color: CHART_COLORS.ink }],
          }}
        />
        <ChartBlock
          title="Activity by role"
          description="Who is acting in this scope"
          height={220}
          chart={{ kind: "donut", data: roleData, centerValue: formatNumber(totalEvents), centerLabel: "events" }}
        />
        <ChartBlock
          title="Most frequent actions"
          description="Top recorded event types"
          className="xl:col-span-2"
          height={240}
          chart={{
            kind: "bars",
            data: actionData,
            xKey: "action",
            horizontal: true,
            valueFormat: "number",
            series: [{ key: "count", label: "Events", color: CHART_COLORS.lime }],
          }}
        />
        <Card>
          <CardHeader title="Compliance monitor" description="Automated checks across contact rules" />
          <div className="space-y-2 p-5 pt-2 text-[10.5px]">
            {[
              ["Contact window", "20:00–09:00 IST enforced", quietViolations === 0],
              ["Consent & opt-out", `${formatPercent(consentCoverage, 0)} coverage`, consentCoverage > 80],
              ["Frequency cap", `${capBreaches} breach${capBreaches === 1 ? "" : "es"}`, capBreaches === 0],
              ["Export monitoring", `${exportCount} exports logged`, true],
              ["Dispute handling", `${openDisputes} open`, openDisputes < 5],
            ].map(([label, value, good]) => (
              <div key={String(label)} className="flex items-center justify-between gap-2 border-b border-line-soft/60 py-1.5 last:border-0">
                <span className="text-muted">{String(label)}</span>
                <span className={`inline-flex items-center gap-1 font-medium ${good ? "text-ink" : "text-coral"}`}>
                  {good ? <Check className="h-3 w-3 text-sage" /> : <AlertTriangle className="h-3 w-3" />}
                  {String(value)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-4">
        <AuditTable rows={auditRows} canExport={can(user.role, "compliance.export")} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader title="Permission matrix" description="Least privilege, enforced at API and data scope" />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[10px]">
              <thead className="bg-[#FAFAFA] text-[8.5px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-2.5">Capability</th>
                  {ROLES.map((role) => (
                    <th key={role} className="px-2 py-2.5 text-center">{ROLE_LABELS[role]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CAPABILITIES.map((permission) => (
                  <tr key={permission} className="border-t border-line-soft/70">
                    <td className="px-4 py-2 font-medium">{permission}</td>
                    {ROLES.map((role) => (
                      <td key={role} className="px-2 py-2 text-center">
                        {can(role, permission) ? (
                          <Check className="mx-auto h-3.5 w-3.5 text-sage" />
                        ) : (
                          <span className="text-line-soft">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-line-soft px-4 py-2.5 text-[9.5px] text-muted">
            Agents only see assigned cases. Level-2 is branch-scoped, Level-1 is region-scoped, executives see the portfolio. Unauthorised API calls are denied server-side.
          </p>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Security controls" description="Implemented, not implied" />
            <div className="space-y-2 p-5 pt-2">
              {[
                ["bcrypt password hashing", KeyRound],
                ["HTTP-only signed session cookie", FileLock2],
                ["Server-side permission checks", ShieldCheck],
                ["Masked account & phone data", Eye],
                ["Signed payment webhooks", ShieldCheck],
                ["Append-only audit triggers", Database],
              ].map(([label, Icon]) => {
                const I = Icon as typeof ShieldCheck;
                return (
                  <div key={String(label)} className="flex items-center gap-2 text-[10.5px]">
                    <I className="h-3.5 w-3.5 text-muted" /> {String(label)}
                  </div>
                );
              })}
            </div>
          </Card>
          <Card>
            <CardHeader title="Retention & audit schema" description="What each event captures" />
            <div className="space-y-1.5 p-5 pt-2 text-[9.5px] text-muted">
              {[
                "Unique event ID and correlation ID",
                "Actor, role and source",
                "Action, entity and case association",
                "Previous and new values",
                "Timestamp and request context",
              ].map((line) => (
                <p key={line} className="flex items-start gap-1.5"><Check className="mt-0.5 h-3 w-3 shrink-0 text-sage" /> {line}</p>
              ))}
              <p className="mt-2 rounded-xl bg-mist px-3 py-2 leading-relaxed">
                Demo retention: records are retained for the life of the workspace. Production policies should define case-level and regulatory retention schedules.
              </p>
            </div>
          </Card>
        </div>
      </div>

      <p className="mt-4 flex items-center gap-1.5 text-[9.5px] text-muted">
        <Database className="h-3 w-3" /> Audit events cannot be modified or deleted by application users. Export actions are themselves audited.
      </p>
    </div>
  );
}
