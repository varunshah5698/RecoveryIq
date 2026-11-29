"use client";

import { useMemo, useState } from "react";
import mapData from "@/data/india-map.json";
import { cn } from "@/lib/utils";

export interface MapMarker {
  name: string;
  value: number;
  label: string;
  tone?: "ink" | "lime" | "coral" | "sage" | "amber";
}

const toneColors = {
  ink: "#191A23",
  lime: "#B9FF66",
  coral: "#D9644A",
  sage: "#4F8A63",
  amber: "#E3B341",
};

const cityIndex = new Map(mapData.cities.map((c) => [c.name, c]));

export function IndiaMap({
  markers = [],
  stateValues,
  onSelect,
  selected,
  height = 430,
  colorLow = "#F3F3F3",
  colorHigh = "#D9644A",
  ariaLabel = "Map of India",
  showLabels = true,
}: {
  markers?: MapMarker[];
  stateValues?: Record<string, number>;
  onSelect?: (name: string, kind: "state" | "city") => void;
  selected?: string | null;
  height?: number;
  colorLow?: string;
  colorHigh?: string;
  ariaLabel?: string;
  showLabels?: boolean;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const max = useMemo(() => Math.max(1, ...markers.map((m) => m.value)), [markers]);
  const maxState = useMemo(() => Math.max(1, ...Object.values(stateValues ?? {})), [stateValues]);

  const stateFill = (name: string) => {
    if (selected === name) return "#B9FF66";
    const value = stateValues?.[name];
    if (value == null) return "#F7F7F7";
    const t = Math.min(1, Math.max(0.08, value / maxState));
    return mix(colorLow, colorHigh, t);
  };

  const hoveredMarker = markers.find((m) => m.name === hovered);

  return (
    <div className="relative" style={{ height }}>
      <svg
        viewBox={`0 0 ${mapData.width} ${mapData.height}`}
        className="h-full w-full"
        role="img"
        aria-label={ariaLabel}
      >
        <g>
          {mapData.states.map((state) => (
            <path
              key={state.id}
              d={state.d}
              fill={stateFill(state.name)}
              stroke="#FFFFFF"
              strokeWidth={1.2}
              className={cn(
                "transition-colors duration-200",
                onSelect && "cursor-pointer hover:opacity-80"
              )}
              onClick={() => onSelect?.(state.name, "state")}
            >
              <title>{state.name}</title>
            </path>
          ))}
        </g>

        {markers.map((marker) => {
          const city = cityIndex.get(marker.name);
          if (!city) return null;
          const radius = 4 + Math.sqrt(marker.value / max) * 9;
          const color = toneColors[marker.tone ?? "ink"];
          const isSelected = selected === marker.name;
          return (
            <g
              key={marker.name}
              className="cursor-pointer"
              onClick={() => onSelect?.(marker.name, "city")}
              onMouseEnter={() => setHovered(marker.name)}
              onMouseLeave={() => setHovered(null)}
            >
              <circle cx={city.x} cy={city.y} r={radius + 4} fill={color} opacity={0.16} />
              {isSelected ? (
                <circle
                  cx={city.x}
                  cy={city.y}
                  r={radius + 8}
                  fill="none"
                  stroke={color}
                  strokeWidth={1.6}
                  strokeDasharray="2 3"
                  className="animate-pulse-soft"
                />
              ) : null}
              <circle cx={city.x} cy={city.y} r={radius} fill={color} stroke="#fff" strokeWidth={1.4} />
              {showLabels && marker.value / max > 0.45 ? (
                <text
                  x={city.x + radius + 4}
                  y={city.y + 3}
                  fontSize={9.5}
                  fontWeight={600}
                  fill="#191A23"
                  stroke="#ffffff"
                  strokeWidth={2.5}
                  paintOrder="stroke"
                >
                  {marker.name}
                </text>
              ) : null}
              <title>{`${marker.name}: ${marker.label}`}</title>
            </g>
          );
        })}
      </svg>

      {hoveredMarker ? (
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-ink/20 bg-white/95 px-3 py-2 shadow-md backdrop-blur">
          <p className="text-[11px] font-semibold">{hoveredMarker.name}</p>
          <p className="text-[11px] text-muted">{hoveredMarker.label}</p>
        </div>
      ) : null}
    </div>
  );
}

function mix(from: string, to: string, t: number) {
  const parse = (hex: string) => {
    const value = hex.replace("#", "");
    return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16));
  };
  const a = parse(from);
  const b = parse(to);
  const out = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${out.join(",")})`;
}
