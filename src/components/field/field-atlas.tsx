"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Map as MapLibreMap, Marker as MapLibreMarker, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { ArrowUpRight, Crosshair, Globe2, Layers3, MapPin, Maximize2, Orbit, Users } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Chip, Panel, Segmented } from "@/components/command/ui";
import type { FieldBoardData } from "@/components/field/types";
import { FIELD_CITY_GEO, INDIA_BOUNDS, syntheticBorrowerPoint } from "@/lib/field-geo";
import { cn, formatINR, initials } from "@/lib/utils";

type View = "3d" | "globe" | "top";

const TERRAIN_URL = "/api/terrain/{z}/{x}/{y}";

// Inline, keyless style: OSM raster basemap draped over real DEM terrain.
const BASEMAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    basemap: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© OpenStreetMap contributors",
    },
    "field-terrain": {
      type: "raster-dem",
      tiles: [TERRAIN_URL],
      encoding: "terrarium",
      tileSize: 256,
      maxzoom: 14,
      attribution: "Terrain: Mapzen / AWS",
    },
  },
  layers: [{ id: "basemap", type: "raster", source: "basemap" }],
};

const RISK_COLOR: Record<string, string> = {
  CRITICAL: "#191A23",
  HIGH: "#D9644A",
  MEDIUM: "#E3B341",
  LOW: "#4F8A63",
};

