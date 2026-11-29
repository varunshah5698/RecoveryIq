"use client";

import { useMemo, useState } from "react";
import { MapPin, Pin, ShieldAlert, Users } from "lucide-react";
import { IndiaMap, type MapMarker } from "@/components/map/india-map";
import { Panel, Segmented } from "@/components/command/ui";
import type { FieldBoardData, FieldCityRow } from "@/components/field/types";
import { cn, formatINR, formatNumber, formatPercent } from "@/lib/utils";

type Metric = "cases" | "outstanding" | "high";

const metricValue = (row: FieldCityRow, metric: Metric) =>
  metric === "cases" ? row.cases : metric === "outstanding" ? row.outstanding / 100_000 : row.high;

const metricFormat = (value: number, metric: Metric) =>
  metric === "outstanding" ? `₹${value.toFixed(1)} L` : formatNumber(Math.round(value));

export function TerritoryPanel({
  data,
  city,
  onSelectCity,
  className,
}: {
  data: FieldBoardData;
  city: string | null;
  onSelectCity: (city: string) => void;
  className?: string;
}) {
  const [metric, setMetric] = useState<Metric>("cases");
  const cities = data.cities;
  const maxCases = Math.max(1, ...cities.map((row) => row.cases));

  const markers: MapMarker[] = useMemo(
    () =>
      cities
        .slice()
        .sort((a, b) => metricValue(b, metric) - metricValue(a, metric))
        .map((row) => ({
          name: row.city,
          value: Math.max(0.5, metricValue(row, metric)),
          label: `${metricFormat(metricValue(row, metric), metric)} · ${row.cases} cases · ${row.agents} agents`,
          tone: city === row.city ? "lime" : row.high > 0 ? "coral" : "ink",
        })),
    [cities, metric, city]
  );

  const stateValues = useMemo(() => {
    const values: Record<string, number> = {};
    for (const row of cities) {
      values[row.state] = (values[row.state] ?? 0) + metricValue(row, metric);
    }
    return values;
  }, [cities, metric]);

  const focus = cities.find((row) => row.city === city) ?? cities[0] ?? null;
  const focusShare = focus ? focus.cases / Math.max(1, data.kpis.openCases) : 0;

  return (
    <Panel
      id="territory"
      eyebrow="Live territory"
      title="Where the field force is standing."
      description="Open field cases by borrower city. Shade follows the selected metric; marker colour flags high-risk presence."
      className={className}
      action={
        <Segmented
          label="Map metric"
          value={metric}
          onChange={setMetric}
          options={[
            { value: "cases", label: "Cases" },
            { value: "outstanding", label: "₹" },
            { value: "high", label: "High" },
          ]}
        />
      }
      footnote={`${data.kpis.cities} cities · ${data.kpis.casePins} borrower PINs in play · ${data.kpis.gapPins} PINs without a resident agent`}
    >
      <div className="grid flex-1 gap-3 lg:grid-cols-[minmax(0,1.32fr)_minmax(240px,0.68fr)]">
        <div className="relative overflow-hidden rounded-2xl border border-ink/10 bg-[radial-gradient(circle_at_62%_36%,#F4F8EE,transparent_72%)] p-1">
          <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-full bg-white/85 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.08em] text-muted backdrop-blur">
            {cities.length} cities · metric {metric === "outstanding" ? "₹ outstanding" : metric}
          </div>
          <IndiaMap
            markers={markers}
            stateValues={stateValues}
            selected={city}
            onSelect={(name) => {
              if (cities.some((row) => row.city === name)) onSelectCity(name);
            }}
            height={392}
            colorLow="#F6F7F3"
            colorHigh="#CDEFA6"
            ariaLabel="Field cases across Indian cities"
            showLabels={false}
          />
          <div className="pointer-events-none absolute bottom-2 left-3 flex flex-wrap items-center gap-3 text-[8.5px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-ink" /> field cases
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-coral" /> high-risk presence
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-lime-deep" /> selected
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          {focus ? (
            <div className="relative overflow-hidden rounded-2xl border border-ink bg-ink p-3.5 text-white">
              <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-lime/15 blur-2xl" aria-hidden />
              <div className="relative">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-white/40">Territory focus</p>
                    <h4 className="mt-0.5 truncate text-[17px] font-semibold leading-tight">{focus.city}</h4>
                    <p className="truncate font-mono text-[8.5px] text-white/40">{focus.state}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-lime px-2 py-0.5 font-mono text-[9px] font-semibold text-ink">
                    {focus.cases} cases
                  </span>
                </div>

                <p className="num mt-2 text-[24px] font-medium leading-none tracking-tight">
                  {formatINR(focus.outstanding, { compact: true })}
                </p>
                <p className="mt-0.5 font-mono text-[8.5px] text-white/35">
                  outstanding · {formatPercent(focusShare * 100, 0)} of field book
                </p>

                <div className="mt-2.5 grid grid-cols-3 gap-1.5 font-mono">
                  <div className="rounded-lg bg-white/[0.06] px-2 py-1.5">
                    <p className="text-[7.5px] uppercase tracking-[0.06em] text-white/35">Agents</p>
                    <p className="num mt-0.5 text-[12px] font-semibold">{focus.agents}</p>
                  </div>
                  <div className="rounded-lg bg-white/[0.06] px-2 py-1.5">
                    <p className="text-[7.5px] uppercase tracking-[0.06em] text-white/35">High risk</p>
                    <p className="num mt-0.5 text-[12px] font-semibold text-[#F1A48F]">{focus.high}</p>
                  </div>
                  <div className="rounded-lg bg-white/[0.06] px-2 py-1.5">
                    <p className="text-[7.5px] uppercase tracking-[0.06em] text-white/35">PIN gap</p>
                    <p className={cn("num mt-0.5 text-[12px] font-semibold", focus.gap > 0 ? "text-amber" : "text-lime")}>
                      {focus.gap}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex h-1.5 overflow-hidden rounded-full bg-white/10">
                  <span className="h-full bg-coral" style={{ width: `${(focus.high / Math.max(1, focus.cases)) * 100}%` }} />
                  <span className="h-full bg-amber/70" style={{ width: `${(focus.unassigned / Math.max(1, focus.cases)) * 100}%` }} />
                  <span className="h-full bg-lime" style={{ width: `${((focus.cases - focus.high - focus.unassigned) / Math.max(1, focus.cases)) * 100}%` }} />
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-[7.5px] text-white/30">
                  <span>high {focus.high}</span>
                  <span>unassigned {focus.unassigned}</span>
                  <span>avg DPD {Math.round(focus.avgDpd)}</span>
                </div>
              </div>
            </div>
          ) : null}

          <div className="scrollbar-thin -mr-1 max-h-[248px] flex-1 overflow-y-auto pr-1">
            <div className="space-y-0.5">
              {cities.map((row) => {
                const active = city === row.city;
                return (
                  <button
                    key={row.city}
                    type="button"
                    onClick={() => onSelectCity(row.city)}
                    aria-pressed={active}
                    className={cn(
                      "group block w-full rounded-lg px-2 py-1.5 text-left transition-colors",
                      active ? "bg-lime/45" : "hover:bg-mist"
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5 truncate text-[10.5px] font-medium">
                        <MapPin className="h-2.5 w-2.5 shrink-0 text-muted" />
                        <span className="truncate">{row.city}</span>
                        {row.gap > 0 ? (
                          <span className="shrink-0 rounded-full bg-[#FBEAE4] px-1 font-mono text-[7.5px] font-semibold text-coral">
                            −{row.gap}
                          </span>
                        ) : null}
                      </span>
                      <span className="num shrink-0 font-mono text-[9.5px] tabular-nums">{row.cases}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="h-1 flex-1 overflow-hidden rounded-full bg-ink/[0.07]">
                        <span
                          className={cn("block h-full rounded-full transition-[width] duration-500", active ? "bg-ink" : "bg-ink/45")}
                          style={{ width: `${(row.cases / maxCases) * 100}%` }}
                        />
                      </span>
                      <span className="font-mono text-[7.5px] text-muted">
                        {row.agents} ag · {formatINR(row.outstanding, { compact: true })}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 border-t border-ink/10 pt-2 font-mono text-[8px] text-muted">
            <span className="inline-flex items-center gap-1"><Users className="h-2.5 w-2.5" /> {data.kpis.activeAgents} active</span>
            <span className="inline-flex items-center gap-1"><ShieldAlert className="h-2.5 w-2.5" /> {data.kpis.highRisk} high</span>
            <span className="inline-flex items-center gap-1"><Pin className="h-2.5 w-2.5" /> {data.kpis.gapPins} gaps</span>
          </div>
        </div>
      </div>
    </Panel>
  );
}
