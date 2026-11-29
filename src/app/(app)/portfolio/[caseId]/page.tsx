import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarClock,
  Check,
  CircleDollarSign,
  Clock,
  Fingerprint,
  Gauge,
  Info,
  MapPin,
  MessageSquareText,
  Phone,
  ShieldCheck,
  UserRound,
  Wallet,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getCaseForUser, getAssignableAgents } from "@/lib/case-service";
import { can } from "@/lib/constants";
import { Card, CardHeader, Divider } from "@/components/ui/card";
import { RiskBadge, StatusBadge, ChannelBadge, SentimentBadge, Pill } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { CaseActions } from "@/components/case/case-actions";
import { CaseTabs } from "@/components/case/case-tabs";
import { CaseIntel, CaseSignal } from "@/components/case/case-intel";
import { PtpActions } from "@/components/case/ptp-actions";
import { cn, formatDate, formatDateTime, formatINR, formatPercent, parseJson, timeAgo } from "@/lib/utils";
import { maskEmail } from "@/lib/masking";

export const metadata: Metadata = { title: "Case detail" };

const TXN_TONES: Record<string, string> = {
  VERIFIED: "bg-lime text-ink",
  GATEWAY_CONFIRMED: "bg-[#FCF5E2] text-[#8A6A12]",
  PENDING: "bg-mist text-ink",
  INITIATED: "bg-mist text-muted",
  FAILED: "bg-[#FBEAE4] text-coral",
  REFUNDED: "bg-[#F5EDF8] text-[#7A4B8C]",
};

const PTP_TONES: Record<string, string> = {
  ACTIVE: "bg-[#FCF5E2] text-[#8A6A12]",
  FULFILLED: "bg-lime text-ink",
  BROKEN: "bg-[#FBEAE4] text-coral",
  RESCHEDULED: "bg-mist text-ink",
  CANCELLED: "bg-mist text-muted",
};

const TH = "px-4 py-2.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-muted";
const TD = "px-4 py-2.5";

