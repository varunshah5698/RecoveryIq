import { fail, getApiUser, ok } from "@/lib/api";
import { getAssignableAgents } from "@/lib/case-service";
import { canAccessCase } from "@/lib/rbac";
import { workloadBand } from "@/lib/allocation";

export async function GET() {
  try {
    const user = await getApiUser();
    if (user.role === "AGENT") {
      return ok({ agents: [] });
    }
    const agents = await getAssignableAgents(user);
    return ok({
      agents: agents
        .filter((agent) =>
          canAccessCase(user, {
            assignedAgentId: null,
            branchId: agent.branchId,
            branchRegion: null,
          }) || user.role === "EXECUTIVE" || user.role === "L1_MANAGER" || user.role === "L2_MANAGER"
        )
        .map((agent) => ({
          id: agent.id,
          name: agent.name,
          employeeCode: agent.employeeCode,
          branchName: agent.branch.name,
          status: agent.status,
          rating: agent.rating,
          capacity: agent.capacity,
          workload: agent.cases.length,
          band: workloadBand(agent.cases.length, agent.capacity),
          pincodes: agent.territories.map((t) => t.pincode),
          cities: [...new Set(agent.territories.map((t) => t.city))],
        })),
    });
  } catch (error) {
    return fail(error);
  }
}
