import type { RiskCategory } from "./constants";

export interface RiskInput {
  dpd: number;
  outstanding: number;
  overdueAmount: number;
  emiAmount: number;
  missedEmis: number;
  repaymentScore: number;
  ptpFulfilmentScore: number;
  contactability: number;
  recoveryHistory: number;
  hardshipSignal?: number;
}

export interface RiskFactorResult {
  key: string;
  label: string;
  contribution: number;
  weight: number;
  rawValue: string;
  direction: "INCREASES" | "REDUCES";
}

export interface RiskResult {
  score: number;
  category: RiskCategory;
  explanation: string;
  factors: RiskFactorResult[];
}

export interface RiskRules {
  version: string;
  weights: {
    dpd: number;
    overdueRatio: number;
    missedEmis: number;
    repaymentHistory: number;
    ptpFulfilment: number;
    contactability: number;
    recoveryHistory: number;
    hardship: number;
  };
  thresholds: { low: number; medium: number; high: number };
}

export const DEFAULT_RISK_RULES: RiskRules = {
  version: "rules-1.0.0",
  weights: {
    dpd: 0.3,
    overdueRatio: 0.12,
    missedEmis: 0.14,
    repaymentHistory: 0.12,
    ptpFulfilment: 0.1,
    contactability: 0.08,
    recoveryHistory: 0.06,
    hardship: 0.08,
  },
  thresholds: { low: 35, medium: 55, high: 75 },
};

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));

export function riskCategory(score: number, rules: RiskRules = DEFAULT_RISK_RULES): RiskCategory {
  if (score < rules.thresholds.low) return "LOW";
  if (score < rules.thresholds.medium) return "MEDIUM";
  if (score < rules.thresholds.high) return "HIGH";
  return "CRITICAL";
}

/**
 * Deterministic, fully explainable risk scoring. Every point in the final score
 * is attributable to a named factor. No trained ML model is implied.
 */
export function scoreRisk(input: RiskInput, rules: RiskRules = DEFAULT_RISK_RULES): RiskResult {
  const w = rules.weights;
  const overdueRatio = input.outstanding > 0 ? input.overdueAmount / input.outstanding : 0;
  const hardship = clamp(input.hardshipSignal ?? 0);

  const values: Record<keyof RiskRules["weights"], number> = {
    dpd: clamp((input.dpd / 120) * 100),
    overdueRatio: clamp((overdueRatio / 0.5) * 100),
    missedEmis: clamp((input.missedEmis / 12) * 100),
    repaymentHistory: clamp(100 - input.repaymentScore),
    ptpFulfilment: clamp(100 - input.ptpFulfilmentScore),
    contactability: clamp(100 - input.contactability),
    recoveryHistory: clamp(100 - input.recoveryHistory),
    hardship,
  };

  const meta: Record<keyof RiskRules["weights"], { label: string; raw: string }> = {
    dpd: { label: "Days past due", raw: `${input.dpd} DPD` },
    overdueRatio: {
      label: "Overdue share of balance",
      raw: `${Math.round(overdueRatio * 100)}% of outstanding overdue`,
    },
    missedEmis: { label: "Missed EMIs", raw: `${input.missedEmis} missed` },
    repaymentHistory: {
      label: "Repayment history",
      raw: `${input.repaymentScore}/100 repayment quality`,
    },
    ptpFulfilment: {
      label: "Promise-to-pay fulfilment",
      raw: `${input.ptpFulfilmentScore}% historical PTP fulfilment`,
    },
    contactability: {
      label: "Contactability",
      raw: `${input.contactability}/100 contactability`,
    },
    recoveryHistory: {
      label: "Recovery history",
      raw: `${input.recoveryHistory}/100 prior recovery outcomes`,
    },
    hardship: {
      label: "Borrower-reported hardship",
      raw: hardship > 0 ? `${Math.round(hardship)}/100 verified hardship signal` : "No verified hardship",
    },
  };

  const factors: RiskFactorResult[] = (Object.keys(w) as (keyof RiskRules["weights"])[]).map((key) => {
    const contribution = +(w[key] * values[key]).toFixed(2);
    return {
      key,
      label: meta[key].label,
      contribution,
      weight: w[key],
      rawValue: meta[key].raw,
      direction: contribution >= w[key] * 50 ? "INCREASES" : "REDUCES",
    };
  });

  const score = Math.round(factors.reduce((sum, f) => sum + f.contribution, 0));
  const category = riskCategory(score, rules);

  const top = [...factors].sort((a, b) => b.contribution - a.contribution).slice(0, 3);
  const strongest = top[0];
  const explanation =
    `Score ${score}/100 (${category.toLowerCase()}) under ${rules.version}. ` +
    `Primary drivers: ${top
      .map((f) => `${f.label.toLowerCase()} contributes ${f.contribution.toFixed(1)} pts`)
      .join("; ")}. ` +
    (strongest && strongest.key === "dpd"
      ? "Delinquency is the dominant driver; field recovery is generally recommended for this profile."
      : "Contributions are rule-based and stored with this score for review.");

  return { score, category, explanation, factors };
}

export interface ChannelDecision {
  channel: "FIELD" | "DIGITAL";
  reason: string;
}

export function recommendChannel(
  risk: Pick<RiskResult, "category">,
  context: { consent: boolean; optOut: boolean; contactability: number; preferredChannel?: string }
): ChannelDecision {
  if (risk.category === "CRITICAL" || risk.category === "HIGH") {
    return {
      channel: "FIELD",
      reason: `${risk.category === "CRITICAL" ? "Critical" : "High"} risk is routed to field recovery for verified, in-person engagement.`,
    };
  }
  if (!context.consent || context.optOut) {
    return {
      channel: "FIELD",
      reason: "Digital outreach is not permitted (no consent or opted out), so the case is routed to field recovery.",
    };
  }
  if (context.contactability < 60) {
    return {
      channel: "FIELD",
      reason: "Low contactability makes digital self-cure unlikely; field follow-up is recommended.",
    };
  }
  return {
    channel: "DIGITAL",
    reason: `${risk.category === "MEDIUM" ? "Medium" : "Low"} risk with valid consent and contactability ${context.contactability}/100 — eligible for digital self-cure.`,
  };
}
