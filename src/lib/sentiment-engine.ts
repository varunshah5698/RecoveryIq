import type { SentimentLabel } from "./constants";

export interface SentimentResult {
  label: SentimentLabel;
  confidence: number;
  reasons: string[];
  method: string;
}

interface Rule {
  label: SentimentLabel;
  reason: string;
  weight: number;
  patterns: RegExp[];
}

/**
 * Transparent, rule-based borrower-statement classifier used for the demo.
 * It preserves the original statement and never rewrites it. This is NOT a
 * trained NLP model; the method is surfaced in the UI alongside every result.
 */
const RULES: Rule[] = [
  {
    label: "NEGATIVE",
    reason: "Job or income loss",
    weight: 0.82,
    patterns: [/\bjob\s*(loss|lost|gaya|chala gaya|nahi hai)\b/i, /\bnaukri\b/i, /\bunemploy/i, /\bnokri\s*chali/i, /नौकरी\s*(चली|नहीं)/, /रोजगार\s*नहीं/],
  },
  {
    label: "NEGATIVE",
    reason: "Medical expense",
    weight: 0.8,
    patterns: [/\bhospital\b/i, /\bmedical\b/i, /\bsurgery\b/i, /\dawa/i, /\bilaj\b/i, /\bilaaj\b/i, /अस्पताल/, /इलाज/, /औषध/],
  },
  {
    label: "NEGATIVE",
    reason: "Temporary financial difficulty",
    weight: 0.72,
    patterns: [
      /\b(tight|difficult|no money|short of money|financially)\b/i,
      /\bpaisa\s*nahi\b/i,
      /\bpaise\s*nahi\b/i,
      /\bproblem\s*hai\b/i,
      /\bparisthiti\b/i,
      /\bkasht/i,
      /पैसा\s*नहीं/,
      /पैसे\s*नहीं/,
      /आर्थिक\s*(तकलीफ|परेशानी)/,
      /पैसे\s*की\s*तकलीफ/,
    ],
  },
  {
    label: "NEGATIVE",
    reason: "Disputes amount or charges",
    weight: 0.86,
    patterns: [/\bdispute\b/i, /\bwrong charge/i, /\bgalat\b/i, /\bovercharg/i, /\bstatement\s*match\s*nahi/i, /गलत\s*(चार्ज|शुल्क)/],
  },
  {
    label: "NEGATIVE",
    reason: "Payment technical issue",
    weight: 0.68,
    patterns: [/\bpayment\s*(failed|fail|nahi hua)\b/i, /\bupi\b.*\b(fail|error)\b/i, /\btechnical\b/i, /\bapp\s*(error|issue)\b/i, /भुगतान\s*(नहीं|फेल)/],
  },
  {
    label: "NEUTRAL",
    reason: "Requests more time",
    weight: 0.64,
    patterns: [/\bmore time\b/i, /\bextra time\b/i, /\bkuch\s*din\b/i, /\bthoda\s*time\b/i, /\bextension\b/i, /\breschedule\b/i, /कुछ\s*दिन/, /समय\s*चाहिए/, /थोड़ा\s*समय/],
  },
  {
    label: "NEGATIVE",
    reason: "Communication problem",
    weight: 0.6,
    patterns: [/\bnot\s*(received|getting)\s*(call|message|sms)\b/i, /\bkoi\s*message\s*nahi\b/i, /\bcontact\s*problem\b/i],
  },
  {
    label: "POSITIVE",
    reason: "Willing to pay",
    weight: 0.84,
    patterns: [/\bwill\s*pay\b/i, /\bpay\s*kar\s*dunga\b/i, /\bpayment\s*kar\s*dunga\b/i, /\bready\s*to\s*pay\b/i, /\bkal\s*kar\s*dunga\b/i, /कर\s*दूंगा/, /भर\s*दूंगा/, /दे\s*दूंगा/],
  },
  {
    label: "POSITIVE",
    reason: "Willing to pay",
    weight: 0.7,
    patterns: [/\bthanks?\b/i, /\bthank\s*you\b/i, /\bcooperat/i, /\bsamajh\s*gaya\b/i],
  },
];