export default async function CaseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ caseId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { caseId } = await params;
  const { tab } = await searchParams;
  /* Carry the deep link through sign-in, not just the case. */
  const signedOutTarget = `/portfolio/${caseId}${typeof tab === "string" ? `?tab=${encodeURIComponent(tab)}` : ""}`;
  const user = await requireUser(signedOutTarget);

  let record: Awaited<ReturnType<typeof getCaseForUser>>;
  try {
    record = await getCaseForUser(caseId, user);
  } catch {
    notFound();
  }

  const agents = can(user.role, "cases.assign") ? await getAssignableAgents(user) : [];
  const latestRisk = record.riskScores[0];
  const preferences = record.borrower.preferences;
  const verifiedTotal = record.payments
    .filter((p) => p.status === "VERIFIED")
    .reduce((sum, p) => sum + p.amount, 0);
  const isClosed = ["PAID", "CLOSED"].includes(record.status);
  const openPtp = record.promises.filter((p) => p.status === "ACTIVE");
  const pendingTasks = record.scheduledTasks.filter((task) => task.status === "PENDING");
  const recoveryShare = Math.min(
    100,
    Math.round((verifiedTotal / Math.max(1, verifiedTotal + record.currentOutstanding)) * 100)
  );
  const recoveryCurve = record.payments
    .filter((payment) => payment.status === "VERIFIED")
    .slice()
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .reduce<number[]>((acc, payment) => {
      acc.push((acc[acc.length - 1] ?? 0) + payment.amount);
      return acc;
    }, []);
  const journeyStage = isClosed
    ? 3
    : ["IN_PROGRESS", "PTP_ACTIVE", "DISPUTED", "ESCALATED"].includes(record.status)
      ? 2
      : record.status === "ASSIGNED"
        ? 1
        : 0;
  const journey = [
    { label: "Intake", note: formatDate(record.openedAt) },
    { label: "Allocation", note: record.assignedAgent?.name ?? "Awaiting owner" },
    { label: "Recovery", note: record.status.toLowerCase().replaceAll("_", " ") },
    { label: "Resolution", note: isClosed ? record.status.toLowerCase() : "Open" },
  ];

  /* ------------------------------------------------------------------ overview */
  const overview = (
    <div className="space-y-4">
      <CaseIntel
        riskScore={record.riskScore}
        riskCategory={record.riskCategory}
        riskExplanation={latestRisk?.explanation ?? "No explanation recorded."}
        recovered={verifiedTotal}
        outstanding={record.currentOutstanding}
        overdue={record.overdueAmount}
        disbursed={record.loanAccount.disbursedAmount}
        dpd={record.loanAccount.dpd}
        missedEmis={record.loanAccount.missedEmis}
        recoveryShare={recoveryShare}
        openedAt={record.openedAt.toISOString()}
        riskFactors={(latestRisk?.factors ?? []).map((factor) => ({
          id: factor.id,
          label: factor.label,
          contribution: factor.contribution,
          weight: factor.weight,
          rawValue: factor.rawValue,
          direction: factor.direction,
        }))}
        riskHistory={record.riskScores.map((score) => ({
          id: score.id,
          score: score.score,
        }))}
        payments={record.payments.map((payment) => ({
          id: payment.id,
          amount: payment.amount,
          status: payment.status,
          createdAt: payment.createdAt.toISOString(),
        }))}
        messages={record.messages.map((message) => ({
          id: message.id,
          status: message.status,
          sentAt: message.sentAt?.toISOString() ?? null,
          deliveredAt: message.deliveredAt?.toISOString() ?? null,
          clickedAt: message.clickedAt?.toISOString() ?? null,
        }))}
        promises={record.promises.map((promise) => ({
          id: promise.id,
          status: promise.status,
        }))}
        calls={record.calls.map((call) => ({
          id: call.id,
          outcome: call.outcome,
          createdAt: call.createdAt.toISOString(),
        }))}
        visits={record.visits.map((visit) => ({ id: visit.id, checkInAt: visit.checkInAt.toISOString() }))}
        sentiment={record.sentiment.map((item) => item.label)}
      />

      <Card className="overflow-hidden">
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
          {journey.map((step, index) => {
            const done = index < journeyStage;
            const current = index === journeyStage;
            return (
              <div
                key={step.label}
                className={cn(
                  "relative flex items-start gap-2.5 lg:px-4 lg:first:pl-1",
                  index > 0 && "lg:border-l lg:border-line-soft"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold",
                    done
                      ? "border-ink bg-ink text-lime"
                      : current
                        ? "border-ink bg-lime text-ink"
                        : "border-ink/15 bg-white text-muted"
                  )}
                >
                  {done ? <Check className="h-3 w-3" /> : index + 1}
                </span>
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-[11.5px] font-semibold",
                      current ? "text-ink" : done ? "text-ink/80" : "text-muted"
                    )}
                  >
                    {step.label}
                  </p>
                  <p className="truncate text-[9.5px] capitalize text-muted">{step.note}</p>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader
              eyebrow="Risk intelligence"
              title="Explainable score"
              description={`Rule version ${latestRisk?.ruleVersion ?? "—"} · ${latestRisk ? formatDateTime(latestRisk.createdAt) : "not calculated"}`}
              action={<RiskBadge category={record.riskCategory as never} />}
            />
            <div className="p-5 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-mist/40 px-4 py-3">
                <div className="flex items-end gap-1.5">
                  <p className="num text-[36px] font-semibold leading-none">{Math.round(record.riskScore)}</p>
                  <p className="pb-0.5 text-[10px] text-muted">/ 100</p>
                </div>
                <div className="text-right">
                  <p className="text-[9px] uppercase tracking-[0.12em] text-muted">Channel decision</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <ChannelBadge channel={record.channel} />
                    {record.channelOverridden ? <Pill tone="coral">Override</Pill> : null}
                  </div>
                </div>
              </div>

              <p className="mt-3 text-[12px] leading-relaxed text-muted">
                {latestRisk?.explanation ?? "No explanation recorded."}
              </p>

              <div className="mt-4 space-y-2.5">
                {(latestRisk?.factors ?? [])
                  .slice()
                  .sort((a, b) => b.contribution - a.contribution)
                  .slice(0, 5)
                  .map((factor) => {
                    const max = factor.weight * 100;
                    return (
                      <div key={factor.id}>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-muted">
                            {factor.label} <span className="text-muted/60">· {factor.rawValue}</span>
                          </span>
                          <span className="num font-semibold">{factor.contribution.toFixed(1)} pts</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-mist">
                          <div
                            className={factor.contribution >= max * 0.6 ? "h-full bg-coral" : "h-full bg-ink"}
                            style={{ width: `${Math.min(100, (factor.contribution / Math.max(1, max)) * 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div className="mt-4 flex flex-wrap items-start justify-between gap-2 rounded-2xl border border-ink/10 bg-mist/50 p-3">
                <p className="max-w-[46ch] text-[10.5px] leading-relaxed text-muted">
                  {record.channelReason ?? "Routing reason not recorded."}
                </p>
                <Link href="/risk" className="inline-flex items-center gap-1 text-[10.5px] font-medium">
                  Risk centre <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Recent activity"
              description="Status changes and audit events for this case"
              action={
                <span className="rounded-full bg-mist px-2 py-0.5 text-[9.5px] text-muted">
                  {record.statusHistory.length} events
                </span>
              }
            />
            <div className="px-5 pb-5 pt-2">
              {record.statusHistory.length === 0 ? (
                <p className="rounded-xl border border-dashed border-ink/15 px-3 py-8 text-center text-[11px] text-muted">
                  No status changes recorded yet.
                </p>
              ) : (
                <div className="relative space-y-0 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-line-soft">
                  {record.statusHistory.slice(0, 5).map((item) => (
                    <div key={item.id} className="relative flex gap-3 py-2.5">
                      <span className="relative z-10 mt-1 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-white bg-lime-deep" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11.5px] font-medium">
                          {item.fromStatus ? `${item.fromStatus.replaceAll("_", " ")} → ` : ""}
                          {item.toStatus.replaceAll("_", " ")}
                        </p>
                        <p className="text-[10.5px] text-muted">
                          {item.note ?? "Status updated"}
                          {item.actor ? ` · ${item.actor.name}` : ""}
                        </p>
                      </div>
                      <span className="whitespace-nowrap text-[9.5px] text-muted">{timeAgo(item.createdAt)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="relative overflow-hidden border-ink bg-ink text-white">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-lime/15 blur-2xl"
            />
            <div className="relative p-5">
              <p className="flex items-center gap-1.5 text-[9.5px] uppercase tracking-[0.14em] text-white/45">
                <CalendarClock className="h-3 w-3" /> Next action
              </p>
              <p className="mt-1.5 text-[17px] font-medium leading-tight">
                {record.nextActionAt ? formatDateTime(record.nextActionAt) : "No follow-up scheduled"}
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-white/55">
                {record.assignedAgent ? `Owned by ${record.assignedAgent.name}` : "No agent assigned yet"} ·{" "}
                {record.status === "UNASSIGNED" ? "awaiting allocation" : record.status.toLowerCase().replaceAll("_", " ")}
              </p>

              <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-white/12 px-3 py-2 text-[10.5px]">
                <span className="text-white/65">Open promises</span>
                <span className="num font-semibold">{openPtp.length}</span>
              </div>

              {pendingTasks.length ? (
                <div className="mt-2 space-y-1.5">
                  {pendingTasks.slice(0, 3).map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/12 px-2.5 py-2 text-[10.5px]"
                    >
                      <span className="flex items-center gap-1.5 capitalize">
                        <span className="h-1 w-1 rounded-full bg-lime" />
                        {task.kind.replaceAll("_", " ").toLowerCase()}
                      </span>
                      <span className="num text-white/45">{formatDate(task.dueAt)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 rounded-xl border border-white/10 px-2.5 py-2 text-[10px] text-white/40">
                  No scheduled tasks. Use More, then Schedule follow-up.
                </p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Contact compliance"
              description="Evaluated before every digital send"
              action={<ShieldCheck className="h-4 w-4 text-sage" />}
            />
            <div className="space-y-2.5 p-5 pt-2">
              {[
                { label: "Consent", value: preferences?.consent ? "Granted" : "Not granted", good: Boolean(preferences?.consent) },
                { label: "Opt-out", value: preferences?.optOut ? "Opted out" : "Not opted out", good: !preferences?.optOut },
                {
                  label: "Contact window",
                  value: `${preferences?.quietEnd ?? 9}:00 – ${preferences?.quietStart ?? 20}:00`,
                  good: true,
                },
                { label: "Weekly cap", value: `${preferences?.maxPerWeek ?? 3} messages`, good: true },
                { label: "Preferred channel", value: preferences?.preferredChannel ?? "SMS", good: true },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-muted">{row.label}</span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 font-medium",
                      row.good ? "text-ink" : "text-coral"
                    )}
                  >
                    {row.good ? <BadgeCheck className="h-3 w-3 text-sage" /> : <AlertTriangle className="h-3 w-3" />}
                    {row.value}
                  </span>
                </div>
              ))}
              <Divider />
              <p className="text-[10px] leading-relaxed text-muted">
                Contact preferences are enforced server-side for campaigns and sandbox messages.
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Case facts" />
            <div className="space-y-2 p-5 pt-2 text-[11px]">
              {[
                ["Portfolio", record.portfolio.name],
                ["Branch", `${record.branch.name} · ${record.branch.region}`],
                ["Product", record.loanAccount.product],
                ["Opened", formatDate(record.openedAt)],
                ["Last activity", formatDateTime(record.lastActivityAt)],
                ["Case version", `v${record.version}`],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-3">
                  <span className="text-muted">{label}</span>
                  <span className="text-right font-medium">{value}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );

  /* ------------------------------------------------------------------ borrower */
  const borrower = (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
      <Card>
        <div className="flex items-center gap-3 border-b border-line-soft/70 p-5">
          <Avatar name={record.borrower.name} size={44} ring />
          <div className="min-w-0">
            <p className="text-[15px] font-semibold leading-tight">{record.borrower.name}</p>
            <p className="text-[10.5px] text-muted">
              {record.borrower.city}, {record.borrower.state} · {record.borrower.language}
            </p>
          </div>
          <Pill tone="mist" className="ml-auto">
            {record.loanAccount.accountNumberMasked}
          </Pill>
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-2">
          {[
            { label: "Phone", value: record.borrower.phoneMasked, icon: Phone },
            { label: "Email", value: maskEmail(record.borrower.email), icon: MessageSquareText },
            { label: "City", value: record.borrower.city, icon: MapPin },
            { label: "State", value: record.borrower.state, icon: MapPin },
            { label: "PIN code", value: record.borrower.pincode, icon: MapPin },
            { label: "Language", value: record.borrower.language, icon: MessageSquareText },
            { label: "Address", value: record.borrower.address ?? "—", icon: Building2 },
            { label: "Borrower ID", value: record.borrower.id.slice(0, 12), icon: Fingerprint },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-2xl border border-ink/10 bg-mist/40 p-3">
                <p className="flex items-center gap-1 text-[9px] uppercase tracking-[0.1em] text-muted">
                  <Icon className="h-3 w-3" /> {item.label}
                </p>
                <p className="mt-1 text-[12px] font-medium">{item.value}</p>
              </div>
            );
          })}
        </div>
        <p className="border-t border-line-soft/70 px-5 py-2.5 text-[9.5px] text-muted">
          Sensitive identifiers are masked in the interface. Full values are never rendered in the browser.
        </p>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader title="Communication preferences" description="Consent and quiet-hours configuration" />
          <div className="space-y-2 p-5 pt-2 text-[11.5px]">
            {[
              ["Consent", preferences?.consent ? "Granted" : "Not granted"],
              ["Opt-out", preferences?.optOut ? "Yes" : "No"],
              ["Quiet hours", `${preferences?.quietEnd ?? 9}:00 – ${preferences?.quietStart ?? 20}:00 IST`],
              ["Weekly frequency cap", `${preferences?.maxPerWeek ?? 3} messages`],
              ["Preferred channel", preferences?.preferredChannel ?? "SMS"],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-3 border-b border-line-soft/60 py-1.5 last:border-0"
              >
                <span className="text-muted">{label}</span>
                <span className="font-medium">{value}</span>
              </div>
            ))}
            <div className="mt-2 rounded-xl bg-mist px-3 py-2 text-[10px] leading-relaxed text-muted">
              These preferences are evaluated on the server before any SMS, WhatsApp or email send.
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Borrower sentiment" description="Preserved statements and rule-based classification" />
          <div className="space-y-2 p-5 pt-2">
            {record.sentiment.length === 0 ? (
              <p className="rounded-xl border border-dashed border-ink/15 px-3 py-6 text-center text-[11px] text-muted">
                No sentiment observations recorded.
              </p>
            ) : (
              record.sentiment.slice(0, 4).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-ink/10 px-3 py-2">
                  <SentimentBadge label={item.label} />
                  <span className="text-[9.5px] text-muted">{formatDate(item.observedAt)}</span>
                </div>
              ))
            )}
            <Link href="/sentiment" className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-medium">
              Sentiment centre <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </Card>
      </div>

      <Card className="lg:col-span-2">
        <CardHeader
          title="Borrower sentiment history"
          description="Original statements are preserved; classification never rewrites them."
          action={<Pill tone="mist">{record.sentiment.length} observations</Pill>}
        />
        <div className="space-y-2 p-5 pt-2">
          {record.sentiment.length === 0 ? (
            <p className="rounded-xl border border-dashed border-ink/15 px-3 py-6 text-center text-[11px] text-muted">
              No sentiment observations recorded for this case.
            </p>
          ) : (
            record.sentiment.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink/10 px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <SentimentBadge label={item.label} />
                  <span className="text-[10px] text-muted">
                    {formatPercent(item.confidence * 100, 0)} confidence ·{" "}
                    {item.source.replaceAll("_", " ").toLowerCase()}
                  </span>
                </div>
                <span className="text-[10px] text-muted">{formatDate(item.observedAt)}</span>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );

  /* ------------------------------------------------------------------ loan */
  const loan = (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader
          title="Loan account"
          description={record.loanAccount.product}
          action={<Pill tone="mist">{record.loanAccount.accountNumberMasked}</Pill>}
        />
        <div className="grid gap-3 p-5 pt-2 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["Disbursed", formatINR(record.loanAccount.disbursedAmount)],
            ["EMI", formatINR(record.loanAccount.emiAmount)],
            ["Outstanding", formatINR(record.currentOutstanding)],
            ["Overdue", formatINR(record.overdueAmount)],
            ["DPD", `${record.loanAccount.dpd} days`],
            ["Missed EMIs", String(record.loanAccount.missedEmis)],
            ["Opened", formatDate(record.loanAccount.openedAt)],
            ["Last payment", formatDate(record.loanAccount.lastPaymentAt)],
            ["Portfolio", record.portfolio.name],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-ink/10 p-3">
              <p className="text-[9px] uppercase tracking-[0.1em] text-muted">{label}</p>
              <p className="num mt-1 text-[13px] font-semibold">{value}</p>
            </div>
          ))}
        </div>
        <div className="mx-5 mb-5 rounded-2xl border border-ink/10 bg-mist/40 p-3.5">
          <div className="flex items-center justify-between text-[10.5px]">
            <span className="text-muted">Recovered against this account</span>
            <span className="num font-semibold">{formatINR(verifiedTotal)}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white">
            <div className="h-full origin-left animate-grow-x rounded-full bg-lime-deep" style={{ width: `${recoveryShare}%` }} />
          </div>
          <p className="mt-1 text-[9.5px] text-muted">{recoveryShare}% of resolved exposure</p>
        </div>
      </Card>
      <Card>
        <CardHeader title="Behavioural inputs" description="Feeds the explainable risk engine" />
        <div className="space-y-3 p-5 pt-2">
          {[
            ["Repayment quality", record.loanAccount.repaymentScore],
            ["Contactability", record.loanAccount.contactability],
            ["Recovery history", record.loanAccount.recoveryHistory],
          ].map(([label, value]) => (
            <div key={String(label)}>
              <div className="flex justify-between text-[10.5px]">
                <span className="text-muted">{String(label)}</span>
                <span className="num font-semibold">{value}/100</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-mist">
                <div className="h-full bg-ink" style={{ width: `${Number(value)}%` }} />
              </div>
            </div>
          ))}
          <p className="rounded-xl bg-mist px-3 py-2 text-[10px] leading-relaxed text-muted">
            These are synthetic demo inputs. In production they would be derived from bureau, bank and recovery
            history.
          </p>
        </div>
      </Card>
    </div>
  );

  /* ------------------------------------------------------------------ risk */
  const risk = (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
      <Card>
        <CardHeader
          title="Explainable score"
          description={latestRisk ? `${latestRisk.ruleVersion} · ${formatDateTime(latestRisk.createdAt)}` : "No score"}
          action={
            <div className="text-right">
              <p className="num text-[28px] font-semibold leading-none">{Math.round(record.riskScore)}</p>
              <p className="text-[9px] uppercase tracking-wider text-muted">of 100</p>
            </div>
          }
        />
        <div className="p-5 pt-2">
          <p className="text-[11.5px] leading-relaxed text-muted">{latestRisk?.explanation}</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-[10.5px]">
              <thead>
                <tr className="border-b border-line-soft">
                  <th className={TH}>Factor</th>
                  <th className={TH}>Raw value</th>
                  <th className={cn(TH, "text-right")}>Weight</th>
                  <th className={cn(TH, "text-right")}>Points</th>
                  <th className={TH}>Direction</th>
                </tr>
              </thead>
              <tbody>
                {(latestRisk?.factors ?? []).map((factor) => (
                  <tr key={factor.id} className="border-b border-line-soft/60 last:border-0">
                    <td className="py-2 font-medium">{factor.label}</td>
                    <td className="py-2 text-muted">{factor.rawValue}</td>
                    <td className="num py-2 text-right">{(factor.weight * 100).toFixed(0)}%</td>
                    <td className="num py-2 text-right font-semibold">{factor.contribution.toFixed(1)}</td>
                    <td className="py-2">
                      <span className={factor.direction === "INCREASES" ? "text-coral" : "text-sage"}>
                        {factor.direction.toLowerCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 rounded-2xl border border-ink/10 bg-mist/50 p-3 text-[10.5px] leading-relaxed text-muted">
            This is a deterministic rule-based score. No trained ML model is claimed. Sentiment is a small, capped
            input and never independently triggers collection action.
          </div>
        </div>
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader title="Score history" action={<Pill tone="mist">{record.riskScores.length}</Pill>} />
          <div className="space-y-2 p-5 pt-2">
            {record.riskScores.map((score) => (
              <div key={score.id} className="flex items-center justify-between gap-2 rounded-xl border border-ink/10 px-3 py-2">
                <div>
                  <p className="text-[11.5px] font-semibold">
                    {Math.round(score.score)} · {score.category.toLowerCase()}
                  </p>
                  <p className="text-[9.5px] text-muted">
                    {formatDateTime(score.createdAt)} · {score.ruleVersion}
                  </p>
                </div>
                <RiskBadge category={score.category as never} />
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Routing" description="Explainable channel recommendation" />
          <div className="p-5 pt-2">
            <div className="flex items-center gap-1.5">
              <ChannelBadge channel={record.channel} />
              {record.channelOverridden ? <Pill tone="coral">Override</Pill> : null}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">{record.channelReason}</p>
          </div>
        </Card>
      </div>
    </div>
  );

  /* ------------------------------------------------------------------ payments */
  const payments = (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Verified recovery", value: formatINR(verifiedTotal), sub: `${record.payments.filter((p) => p.status === "VERIFIED").length} verified`, icon: CircleDollarSign, tone: "border-lime-deep/40 bg-lime/25" },
          { label: "Transactions", value: String(record.payments.length), sub: "all channels", icon: Wallet, tone: "bg-white" },
          { label: "Outstanding now", value: formatINR(record.currentOutstanding), sub: `DPD ${record.loanAccount.dpd}`, icon: Clock, tone: "bg-white" },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <div key={tile.label} className={cn("rounded-[22px] border border-ink/15 p-4", tile.tone)}>
              <div className="flex items-center justify-between">
                <p className="text-[9px] font-medium uppercase tracking-[0.1em] text-muted">{tile.label}</p>
                <Icon className="h-3.5 w-3.5 text-muted" />
              </div>
              <p className="num mt-2 text-[20px] font-semibold leading-none">{tile.value}</p>
              <p className="mt-1 text-[9.5px] text-muted">{tile.sub}</p>
            </div>
          );
        })}
      </div>
      <Card className="overflow-hidden">
        <CardHeader title="Payment transactions" description="A case is paid only after gateway confirmation and verification." />
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[11px]">
            <thead className="bg-[#FAFAFA]">
              <tr className="border-y border-line-soft">
                <th className={TH}>Transaction</th>
                <th className={TH}>Amount</th>
                <th className={TH}>Channel</th>
                <th className={TH}>Status</th>
                <th className={TH}>Created</th>
                <th className={TH}>Verified</th>
                <th className={TH}>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {record.payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted">
                    No payment transactions yet.
                  </td>
                </tr>
              ) : (
                record.payments.map((payment) => (
                  <tr key={payment.id} className="border-b border-line-soft/70 last:border-0">
                    <td className={TD}>
                      <p className="num font-medium">{payment.txnRef}</p>
                      <p className="text-[9px] text-muted">{payment.gatewayRef ?? "No gateway ref"}</p>
                    </td>
                    <td className={cn(TD, "num font-semibold")}>{formatINR(payment.amount)}</td>
                    <td className={TD}>{payment.channel}</td>
                    <td className={TD}>
                      <span className={cn("rounded-full px-2 py-0.5 text-[9px] font-semibold", TXN_TONES[payment.status] ?? "bg-mist")}>
                        {payment.status.replaceAll("_", " ").toLowerCase()}
                      </span>
                    </td>
                    <td className={cn(TD, "text-muted")}>{formatDateTime(payment.createdAt)}</td>
                    <td className={cn(TD, "text-muted")}>{payment.verifiedAt ? formatDateTime(payment.verifiedAt) : "—"}</td>
                    <td className={cn(TD, "num")}>{payment.receipt?.receiptNo ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line-soft px-4 py-2.5 text-[10px] text-muted">
          Lifecycle: initiated → pending → gateway confirmed → verified → balance updated. Duplicate gateway
          references and idempotency keys are rejected at the database.
        </div>
      </Card>
    </div>
  );

  /* ------------------------------------------------------------------ assignments */
  const assignments = (
    <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
      <Card>
        <CardHeader title="Current owner" />
        <div className="p-5 pt-2">
          {record.assignedAgent ? (
            <div>
              <div className="flex items-center gap-3">
                <Avatar name={record.assignedAgent.name} size={40} ring />
                <div>
                  <p className="text-[13px] font-semibold">{record.assignedAgent.name}</p>
                  <p className="text-[10.5px] text-muted">
                    {record.assignedAgent.employeeCode} · {record.assignedAgent.phone}
                  </p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-mist p-2.5">
                  <p className="text-[9px] text-muted">Rating</p>
                  <p className="text-[12px] font-semibold">{record.assignedAgent.rating}/5</p>
                </div>
                <div className="rounded-xl bg-mist p-2.5">
                  <p className="text-[9px] text-muted">Visits</p>
                  <p className="text-[12px] font-semibold">{record.assignedAgent.visitsCompleted}</p>
                </div>
              </div>
              <p className="mt-2 text-[10px] text-muted">
                Assigned {record.assignedAt ? formatDateTime(record.assignedAt) : "—"}
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-ink/20 p-4 text-center text-[11px] text-muted">
              <UserRound className="mx-auto mb-1.5 h-4 w-4" />
              No agent assigned. Use Assign to allocate by territory.
            </div>
          )}
        </div>
      </Card>
      <Card className="overflow-hidden">
        <CardHeader title="Assignment history" description="Every allocation and unassignment is preserved" />
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[10.5px]">
            <thead className="bg-[#FAFAFA]">
              <tr className="border-y border-line-soft">
                <th className={TH}>Agent</th>
                <th className={TH}>Assigned by</th>
                <th className={TH}>From</th>
                <th className={TH}>To</th>
                <th className={TH}>Reason</th>
              </tr>
            </thead>
            <tbody>
              {record.assignments.map((assignment) => (
                <tr key={assignment.id} className="border-b border-line-soft/70 last:border-0">
                  <td className={cn(TD, "font-medium")}>{assignment.agent.name}</td>
                  <td className={cn(TD, "text-muted")}>{assignment.assignedBy.name}</td>
                  <td className={cn(TD, "text-muted")}>{formatDateTime(assignment.assignedAt)}</td>
                  <td className={cn(TD, "text-muted")}>
                    {assignment.unassignedAt ? formatDateTime(assignment.unassignedAt) : "Current"}
                  </td>
                  <td className={cn(TD, "text-muted")}>{assignment.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );

  /* ------------------------------------------------------------------ visits */
  const visits = (
    <Card className="overflow-hidden">
      <CardHeader title="Visit history" description="GPS-verified field activity" action={<Pill tone="mist">{record.visits.length} visits</Pill>} />
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-[10.5px]">
          <thead className="bg-[#FAFAFA]">
            <tr className="border-y border-line-soft">
              <th className={TH}>Agent</th>
              <th className={TH}>Check-in</th>
              <th className={TH}>Check-out</th>
              <th className={TH}>Result</th>
              <th className={TH}>GPS</th>
              <th className={TH}>Notes</th>
              <th className={TH}>Sync</th>
            </tr>
          </thead>
          <tbody>
            {record.visits.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted">
                  No field visits recorded.
                </td>
              </tr>
            ) : (
              record.visits.map((visit) => (
                <tr key={visit.id} className="border-b border-line-soft/70 last:border-0">
                  <td className={cn(TD, "font-medium")}>{visit.agent.name}</td>
                  <td className={cn(TD, "text-muted")}>{formatDateTime(visit.checkInAt)}</td>
                  <td className={cn(TD, "text-muted")}>{visit.checkOutAt ? formatDateTime(visit.checkOutAt) : "—"}</td>
                  <td className={TD}>{visit.result.replaceAll("_", " ").toLowerCase()}</td>
                  <td className={cn(TD, "num text-muted")}>
                    {visit.lat.toFixed(4)}, {visit.lng.toFixed(4)} {visit.accuracy ? `±${visit.accuracy}m` : ""}
                  </td>
                  <td className={cn(TD, "text-muted")}>{visit.notes ?? "—"}</td>
                  <td className={TD}>
                    <span className={cn("rounded-full px-2 py-0.5 text-[9px] font-semibold", visit.syncedAt ? "bg-lime text-ink" : "bg-mist text-muted")}>
                      {visit.syncedAt ? "Synced" : "Pending"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );

  /* ------------------------------------------------------------------ digital */
  const digital = (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
      <Card className="overflow-hidden">
        <CardHeader title="Digital interactions" description="Sandbox provider events are labelled; no live delivery is claimed." />
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-[10.5px]">
            <thead className="bg-[#FAFAFA]">
              <tr className="border-y border-line-soft">
                <th className={TH}>Channel</th>
                <th className={TH}>Status</th>
                <th className={TH}>Sent</th>
                <th className={TH}>Delivered</th>
                <th className={TH}>Clicked</th>
                <th className={TH}>Provider ref</th>
              </tr>
            </thead>
            <tbody>
              {record.messages.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted">
                    No digital messages sent to this borrower.
                  </td>
                </tr>
              ) : (
                record.messages.map((message) => (
                  <tr key={message.id} className="border-b border-line-soft/70 last:border-0">
                    <td className={cn(TD, "font-medium")}>{message.channel}</td>
                    <td className={TD}>{message.status.toLowerCase()}</td>
                    <td className={cn(TD, "text-muted")}>{message.sentAt ? formatDateTime(message.sentAt) : "—"}</td>
                    <td className={cn(TD, "text-muted")}>
                      {message.deliveredAt ? formatDateTime(message.deliveredAt) : "—"}
                    </td>
                    <td className={cn(TD, "text-muted")}>{message.clickedAt ? formatDateTime(message.clickedAt) : "—"}</td>
                    <td className={cn(TD, "num text-muted")}>{message.providerRef ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
      <Card>
        <CardHeader title="Compliance snapshot" />
        <div className="space-y-2 p-5 pt-2 text-[11px]">
          <p className="flex items-center justify-between">
            <span className="text-muted">Consent</span>
            <span className="font-medium">{preferences?.consent ? "Granted" : "Missing"}</span>
          </p>
          <p className="flex items-center justify-between">
            <span className="text-muted">Opt-out</span>
            <span className="font-medium">{preferences?.optOut ? "Yes" : "No"}</span>
          </p>
          <p className="flex items-center justify-between">
            <span className="text-muted">Quiet hours</span>
            <span className="font-medium">
              {preferences?.quietEnd}:00–{preferences?.quietStart}:00
            </span>
          </p>
          <p className="flex items-center justify-between">
            <span className="text-muted">Weekly cap</span>
            <span className="font-medium">{preferences?.maxPerWeek}</span>
          </p>
          <div className="mt-2 rounded-xl bg-mist px-3 py-2 text-[10px] leading-relaxed text-muted">
            Sandbox adapter. Provider responses are simulated locally; no external message is delivered.
          </div>
        </div>
      </Card>
    </div>
  );

  /* ------------------------------------------------------------------ notes */
  const notes = (
    <Card>
      <CardHeader
        title="Borrower notes"
        description="Original statements are preserved; sentiment never rewrites them."
        action={<span className="text-[10px] text-muted">{record.notes.length} notes</span>}
      />
      <div className="space-y-3 p-5 pt-2">
        {record.notes.length === 0 ? (
          <p className="rounded-xl border border-dashed border-ink/15 px-3 py-8 text-center text-[11px] text-muted">
            No borrower notes captured yet. Use Add note.
          </p>
        ) : (
          record.notes.map((note) => (
            <div key={note.id} className="rounded-2xl border border-ink/10 border-l-[3px] border-l-lime-deep p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SentimentBadge label={note.sentiment ?? "UNKNOWN"} />
                  <span className="text-[9.5px] text-muted">
                    {note.language} · {note.source.replaceAll("_", " ").toLowerCase()}
                  </span>
                </div>
                <span className="text-[9.5px] text-muted">{formatDateTime(note.createdAt)}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-[12.5px] leading-relaxed">{note.text}</p>
              <p className="mt-2 text-[9.5px] text-muted">
                {note.author.name} · confidence {note.confidence ? formatPercent(note.confidence * 100, 0) : "—"} ·
                rule-based demo classifier
                {note.audioRef ? ` · audio reference ${note.audioRef}` : ""}
              </p>
            </div>
          ))
        )}
      </div>
    </Card>
  );

  /* ------------------------------------------------------------------ ptp */
  const ptp = (
    <Card className="overflow-hidden">
      <CardHeader
        title="Promise-to-pay"
        description="Commitments, fulfilment and broken-promise escalation"
        action={<Pill tone={openPtp.length ? "lime" : "mist"}>{openPtp.length} active</Pill>}
      />
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-[10.5px]">
          <thead className="bg-[#FAFAFA]">
            <tr className="border-y border-line-soft">
              <th className={TH}>Amount</th>
              <th className={TH}>Promised date</th>
              <th className={TH}>Recorded</th>
              <th className={TH}>Status</th>
              <th className={TH}>Recorded by</th>
              <th className={TH}>Statement</th>
              <th className={TH}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {record.promises.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted">
                  No promises recorded.
                </td>
              </tr>
            ) : (
              record.promises.map((promise) => (
                <tr key={promise.id} className="border-b border-line-soft/70 last:border-0">
                  <td className={cn(TD, "num font-semibold")}>{formatINR(promise.amount)}</td>
                  <td className={TD}>{formatDate(promise.promisedDate)}</td>
                  <td className={cn(TD, "text-muted")}>{formatDate(promise.recordedAt)}</td>
                  <td className={TD}>
                    <span className={cn("rounded-full px-2 py-0.5 text-[9px] font-semibold", PTP_TONES[promise.status])}>
                      {promise.status.toLowerCase()}
                    </span>
                  </td>
                  <td className={cn(TD, "text-muted")}>{promise.recordedBy.name}</td>
                  <td className={cn(TD, "max-w-[240px] text-muted")}>
                    <span className="line-clamp-2">{promise.originalStatement}</span>
                  </td>
                  <td className={TD}>
                    <PtpActions ptpId={promise.id} status={promise.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {openPtp.length ? (
        <div className="border-t border-line-soft px-4 py-2.5 text-[10px] text-muted">
          {openPtp.length} active promise{openPtp.length > 1 ? "s" : ""}. Expired promises are flagged by automation
          and notify branch managers.
        </div>
      ) : null}
    </Card>
  );

  /* ------------------------------------------------------------------ disputes */
  const disputes = (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="Disputes" description="Borrower-raised account issues" />
        <div className="space-y-2 p-5 pt-2">
          {record.disputes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-ink/15 px-3 py-6 text-center text-[11px] text-muted">
              No disputes raised.
            </p>
          ) : (
            record.disputes.map((dispute) => (
              <div key={dispute.id} className="rounded-2xl border border-ink/10 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11.5px] font-semibold capitalize">
                    {dispute.category.replaceAll("_", " ").toLowerCase()}
                  </p>
                  <Pill tone={dispute.status === "OPEN" ? "coral" : "mist"}>{dispute.status.toLowerCase()}</Pill>
                </div>
                <p className="mt-1 text-[11px] text-muted">{dispute.description}</p>
                <p className="mt-1 text-[9.5px] text-muted">
                  Raised by {dispute.raisedBy.name} · {formatDateTime(dispute.raisedAt)}
                </p>
              </div>
            ))
          )}
        </div>
      </Card>
      <Card>
        <CardHeader title="Escalations" description="Manager review and broken-promise escalations" />
        <div className="space-y-2 p-5 pt-2">
          {record.escalations.length === 0 ? (
            <p className="rounded-xl border border-dashed border-ink/15 px-3 py-6 text-center text-[11px] text-muted">
              No escalations.
            </p>
          ) : (
            record.escalations.map((escalation) => (
              <div key={escalation.id} className="rounded-2xl border border-ink/10 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11.5px] font-semibold capitalize">
                    {escalation.type.replaceAll("_", " ").toLowerCase()}
                  </p>
                  <Pill tone={escalation.status === "OPEN" ? "coral" : "mist"}>{escalation.status.toLowerCase()}</Pill>
                </div>
                <p className="mt-1 text-[11px] text-muted">{escalation.reason}</p>
                <p className="mt-1 text-[9.5px] text-muted">
                  {escalation.createdBy.name} · {formatDateTime(escalation.createdAt)}
                </p>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );

  /* ------------------------------------------------------------------ audit */
  const audit = (
    <Card>
      <CardHeader
        title="Audit trail"
        description="Append-only events. Database triggers block updates and deletes."
        action={
          <Pill tone="lime">
            <ShieldCheck className="h-3 w-3" /> Immutable
          </Pill>
        }
      />
      <div className="px-5 pb-5">
        {record.auditEvents.length === 0 ? (
          <p className="py-8 text-center text-[11px] text-muted">No audit events for this case.</p>
        ) : (
          <div className="relative space-y-0 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-line-soft">
            {record.auditEvents.map((event) => {
              const prev = parseJson<Record<string, unknown> | null>(event.prevValue, null);
              const next = parseJson<Record<string, unknown> | null>(event.newValue, null);
              return (
                <div key={event.id} className="relative flex gap-3 py-2.5 pl-0">
                  <span className="relative z-10 mt-1 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-white bg-ink" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[11.5px] font-semibold capitalize">
                        {event.action.replaceAll("_", " ").toLowerCase()}
                      </p>
                      <span className="rounded-full bg-mist px-1.5 py-0.5 text-[8.5px] text-muted">{event.source}</span>
                      {event.actorRole ? <span className="text-[8.5px] text-muted">{event.actorRole}</span> : null}
                    </div>
                    <p className="text-[10px] text-muted">
                      {event.actor?.name ?? "System"} · {formatDateTime(event.createdAt)} · correlation{" "}
                      {event.correlationId.slice(0, 8)}
                    </p>
                    {prev || next ? (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-[9.5px] text-muted hover:text-ink">View change</summary>
                        <div className="mt-1 grid gap-1 rounded-lg bg-mist/60 p-2 text-[9px] sm:grid-cols-2">
                          <pre className="overflow-x-auto whitespace-pre-wrap text-muted">{JSON.stringify(prev, null, 1)}</pre>
                          <pre className="overflow-x-auto whitespace-pre-wrap">{JSON.stringify(next, null, 1)}</pre>
                        </div>
                      </details>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/portfolio"
          className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white px-2.5 py-1 text-[10.5px] font-medium text-muted transition-colors hover:border-ink/30 hover:text-ink"
        >
          <ArrowLeft className="h-3 w-3" /> Back to portfolio
        </Link>
        <p className="flex items-center gap-1.5 text-[10px] text-muted">
          <ShieldCheck className="h-3 w-3" /> Masked identifiers · append-only audit · case v{record.version}
        </p>
      </div>

      {/* ---------------------------------------------------------- case masthead */}
      <section className="relative animate-rise overflow-hidden rounded-[26px] border border-ink bg-ink text-white">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 animate-glow rounded-full bg-lime/12 blur-3xl" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.55]"
          style={{
            backgroundImage: "radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
            maskImage: "linear-gradient(115deg, transparent 30%, #000 100%)",
            WebkitMaskImage: "linear-gradient(115deg, transparent 30%, #000 100%)",
          }}
        />
        <span aria-hidden className="absolute left-6 top-0 h-px w-24 bg-lime/70" />
        <div className="relative grid gap-5 px-5 py-5 sm:px-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col">
            <p className="flex flex-wrap items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/45">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-halo rounded-full bg-lime" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-lime" />
              </span>
              {record.branch.name} · {record.portfolio.name}
            </p>
            <h1 className="num mt-2 text-[clamp(2rem,4.4vw,3.1rem)] font-medium leading-[0.9] tracking-[-0.045em]">
              {record.caseCode}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <StatusBadge status={record.status as never} />
              <RiskBadge category={record.riskCategory as never} />
              <ChannelBadge channel={record.channel} />
              {isClosed ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-lime/30 bg-lime/10 px-2.5 py-0.5 text-[10px] font-medium text-lime">
                  <BadgeCheck className="h-3 w-3" /> Closed to new allocations
                </span>
              ) : null}
            </div>
            <div className="mt-4 flex items-center gap-2.5">
              <Avatar name={record.borrower.name} size={40} ring />
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-white/85">
                  {record.borrower.name} · {record.borrower.city}, {record.borrower.state}
                </p>
                <p className="mt-0.5 text-[11px] text-white/40">
                  {record.loanAccount.product} · {record.loanAccount.accountNumberMasked}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-white/40">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> DPD {record.loanAccount.dpd} · {record.loanAccount.missedEmis} missed EMIs
              </span>
              <span className="h-2.5 w-px bg-white/15" />
              <span>Opened {formatDate(record.openedAt)}</span>
              <span className="h-2.5 w-px bg-white/15" />
              <span>Active {timeAgo(record.lastActivityAt)}</span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-3 lg:mt-auto">
              {[
                { label: "Verified payments", value: record.payments.filter((payment) => payment.status === "VERIFIED").length },
                { label: "Contact attempts", value: record.calls.length + record.messages.length + record.visits.length },
                { label: "Calls logged", value: record.calls.length },
                { label: "Open promises", value: openPtp.length },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-white/35">{stat.label}</p>
                  <p className="num mt-0.5 text-[15px] font-semibold leading-none text-white/85">{stat.value}</p>
                </div>
              ))}
            </div>
          </div>

          <CaseSignal
            score={record.riskScore}
            riskCategory={record.riskCategory}
            recovered={verifiedTotal}
            outstanding={record.currentOutstanding}
            overdue={record.overdueAmount}
            dpd={record.loanAccount.dpd}
            recoveryShare={recoveryShare}
            spark={recoveryCurve}
            nextAction={record.nextActionAt ? formatDateTime(record.nextActionAt) : "No follow-up scheduled"}
            owner={record.assignedAgent?.name ?? "Unassigned"}
            missedEmis={record.loanAccount.missedEmis}
          />
        </div>
      </section>

      {/* ---------------------------------------------------------- action bar */}
      <div className="mt-3 flex flex-col gap-3 rounded-[22px] border border-ink/15 bg-white px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10.5px] text-muted">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            {record.assignedAgent ? (
              <Avatar name={record.assignedAgent.name} size={18} />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-coral" />
            )}
            {record.assignedAgent ? `Owned by ${record.assignedAgent.name}` : "Awaiting allocation"}
          </span>
          <span className="hidden h-3 w-px bg-line-soft sm:block" />
          <span className="inline-flex items-center gap-1">
            <Wallet className="h-3 w-3" /> {formatINR(record.currentOutstanding, { compact: true })} exposure
          </span>
          <span className="hidden h-3 w-px bg-line-soft sm:block" />
          <span className="inline-flex items-center gap-1">
            <Gauge className="h-3 w-3" /> {record.riskCategory.toLowerCase()} risk
          </span>
        </div>
        <CaseActions
          caseId={record.id}
          caseCode={record.caseCode}
          status={record.status}
          channel={record.channel}
          outstanding={record.currentOutstanding}
          borrowerName={record.borrower.name}
          closed={isClosed}
          agents={agents.map((agent) => ({
            id: agent.id,
            name: agent.name,
            workload: agent.cases.length,
            capacity: agent.capacity,
            status: agent.status,
            branchName: agent.branch.name,
          }))}
          can={{
            assign: can(user.role, "cases.assign"),
            override: can(user.role, "risk.override"),
            recalculate: can(user.role, "risk.recalculate"),
            export: can(user.role, "cases.export"),
            close: user.role !== "AGENT",
          }}
        />
      </div>

      {isClosed ? (
        <div className="mt-3 flex items-center gap-2 rounded-2xl border border-lime-deep/40 bg-lime/30 px-4 py-2.5 text-[11px]">
          <BadgeCheck className="h-4 w-4" /> This case is {record.status.toLowerCase()} and closed to new
          allocations. History remains fully readable.
        </div>
      ) : null}

      <div className="mt-4">
        <CaseTabs
          initialTab={typeof tab === "string" ? tab : undefined}
          tabs={[
            { id: "overview", label: "Overview", content: overview },
            { id: "borrower", label: "Borrower", content: borrower },
            { id: "loan", label: "Loan", content: loan },
            { id: "risk", label: "Risk", content: risk, count: record.riskScores.length },
            { id: "payments", label: "Payments", content: payments, count: record.payments.length },
            { id: "assignments", label: "Assignments", content: assignments, count: record.assignments.length },
            { id: "visits", label: "Visits", content: visits, count: record.visits.length },
            { id: "digital", label: "Digital", content: digital, count: record.messages.length },
            { id: "notes", label: "Notes", content: notes, count: record.notes.length },
            { id: "ptp", label: "PTP", content: ptp, count: record.promises.length },
            { id: "disputes", label: "Disputes", content: disputes, count: record.disputes.length + record.escalations.length },
            { id: "audit", label: "Audit", content: audit, count: record.auditEvents.length },
          ]}
        />
      </div>

      <p className="mt-4 flex items-start gap-1.5 text-[9.5px] text-muted">
        <Info className="mt-0.5 h-3 w-3 shrink-0" />
        One case record powers every tab, module and dashboard metric. Account numbers and phone numbers are masked;
        the audit trail is append-only.
      </p>
    </div>
  );
}
