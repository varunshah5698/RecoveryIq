import { describe, expect, it } from "vitest";
import { aggregateSentiment, classifyStatement } from "@/lib/sentiment-engine";

describe("rule-based sentiment classification", () => {
  it("detects hardship in Hindi without rewriting the statement", () => {
    const text = "पैसा नहीं है, नौकरी चली गई है। कुछ दिन का समय चाहिए।";
    const result = classifyStatement(text);
    expect(result.label).toBe("NEGATIVE");
    expect(result.reasons).toContain("Job or income loss");
    expect(result.confidence).toBeGreaterThan(0.7);
    expect(result.method).toBe("rule-based-demo-v1");
  });

  it("detects willingness to pay", () => {
    expect(classifyStatement("कल पेमेंट कर दूंगा").label).toBe("POSITIVE");
    expect(classifyStatement("I will pay the full amount on Friday").label).toBe("POSITIVE");
  });

  it("detects disputes and technical failures", () => {
    expect(classifyStatement("I dispute the late payment charges").reasons).toContain("Disputes amount or charges");
    expect(classifyStatement("The UPI payment failed but money left my account").label).toBe("NEGATIVE");
  });

  it("returns unknown for unrecognised statements instead of guessing", () => {
    const result = classifyStatement("The weather is pleasant today");
    expect(result.label).toBe("UNKNOWN");
    expect(result.confidence).toBeLessThan(0.5);
  });
});

function observations(city: string, count: number, label: string, reason: string) {
  return Array.from({ length: count }).map(() => ({
    label,
    confidence: 0.8,
    reasons: JSON.stringify([reason]),
    city,
    state: "Maharashtra",
    observedAt: new Date(),
  }));
}

describe("sentiment aggregation", () => {
  it("counts observations and shares honestly", () => {
    const rows = [...observations("Mumbai", 30, "NEGATIVE", "Job or income loss"), ...observations("Mumbai", 10, "POSITIVE", "Willing to pay")];
    const [mumbai] = aggregateSentiment(rows, "city");
    expect(mumbai.total).toBe(40);
    expect(mumbai.negative).toBe(30);
    expect(mumbai.positive).toBe(10);
    expect(mumbai.negativeShare).toBeCloseTo(0.75);
    expect(mumbai.representative).toBe(true);
  });

  it("marks small samples as directional, not representative", () => {
    const [pune] = aggregateSentiment(observations("Pune", 6, "NEGATIVE", "Medical expense"), "city");
    expect(pune.representative).toBe(false);
    expect(pune.caveat).toMatch(/Small sample/);
  });

  it("reports top reasons with counts", () => {
    const rows = [
      ...observations("Delhi", 5, "NEGATIVE", "Medical expense"),
      ...observations("Delhi", 2, "NEGATIVE", "Job or income loss"),
    ];
    const [delhi] = aggregateSentiment(rows, "city");
    expect(delhi.topReasons[0].reason).toBe("Medical expense");
    expect(delhi.topReasons[0].count).toBe(5);
  });

  it("ignores malformed reason payloads without altering labels", () => {
    const rows = [{ label: "NEGATIVE", confidence: 0.7, reasons: "not-json", city: "Mumbai", state: "Maharashtra", observedAt: new Date() }];
    const [row] = aggregateSentiment(rows, "city");
    expect(row.negative).toBe(1);
    expect(row.topReasons).toEqual([]);
  });
});