const NEGATIVE_REASONS = new Set([
  "Job or income loss",
  "Medical expense",
  "Temporary financial difficulty",
  "Disputes amount or charges",
  "Payment technical issue",
  "Communication problem",
]);

export function classifyStatement(text: string): SentimentResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { label: "UNKNOWN", confidence: 0.2, reasons: [], method: "rule-based-demo-v1" };
  }

  let best: { rule: Rule; weight: number } | null = null;
  for (const rule of RULES) {
    const matched = rule.patterns.some((p) => p.test(trimmed));
    if (matched && (!best || rule.weight > best.weight)) best = { rule, weight: rule.weight };
  }

  if (!best) {
    return {
      label: "UNKNOWN",
      confidence: 0.35,
      reasons: [],
      method: "rule-based-demo-v1",
    };
  }

  const reasons = new Set<string>();
  for (const rule of RULES) {
    if (rule.patterns.some((p) => p.test(trimmed))) reasons.add(rule.reason);
  }

  const label = best.rule.label;
  const reasonList = [...reasons];
  if (label === "NEGATIVE" && reasonList.length > 1) {
    return {
      label,
      confidence: Math.min(0.95, best.weight + 0.06 * (reasonList.length - 1)),
      reasons: reasonList.filter((r) => NEGATIVE_REASONS.has(r) || r === "Requests more time"),
      method: "rule-based-demo-v1",
    };
  }

  return {
    label,
    confidence: best.weight,
    reasons: reasonList,
    method: "rule-based-demo-v1",
  };
}

export interface SentimentObservation {
  label: string;
  confidence: number;
  reasons: string;
  city: string;
  state: string;
  observedAt: Date;
}

export interface SentimentAggregate {
  city: string;
  state: string;
  total: number;
  positive: number;
  neutral: number;
  negative: number;
  unknown: number;
  negativeShare: number;
  positiveShare: number;
  weightedConfidence: number;
  topReasons: { reason: string; count: number }[];
  representative: boolean;
  caveat: string;
}

export function aggregateSentiment(
  rows: SentimentObservation[],
  groupBy: "city" | "state" = "city"
): SentimentAggregate[] {
  const groups = new Map<string, SentimentObservation[]>();
  for (const row of rows) {
    const key = `${row.city}||${row.state}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  const aggregates: SentimentAggregate[] = [];
  for (const list of groups.values()) {
    const counts = { POSITIVE: 0, NEUTRAL: 0, NEGATIVE: 0, UNKNOWN: 0 };
    const reasons = new Map<string, number>();
    let confidenceSum = 0;
    for (const row of list) {
      if (row.label in counts) counts[row.label as keyof typeof counts] += 1;
      confidenceSum += row.confidence;
      try {
        const parsed = JSON.parse(row.reasons) as string[];
        for (const reason of parsed) reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
      } catch {
        /* malformed reasons are ignored, never rewritten */
      }
    }
    const total = list.length;
    const representative = total >= 25;
    aggregates.push({
      city: list[0].city,
      state: list[0].state,
      total,
      positive: counts.POSITIVE,
      neutral: counts.NEUTRAL,
      negative: counts.NEGATIVE,
      unknown: counts.UNKNOWN,
      negativeShare: total ? counts.NEGATIVE / total : 0,
      positiveShare: total ? counts.POSITIVE / total : 0,
      weightedConfidence: total ? confidenceSum / total : 0,
      topReasons: [...reasons.entries()]
        .map(([reason, count]) => ({ reason, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 3),
      representative,
      caveat: representative
        ? `${total} observations in this sample.`
        : `Small sample (${total} observations) — directional only, not representative.`,
    });
  }

  return aggregates.sort((a, b) =>
    groupBy === "state" ? a.state.localeCompare(b.state) : b.negativeShare - a.negativeShare
  );
}
