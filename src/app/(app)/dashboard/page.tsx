import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDashboardData, DEMO_MONTHLY_TARGET } from "@/lib/dashboard";
import { PageHeader } from "@/components/app/page-header";
import { buttonStyles } from "@/components/ui/button";
import { PeriodFilter, RunAutomationButton, RefreshButton } from "@/components/app/dashboard-controls";
import { CommandCentre } from "@/components/command/command-centre";

export const metadata: Metadata = { title: "Command centre" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; denied?: string }>;
}) {
  const user = await requireUser("/dashboard");
  const params = await searchParams;
  const data = await getDashboardData(user, params.period);
  const scopeLabel =
    user.role === "EXECUTIVE"
      ? "Portfolio-wide"
      : user.role === "AGENT"
        ? "Assigned cases"
        : user.region ?? user.branchName ?? "";

  return (
    <div>
      <PageHeader
        eyebrow="Executive command centre"
        title="The recovery book in one view."
        description={`One live board for the shared case record, ${data.range.label.toLowerCase()}. Every figure is computed from the same rows. Projections are labelled and comparisons use real prior-period data only.`}
        meta={
          <>
            <span className="rounded-full border border-ink/10 bg-white px-2.5 py-1 font-mono text-[10px] text-muted">
              {data.range.label}
            </span>
            <span className="rounded-full border border-ink/10 bg-white px-2.5 py-1 font-mono text-[10px] text-muted">
              {scopeLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-lime px-2.5 py-1 font-mono text-[10px] font-medium text-ink">
              <Sparkles className="h-2.5 w-2.5" /> 50+ live controls
            </span>
          </>
        }
        actions={
          <>
            <RefreshButton />
            <PeriodFilter value={data.range.key} />
            {user.role !== "AGENT" ? <RunAutomationButton /> : null}
            <Link href="/portfolio" className={buttonStyles("primary", "sm")}>
              Case explorer <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </>
        }
      />

      {params.denied ? (
        <div className="mb-3 flex items-start gap-2 rounded-2xl border border-coral/40 bg-[#FBEAE4] px-4 py-2.5 text-[11.5px] text-coral">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Your role ({user.role.replaceAll("_", "-")}) does not have access to the {params.denied} module.
        </div>
      ) : null}

      <CommandCentre data={data} target={DEMO_MONTHLY_TARGET} scope={scopeLabel} role={user.role} />
    </div>
  );
}
