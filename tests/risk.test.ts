import { describe, expect, it } from "vitest";
import { DEFAULT_RISK_RULES, recommendChannel, riskCategory, scoreRisk } from "@/lib/risk-engine";

const highRiskInput = {
  dpd: 140,
  outstanding: 500000,
  overdueAmount: 300000,
  emiAmount: 15000,
  missedEmis: 9,
  repaymentScore: 18,
  ptpFulfilmentScore: 10,
  contactability: 25,
  recoveryHistory: 20,
  hardshipSignal: 70,
};

const lowRiskInput = {
  dpd: 4,
  outstanding: 500000,
  overdueAmount: 8000,
  emiAmount: 15000,
  missedEmis: 1,
  repaymentScore: 92,
  ptpFulfilmentScore: 90,
  contactability: 90,
  recoveryHistory: 88,
  hardshipSignal: 0,
};

describe("risk engine", () => {
  it("scores a severely delinquent case as critical", () => {
    const result = scoreRisk(highRiskInput);
    expect(result.score).toBeGreaterThanOrEqual(75);
    expect(result.category).toBe("CRITICAL");
  });

  it("scores a recently delinquent, well-behaved case as low", () => {
    const result = scoreRisk(lowRiskInput);
    expect(result.score).toBeLessThan(35);
    expect(result.category).toBe("LOW");
  });

  it("attributes every point to a named factor", () => {
    const result = scoreRisk(highRiskInput);
    const summed = Math.round(result.factors.reduce((total, factor) => total + factor.contribution, 0));
    expect(summed).toBe(result.score);
    expect(result.factors).toHaveLength(8);
    expect(result.factors.every((factor) => factor.contribution >= 0)).toBe(true);
    expect(result.factors.find((factor) => factor.key === "dpd")?.contribution).toBeGreaterThan(20);
  });

  it("writes a human explanation containing the score and rule version", () => {
    const result = scoreRisk(highRiskInput);
    expect(result.explanation).toContain(String(result.score));
    expect(result.explanation).toContain(DEFAULT_RISK_RULES.version);
    expect(result.explanation).toContain("Primary drivers");
  });

  it("caps the hardship signal so sentiment cannot dominate", () => {
    const base = scoreRisk({ ...lowRiskInput, hardshipSignal: 0 });
    const extreme = scoreRisk({ ...lowRiskInput, hardshipSignal: 1000 });
    expect(extreme.score - base.score).toBeLessThanOrEqual(8);
  });

  it("classifies thresholds consistently", () => {
    expect(riskCategory(0)).toBe("LOW");
    expect(riskCategory(34.9)).toBe("LOW");
    expect(riskCategory(35)).toBe("MEDIUM");
    expect(riskCategory(55)).toBe("HIGH");
    expect(riskCategory(75)).toBe("CRITICAL");
  });
});

describe("channel recommendation", () => {
  it("routes high and critical risk to field", () => {
    expect(
      recommendChannel({ category: "HIGH" }, { consent: true, optOut: false, contactability: 90 }).channel
    ).toBe("FIELD");
    expect(
      recommendChannel({ category: "CRITICAL" }, { consent: true, optOut: false, contactability: 90 }).channel
    ).toBe("FIELD");
  });

  it("routes low-risk consented, contactable cases to digital", () => {
    const decision = recommendChannel(
      { category: "LOW" },
      { consent: true, optOut: false, contactability: 80 }
    );
    expect(decision.channel).toBe("DIGITAL");
    expect(decision.reason).toMatch(/consent|contactability/i);
  });

  it("forces field when consent is missing or the borrower opted out", () => {
    expect(
      recommendChannel({ category: "LOW" }, { consent: false, optOut: false, contactability: 90 }).channel
    ).toBe("FIELD");
    expect(
      recommendChannel({ category: "MEDIUM" }, { consent: true, optOut: true, contactability: 90 }).channel
    ).toBe("FIELD");
  });

  it("forces field when contactability is poor", () => {
    expect(
      recommendChannel({ category: "MEDIUM" }, { consent: true, optOut: false, contactability: 40 }).channel
    ).toBe("FIELD");
  });
});
