import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, BadgeCheck, CalendarClock, MapPin, Phone, Star, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { OPEN_CASE_STATUSES } from "@/lib/constants";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Pill, RiskBadge, StatusBadge } from "@/components/ui/badge";
import { Kpi } from "@/components/ui/kpi";
import { formatDate, formatDateTime, formatINR, formatNumber, formatPercent } from "@/lib/utils";
import type { CaseStatus, RiskCategory } from "@/lib/constants";

export const metadata: Metadata = { title: "Agent profile" };

export default async function AgentProfilePage({ params }: { params: Promise<{ agentId: string }> }) {
  const user = await requireUser("/field");
  const { agentId } = await params;

  const agent = await db.agent.findUnique({
    where: { id: agentId },
    include: {
      branch: true,
      territories: true,
      cases: {
        include: {
          borrower: { select: { name: true, city: true, pincode: true } },
          loanAccount: { select: { dpd: true } },
        },
        orderBy: { riskScore: "desc" },
      },
      visits: { orderBy: { checkInAt: "desc" }, take: 20, include: { case: { select: { caseCode: true, borrower: { select: { name: true } } } } } },
    },
  });
  if (!agent) notFound();

  const allowed =
    user.role === "EXECUTIVE" ||
    (user.role === "L1_MANAGER" && agent.branch.region === user.region) ||
    (user.role === "L2_MANAGER" && agent.branchId === user.branchId) ||
    (user.role === "AGENT" && user.agentId === agent.id);
  if (!allowed) notFound();

  const openCases = agent.cases.filter((c) => OPEN_CASE_STATUSES.includes(c.status as (typeof OPEN_CASE_STATUSES)[number]));
  const verifiedVisits = agent.visits.filter((v) => (v.accuracy ?? 100) <= 50);
  const utilisation = (openCases.length / Math.max(1, agent.capacity)) * 100;

  return (
    <div>
      <Link href="/field" className="mb-3 inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to field operations
      </Link>

      <PageHeader
        eyebrow={`${agent.branch.name} · ${agent.branch.region}`}
        title={agent.name}
        description={`${agent.employeeCode} · ${agent.territories.map((t) => `${t.city} ${t.pincode}`).join(", ") || "No territory assigned"}`}
        meta={
          <>
            <Pill tone={agent.status === "ACTIVE" ? "lime" : "mist"}>{agent.status.toLowerCase().replaceAll("_", " ")}</Pill>
            <Pill tone="white"><Star className="h-3 w-3" /> {agent.rating}/5 rating</Pill>
            <Pill tone="white"><Phone className="h-3 w-3" /> {agent.phone}</Pill>
          </>
        }
        actions={
          <Link href="/field" className="inline-flex h-9 items-center rounded-full border border-ink bg-lime px-4 text-[12.5px] font-medium">
            Allocation board <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Open workload" value={`${openCases.length}/${agent.capacity}`} sub={formatPercent(utilisation, 0)} icon={<UserRound className="h-3.5 w-3.5" />} tone={utilisation >= 100 ? "ink" : "default"} />
        <Kpi label="Recovered" value={formatINR(agent.recoveryTotal, { compact: true })} icon={<ArrowUpRight className="h-3.5 w-3.5" />} note="All-time verified" />
        <Kpi label="Visits completed" value={formatNumber(agent.visitsCompleted)} icon={<MapPin className="h-3.5 w-3.5" />} />
        <Kpi label="GPS verified" value={formatPercent((verifiedVisits.length / Math.max(1, agent.visits.length)) * 100, 0)} sub="recent 20 visits" icon={<BadgeCheck className="h-3.5 w-3.5" />} />
        <Kpi label="Rating" value={`${agent.rating}/5`} icon={<Star className="h-3.5 w-3.5" />} />
        <Kpi label="Joined" value={formatDate(agent.createdAt)} icon={<CalendarClock className="h-3.5 w-3.5" />} note="Demo record" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
        <Card>
          <CardHeader title="Assigned cases" description="Current open portfolio for this agent" action={<Pill tone="mist">{openCases.length} open</Pill>} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[10.5px]">
              <thead className="bg-[#FAFAFA] text-[9px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-2.5">Case</th>
                  <th className="px-4 py-2.5">Borrower</th>
                  <th className="px-4 py-2.5">Location</th>
                  <th className="px-4 py-2.5">DPD</th>
                  <th className="px-4 py-2.5">Risk</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Outstanding</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody>
                {openCases.length === 0 ? (
                  <tr><td colSpan={8} className="px-4 py-8 text-center text-muted">No open cases assigned.</td></tr>
                ) : (
                  openCases.map((record) => (
                    <tr key={record.id} className="border-t border-line-soft/70">
                      <td className="px-4 py-2.5"><Link href={`/portfolio/${record.id}`} className="font-semibold hover:underline">{record.caseCode}</Link></td>
                      <td className="px-4 py-2.5">{record.borrower.name}</td>
                      <td className="px-4 py-2.5 text-muted">{record.borrower.city} · {record.borrower.pincode}</td>
                      <td className="px-4 py-2.5 num">{record.loanAccount.dpd}</td>
                      <td className="px-4 py-2.5"><RiskBadge category={record.riskCategory as RiskCategory} /></td>
                      <td className="px-4 py-2.5"><StatusBadge status={record.status as CaseStatus} /></td>
                      <td className="px-4 py-2.5 num">{formatINR(record.currentOutstanding, { compact: true })}</td>
                      <td className="px-4 py-2.5"><Link href={`/portfolio/${record.id}`} className="inline-flex rounded-full border border-ink/10 p-1.5 hover:bg-mist" aria-label="Open case"><ArrowUpRight className="h-3 w-3" /></Link></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Serviceable territory" />
            <div className="space-y-2 p-5 pt-2">
              {agent.territories.map((territory) => (
                <div key={territory.id} className="flex items-center justify-between rounded-xl border border-ink/10 px-3 py-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5"><MapPin className="h-3 w-3 text-muted" /> {territory.city}</span>
                  <span className="num text-muted">{territory.pincode}</span>
                </div>
              ))}
              {agent.territories.length === 0 ? <p className="text-[11px] text-muted">No territory configured.</p> : null}
            </div>
          </Card>
          <Card>
            <CardHeader title="Recent visits" />
            <div className="space-y-2 p-5 pt-2">
              {agent.visits.slice(0, 5).map((visit) => (
                <div key={visit.id} className="rounded-xl border border-ink/10 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/portfolio/${visit.caseId}`} className="text-[11px] font-semibold hover:underline">{visit.case.caseCode}</Link>
                    <span className="text-[9px] text-muted">{formatDateTime(visit.checkInAt)}</span>
                  </div>
                  <p className="mt-0.5 text-[9.5px] text-muted">{visit.result.replaceAll("_", " ").toLowerCase()} · ±{visit.accuracy ?? "—"}m</p>
                </div>
              ))}
              {agent.visits.length === 0 ? <p className="text-[11px] text-muted">No visits recorded.</p> : null}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