const RISK_LABEL: Record<string, string> = {
  CRITICAL: "Critical",
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

export function FieldAtlas({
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
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const maplibreRef = useRef<typeof import("maplibre-gl") | null>(null);
  const markersRef = useRef<MapLibreMarker[]>([]);
  const viewRef = useRef<View>("3d");

  const [view, setView] = useState<View>("3d");
  const [status, setStatus] = useState<"loading" | "ready" | "slow">("loading");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showBorrowers, setShowBorrowers] = useState(true);
  const [showAgents, setShowAgents] = useState(true);

  const borrowers = useMemo(
    () => (city ? data.borrowers.filter((record) => record.city === city) : data.borrowers),
    [data.borrowers, city]
  );
  const selected = data.borrowers.find((record) => record.caseId === selectedId) ?? null;
  const highRisk = borrowers.filter((record) => record.riskCategory === "HIGH" || record.riskCategory === "CRITICAL").length;

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  /* ------------------------------------------------------------- map init */
  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | null = null;
    let slowTimer: ReturnType<typeof setTimeout> | null = null;

    (async () => {
      const maplibre = await import("maplibre-gl");
      if (disposed || !containerRef.current) return;
      maplibreRef.current = maplibre;
      // Next's dev bundler resolves MapLibre's inline worker to an HTML URL, so
      // point it at the self-contained worker shipped in /public instead.
      maplibre.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

      const map = new maplibre.Map({
        container: containerRef.current,
        style: BASEMAP_STYLE,
        center: [78.9, 22.4],
        zoom: 4.05,
        pitch: 55,
        bearing: -16,
        maxPitch: 80,
        minZoom: 1.4,
        maxZoom: 16,
        attributionControl: false,
      });
      mapRef.current = map;
      map.addControl(new maplibre.NavigationControl({ visualizePitch: true }), "top-right");
      map.addControl(new maplibre.AttributionControl({ compact: true }), "bottom-right");
      map.addControl(new maplibre.ScaleControl({ maxWidth: 90, unit: "metric" }), "bottom-left");

      map.on("click", () => setSelectedId(null));

      map.on("load", () => {
        if (disposed) return;
        if (slowTimer) clearTimeout(slowTimer);
        try {
          map.setTerrain({ source: "field-terrain", exaggeration: 1.5 });
          map.setSky({
            "sky-color": "#DDE9D8",
            "horizon-color": "#F5F8F0",
            "fog-color": "#E8EDE3",
            "sky-horizon-blend": 0.6,
            "atmosphere-blend": 0.8,
          });
        } catch (error) {
          console.error("Field atlas terrain setup failed:", error);
        }
        setStatus("ready");
        map.triggerRepaint();
      });

      slowTimer = setTimeout(() => {
        if (!disposed && !map.loaded()) setStatus("slow");
      }, 12000);

      if (containerRef.current) {
        observer = new ResizeObserver(() => map.resize());
        observer.observe(containerRef.current);
      }
    })();

    return () => {
      disposed = true;
      if (slowTimer) clearTimeout(slowTimer);
      observer?.disconnect();
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      mapRef.current?.remove();
      mapRef.current = null;
      maplibreRef.current = null;
    };
  }, []);

  /* --------------------------------------------------------------- views */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || status !== "ready") return;
    if (view === "globe") {
      map.setTerrain(null);
      map.setProjection({ type: "globe" });
      map.easeTo({ pitch: 16, bearing: 0, duration: 900 });
    } else if (view === "3d") {
      map.setProjection({ type: "mercator" });
      map.setTerrain({ source: "field-terrain", exaggeration: 1.5 });
      map.easeTo({ pitch: 55, bearing: -16, duration: 900 });
    } else {
      map.setProjection({ type: "mercator" });
      map.setTerrain(null);
      map.easeTo({ pitch: 0, bearing: 0, duration: 700 });
    }
  }, [view, status]);

  /* ------------------------------------------------------------ geometry */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || status !== "ready") return;
    const geo = city ? FIELD_CITY_GEO[city] : null;
    const isGlobe = viewRef.current === "globe";
    if (geo) {
      map.flyTo({
        center: [geo.lng, geo.lat],
        zoom: isGlobe ? 5.1 : 8.1,
        pitch: isGlobe ? 16 : viewRef.current === "3d" ? 55 : 0,
        duration: 1400,
      });
    } else {
      map.fitBounds(INDIA_BOUNDS, { padding: 26, pitch: isGlobe ? 10 : viewRef.current === "3d" ? 50 : 0, duration: 1100 });
    }
    setSelectedId(null);
  }, [city, status]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || status !== "ready" || !selectedId) return;
    const record = data.borrowers.find((entry) => entry.caseId === selectedId);
    if (!record) return;
    map.flyTo({
      center: [record.lng, record.lat],
      zoom: Math.max(6.4, map.getZoom()),
      pitch: viewRef.current === "globe" ? 18 : viewRef.current === "3d" ? 58 : 0,
      duration: 900,
    });
  }, [selectedId, status, data.borrowers]);

  /* -------------------------------------------------------------- markers */
  useEffect(() => {
    const map = mapRef.current;
    const maplibre = maplibreRef.current;
    if (!map || !maplibre || status !== "ready") return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    if (showBorrowers) {
      for (const record of borrowers) {
        const element = document.createElement("button");
        element.type = "button";
        element.setAttribute("aria-label", `${record.borrower}, ${record.city}, ${RISK_LABEL[record.riskCategory] ?? record.riskCategory} risk`);
        element.className =
          "block rounded-full border-2 border-white shadow-[0_1px_4px_rgba(15,17,24,0.5)] transition-transform duration-150 hover:scale-150 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime";
        const size = record.riskCategory === "CRITICAL" ? 14 : record.riskCategory === "HIGH" ? 12 : 9;
        element.style.width = `${size}px`;
        element.style.height = `${size}px`;
        element.style.background = RISK_COLOR[record.riskCategory] ?? RISK_COLOR.MEDIUM;
        if (record.caseId === selectedId) {
          element.style.boxShadow = "0 0 0 3px #B9FF66, 0 0 0 5px rgba(25,26,35,0.55)";
          element.style.zIndex = "8";
        }
        element.title = `${record.borrower} · ${record.city} · ${formatINR(record.outstanding, { compact: true })}`;
        element.addEventListener("click", (event) => {
          event.stopPropagation();
          setSelectedId(record.caseId);
        });
        const marker = new maplibre.Marker({ element, anchor: "center" }).setLngLat([record.lng, record.lat]).addTo(map);
        markersRef.current.push(marker);
      }
    }

    if (showAgents) {
      for (const agent of data.agents) {
        const spread = syntheticBorrowerPoint(agent.city, agent.pincodes[0] ?? "000000", `agent-${agent.id}`);
        const element = document.createElement("div");
        element.className =
          "grid h-[19px] w-[19px] place-items-center rounded-full border border-ink/70 bg-lime font-mono text-[7px] font-bold text-ink shadow-[0_1px_3px_rgba(15,17,24,0.35)]";
        element.textContent = initials(agent.name);
        element.title = `${agent.name} · ${agent.openCases}/${agent.capacity} cases · ${agent.visits45} visits`;
        element.style.opacity = agent.status === "ACTIVE" ? "1" : "0.45";
        const marker = new maplibre.Marker({ element, anchor: "center" }).setLngLat([spread.lng, spread.lat]).addTo(map);
        markersRef.current.push(marker);
      }
    }

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
    };
  }, [status, borrowers, data.agents, showBorrowers, showAgents, selectedId]);

  function resetView() {
    setSelectedId(null);
    if (city) onSelectCity(city);
    const map = mapRef.current;
    if (map) {
      map.fitBounds(INDIA_BOUNDS, { padding: 26, pitch: view === "3d" ? 50 : 0, duration: 1000 });
    }
  }

  return (
    <Panel
      id="atlas"
      eyebrow="Geospatial · live"
      title="Open field borrowers by location"
      description="A real, rotatable basemap with 3D terrain and every open field borrower plotted. Drag to orbit, scroll to zoom, right-drag to tilt."
      className={className}
      action={
        <div className="flex items-center gap-1.5">
          <Segmented
            label="Map view"
            value={view}
            onChange={setView}
            options={[
              { value: "3d", label: "3D", icon: Orbit },
              { value: "globe", label: "Globe", icon: Globe2 },
              { value: "top", label: "Top", icon: MapPin },
            ]}
          />
          <button
            type="button"
            onClick={resetView}
            className="rounded-full border border-ink/15 p-1.5 text-muted transition-colors hover:border-ink/40 hover:text-ink"
            aria-label="Reset map view"
            title="Reset to India"
          >
            <Crosshair className="h-3 w-3" />
          </button>
        </div>
      }
      footnote="Borrower points are approximate, derived from city and PIN, never a doorstep. Basemap © OpenStreetMap contributors · terrain: Mapzen / AWS. Open data, no API key."
    >
      <div className="grid flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_248px]">
        <div className="relative h-[430px] overflow-hidden rounded-2xl border border-ink/12 bg-[#E8EDE3] lg:h-[500px]">
          <div ref={containerRef} className="h-full w-full" />

          {status !== "ready" ? (
            <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-[radial-gradient(circle_at_50%_35%,#F4F8EE,#E4E9DF)]">
              <div className="rounded-2xl border border-ink/12 bg-white/90 px-5 py-4 text-center shadow-sm backdrop-blur">
                <span className="mx-auto mb-2 block h-5 w-5 animate-spin rounded-full border-2 border-ink/15 border-t-ink" />
                <p className="text-[11px] font-medium">{status === "slow" ? "Basemap is taking a while…" : "Loading 3D terrain…"}</p>
                <p className="mt-0.5 max-w-[230px] font-mono text-[8.5px] leading-snug text-muted">
                  {status === "slow"
                    ? "Check the network connection. Markers still work without tiles."
                    : "OpenStreetMap basemap + AWS terrain elevation."}
                </p>
              </div>
            </div>
          ) : null}

          <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-ink/10 bg-white/90 px-2 py-1 font-mono text-[8px] uppercase tracking-[0.06em] text-ink shadow-sm backdrop-blur">
              <Layers3 className="h-2.5 w-2.5" /> {view === "3d" ? "3D terrain" : view === "globe" ? "Globe" : "Top down"}
            </span>
            <span className="rounded-full border border-ink/10 bg-white/90 px-2 py-1 font-mono text-[8px] uppercase tracking-[0.06em] text-muted shadow-sm backdrop-blur">
              {borrowers.length} borrowers · {data.agents.length} agents
            </span>
          </div>

          <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 hidden flex-wrap items-center gap-2 rounded-full border border-ink/10 bg-white/90 px-2.5 py-1 font-mono text-[7.5px] uppercase tracking-[0.05em] text-muted shadow-sm backdrop-blur sm:flex">
            <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: RISK_COLOR.CRITICAL }} /> critical</span>
            <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: RISK_COLOR.HIGH }} /> high</span>
            <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: RISK_COLOR.MEDIUM }} /> medium</span>
            <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: RISK_COLOR.LOW }} /> low</span>
            <span className="h-2.5 w-px bg-ink/15" />
            <span className="inline-flex items-center gap-1"><span className="grid h-3 w-3 place-items-center rounded-full bg-lime text-[5px] font-bold text-ink">A</span> agent</span>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <div className="relative overflow-hidden rounded-2xl border border-ink bg-ink p-3 text-white">
            <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-lime/15 blur-2xl" aria-hidden />
            {selected ? (
              <div className="relative">
                <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-white/40">Borrower focus</p>
                <div className="mt-1.5 flex items-start gap-2">
                  <Avatar name={selected.borrower} size={36} ring />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-semibold leading-tight">{selected.borrower}</p>
                    <p className="truncate font-mono text-[8.5px] text-white/45">
                      {selected.caseCode} · {selected.city} {selected.pincode}
                    </p>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[7.5px] font-semibold uppercase"
                    style={{
                      background: `${RISK_COLOR[selected.riskCategory] ?? RISK_COLOR.MEDIUM}30`,
                      color: selected.riskCategory === "CRITICAL" ? "#B9FF66" : RISK_COLOR[selected.riskCategory] ?? RISK_COLOR.MEDIUM,
                    }}
                  >
                    {RISK_LABEL[selected.riskCategory] ?? selected.riskCategory}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  <div className="rounded-lg bg-white/[0.06] px-2 py-1.5">
                    <p className="font-mono text-[7px] uppercase tracking-[0.05em] text-white/35">Outstanding</p>
                    <p className="num mt-0.5 text-[13px] font-medium">{formatINR(selected.outstanding, { compact: true })}</p>
                  </div>
                  <div className="rounded-lg bg-white/[0.06] px-2 py-1.5">
                    <p className="font-mono text-[7px] uppercase tracking-[0.05em] text-white/35">Overdue</p>
                    <p className="num mt-0.5 text-[13px] font-medium text-[#F1A48F]">{formatINR(selected.overdue, { compact: true })}</p>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[8px] text-white/50">
                  <span>{selected.dpd} DPD · score {Math.round(selected.riskScore)}</span>
                  <span className="truncate">{selected.agentName ?? "No owner"}</span>
                </div>

                <Link
                  href={`/portfolio/${selected.caseId}`}
                  className="mt-2.5 inline-flex h-7 w-full items-center justify-center gap-1 rounded-full bg-lime text-[10px] font-medium text-ink transition-transform hover:-translate-y-0.5"
                >
                  Open case file <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            ) : (
              <div className="relative">
                <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-white/40">Borrower focus</p>
                <p className="mt-1 text-[11px] leading-snug text-white/75">
                  Tap any dot to see the borrower, exposure and owner.
                </p>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <div className="rounded-lg bg-white/[0.06] px-2 py-1.5">
                    <p className="font-mono text-[7px] uppercase tracking-[0.05em] text-white/35">In view</p>
                    <p className="num mt-0.5 text-[15px] font-medium">{borrowers.length}</p>
                  </div>
                  <div className="rounded-lg bg-white/[0.06] px-2 py-1.5">
                    <p className="font-mono text-[7px] uppercase tracking-[0.05em] text-white/35">High risk</p>
                    <p className="num mt-0.5 text-[15px] font-medium text-[#F1A48F]">{highRisk}</p>
                  </div>
                </div>
                <p className="mt-2 flex items-center gap-1 font-mono text-[7.5px] leading-snug text-white/30">
                  <Maximize2 className="h-2.5 w-2.5" /> Dot size grows with risk band.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <Chip active={showBorrowers} onClick={() => setShowBorrowers((value) => !value)} count={borrowers.length} tone="coral">
              Borrowers
            </Chip>
            <Chip active={showAgents} onClick={() => setShowAgents((value) => !value)} count={data.agents.length} tone="sage">
              Agents
            </Chip>
          </div>

          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto pr-1">
            <p className="mb-1 flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
              <span className="inline-flex items-center gap-1"><Users className="h-2.5 w-2.5" /> Fly to territory</span>
              {city ? <span className="text-ink">{city}</span> : null}
            </p>
            <div className="space-y-0.5">
              {data.cities.map((row) => {
                const active = city === row.city;
                return (
                  <button
                    key={row.city}
                    type="button"
                    onClick={() => onSelectCity(row.city)}
                    aria-pressed={active}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left transition-colors",
                      active ? "bg-lime text-ink" : "hover:bg-mist"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", active ? "bg-ink" : "bg-ink/30")} />
                      <span className="truncate text-[10px] font-medium">{row.city}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 font-mono text-[8px] text-muted">
                      <span className="num">{row.cases}</span>
                      <span className={cn("h-1 w-1 rounded-full", row.gap > 0 ? "bg-coral" : "bg-sage")} title={`${row.gap} uncovered PINs`} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="font-mono text-[7.5px] leading-snug text-muted">
            <MapPin className="mr-1 inline h-2.5 w-2.5" />
            Coordinates are synthetic city + PIN offsets. Map drag, zoom and rotate are enabled.
          </p>
        </div>
      </div>
    </Panel>
  );
}
