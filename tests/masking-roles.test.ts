import { describe, expect, it } from "vitest";
import { decryptSensitive, encryptSensitive, hashAccountNumber, maskAccountNumber, maskPhone } from "@/lib/masking";
import { can } from "@/lib/constants";
import { caseScope } from "@/lib/rbac";
import type { SessionUser } from "@/lib/auth";

const baseUser: SessionUser = {
  id: "u1",
  name: "Test",
  email: "test@example.demo",
  role: "AGENT",
  branchId: "b1",
  branchName: "Mumbai",
  region: "West",
  agentId: "a1",
  agentName: "Test Agent",
  borrowerId: null,
};

describe("data masking", () => {
  it("masks account numbers and phone numbers", () => {
    expect(maskAccountNumber("123456789012")).toBe("•••• •••• 9012");
    expect(maskPhone("+91 98765 43210")).toBe("+91 ••••• 3210");
  });

  it("encrypts and decrypts sensitive values with authenticated encryption", () => {
    process.env.AUTH_SECRET = process.env.AUTH_SECRET ?? "test-secret-for-unit-tests";
    const encrypted = encryptSensitive("9876543210");
    expect(encrypted.startsWith("enc:v2:")).toBe(true);
    expect(encrypted).not.toContain("9876543210");
    expect(decryptSensitive(encrypted)).toBe("9876543210");
    const parts = encrypted.split(":");
    parts[4] = `${parts[4].slice(0, -2)}AA`;
    expect(() => decryptSensitive(parts.join(":"))).toThrow();
  });

  it("hashes account identity stably and portfolio-specifically", () => {
    expect(hashAccountNumber("PF-RTL", "ABC 123")).toBe(hashAccountNumber("PF-RTL", "abc123"));
    expect(hashAccountNumber("PF-RTL", "ABC123")).not.toBe(hashAccountNumber("PF-TWL", "ABC123"));
  });
});

describe("role scoping", () => {
  it("scopes agents to their assigned cases", () => {
    expect(caseScope(baseUser)).toEqual({ assignedAgentId: "a1" });
  });

  it("scopes level-2 managers to their branch", () => {
    expect(caseScope({ ...baseUser, role: "L2_MANAGER", agentId: null })).toEqual({ branchId: "b1" });
  });

  it("scopes level-1 managers to their region", () => {
    expect(caseScope({ ...baseUser, role: "L1_MANAGER", agentId: null })).toEqual({
      branch: { region: "West" },
    });
  });

  it("does not scope executives", () => {
    expect(caseScope({ ...baseUser, role: "EXECUTIVE", agentId: null })).toEqual({});
  });

  it("enforces least privilege in the permission matrix", () => {
    expect(can("AGENT", "cases.assign")).toBe(false);
    expect(can("AGENT", "cases.export")).toBe(false);
    expect(can("L2_MANAGER", "cases.assign")).toBe(true);
    expect(can("L2_MANAGER", "risk.manageRules")).toBe(false);
    expect(can("L1_MANAGER", "compliance.export")).toBe(true);
    expect(can("EXECUTIVE", "risk.manageRules")).toBe(true);
  });
});
