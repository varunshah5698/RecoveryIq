import { describe, expect, it } from "vitest";
import { signPayload, verifySignature, webhookSchema } from "@/lib/payments-service";

const payload = {
  eventId: "evt_test_123",
  type: "payment.confirmed",
  gatewayRef: "pay_sbx_test",
  txnRef: "TXN-TEST-1",
  amount: 5000,
  status: "SUCCESS",
};

describe("payment webhook integrity", () => {
  it("accepts a correctly signed payload", () => {
    const raw = JSON.stringify(payload);
    expect(verifySignature(raw, signPayload(raw))).toBe(true);
  });

  it("rejects tampered payloads", () => {
    const raw = JSON.stringify(payload);
    const signature = signPayload(raw);
    const tampered = JSON.stringify({ ...payload, amount: 1 });
    expect(verifySignature(tampered, signature)).toBe(false);
  });

  it("rejects missing or malformed signatures", () => {
    expect(verifySignature(JSON.stringify(payload), null)).toBe(false);
    expect(verifySignature(JSON.stringify(payload), "sha256=deadbeef")).toBe(false);
  });

  it("validates required webhook fields", () => {
    expect(webhookSchema.safeParse(payload).success).toBe(true);
    expect(webhookSchema.safeParse({ ...payload, amount: -1 }).success).toBe(false);
    expect(webhookSchema.safeParse({ ...payload, eventId: "" }).success).toBe(false);
  });
});
