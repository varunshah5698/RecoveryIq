"use client";

import { useMemo, useState } from "react";
import { Download, MapPin, RotateCcw } from "lucide-react";
import { Chip } from "@/components/command/ui";
import { useToast } from "@/components/ui/toast";
import { FieldHero } from "@/components/field/field-hero";
import { FieldAtlas } from "@/components/field/field-atlas";
import { TerritoryPanel } from "@/components/field/field-territory";
import { ReadinessPanel, RosterPanel } from "@/components/field/field-force";
import { VisitFeedPanel, VisitRhythmPanel } from "@/components/field/field-visits";
import { DispatchDesk } from "@/components/field/dispatch-desk";
import type { FieldAgentRow, FieldBoardData } from "@/components/field/types";
import { toCsv } from "@/lib/utils";

type SortKey = "load" | "recovery" | "rating";

export function FieldBoard({ data, canAssign }: { data: FieldBoardData; canAssign: boolean }) {
  const toast = useToast();
  const [city, setCity] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("load");
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [dayFilter, setDayFilter] = useState<string | null>(null);

  const scopedAgents = useMemo(
    () => (city ? data.agents.filter((agent) => agent.cities.includes(city)) : data.agents),
    [data.agents, city]
  );

  const filteredAgents = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = needle
      ? scopedAgents.filter((agent) =>
          `${agent.name} ${agent.branch} ${agent.cities.join(" ")} ${agent.employeeCode}`.toLowerCase().includes(needle)
        )
      : scopedAgents;

    return [...list].sort((a, b) => {
      if (sort === "recovery") return b.recovery30 - a.recovery30;
      if (sort === "rating") return b.rating - a.rating;
      return b.openCases / Math.max(1, b.capacity) - a.openCases / Math.max(1, a.capacity);
    });
  }, [scopedAgents, query, sort]);

  const scopedVisits = useMemo(
    () => (city ? data.visits.filter((visit) => visit.city === city) : data.visits),
    [data.visits, city]
  );

  const scopedDispatch = useMemo(
    () => (city ? data.dispatchCases.filter((record) => record.city === city) : data.dispatchCases),
    [data.dispatchCases, city]
  );

  const scopedCases = city ? data.cities.find((row) => row.city === city)?.cases ?? 0 : data.kpis.openCases;

  function selectCity(next: string) {
    setCity((previous) => (previous === next ? null : next));
    setDayFilter(null);
  }

  function selectAgent(id: string) {
    setSelectedAgentId((previous) => (previous === id ? null : id));
    setQuery("");
    const agent = data.agents.find((entry) => entry.id === id);
    if (city && agent && !agent.cities.includes(city)) setCity(null);
  }

  function reset() {
    setCity(null);
    setQuery("");
    setSelectedAgentId(null);
    setDayFilter(null);
    setSort("load");
  }

  function exportCsv() {
    const rows = filteredAgents.map((agent: FieldAgentRow) => ({
      agent: agent.name,
      employee_code: agent.employeeCode,
      branch: agent.branch,
      territories: agent.cities.join(" | "),
      capacity: agent.capacity,
      open_cases: agent.openCases,
      utilisation_pct: Math.round((agent.openCases / Math.max(1, agent.capacity)) * 100),
      outstanding: Math.round(agent.outstanding),
      recovery_30d: Math.round(agent.recovery30),
      rating: agent.rating,
      visits_45d: agent.visits45,
    }));
    const csv = toCsv(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `recoveriq-field-force${city ? `-${city.toLowerCase()}` : ""}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Field force exported", `${rows.length} agents${city ? ` in ${city}` : ""}`);
  }

  const hasFilters = Boolean(city || query || selectedAgentId || dayFilter);

  return (
    <div>
      <FieldHero
        data={data}
        selectedAgentId={selectedAgentId}
        onSelectAgent={selectAgent}
        onSelectCity={selectCity}
      />

      <div className="sticky top-[60px] z-20 mt-3 rounded-2xl border border-ink/12 bg-white/90 px-2.5 py-2 shadow-[0_10px_30px_-24px_rgba(25,26,35,0.65)] backdrop-blur-md">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="hidden shrink-0 items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted sm:inline-flex">
              <MapPin className="h-2.5 w-2.5" /> territory
            </span>
            <div className="scrollbar-none -mx-1 flex flex-1 items-center gap-1 overflow-x-auto px-1 py-0.5">
              <Chip
                active={city === null}
                onClick={() => {
                  setCity(null);
                  setDayFilter(null);
                }}
                count={data.kpis.openCases}
              >
                All
              </Chip>
              {data.cities.map((row) => (
                <Chip key={row.city} active={city === row.city} onClick={() => selectCity(row.city)} count={row.cases}>
                  {row.city}
                </Chip>
              ))}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="hidden font-mono text-[8px] uppercase tracking-[0.06em] text-muted md:inline">
              {scopedCases} cases · {scopedAgents.length} agents
            </span>
            {hasFilters ? (
              <button
                type="button"
                onClick={reset}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-ink/15 bg-white px-2.5 font-mono text-[8.5px] uppercase tracking-[0.05em] text-muted transition-colors hover:border-ink/40 hover:text-ink"
              >
                <RotateCcw className="h-2.5 w-2.5" /> reset
              </button>
            ) : null}
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-ink bg-lime px-3 text-[10px] font-medium transition-transform hover:-translate-y-0.5"
            >
              <Download className="h-3 w-3" /> Export
            </button>
          </div>
        </div>
      </div>

      <FieldAtlas data={data} city={city} onSelectCity={selectCity} className="mt-3" />

      <div className="mt-3 grid gap-3 xl:grid-cols-12">
        <TerritoryPanel
          data={data}
          city={city}
          onSelectCity={selectCity}
          className="xl:col-span-8"
        />
        <ReadinessPanel
          data={data}
          selectedAgentId={selectedAgentId}
          onSelectAgent={selectAgent}
          className="xl:col-span-4"
        />
        <RosterPanel
          agents={filteredAgents}
          query={query}
          onQuery={setQuery}
          sort={sort}
          onSort={setSort}
          city={city}
          selectedAgentId={selectedAgentId}
          onSelectAgent={selectAgent}
          total={data.agents.length}
          className="xl:col-span-7"
        />
        <VisitRhythmPanel
          data={data}
          visits={scopedVisits}
          dayFilter={dayFilter}
          onDayFilter={setDayFilter}
          className="xl:col-span-5"
        />
        <DispatchDesk
          cases={scopedDispatch}
          city={city}
          canAssign={canAssign}
          className="xl:col-span-7"
        />
        <VisitFeedPanel
          visits={scopedVisits}
          dayFilter={dayFilter}
          onDayFilter={setDayFilter}
          className="xl:col-span-5"
        />
      </div>
    </div>
  );
}
