"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, MapPin, Route, Sparkles, UserRoundCheck, Users } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Chip, Panel } from "@/components/command/ui";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import type { DispatchCaseRow } from "@/components/field/types";
import { cn, formatINR, formatNumber } from "@/lib/utils";

type Mode = "owner" | "high" | "all";

const riskTone: Record<string, string> = {
  CRITICAL: "bg-ink text-white",
  HIGH: "bg-[#FBEAE4] text-coral",
  MEDIUM: "bg-[#FCF5E2] text-[#8A6A12]",
  LOW: "bg-[#EDF6EF] text-sage",
};

const riskDot: Record<string, string> = {
  CRITICAL: "bg-ink",
  HIGH: "bg-coral",
  MEDIUM: "bg-amber",
  LOW: "bg-sage",
};

export function DispatchDesk({
  cases,
  city,
  canAssign,
  className,
}: {
  cases: DispatchCaseRow[];
  city: string | null;
  canAssign: boolean;
  className?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>("all");
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const counts = {
    owner: cases.filter((record) => !record.currentAgentId).length,
    high: cases.filter((record) => record.riskCategory === "HIGH" || record.riskCategory === "CRITICAL").length,
    all: cases.length,
  };

  const filtered = useMemo(() => {
    if (mode === "owner") return cases.filter((record) => !record.currentAgentId);
    if (mode === "high") return cases.filter((record) => record.riskCategory === "HIGH" || record.riskCategory === "CRITICAL");
    return cases;
  }, [cases, mode]);

  const active = filtered.find((record) => record.caseId === pickedId) ?? filtered[0] ?? null;
  const chosenId = active ? choices[active.caseId] ?? active.candidates[0]?.id ?? null : null;
  const chosen = active?.candidates.find((candidate) => candidate.id === chosenId) ?? null;

  async function dispatch() {
    if (!active || !chosen) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/cases/${active.caseId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: chosen.id,
          reason: `Field dispatch · match score ${chosen.score} · ${chosen.city}`,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        toast.error("Dispatch failed", payload.error ?? "Try again.");
        return;
      }
      toast.success("Case dispatched", `${active.caseCode} → ${chosen.name}`);
      setPickedId(null);
      router.refresh();
    } catch {
      toast.error("Network error", "Dispatch could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      id="dispatch"
      eyebrow="Allocation"
      title="Dispatch desk."
      description={
        city
          ? `Best-fit agents for open cases in ${city}, ranked by territory, headroom and rating.`
          : "Explainable territory matching for unassigned and high-risk field cases."
      }
      className={className}
      action={
        <span className="inline-flex items-center gap-1 rounded-full bg-mist px-2 py-1 font-mono text-[8px] uppercase tracking-[0.06em] text-muted">
          <Sparkles className="h-2.5 w-2.5" /> {counts.owner} need an owner
        </span>
      }
      footnote="Score = PIN coverage 40 · same city 22 · same branch 12 · headroom 25 · rating 10 · critical boost 5 · availability 8. Dispatch writes an assignment to the shared case trail."
    >
      <div className="grid flex-1 gap-3 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
        <div className="flex min-w-0 flex-col">
          <div className="mb-1.5 flex flex-wrap items-center gap-1">
            <Chip active={mode === "owner"} onClick={() => setMode("owner")} count={counts.owner} tone="coral">
              Needs owner
            </Chip>
            <Chip active={mode === "high"} onClick={() => setMode("high")} count={counts.high} tone="amber">
              High risk
            </Chip>
            <Chip active={mode === "all"} onClick={() => setMode("all")} count={counts.all}>
              All open
            </Chip>
          </div>

          <div className="scrollbar-thin -mr-1 max-h-[356px] flex-1 overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <div className="flex h-full min-h-[190px] flex-col items-center justify-center rounded-xl border border-dashed border-ink/15 px-4 text-center">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-lime/30">
                  <Check className="h-4 w-4 text-sage" />
                </span>
                <p className="mt-2 text-[10.5px] font-medium">Every case here has an owner.</p>
                <p className="mt-0.5 text-[9px] text-muted">Switch to All open to review fit for the wider book.</p>
              </div>
            ) : (
              <ul className="space-y-1">
                {filtered.map((record) => {
                  const selected = active?.caseId === record.caseId;
                  return (
                    <li key={record.caseId}>
                      <button
                        type="button"
                        onClick={() => setPickedId(record.caseId)}
                        aria-pressed={selected}
                        className={cn(
                          "w-full rounded-xl border px-2 py-1.5 text-left transition-colors",
                          selected ? "border-ink bg-lime/20" : "border-ink/10 bg-white hover:border-ink/30 hover:bg-mist/40"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", riskDot[record.riskCategory] ?? "bg-line-soft")} />
                            <span className="truncate text-[10px] font-semibold">{record.caseCode}</span>
                            {!record.currentAgentId ? (
                              <span className="shrink-0 rounded-full bg-[#FBEAE4] px-1 font-mono text-[7px] font-semibold uppercase text-coral">
                                open
                              </span>
                            ) : null}
                          </span>
                          <span className="num shrink-0 font-mono text-[9.5px] font-semibold">
                            {formatINR(record.outstanding, { compact: true })}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 font-mono text-[8px] text-muted">
                          <span className="truncate">
                            {record.city} · {record.pincode}
                          </span>
                          <span className="shrink-0">
                            score {Math.round(record.riskScore)} · {record.dpd}d
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {active ? (
          <div className="flex min-w-0 flex-col rounded-2xl border border-ink/10 bg-mist/25 p-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link href={`/portfolio/${active.caseId}`} className="text-[13px] font-semibold hover:underline">
                    {active.caseCode}
                  </Link>
                  <span className={cn("rounded-full px-1.5 py-0.5 font-mono text-[7.5px] font-semibold uppercase", riskTone[active.riskCategory] ?? "bg-mist text-ink")}>
                    {active.riskCategory.toLowerCase()}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[10.5px] text-muted">
                  {active.borrower} · {active.city}
                </p>
              </div>
              <div className="text-right">
                <p className="num text-[14px] font-semibold leading-none">{formatINR(active.outstanding, { compact: true })}</p>
                <p className="mt-0.5 font-mono text-[7.5px] text-muted">
                  {active.dpd} DPD · {formatINR(active.overdue, { compact: true })} overdue
                </p>
              </div>
            </div>

            <div className="mt-2 flex items-center gap-2 rounded-xl border border-ink/10 bg-white px-2 py-1.5">
              {active.currentAgentName ? (
                <>
                  <Avatar name={active.currentAgentName} size={24} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-[7.5px] uppercase tracking-[0.05em] text-muted">Current owner</p>
                    <p className="truncate text-[10px] font-medium">{active.currentAgentName}</p>
                  </div>
                  <ArrowRight className="h-3 w-3 text-muted" />
                  <span className="shrink-0 rounded-full bg-lime px-2 py-0.5 font-mono text-[8px] font-semibold uppercase">
                    {chosen ? chosen.name.split(" ")[0] : "—"}
                  </span>
                </>
              ) : (
                <>
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-[#FBEAE4]">
                    <Users className="h-3 w-3 text-coral" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[7.5px] uppercase tracking-[0.05em] text-coral">No owner</p>
                    <p className="truncate text-[10px] text-muted">Pick the best-fit agent below</p>
                  </div>
                </>
              )}
            </div>

            <p className="mt-2 flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
              <Route className="h-2.5 w-2.5" /> Best-fit agents
            </p>

            <div className="mt-1 space-y-1">
              {active.candidates.length === 0 ? (
                <p className="rounded-lg border border-dashed border-ink/15 px-2 py-3 text-[9.5px] text-muted">
                  No agent is currently available with capacity in this territory.
                </p>
              ) : (
                active.candidates.map((candidate, index) => {
                  const selected = candidate.id === chosenId;
                  const headroom = candidate.capacity - candidate.workload;
                  return (
                    <button
                      key={candidate.id}
                      type="button"
                      onClick={() => setChoices((previous) => ({ ...previous, [active.caseId]: candidate.id }))}
                      aria-pressed={selected}
                      className={cn(
                        "w-full rounded-xl border p-1.5 text-left transition-colors",
                        selected ? "border-ink bg-white shadow-[0_1.5px_0_#191a23]" : "border-ink/10 bg-white/70 hover:border-ink/30"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span className="relative">
                          <Avatar name={candidate.name} size={28} />
                          <span className="absolute -left-1 -top-1 grid h-3.5 w-3.5 place-items-center rounded-full bg-ink font-mono text-[7px] font-bold text-lime">
                            {index + 1}
                          </span>
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="truncate text-[10.5px] font-semibold">{candidate.name}</p>
                            <p className="num shrink-0 font-mono text-[10px] font-semibold">{candidate.score}</p>
                          </div>
                          <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-ink/[0.07]">
                            <div
                              className={cn("h-full rounded-full", selected ? "bg-lime-deep" : "bg-ink/40")}
                              style={{ width: `${Math.min(100, candidate.score)}%` }}
                            />
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-2 font-mono text-[7.5px] text-muted">
                            <span className="truncate">
                              {candidate.city} · {candidate.workload}/{candidate.capacity} cases
                            </span>
                            <span className={cn("shrink-0", headroom > 3 ? "text-sage" : "text-amber")}>
                              {headroom > 0 ? `${headroom} free` : "full"}
                            </span>
                          </div>
                        </div>
                        {selected ? (
                          <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-ink">
                            <Check className="h-2.5 w-2.5 text-lime" />
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 truncate pl-8 font-mono text-[7.5px] text-muted/85">
                        {candidate.reasons.slice(0, 2).join(" · ")}
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
              {canAssign ? (
                <Button size="sm" onClick={dispatch} loading={busy} disabled={!chosen} className="h-8 px-3 text-[11px]">
                  {busy ? null : <UserRoundCheck className="h-3 w-3" />}
                  Dispatch to {chosen ? chosen.name.split(" ")[0] : "agent"}
                </Button>
              ) : (
                <span className="inline-flex h-8 items-center rounded-full border border-ink/15 px-3 font-mono text-[8.5px] uppercase tracking-[0.06em] text-muted">
                  View only · no assign permission
                </span>
              )}
              <span className="font-mono text-[8px] text-muted">
                {active.candidates.length} ranked · {formatNumber(active.candidates.filter((candidate) => candidate.workload < candidate.capacity).length)} available
              </span>
              <Link
                href={`/portfolio/${active.caseId}`}
                className="ml-auto inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.05em] text-muted hover:text-ink"
              >
                <MapPin className="h-2.5 w-2.5" /> case file
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-ink/15 text-center">
            <p className="text-[10.5px] text-muted">Nothing to dispatch in this view.</p>
          </div>
        )}
      </div>
    </Panel>
  );
}
