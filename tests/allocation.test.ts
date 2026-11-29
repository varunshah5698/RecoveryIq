import { describe, expect, it } from "vitest";
import { rankAgentsForCase, workloadBand, type AgentCandidate } from "@/lib/allocation";

const agents: AgentCandidate[] = [
  {
    id: "a1",
    name: "PIN match",
    branchId: "b1",
    branchCode: "MUM",
    pincodes: ["400058"],
    cities: ["Mumbai"],
    capacity: 20,
    workload: 4,
    rating: 4.2,
    status: "ACTIVE",
  },
  {
    id: "a2",
    name: "City match",
    branchId: "b1",
    branchCode: "MUM",
    pincodes: ["400001"],
    cities: ["Mumbai"],
    capacity: 20,
    workload: 2,
    rating: 4.9,
    status: "ACTIVE",
  },
  {
    id: "a3",
    name: "Full capacity",
    branchId: "b1",
    branchCode: "MUM",
    pincodes: ["400058"],
    cities: ["Mumbai"],
    capacity: 10,
    workload: 10,
    rating: 5,
    status: "ACTIVE",
  },
  {
    id: "a4",
    name: "On leave",
    branchId: "b1",
    branchCode: "MUM",
    pincodes: ["400058"],
    cities: ["Mumbai"],
    capacity: 20,
    workload: 0,
    rating: 5,
    status: "ON_LEAVE",
  },
];

describe("agent allocation", () => {
  it("ranks direct PIN coverage first", () => {
    const ranked = rankAgentsForCase(
      { pincode: "400058", city: "Mumbai", branchId: "b1", riskCategory: "HIGH" },
      agents
    );
    expect(ranked[0].agent.id).toBe("a1");
    expect(ranked[0].reasons.join(" ")).toMatch(/PIN code/);
  });

  it("marks full-capacity and on-leave agents as unavailable", () => {
    const ranked = rankAgentsForCase(
      { pincode: "400058", city: "Mumbai", branchId: "b1", riskCategory: "MEDIUM" },
      agents
    );
    expect(ranked.find((r) => r.agent.id === "a3")?.available).toBe(false);
    expect(ranked.find((r) => r.agent.id === "a4")?.available).toBe(false);
    expect(ranked.filter((r) => r.available).every((r) => r.agent.status === "ACTIVE")).toBe(true);
  });

  it("explains every ranked score", () => {
    const ranked = rankAgentsForCase(
      { pincode: "400058", city: "Mumbai", branchId: "b1", riskCategory: "CRITICAL" },
      agents
    );
    expect(ranked.every((r) => r.reasons.length > 0)).toBe(true);
    expect(ranked.every((r) => r.score >= 0)).toBe(true);
  });

  it("bands workload correctly", () => {
    expect(workloadBand(10, 10)).toBe("overloaded");
    expect(workloadBand(9, 10)).toBe("near capacity");
    expect(workloadBand(5, 10)).toBe("balanced");
    expect(workloadBand(2, 10)).toBe("underutilised");
  });
});
