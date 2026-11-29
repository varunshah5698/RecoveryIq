import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  MessageSquareText,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { caseScope } from "@/lib/rbac";
import { can } from "@/lib/constants";
import { PageHeader } from "@/components/app/page-header";
import { Kpi } from "@/components/ui/kpi";
import { Card, CardHeader } from "@/components/ui/card";
import { Pill } from "@/components/ui/badge";
import { CampaignRowActions, CampaignToolbar } from "@/components/digital/campaign-actions";
import { WhatsAppTest } from "@/components/digital/whatsapp-test";
import { DigitalIntelligence } from "@/components/digital/digital-intel";
import { formatDateTime, formatINR, formatNumber, formatPercent, parseJson } from "@/lib/utils";
import { gazettedHolidayOn, holidaysOn, istDateLabel, nextWorkingDay } from "@/lib/holidays";

export const metadata: Metadata = { title: "Digital recovery" };

export default async function DigitalPage() {
  const user = await requireRole(["L2_MANAGER", "L1_MANAGER", "EXECUTIVE"], "/digital");
  const scope = caseScope(user);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000);

  const [campaigns, templates, messages, preferences, recentMessages, digitalPayments, digitalCases] = await Promise.all([
    db.digitalCampaign.findMany({ include: { template: true, portfolio: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    db.messageTemplate.findMany({ orderBy: { name: "asc" } }),
    db.outboundMessage.findMany({
      where: { case: scope },
      select: { id: true, channel: true, status: true, cost: true, createdAt: true, case: { select: { borrowerId: true } } },
    }),
    db.communicationPreference.findMany({ where: { borrower: { cases: { some: scope } } } }),
    db.outboundMessage.findMany({
      where: { case: scope },
      include: { case: { select: { caseCode: true, borrower: { select: { name: true, city: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    db.paymentTransaction.findMany({
      where: { status: "VERIFIED", verifiedAt: { gte: thirtyDaysAgo }, case: { ...scope, channel: "DIGITAL" } },
      select: { amount: true },
    }),
    db.overdueCase.findMany({ where: { ...scope, channel: "DIGITAL" }, select: { status: true, currentOutstanding: true } }),
  ]);

  const campaignCost = campaigns.reduce((sum, c) => sum + c.cost, 0);
  const recovery = digitalPayments.reduce((sum, p) => sum + p.amount, 0);
  const digitalRecovered = digitalCases.filter((c) => c.status === "PAID" || (c.status === "CLOSED" && c.currentOutstanding <= 1));
  const selfCure = digitalCases.length ? (digitalRecovered.length / digitalCases.length) * 100 : 0;
  const costPerRecovery = digitalPayments.length ? campaignCost / digitalPayments.length : null;

  const sevenDayMessages = messages.filter((m) => new Date(m.createdAt) >= sevenDaysAgo);
  const perBorrower = new Map<string, number>();
  for (const message of sevenDayMessages) {
    const borrowerId = message.case.borrowerId;
    perBorrower.set(borrowerId, (perBorrower.get(borrowerId) ?? 0) + 1);
  }
  const capBreaches = preferences.filter((pref) => (perBorrower.get(pref.borrowerId) ?? 0) > pref.maxPerWeek).length;
  const consentGranted = preferences.filter((p) => p.consent && !p.optOut).length;
  const optedOut = preferences.filter((p) => p.optOut).length;
  const holidayToday = gazettedHolidayOn(new Date());
  const advisoryToday = holidayToday
    ? null
    : holidaysOn(new Date()).find((holiday) => holiday.type === "restricted_holiday") ?? null;

  return (
    <div>
      <PageHeader
        eyebrow="Digital recovery centre"
        title="Run digital recovery without breaking contact rules."
        description="SMS, WhatsApp and email campaigns with consent, quiet hours and frequency caps enforced before every send. Provider behaviour is a clearly labelled sandbox."
        meta={
          <>
            <Pill tone="lime"><ShieldCheck className="h-3 w-3" /> Consent-aware</Pill>
            <Pill tone="mist">Quiet hours 20:00–09:00 IST</Pill>
            <Pill tone="white">Sandbox provider · no real delivery</Pill>
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {user.role === "EXECUTIVE" ? <WhatsAppTest /> : null}
            <CampaignToolbar
              templates={templates.map((t) => ({ id: t.id, name: t.name, channel: t.channel, language: t.language }))}
              portfolios={(await db.portfolio.findMany({ select: { id: true, name: true } })).map((p) => ({ id: p.id, name: p.name }))}
              canCreate={can(user.role, "digital.createCampaign")}
              canApprove={can(user.role, "digital.approveCampaign")}
            />
          </div>
        }
      />

      {holidayToday ? (
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-coral/30 bg-[#FBEAE4] px-4 py-2.5 text-[11px] text-coral" role="status">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            <span className="font-semibold">{holidayToday.name}</span> is a gazetted public holiday. Digital sends are
            paused until {istDateLabel(nextWorkingDay(new Date()))}.
          </p>
        </div>
      ) : advisoryToday ? (
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-amber/30 bg-[#FCF5E2] px-4 py-2.5 text-[11px] text-[#8A6A12]" role="status">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            <span className="font-semibold">{advisoryToday.name}</span> is a restricted holiday. Sends are allowed, but
            consider scheduling for the next working day.
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Kpi
          label="Digital self-cure"
          value={formatPercent(selfCure, 0)}
          sub={`${digitalRecovered.length}/${digitalCases.length} recovered`}
          icon={<MessageSquareText className="h-3.5 w-3.5" />}
          href="/portfolio?channel=DIGITAL"
        />
        <Kpi
          label="Digital recovery · 30d"
          value={formatINR(recovery, { compact: true })}
          sub={`${digitalPayments.length} verified payments`}
          icon={<Wallet className="h-3.5 w-3.5" />}
          href="/payments"
          tone="ink"
        />
        <Kpi
          label="Cost per recovery"
          value={costPerRecovery == null ? "—" : formatINR(costPerRecovery)}
          sub="Campaign spend ÷ verified payments"
          icon={<ArrowUpRight className="h-3.5 w-3.5" />}
        />
      </div>

      <div className="mt-4">
        <DigitalIntelligence
          messages={messages.map((message) => ({
            id: message.id,
            channel: message.channel,
            status: message.status,
            cost: message.cost,
            createdAt: message.createdAt.toISOString(),
          }))}
          campaigns={campaigns.map((campaign) => ({
            id: campaign.id,
            name: campaign.name,
            channel: campaign.channel,
            status: campaign.status,
            sent: campaign.sentCount,
            delivered: campaign.deliveredCount,
            clicked: campaign.clickedCount,
            failed: campaign.failedCount,
            paid: campaign.paidCount,
            cost: campaign.cost,
            createdAt: campaign.createdAt.toISOString(),
          }))}
        />
      </div>

      <Card className="mt-4 flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center">
        <div className="flex items-start justify-between gap-2 lg:w-[216px] lg:shrink-0">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">Compliance controls</p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-muted">Server-side before every send</p>
          </div>
          <Pill tone="lime">Active</Pill>
        </div>
        <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-2 border-t border-line-soft pt-3 sm:grid-cols-3 lg:grid-cols-5 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
          {[
            { label: "Consent granted", value: formatNumber(consentGranted), tone: "ok" },
            { label: "Opted out", value: formatNumber(optedOut), tone: "info" },
            { label: "Cap breaches · 7d", value: formatNumber(capBreaches), tone: capBreaches ? "warn" : "ok" },
            { label: "Quiet hours", value: "20:00–09:00 IST", tone: "ok" },
            { label: "Dedupe", value: "ref + case + template", tone: "ok" },
          ].map((item) => (
            <div key={item.label}>
              <p className="text-[8px] font-medium uppercase tracking-[0.1em] text-muted">{item.label}</p>
              <p className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold ${item.tone === "warn" ? "text-coral" : "text-ink"}`}>
                {item.tone === "ok" ? (
                  <CheckCircle2 className="h-3 w-3 text-sage" />
                ) : item.tone === "warn" ? (
                  <AlertTriangle className="h-3 w-3" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-muted" />
                )}
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-4 overflow-hidden">
        <CardHeader title="Campaigns" description="Draft → approved → run, with a complete execution record" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-[10.5px]">
            <thead className="bg-[#FAFAFA] text-[9px] uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-2.5">Campaign</th>
                <th className="px-4 py-2.5">Channel</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Audience</th>
                <th className="px-4 py-2.5">Sent</th>
                <th className="px-4 py-2.5">Delivered</th>
                <th className="px-4 py-2.5">Clicked</th>
                <th className="px-4 py-2.5">Cost</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((campaign) => {
                const audience = parseJson<{ dpdMin: number; dpdMax: number; risk: string[] }>(campaign.audienceFilter, { dpdMin: 0, dpdMax: 0, risk: [] });
                return (
                  <tr key={campaign.id} className="border-t border-line-soft/70">
                    <td className="px-4 py-2.5">
                      <p className="font-medium">{campaign.name}</p>
                      <p className="text-[9px] text-muted">{campaign.portfolio?.name ?? "All portfolios"} · {campaign.template?.language ?? "—"}</p>
                    </td>
                    <td className="px-4 py-2.5">{campaign.channel}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${
                        campaign.status === "COMPLETED" ? "bg-lime text-ink" :
                        campaign.status === "RUNNING" ? "bg-[#EDF3F9] text-[#356B9C]" :
                        campaign.status === "SCHEDULED" ? "bg-[#FCF5E2] text-[#8A6A12]" : "bg-mist text-muted"
                      }`}>
                        {campaign.status.toLowerCase()}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-muted">
                      {audience.dpdMin}–{audience.dpdMax} DPD · {audience.risk.join(", ") || "all risk"}
                    </td>
                    <td className="px-4 py-2.5 num">{campaign.sentCount}</td>
                    <td className="px-4 py-2.5 num">{campaign.deliveredCount}</td>
                    <td className="px-4 py-2.5 num">{campaign.clickedCount}</td>
                    <td className="px-4 py-2.5 num">{formatINR(campaign.cost)}</td>
                    <td className="px-4 py-2.5">
                      <CampaignRowActions
                        campaign={{ id: campaign.id, status: campaign.status, name: campaign.name }}
                        canApprove={can(user.role, "digital.approveCampaign")}
                        canRun={can(user.role, "digital.createCampaign")}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader title="Message templates" description="Channel- and language-specific" action={<Pill tone="mist">{templates.length} templates</Pill>} />
          <div className="max-h-[360px] space-y-2 overflow-y-auto p-5 pt-2">
            {templates.map((template) => (
              <div key={template.id} className="rounded-2xl border border-ink/10 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11.5px] font-semibold">{template.name}</p>
                  <div className="flex gap-1">
                    <Pill tone="mist">{template.channel}</Pill>
                    <Pill tone="white">{template.language}</Pill>
                  </div>
                </div>
                <p className="mt-1 line-clamp-2 text-[10.5px] leading-relaxed text-muted">{template.body}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Recent message events" description="Delivery and click events from the sandbox adapter" action={<Link href="/compliance" className="text-[10.5px] font-medium text-muted hover:text-ink">Audit trail</Link>} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-[10.5px]">
              <thead className="bg-[#FAFAFA] text-[9px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-2.5">Case</th>
                  <th className="px-4 py-2.5">Borrower</th>
                  <th className="px-4 py-2.5">Channel</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Time</th>
                </tr>
              </thead>
              <tbody>
                {recentMessages.map((message) => (
                  <tr key={message.id} className="border-t border-line-soft/70">
                    <td className="px-4 py-2.5"><Link href={`/portfolio/${message.caseId}`} className="font-medium hover:underline">{message.case.caseCode}</Link></td>
                    <td className="px-4 py-2.5 text-muted">{message.case.borrower.name}</td>
                    <td className="px-4 py-2.5">{message.channel}</td>
                    <td className="px-4 py-2.5">{message.status.toLowerCase()}</td>
                    <td className="px-4 py-2.5 text-muted">{formatDateTime(message.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <p className="mt-4 text-[9.5px] leading-relaxed text-muted">
        Sandbox adapter: message delivery and click events are simulated locally. No external SMS, WhatsApp or email provider is connected, and no live delivery is claimed.
      </p>
    </div>
  );
}
