import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BrainCircuit } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { caseScope } from "@/lib/rbac";
import {
  DEMO_NOTICE,
  OPEN_CASE_STATUSES,
  dpdBucket,
  type RiskCategory,
} from "@/lib/constants";
import { PageHeader } from "@/components/app/page-header";
import { buttonStyles } from "@/components/ui/button";
import { RecalculateRiskButton } from "@/components/risk/recalculate-button";
import { RiskWorkbench, type RiskCasePoint } from "@/components/risk/risk-workbench";
import { parseJson } from "@/lib/utils";

export const metadata: Metadata = { title: "Risk intelligence" };

export default async function RiskPage() {
  const user = await requireUser("/risk");
  const scope = caseScope(user);

  const [cases, rules, outcomePayments, ptpOutcomes] = await Promise.all([
    db.overdueCase.findMany({
      where: scope,
      include: {
        borrower: { select: { name: true, city: true, state: true } },
        branch: { select: { name: true } },
        assignedAgent: { select: { name: true } },
        loanAccount: { select: { dpd: true, missedEmis: true } },
        riskScores: { orderBy: { createdAt: "desc" }, take: 3, include: { factors: true } },
      },
      orderBy: { riskScore: "desc" },
    }),
    db.scoringRuleVersion.findMany({ orderBy: { createdAt: "desc" } }),
    db.paymentTransaction.count({ where: { status: "VERIFIED", case: scope } }),
    db.promiseToPay.findMany({ where: { case: scope }, select: { status: true } }),
  ]);

  const open = cases.filter((record) =>
    OPEN_CASE_STATUSES.includes(record.status as (typeof OPEN_CASE_STATUSES)[number])
  );
  const activeRules = rules.find((rule) => rule.active) ?? rules[0];
  const weights = parseJson<Record<string, number>>(activeRules?.weights, {});
  const thresholds = parseJson<{ low: number; medium: number; high: number }>(activeRules?.thresholds, {
    low: 35,
    medium: 55,
    high: 75,
  });

  const fulfilled = ptpOutcomes.filter((record) => record.status === "FULFILLED").length;
  const broken = ptpOutcomes.filter((record) => record.status === "BROKEN").length;
  const ptpRate = fulfilled + broken ? (fulfilled / (fulfilled + broken)) * 100 : null;

  const points: RiskCasePoint[] = open.map((record) => {
    const latest = record.riskScores[0];
    const previous = record.riskScores[1];
    const factors = (latest?.factors ?? [])
      .filter((factor) => factor.contribution > 0)
      .map((factor) => ({
        label: factor.label,
        contribution: Math.round(factor.contribution * 10) / 10,
      }))
      .sort((a, b) => b.contribution - a.contribution);

    return {
      id: record.id,
      code: record.caseCode,
      borrower: record.borrower.name,
      city: record.borrower.city,
      state: record.borrower.state,
      branch: record.branch.name,
      agent: record.assignedAgent?.name ?? null,
      score: record.riskScore,
      category: record.riskCategory as RiskCategory,
      dpd: record.loanAccount.dpd,
      dpdKey: dpdBucket(record.loanAccount.dpd),
      missedEmis: record.loanAccount.missedEmis,
      outstanding: record.currentOutstanding,
      channel: record.channel,
      overridden: record.channelOverridden,
      delta: previous ? record.riskScore - previous.score : null,
      history: [...record.riskScores].reverse().map((score) => score.score),
      factors,
    };
  });

  return (
    <div>
      <PageHeader
        eyebrow="AI risk intelligence centre"
        title="Every score explains itself."
        description="A configurable deterministic engine scores each case and stores factor contributions, rule version and timestamp. Read the book as a map, narrow it from any angle, then work the queue."
        meta={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white px-2.5 py-1 font-mono text-[10px] text-muted">
              <BrainCircuit className="h-3 w-3" /> {activeRules?.version ?? "No rule version"}
            </span>
            <span className="rounded-full border border-ink/10 bg-white px-2.5 py-1 font-mono text-[10px] tabular-nums text-muted">
              low &lt;{thresholds.low} · medium &lt;{thresholds.medium} · high &lt;{thresholds.high}
            </span>
            <span className="rounded-full border border-lime-deep/30 bg-lime/40 px-2.5 py-1 text-[10px] font-medium">
              Deterministic · not a trained ML model
            </span>
          </>
        }
        actions={
          <>
            <RecalculateRiskButton />
            <Link href="/portfolio" className={buttonStyles("primary", "sm")}>
              Work the queue <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </>
        }
      />

      <RiskWorkbench
        cases={points}
        engine={{
          version: activeRules?.version ?? null,
          label: activeRules?.label ?? null,
          weights,
          thresholds,
          rules: rules.map((rule) => ({
            id: rule.id,
            version: rule.version,
            createdAt: rule.createdAt.toISOString(),
            active: rule.active,
          })),
          outcomes: { verifiedPayments: outcomePayments, fulfilled, broken, ptpRate },
        }}
        notice={DEMO_NOTICE}
      />
    </div>
  );
}
