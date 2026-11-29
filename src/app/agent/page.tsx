import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { branchScope } from "@/lib/rbac";
import { can, OPEN_CASE_STATUSES, type Role } from "@/lib/constants";
import { AgentWorkspace } from "@/components/agent/agent-workspace";
import { APP_NAV } from "@/components/app/nav-items";
import { CommandMenuProvider } from "@/components/app/command-menu";

export const metadata: Metadata = {
  title: "Agent workspace",
  manifest: "/manifest.webmanifest",
};

export default async function AgentPage() {
  const user = await requireUser("/agent");
  const role = user.role as Role;
  const modules = APP_NAV.flatMap((group) =>
    group.items
      .filter((item) => !item.permission || can(role, item.permission))
      .map((item) => ({ href: item.href, label: item.label, hint: group.section, icon: item.icon }))
  );

  const agent =
    user.role === "AGENT" && user.agentId
      ? await db.agent.findUnique({
          where: { id: user.agentId },
          include: { branch: true, territories: true, cases: { where: { status: { in: OPEN_CASE_STATUSES } }, select: { id: true } } },
        })
      : await db.agent.findFirst({
          where: { branch: branchScope(user), status: "ACTIVE" },
          include: { branch: true, territories: true, cases: { where: { status: { in: OPEN_CASE_STATUSES } }, select: { id: true } } },
          orderBy: { name: "asc" },
        });

  if (!agent) {
    return (
      <main id="main" className="flex min-h-[100dvh] items-center justify-center bg-mist p-6">
        <div className="rounded-[24px] border border-ink/15 bg-white p-6 text-center">
          <h1 className="text-xl font-medium">No agent workspace found</h1>
          <p className="mt-2 text-[12px] text-muted">This account is not linked to a field agent profile.</p>
        </div>
      </main>
    );
  }

  const [cases, latestVisit] = await Promise.all([
    db.overdueCase.findMany({
      where: {
        assignedAgentId: agent.id,
        status: { in: OPEN_CASE_STATUSES },
      },
      include: {
        borrower: { select: { name: true, city: true, pincode: true, phoneMasked: true } },
        loanAccount: { select: { dpd: true, accountNumberMasked: true } },
      },
      orderBy: [{ riskScore: "desc" }, { nextActionAt: "asc" }],
      take: 40,
    }),
    db.visit.findFirst({ where: { agentId: agent.id }, orderBy: { syncedAt: "desc" }, select: { syncedAt: true, checkInAt: true } }),
  ]);

  return (
    <main id="main">
      <CommandMenuProvider role={role} modules={modules}>
      <AgentWorkspace
        agent={{
          id: agent.id,
          name: agent.name,
          branch: agent.branch.name,
          rating: agent.rating,
          capacity: agent.capacity,
          workload: agent.cases.length,
          pincodes: agent.territories.map((t) => t.pincode),
        }}
        cases={cases.map((record) => ({
          id: record.id,
          caseCode: record.caseCode,
          status: record.status,
          riskCategory: record.riskCategory,
          riskScore: record.riskScore,
          currentOutstanding: record.currentOutstanding,
          nextActionAt: record.nextActionAt?.toISOString() ?? null,
          version: record.version,
          borrower: record.borrower,
          loanAccount: record.loanAccount,
        }))}
        userId={user.id}
        readOnly={user.role !== "AGENT"}
        lastSync={latestVisit?.syncedAt?.toISOString() ?? latestVisit?.checkInAt.toISOString() ?? null}
      />
      </CommandMenuProvider>
    </main>
  );
}
