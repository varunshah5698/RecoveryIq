export interface AgentCandidate {
  id: string;
  name: string;
  branchId: string;
  branchCode: string;
  pincodes: string[];
  cities: string[];
  capacity: number;
  workload: number;
  rating: number;
  status: string;
}

export interface AllocationInput {
  pincode: string;
  city: string;
  branchId: string;
  riskCategory: string;
}

export interface RankedAgent {
  agent: AgentCandidate;
  score: number;
  reasons: string[];
  available: boolean;
}

/**
 * Territory-aware allocation score. Deliberately explainable: every point is
 * attributable to a factor, and unavailable agents are surfaced rather than hidden.
 */
export function rankAgentsForCase(input: AllocationInput, agents: AgentCandidate[]): RankedAgent[] {
  return agents
    .map((agent) => {
      const reasons: string[] = [];
      let score = 0;

      if (agent.pincodes.includes(input.pincode)) {
        score += 40;
        reasons.push("Direct PIN code coverage");
      } else if (agent.cities.includes(input.city)) {
        score += 22;
        reasons.push("Same city territory");
      } else if (agent.branchId === input.branchId) {
        score += 12;
        reasons.push("Same branch");
      }

      const headroom = Math.max(0, agent.capacity - agent.workload) / Math.max(1, agent.capacity);
      score += headroom * 25;
      if (headroom >= 0.35) reasons.push("Healthy workload headroom");
      else if (headroom <= 0.05) reasons.push("Near capacity");

      score += (agent.rating / 5) * 10;
      if (agent.rating >= 4.5) reasons.push("High visit rating");

      if (input.riskCategory === "CRITICAL") {
        score += (agent.rating / 5) * 5;
        reasons.push("Critical case: prioritising stronger performers");
      }

      const available = agent.status === "ACTIVE" && agent.workload < agent.capacity;
      if (!available) {
        score = 0;
        reasons.push(agent.status !== "ACTIVE" ? "Agent is on leave" : "Agent is at capacity");
      } else {
        score += 8;
      }

      return { agent, score: Math.round(score * 10) / 10, reasons, available };
    })
    .sort((a, b) => b.score - a.score);
}

export function workloadBand(workload: number, capacity: number) {
  if (capacity <= 0) return "overloaded";
  const ratio = workload / capacity;
  if (ratio >= 1) return "overloaded";
  if (ratio >= 0.8) return "near capacity";
  if (ratio <= 0.3) return "underutilised";
  return "balanced";
}
