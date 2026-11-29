"use client";

import { useMemo } from "react";
import { Beaker, RotateCcw, Save, TrendingUp } from "lucide-react";
import { useBoard } from "@/components/command/context";
import { Panel, Progress, Slider } from "@/components/command/ui";
import { cn, formatINR, formatNumber } from "@/lib/utils";

const compact = (value: number) => formatINR(value, { compact: true });

export function ScenarioPanel() {
  const board = useBoard();
  const { data, scenario } = board;
  const funnel = data.funnel;

  const model = useMemo(() => {
    const reach = Math.max(1, data.openCasesCount);
    const contactedBase = funnel[1]?.cases ?? 0;
    const promisedBase = funnel[2]?.cases ?? 0;
    const promiseRate = contactedBase > 0 ? promisedBase / contactedBase : 0.35;
    const contacted = reach * (scenario.coverage / 100);
    const promises = contacted * Math.max(0.08, Math.min(0.8, promiseRate));
    const kept = promises * (scenario.keep / 100);
    const base = kept * scenario.avg;
    const uplift = base * (scenario.uplift / 100) * 0.45;
    const projected = Math.round(base + uplift);
    const mtd = data.kpis.recoveryMtd.value;
    return {
      reach,
      promiseRate,
      projected,
      delta: mtd > 0 ? ((projected - mtd) / mtd) * 100 : null,
      targetShare: (projected / Math.max(1, board.target)) * 100,
      perCase: projected / reach,
    };
  }, [data, funnel, scenario, board.target]);

  const sensitivity = useMemo(() => {
    const base = model.projected;
    const avg = scenario.avg;
    const coverageStep = Math.min(100, scenario.coverage + 10);
    const coverageDelta =
      base * ((coverageStep - scenario.coverage) / Math.max(1, scenario.coverage));
    const keepStep = Math.min(100, scenario.keep + 10);
    const keepDelta = base * ((keepStep / Math.max(1, scenario.keep) - 1) * 0.82);
    const ticketDelta = base * (1_000 / Math.max(500, avg));
    return { coverageDelta, keepDelta, ticketDelta };
  }, [model.projected, scenario]);

  const defaultAverage = useMemo(() => {
    const value = data.kpis.paymentCount > 0 ? data.kpis.recoveryMtd.value / data.kpis.paymentCount : 9_000;
    return Math.max(1_000, Math.min(60_000, Math.round(value / 500) * 500));
  }, [data]);

  return (
    <Panel
      id="scenario"
      className="xl:col-span-7"
      eyebrow="What-if lab"
      title="Scenario lab"
      description="Move the four levers that drive the next collection cycle."
      action={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              board.addNote(
                `Scenario logged — coverage ${scenario.coverage}%, keep ${scenario.keep}%, ticket ${compact(
                  scenario.avg
                )}, field uplift ${scenario.uplift}% → projected ${compact(model.projected)}.`
              )
            }
            className="inline-flex items-center gap-1 rounded-full border border-ink bg-ink px-2 py-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-lime"
          >
            <Save className="h-2.5 w-2.5" /> log
          </button>
          <button
            type="button"
            onClick={() => board.setScenario({ coverage: 74, keep: 68, avg: defaultAverage, uplift: 12 })}
            className="rounded-full border border-ink/12 p-1 text-muted hover:border-ink/30 hover:text-ink"
            aria-label="Reset scenario levers"
            title="Reset levers"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      }
      footnote="Illustrative arithmetic on the open book, not a booked forecast. Projection = reach × coverage × promise rate × kept rate × ticket + field uplift."
    >
      <div className="grid flex-1 gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Slider
            label="Contact coverage"
            value={scenario.coverage}
            min={10}
            max={100}
            onChange={(value) => board.setScenario({ ...scenario, coverage: value })}
            format={(value) => `${value}%`}
            hint="Share of open cases reached this cycle"
          />
          <Slider
            label="Promise kept rate"
            value={scenario.keep}
            min={20}
            max={100}
            onChange={(value) => board.setScenario({ ...scenario, keep: value })}
            format={(value) => `${value}%`}
            hint={`Current funnel promise rate ${Math.round(model.promiseRate * 100)}%`}
          />
          <Slider
            label="Average ticket"
            value={scenario.avg}
            min={500}
            max={60_000}
            step={500}
            onChange={(value) => board.setScenario({ ...scenario, avg: value })}
            format={(value) => compact(value)}
            hint={`Actual MTD average ${compact(defaultAverage)}`}
          />
          <Slider
            label="Field uplift"
            value={scenario.uplift}
            min={0}
            max={40}
            onChange={(value) => board.setScenario({ ...scenario, uplift: value })}
            format={(value) => `${value}%`}
            hint="Extra yield where a visit backs the call"
          />
        </div>

        <div className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-ink bg-ink p-3 text-white">
          <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-lime/20 blur-2xl" aria-hidden />
          <div>
            <p className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.08em] text-white/45">
              <Beaker className="h-2.5 w-2.5" /> projected cycle
            </p>
            <p className="num mt-1 text-[22px] font-medium leading-none tabular-nums text-lime">
              {compact(model.projected)}
            </p>
            <p className="mt-1 flex items-center gap-1 font-mono text-[8.5px] text-white/50">
              <TrendingUp className="h-2.5 w-2.5" />
              {model.delta == null ? "no MTD baseline" : `${model.delta >= 0 ? "+" : ""}${model.delta.toFixed(0)}% vs MTD`}
            </p>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline justify-between font-mono text-[8px] uppercase tracking-[0.05em] text-white/40">
              <span>target</span>
              <span className="num text-white/70">{Math.round(model.targetShare)}%</span>
            </div>
            <div className="mt-1">
              <Progress value={model.targetShare} tone="lime" height={5} />
            </div>
            <div className="mt-2 space-y-0.5 font-mono text-[8px] text-white/45">
              <p className="flex justify-between">
                <span>cases reached</span>
                <span className="num text-white/80">{formatNumber(Math.round(model.reach * (scenario.coverage / 100)))}</span>
              </p>
              <p className="flex justify-between">
                <span>per case</span>
                <span className="num text-white/80">{compact(model.perCase)}</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-ink/10 pt-2">
        {[
          { label: "+10% coverage", value: sensitivity.coverageDelta },
          { label: "+10pp kept", value: sensitivity.keepDelta },
          { label: "+₹1,000 ticket", value: sensitivity.ticketDelta },
        ].map((row) => (
          <div key={row.label} className="rounded-lg bg-mist/60 px-2 py-1.5">
            <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">{row.label}</p>
            <p className={cn("num mt-0.5 text-[11px] font-semibold tabular-nums", row.value >= 0 ? "text-sage" : "text-coral")}>
              {row.value >= 0 ? "+" : "−"}
              {compact(Math.abs(row.value))}
            </p>
          </div>
        ))}
      </div>
    </Panel>
  );
}
