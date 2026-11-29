import type { Prisma } from "@prisma/client";
import type { SessionUser } from "./auth";
import { can, type Permission, type Role } from "./constants";
import { PermissionError } from "./errors";

export function assertPermission(user: SessionUser, permission: Permission) {
  if (!can(user.role, permission)) {
    throw new PermissionError(
      `Your role (${user.role.replace("_", "-")}) is not permitted to perform "${permission}".`
    );
  }
}

export function caseScope(user: SessionUser): Prisma.OverdueCaseWhereInput {
  switch (user.role) {
    case "AGENT":
      return { assignedAgentId: user.agentId ?? "__none__" };
    case "L2_MANAGER":
      return { branchId: user.branchId ?? "__none__" };
    case "L1_MANAGER":
      return { branch: { region: user.region ?? "__none__" } };
    case "EXECUTIVE":
      return {};
    default:
      return { id: "__none__" };
  }
}

export function branchScope(user: SessionUser): Prisma.BranchWhereInput {
  switch (user.role) {
    case "AGENT":
      return { id: user.branchId ?? "__none__" };
    case "L2_MANAGER":
      return { id: user.branchId ?? "__none__" };
    case "L1_MANAGER":
      return { region: user.region ?? "__none__" };
    case "EXECUTIVE":
      return {};
    default:
      return { id: "__none__" };
  }
}

export function canAccessCase(
  user: SessionUser,
  record: { assignedAgentId: string | null; branchId: string; branchRegion?: string | null }
) {
  switch (user.role) {
    case "AGENT":
      return record.assignedAgentId === user.agentId;
    case "L2_MANAGER":
      return record.branchId === user.branchId;
    case "L1_MANAGER":
      return record.branchRegion === user.region;
    case "EXECUTIVE":
      return true;
    default:
      return false;
  }
}

export function roleLabel(role: Role) {
  return role
    .split("_")
    .map((part) => (part === "L1" || part === "L2" ? part : part.charAt(0) + part.slice(1).toLowerCase()))
    .join(" ");
}
