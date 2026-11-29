"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  MapPin,
  Quote,
  ScanEye,
  ShieldAlert,
  Sparkles,
  Users,
  Waves,
} from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Pill, SentimentBadge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { IndiaMap, type MapMarker } from "@/components/map/india-map";
import { NoteCapture } from "@/components/sentiment/note-capture";
import { SentimentTable, type SentimentRow } from "@/components/sentiment/sentiment-table";
import { SENTIMENT_LABELS, type SentimentLabel } from "@/lib/constants";
import { CHART_COLORS } from "@/lib/chart-colors";
import { cn, formatNumber, formatPercent } from "@/lib/utils";

export interface SentimentPoint {
  id: string;
  caseId: string | null;
  caseCode: string | null;
  borrower: string;
  city: string;
  state: string;
  label: SentimentLabel;
  confidence: number;
  reasons: string[];
  source: string;
  language: string;
  statement: string | null;
  observedAt: string;
  weekKey: string;
}

export interface SentimentWeek {
  key: string;
  label: string;
  short: string;
}

interface PlaceStat {
  name: string;
  state?: string;
  total: number;
  positive: number;
  neutral: number;
  negative: number;
  unknown: number;
  confidence: number;
  negativeShare: number;
  positiveShare: number;
  representative: boolean;
  topReasons: { reason: string; count: number }[];
}

const SENT_COLOR: Record<SentimentLabel, string> = {
  POSITIVE: CHART_COLORS.sage,
  NEUTRAL: CHART_COLORS.amber,
  NEGATIVE: CHART_COLORS.coral,
  UNKNOWN: CHART_COLORS.greyDark,
};

const SENT_ON_DARK: Record<SentimentLabel, string> = {
  POSITIVE: CHART_COLORS.sage,
  NEUTRAL: CHART_COLORS.amber,
  NEGATIVE: CHART_COLORS.coral,
  UNKNOWN: "#C9C9CE",
};

const SENT_TINT: Record<SentimentLabel, string> = {
  POSITIVE: "bg-[#EDF6EF] text-sage",
  NEUTRAL: "bg-[#FCF5E2] text-[#8A6A12]",
  NEGATIVE: "bg-[#FBEAE4] text-coral",
  UNKNOWN: "bg-mist text-muted",
};

const SOURCE_LABEL: Record<string, string> = {
  FIELD_VISIT: "Field visit",
  DIGITAL_FEEDBACK: "Digital feedback",
  VISIT: "Field visit",
  CALL: "Call",
  DIGITAL: "Digital",
  BORROWER_FEEDBACK: "Borrower feedback",
};

const LANGUAGE_LABEL: Record<string, string> = {
  "en-IN": "English",
  "hi-IN": "Hindi",
  "mr-IN": "Marathi",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
  "bn-IN": "Bengali",
  "—": "Unspecified",
};

const LANGUAGE_COLOR = [CHART_COLORS.ink, CHART_COLORS.greyDark, CHART_COLORS.grey, "#D9644A"];

const OBS_DATE = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

function observedDate(value: string) {
  return OBS_DATE.format(new Date(value));
}

function emptyCounts(): Record<SentimentLabel, number> {
  return { POSITIVE: 0, NEUTRAL: 0, NEGATIVE: 0, UNKNOWN: 0 };
}

function countLabels(rows: SentimentPoint[]) {
  const counts = emptyCounts();
  for (const row of rows) counts[row.label] += 1;
  return counts;
}

function matchesLabel(row: SentimentPoint, value: SentimentLabel | "ALL") {
  return value === "ALL" || row.label === value;
}

function matchesGeo(row: SentimentPoint, stateName: string, city: string) {
  return (stateName === "ALL" || row.state === stateName) && (city === "ALL" || row.city === city);
}

function matchesReason(row: SentimentPoint, value: string) {
  return value === "ALL" || row.reasons.includes(value);
}

function matchesWeek(row: SentimentPoint, value: string) {
  return value === "ALL" || row.weekKey === value;
}

function matchesSource(row: SentimentPoint, value: string) {
  return value === "ALL" || row.source === value;
}

function share(part: number, total: number) {
  return total ? (part / total) * 100 : 0;
}

function confidencePercent(value: number) {
  return Math.round(value * 100);
}

function reasonTone(reason: string): SentimentLabel {
  if (reason === "Willing to pay") return "POSITIVE";
  if (reason === "Requests more time") return "NEUTRAL";
  return "NEGATIVE";
}

function aggregatePlaces(rows: SentimentPoint[], by: "city" | "state"): PlaceStat[] {
  const groups = new Map<string, SentimentPoint[]>();
  for (const row of rows) {
    const key = by === "city" ? `${row.city}||${row.state}` : row.state;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  return [...groups.values()].map((list) => {
    const counts = countLabels(list);
    const reasonMap = new Map<string, number>();
    for (const row of list) {
      for (const reason of row.reasons) {
        reasonMap.set(reason, (reasonMap.get(reason) ?? 0) + 1);
      }
    }
    const total = list.length;
    return {
      name: by === "city" ? list[0].city : list[0].state,
      state: by === "city" ? list[0].state : undefined,
      total,
      positive: counts.POSITIVE,
      neutral: counts.NEUTRAL,
      negative: counts.NEGATIVE,
      unknown: counts.UNKNOWN,
      confidence: total ? list.reduce((sum, row) => sum + row.confidence, 0) / total : 0,
      negativeShare: total ? counts.NEGATIVE / total : 0,
      positiveShare: total ? counts.POSITIVE / total : 0,
      representative: total >= 25,
      topReasons: [...reasonMap.entries()]
        .map(([reason, count]) => ({ reason, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 3),
    };
  });
}

function smoothLine(points: [number, number][]) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0][0]},${points[0][1]}`;
  let path = `M ${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
    path += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return path;
}

function placeSegments(place: PlaceStat) {
  return [
    { label: "Positive", value: place.positive, color: SENT_COLOR.POSITIVE },
    { label: "Neutral", value: place.neutral, color: SENT_COLOR.NEUTRAL },
    { label: "Negative", value: place.negative, color: SENT_COLOR.NEGATIVE },
    { label: "Unknown", value: place.unknown, color: CHART_COLORS.grey },
  ].filter((segment) => segment.value > 0);
}

function SectionLabel({ index, label, note }: { index: string; label: string; note?: string }) {
  return (
    <div className="mb-2.5 mt-6 flex items-center gap-3">
      <span className="font-mono text-[9px] tabular-nums tracking-[0.1em] text-ink/30">{index}</span>
      <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">{label}</span>
      <span className="h-px flex-1 bg-ink/10" aria-hidden />
      {note ? <span className="font-mono text-[9px] tabular-nums text-muted">{note}</span> : null}
    </div>
  );
}

export function SentimentWorkbench({
  points,
  weeks,
  cases,
  notice,
}: {
  points: SentimentPoint[];
  weeks: SentimentWeek[];
  cases: { id: string; caseCode: string; borrower: string }[];
  notice: string;
}) {
  const [label, setLabel] = useState<SentimentLabel | "ALL">("ALL");
  const [stateName, setStateName] = useState("ALL");
  const [city, setCity] = useState("ALL");
  const [reason, setReason] = useState("ALL");
  const [week, setWeek] = useState("ALL");
  const [source, setSource] = useState("ALL");
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [mapMode, setMapMode] = useState<"negative" | "volume">("negative");
  const [streamMode, setStreamMode] = useState<"volume" | "share">("volume");

  const focus = useMemo(
    () =>
      points.filter(
        (row) =>
          matchesLabel(row, label) &&
          matchesGeo(row, stateName, city) &&
          matchesReason(row, reason) &&
          matchesWeek(row, week) &&
          matchesSource(row, source)
      ),
    [points, label, stateName, city, reason, week, source]
  );
  const withoutLabel = useMemo(
    () =>
      points.filter(
        (row) =>
          matchesGeo(row, stateName, city) &&
          matchesReason(row, reason) &&
          matchesWeek(row, week) &&
          matchesSource(row, source)
      ),
    [points, stateName, city, reason, week, source]
  );
  const withoutReason = useMemo(
    () =>
      points.filter(
        (row) =>
          matchesLabel(row, label) &&
          matchesGeo(row, stateName, city) &&
          matchesWeek(row, week) &&
          matchesSource(row, source)
      ),
    [points, label, stateName, city, week, source]
  );
  const geoFacet = useMemo(
    () =>
      points.filter(
        (row) => matchesReason(row, reason) && matchesWeek(row, week) && matchesSource(row, source)
      ),
    [points, reason, week, source]
  );
  const withoutWeek = useMemo(
    () =>
      points.filter(
        (row) =>
          matchesLabel(row, label) &&
          matchesGeo(row, stateName, city) &&
          matchesReason(row, reason) &&
          matchesSource(row, source)
      ),
    [points, label, stateName, city, reason, source]
  );
  const withoutSource = useMemo(
    () =>
      points.filter(
        (row) =>
          matchesLabel(row, label) &&
          matchesGeo(row, stateName, city) &&
          matchesReason(row, reason) &&
          matchesWeek(row, week)
      ),
    [points, label, stateName, city, reason, week]
  );

  const countsFull = useMemo(() => countLabels(points), [points]);
  const total = points.length;
  const net = countsFull.POSITIVE - countsFull.NEGATIVE;
  const avgConfidence = total ? points.reduce((sum, row) => sum + row.confidence, 0) / total : 0;
  const fullCityStats = useMemo(() => aggregatePlaces(points, "city"), [points]);
  const representativeCities = fullCityStats.filter((place) => place.representative).length;

  const focusCounts = useMemo(() => countLabels(focus), [focus]);
  const focusNet = focusCounts.POSITIVE - focusCounts.NEGATIVE;
  const focusConfidence = focus.length ? focus.reduce((sum, row) => sum + row.confidence, 0) / focus.length : 0;
  const focusSorted = useMemo(
    () => [...focus].sort((a, b) => b.observedAt.localeCompare(a.observedAt)),
    [focus]
  );
  const focusIds = useMemo(() => new Set(focus.map((row) => row.id)), [focus]);

  const hovered = hoverId ? points.find((row) => row.id === hoverId) ?? null : null;
  const pinned = pinnedId ? points.find((row) => row.id === pinnedId) ?? null : null;
  const activeVoice =
    hovered && focusIds.has(hovered.id)
      ? hovered
      : pinned && focusIds.has(pinned.id)
        ? pinned
        : null;
  const spotlight = activeVoice ?? focusSorted[0] ?? null;

  const hasFocus =
    label !== "ALL" || stateName !== "ALL" || city !== "ALL" || reason !== "ALL" || week !== "ALL" || source !== "ALL";

  const mixCounts = useMemo(() => countLabels(withoutLabel), [withoutLabel]);
  const mixTotal = withoutLabel.length;
  const weekData = useMemo(
    () =>
      weeks.map((entry) => {
        const rows = withoutWeek.filter((row) => row.weekKey === entry.key);
        return { ...entry, total: rows.length, counts: countLabels(rows) };
      }),
    [weeks, withoutWeek]
  );
  const weekPeak = [...weekData].sort((a, b) => b.total - a.total)[0];
  const reasonData = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of withoutReason) {
      for (const item of row.reasons) map.set(item, (map.get(item) ?? 0) + 1);
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [withoutReason]);
  const reasonMax = Math.max(1, ...reasonData.map((item) => item.count));
  const noReason = withoutReason.filter((row) => row.reasons.length === 0).length;
  const confidenceBuckets = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0];
    for (const row of focus) {
      buckets[Math.min(4, Math.max(0, Math.floor(row.confidence * 5)))] += 1;
    }
    return buckets;
  }, [focus]);
  const weekStats = weekData.filter((entry) => entry.total > 0);
  const mostNegativeWeek = [...weekStats].sort(
    (a, b) => b.counts.NEGATIVE / b.total - a.counts.NEGATIVE / a.total
  )[0];
  const mostPositiveWeek = [...weekStats].sort(
    (a, b) => b.counts.POSITIVE / b.total - a.counts.POSITIVE / a.total
  )[0];
  const unknownShare = withoutWeek.length
    ? (weekData.reduce((sum, entry) => sum + entry.counts.UNKNOWN, 0) / withoutWeek.length) * 100
    : 0;
  const cityStats = useMemo(
    () => aggregatePlaces(geoFacet, "city").sort((a, b) => b.total - a.total),
    [geoFacet]
  );
  const stateStats = useMemo(
    () => aggregatePlaces(geoFacet, "state").sort((a, b) => a.name.localeCompare(b.name)),
    [geoFacet]
  );
  const fullStateStats = useMemo(() => aggregatePlaces(points, "state").sort((a, b) => a.name.localeCompare(b.name)), [points]);
  const sourceCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of withoutSource) map.set(row.source, (map.get(row.source) ?? 0) + 1);
    return [...map.entries()]
      .map(([key, count]) => ({ key, count, label: SOURCE_LABEL[key] ?? key.replaceAll("_", " ").toLowerCase() }))
      .sort((a, b) => b.count - a.count);
  }, [withoutSource]);
  const languageCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of focus) map.set(row.language, (map.get(row.language) ?? 0) + 1);
    return [...map.entries()]
      .map(([key, count]) => ({ key, count, label: LANGUAGE_LABEL[key] ?? key }))
      .sort((a, b) => b.count - a.count);
  }, [focus]);

  const tableRows: SentimentRow[] = useMemo(
    () =>
      focus.map((row) => ({
        id: row.id,
        caseId: row.caseId,
        caseCode: row.caseCode,
        borrower: row.borrower,
        city: row.city,
        state: row.state,
        label: row.label,
        confidence: row.confidence,
        reasons: JSON.stringify(row.reasons),
        source: row.source,
        language: row.language,
        statement: row.statement,
        observedAt: row.observedAt,
      })),
    [focus]
  );

  const resetInteraction = () => {
    setHoverId(null);
    setPinnedId(null);
  };

  const toggleLabel = (next: SentimentLabel) => {
    setLabel((current) => (current === next ? "ALL" : next));
    resetInteraction();
  };

  const toggleState = (next: string) => {
    setStateName((current) => (current === next ? "ALL" : next));
    setCity("ALL");
    resetInteraction();
  };

  const chooseState = (next: string) => {
    setStateName(next);
    setCity("ALL");
    resetInteraction();
  };

  const selectCity = (next: string) => {
    if (city === next) {
      setCity("ALL");
      resetInteraction();
      return;
    }
    const place = cityStats.find((entry) => entry.name === next);
    setCity(next);
    if (place?.state) setStateName(place.state);
    resetInteraction();
  };

  const toggleReason = (next: string) => {
    setReason((current) => (current === next ? "ALL" : next));
    resetInteraction();
  };

  const toggleWeek = (next: string) => {
    setWeek((current) => (current === next ? "ALL" : next));
    resetInteraction();
  };

  const toggleSource = (next: string) => {
    setSource((current) => (current === next ? "ALL" : next));
    resetInteraction();
  };

  const clearFocus = () => {
    setLabel("ALL");
    setStateName("ALL");
    setCity("ALL");
    setReason("ALL");
    setWeek("ALL");
    setSource("ALL");
    resetInteraction();
  };

  const nextVoice = () => {
    if (!focusSorted.length) return;
    const currentIndex = spotlight ? focusSorted.findIndex((row) => row.id === spotlight.id) : -1;
    const next = focusSorted[(currentIndex + 1) % focusSorted.length];
    setPinnedId(next.id);
    setHoverId(null);
  };

  const mapSelected = city !== "ALL" ? city : stateName !== "ALL" ? stateName : null;
  const mapStateValues: Record<string, number> = {};
  for (const place of stateStats) {
    mapStateValues[place.name] = mapMode === "negative" ? place.negativeShare * 100 : place.total;
  }
  const markers: MapMarker[] = cityStats.map((place) => ({
    name: place.name,
    value: place.total,
    label: `${place.total} observations · ${formatPercent(place.negativeShare * 100, 0)} negative · ${confidencePercent(
      place.confidence
    )}% confidence`,
    tone: place.negativeShare >= 0.45 ? "coral" : place.positiveShare >= 0.4 ? "sage" : "ink",
  }));

  const geoCity = city !== "ALL" ? cityStats.find((place) => place.name === city) ?? null : null;
  const geoState = stateName !== "ALL" ? stateStats.find((place) => place.name === stateName) ?? null : null;
  const stateCities = stateName !== "ALL" ? cityStats.filter((place) => place.state === stateName) : [];
  const topCities = [...cityStats]
    .sort((a, b) => b.negativeShare - a.negativeShare || b.total - a.total)
    .slice(0, 6);

  const focusChip = (chipLabel: string, onClear: () => void, tone?: SentimentLabel) => (
    <FocusChip key={chipLabel} label={chipLabel} onClear={onClear} tone={tone} />
  );

  return (
    <div>
      {/* ------------------------------------------------------------------ hero */}
      <div className="relative overflow-hidden rounded-[26px] border border-ink bg-ink p-4 text-white sm:p-5">
        <div className="pointer-events-none absolute inset-0 field-grid-night opacity-70" aria-hidden />
        <div
          className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-coral/20 blur-[90px]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-sage/20 blur-[90px]"
          aria-hidden
        />

        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)]">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.1em] text-white/50">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-lime" />
              </span>
              Borrower voice · all observations
            </p>

            <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-1">
              <p
                className={cn(
                  "num whitespace-nowrap text-[clamp(2.5rem,4.6vw,3.6rem)] font-medium leading-none tracking-[-0.04em] tabular-nums",
                  net > 0 ? "text-lime" : net < 0 ? "text-[#FF9C87]" : "text-white"
                )}
              >
                {net > 0 ? "+" : net < 0 ? "−" : ""}
                {formatNumber(Math.abs(net))}
              </p>
              <div className="pb-1">
                <p className="text-[11px] font-medium text-white/80">net statements</p>
                <p className="font-mono text-[9px] text-white/40">
                  {formatNumber(countsFull.POSITIVE)} positive − {formatNumber(countsFull.NEGATIVE)} negative
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {SENTIMENT_LABELS.map((entry) => {
                const count = countsFull[entry];
                if (!count) return null;
                const active = label === entry;
                return (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => toggleLabel(entry)}
                    aria-pressed={active}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] transition-colors",
                      active ? "bg-white text-ink" : "bg-white/10 text-white/80 hover:bg-white/15"
                    )}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: active ? SENT_COLOR[entry] : SENT_ON_DARK[entry] }}
                      aria-hidden
                    />
                    {formatNumber(count)} {entry.toLowerCase()}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/10 pt-3 sm:grid-cols-4">
              {[
                { label: "Observations", value: formatNumber(total), note: "statements classified" },
                { label: "Cities", value: formatNumber(fullCityStats.length), note: "with a voice" },
                { label: "States", value: formatNumber(fullStateStats.length), note: "represented" },
                {
                  label: "Avg confidence",
                  value: total ? formatPercent(avgConfidence * 100, 0) : "—",
                  note: "rule strength",
                },
              ].map((item) => (
                <div key={item.label}>
                  <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-white/45">{item.label}</p>
                  <p className="num mt-0.5 text-[15px] font-medium leading-none tabular-nums">{item.value}</p>
                  <p className="mt-0.5 text-[9px] leading-none text-white/35">{item.note}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex min-w-0 flex-col justify-center border-t border-white/10 pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
            <div className="flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-white/45">
                <Waves className="h-3 w-3" /> Statement mix
              </p>
              <p className="font-mono text-[9px] tabular-nums text-white/45">
                {formatNumber(representativeCities)} representative city sample{representativeCities === 1 ? "" : "s"}
              </p>
            </div>
            <p className="mt-1 font-mono text-[9px] text-white/35">
              Confidence × emotion, oldest → newest
            </p>

            <Voiceprint points={points} label={label} />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
              <span className="font-mono text-[8.5px] text-white/35">
                {points.length ? observedDate([...points].sort((a, b) => a.observedAt.localeCompare(b.observedAt))[0].observedAt) : "—"}
              </span>
              <span className="flex flex-wrap items-center gap-2.5">
                {SENTIMENT_LABELS.map((entry) => (
                  <span key={entry} className="inline-flex items-center gap-1 font-mono text-[8.5px] text-white/45">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: SENT_ON_DARK[entry] }} />
                    {entry.toLowerCase()}
                  </span>
                ))}
              </span>
              <span className="font-mono text-[8.5px] text-white/35">
                {points.length
                  ? observedDate([...points].sort((a, b) => b.observedAt.localeCompare(a.observedAt))[0].observedAt)
                  : "—"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------------- voice */}
      <VoiceSpotlight
        record={spotlight}
        pinned={Boolean(spotlight && pinnedId === spotlight.id)}
        onNext={nextVoice}
        onUnpin={() => setPinnedId(null)}
      />

      {/* --------------------------------------------------------------- focus */}
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[16px] border border-ink/12 bg-white px-3.5 py-2.5">
        <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">Focus</span>
        {!hasFocus ? (
          <span className="text-[10.5px] text-muted">
            All {formatNumber(total)} statements. Click a sentiment, a week, a city, a reason or a dot to narrow the view.
          </span>
        ) : (
          <>
            {label !== "ALL" ? focusChip(label.toLowerCase(), () => toggleLabel(label), label) : null}
            {stateName !== "ALL" ? focusChip(stateName, () => chooseState("ALL")) : null}
            {city !== "ALL" ? focusChip(city, () => setCity("ALL")) : null}
            {reason !== "ALL" ? focusChip(reason, () => setReason("ALL")) : null}
            {week !== "ALL" ? focusChip(weeks.find((entry) => entry.key === week)?.label ?? week, () => setWeek("ALL")) : null}
            {source !== "ALL" ? focusChip(SOURCE_LABEL[source] ?? source, () => setSource("ALL")) : null}
          </>
        )}
        <span className="ml-auto flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] tabular-nums text-muted">
          <span>
            {formatNumber(focus.length)} of {formatNumber(total)} statements
          </span>
          <span className="h-3 w-px bg-ink/10" aria-hidden />
          <span className={focusNet > 0 ? "text-sage" : focusNet < 0 ? "text-coral" : ""}>
            net {focusNet > 0 ? "+" : focusNet < 0 ? "−" : ""}
            {formatNumber(Math.abs(focusNet))}
          </span>
          <span className="h-3 w-px bg-ink/10" aria-hidden />
          <span>{focus.length ? formatPercent(focusConfidence * 100, 0) : "—"} conf.</span>
        </span>
        {hasFocus ? (
          <button
            type="button"
            onClick={clearFocus}
            className="rounded-full border border-ink/15 px-2 py-0.5 font-mono text-[9px] text-muted transition-colors hover:border-ink/30 hover:text-ink"
          >
            Clear
          </button>
        ) : null}
      </div>

      {/* -------------------------------------------------------------- section 1 */}
      <SectionLabel index="01" label="Sentiment by state" note={`${formatNumber(focus.length)} statements in focus`} />

      <div className="grid gap-3 xl:grid-cols-3">
        <Card className="flex min-w-0 flex-col xl:col-span-2">
          <CardHeader
            title="Sentiment map"
            description="State fill = selected measure; markers = sample size. Click to focus."
            action={
              <Segmented
                label="Map measure"
                value={mapMode}
                onChange={setMapMode}
                options={[
                  { value: "negative", label: "Negative share" },
                  { value: "volume", label: "Volume" },
                ]}
              />
            }
          />
          <div className="grid gap-3 p-4 pt-2 sm:grid-cols-[1.18fr_0.82fr]">
            <div className="min-w-0 rounded-2xl border border-ink/10 bg-mist/30 p-1">
              <IndiaMap
                markers={markers}
                stateValues={mapStateValues}
                onSelect={(name, kind) => (kind === "city" ? selectCity(name) : toggleState(name))}
                selected={mapSelected}
                height={358}
                colorLow={mapMode === "negative" ? "#FBEAE4" : "#F3F3F3"}
                colorHigh={mapMode === "negative" ? CHART_COLORS.coral : CHART_COLORS.ink}
                ariaLabel="Borrower sentiment by state and city in India"
              />
              <div className="flex items-center justify-between gap-2 px-2 pb-1">
                <span className="font-mono text-[8px] uppercase tracking-[0.06em] text-muted">
                  {mapMode === "negative" ? "lower → higher negative share" : "fewer → more observations"}
                </span>
                <span
                  className="h-1.5 w-20 rounded-full"
                  style={{
                    background:
                      mapMode === "negative"
                        ? "linear-gradient(90deg, #F3F3F3, #D9644A)"
                        : "linear-gradient(90deg, #F3F3F3, #191A23)",
                  }}
                  aria-hidden
                />
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">State</p>
                <Select
                  value={stateName}
                  onChange={(event) => chooseState(event.target.value)}
                  aria-label="Focus on a state"
                  className="h-8 min-w-[132px] rounded-full px-2.5 text-[10.5px]"
                >
                  <option value="ALL">All states</option>
                  {fullStateStats.map((place) => (
                    <option key={place.name} value={place.name}>
                      {place.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="mt-2">
                {city !== "ALL" && !geoCity ? (
                  <p className="rounded-[10px] border border-dashed border-ink/15 px-3 py-6 text-center text-[10px] leading-relaxed text-muted">
                    No statements in {city} under the current focus. Clear a filter to bring the city back.
                  </p>
                ) : stateName !== "ALL" && !geoState && !geoCity ? (
                  <p className="rounded-[10px] border border-dashed border-ink/15 px-3 py-6 text-center text-[10px] leading-relaxed text-muted">
                    No statements in {stateName} under the current focus. Clear a filter to bring the state back.
                  </p>
                ) : (
                  <GeoDetail
                    city={geoCity}
                    state={geoState}
                    stateCities={stateCities}
                    topCities={topCities}
                    onCity={selectCity}
                    onClearCity={() => setCity("ALL")}
                    onClearState={() => {
                      setStateName("ALL");
                      setCity("ALL");
                    }}
                  />
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ink/10 pt-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[8px] text-muted">
                  <span className="h-2 w-2 rounded-full bg-sage" /> positive-heavy
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[8px] text-muted">
                  <span className="h-2 w-2 rounded-full bg-coral" /> negative-heavy
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[8px] text-muted">
                  <span className="h-2 w-2 rounded-full bg-ink" /> mixed / small
                </span>
              </div>
            </div>
          </div>
          <p className="border-t border-ink/10 px-4 py-2.5 font-mono text-[9px] leading-relaxed text-muted">
            Only actual observations are aggregated. Small samples are directional and never presented as
            representative of an entire state.
          </p>
        </Card>

        <MixCard
          counts={mixCounts}
          total={mixTotal}
          label={label}
          onLabel={toggleLabel}
          sources={sourceCounts}
          source={source}
          onSource={toggleSource}
          languages={languageCounts}
          confidenceBuckets={confidenceBuckets}
          confidence={focusConfidence}
        />

        <Card className="flex min-w-0 flex-col self-start xl:col-span-2">
          <CardHeader
            title="Sentiment by week"
            description="Weekly volume and classification mix. Click a week to focus the page."
            action={
              <Segmented
                label="Week chart measure"
                value={streamMode}
                onChange={setStreamMode}
                options={[
                  { value: "volume", label: "Volume" },
                  { value: "share", label: "Share" },
                ]}
              />
            }
          />
          <div className="flex-1 p-4 pt-2">
            <WeekStream data={weekData} mode={streamMode} selected={week} onSelect={toggleWeek} />
          </div>
          <div className="grid grid-cols-3 gap-2 px-4 pb-1">
            {[
              {
                label: "Most negative",
                value: mostNegativeWeek ? mostNegativeWeek.short : "—",
                note: mostNegativeWeek
                  ? `${formatPercent(share(mostNegativeWeek.counts.NEGATIVE, mostNegativeWeek.total), 0)} negative`
                  : "no statements",
              },
              {
                label: "Most positive",
                value: mostPositiveWeek ? mostPositiveWeek.short : "—",
                note: mostPositiveWeek
                  ? `${formatPercent(share(mostPositiveWeek.counts.POSITIVE, mostPositiveWeek.total), 0)} positive`
                  : "no statements",
              },
              {
                label: "Unknown share",
                value: formatPercent(unknownShare, 0),
                note: "no rule matched",
              },
            ].map((item) => (
              <div key={item.label} className="rounded-[8px] bg-mist/60 px-2 py-1.5">
                <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">{item.label}</p>
                <p className="num mt-0.5 font-mono text-[10.5px] font-semibold tabular-nums">{item.value}</p>
                <p className="font-mono text-[8px] text-muted">{item.note}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-3">
              {SENTIMENT_LABELS.map((entry) => (
                <span key={entry} className="inline-flex items-center gap-1 font-mono text-[8.5px] text-muted">
                  <span className="h-1.5 w-1.5 rounded-[1px]" style={{ background: SENT_COLOR[entry] }} />
                  {entry.toLowerCase()}
                </span>
              ))}
            </div>
            <span className="font-mono text-[8.5px] text-muted">
              {weekPeak ? `peak · ${weekPeak.label} · ${weekPeak.total} statements` : "no weekly statements"}
            </span>
          </div>
        </Card>

        <Card className="flex min-w-0 flex-col">
          <CardHeader
            title="Reasons behind the sentiment"
            description="Classified reasons behind these statements."
            action={<span className="font-mono text-[9.5px] text-muted">click to focus</span>}
          />
          <div className="flex flex-1 flex-col p-4 pt-2">
            {reasonData.length ? (
              <div className="space-y-1">
                {reasonData.map((item) => {
                  const tone = reasonTone(item.name);
                  const active = reason === item.name;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => toggleReason(item.name)}
                      aria-pressed={active}
                      className={cn(
                        "group w-full rounded-[9px] px-2 py-1.5 text-left transition-colors",
                        active ? "bg-lime/25 ring-1 ring-lime-deep" : "hover:bg-mist"
                      )}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: SENT_COLOR[tone] }} />
                          <span className="truncate text-[10px] text-ink/80">{item.name}</span>
                        </span>
                        <span className="num shrink-0 font-mono text-[10px] font-semibold tabular-nums">
                          {formatNumber(item.count)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-ink/[0.06]">
                          <span
                            className="absolute inset-y-0 left-0 rounded-full"
                            style={{
                              width: `${((item.count / reasonMax) * 100).toFixed(2)}%`,
                              background: SENT_COLOR[tone],
                              opacity: active ? 1 : 0.7,
                            }}
                          />
                        </span>
                        <span className="w-8 text-right font-mono text-[8px] tabular-nums text-muted">
                          {formatPercent(share(item.count, withoutReason.length), 0)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-[10px] border border-dashed border-ink/15 px-3 py-6 text-center text-[10.5px] text-muted">
                No classified reasons in this focus.
              </p>
            )}

            <div className="mt-auto border-t border-ink/10 pt-2">
              <p className="font-mono text-[9px] leading-relaxed text-muted">
                {formatNumber(noReason)} observation{noReason === 1 ? "" : "s"} carry no classified reason.
                Statements are kept verbatim even when no rule matches.
              </p>
              <Link
                href="/portfolio"
                className="mt-2 inline-flex items-center gap-1 font-mono text-[9px] text-muted hover:text-ink"
              >
                Open a case to read the full note <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </Card>
      </div>

      {/* -------------------------------------------------------------- section 2 */}
      <SectionLabel index="02" label="Sample confidence" note={`${formatNumber(focus.length)} statements in focus`} />
      <div className="grid gap-3 xl:grid-cols-3">
        <Card className="flex min-w-0 flex-col self-start xl:col-span-2">
          <CardHeader
            title="Confidence by observation"
            description="Every observation by classifier confidence. Hover a dot to read the original words."
            action={<span className="font-mono text-[9.5px] tabular-nums text-muted">avg {formatPercent(focusConfidence * 100, 0)}</span>}
          />
          <div className="flex-1 p-4 pt-2">
            <ConfidenceLanes
              rows={focus}
              label={label}
              active={activeVoice}
              onHover={setHoverId}
              onPin={(id) => setPinnedId((current) => (current === id ? null : id))}
              onStep={(id) => {
                setHoverId(null);
                setPinnedId(id);
              }}
              onLabel={toggleLabel}
            />
          </div>
        </Card>

        <Card className="flex min-w-0 flex-col">
          <CardHeader
            title="City sample size"
            description="Negative share vs sample size. 25+ is representative."
          />
          <div className="flex-1 p-4 pt-2">
            <SampleScatter
              places={cityStats}
              selectedCity={city}
              selectedState={stateName}
              onSelect={selectCity}
            />
          </div>
          <p className="border-t border-ink/10 px-4 py-2.5 font-mono text-[9px] leading-relaxed text-muted">
            {cityStats.filter((place) => place.representative).length} of {cityStats.length} cities cross 25
            observations. A small, negative sample is a reason to look closer, not a verdict on a city.
          </p>
        </Card>
      </div>

      {/* -------------------------------------------------------------- caveats */}
      <div className="mt-3 grid gap-2 rounded-[18px] border border-ink/12 bg-white p-3 sm:grid-cols-3">
        {[
          {
            icon: <Users className="h-3.5 w-3.5" />,
            title: "Sample size first",
            body: "Treat cities below 25 observations as directional. The method never smooths a small sample into a claim.",
            tone: "text-ink",
          },
          {
            icon: <MapPin className="h-3.5 w-3.5" />,
            title: "Coverage is uneven",
            body: "Field-heavy coverage can over-represent borrowers who receive visits. Digital feedback partially offsets it.",
            tone: "text-ink",
          },
          {
            icon: <ShieldAlert className="h-3.5 w-3.5" />,
            title: "Never a trigger",
            body: "Sentiment does not independently decide risk or trigger coercive collection action.",
            tone: "text-coral",
          },
        ].map((item) => (
          <div key={item.title} className="flex items-start gap-2 rounded-[12px] bg-mist/50 px-3 py-2.5">
            <span className={cn("mt-0.5 shrink-0", item.tone)}>{item.icon}</span>
            <div className="min-w-0">
              <p className="text-[10px] font-medium">{item.title}</p>
              <p className="mt-0.5 text-[9px] leading-relaxed text-muted">{item.body}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ----------------------------------------------------------------- record */}
      <SectionLabel index="03" label="Statements" note={`${formatNumber(focus.length)} of ${formatNumber(total)} statements`} />
      <div className="grid gap-3 xl:grid-cols-[1.22fr_0.78fr]">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">Observation log</h2>
              <p className="text-[11px] text-muted">Original statements, sources and confidence, never rewritten.</p>
            </div>
            <Pill tone="mist">{formatNumber(focus.length)} records</Pill>
          </div>
          <SentimentTable rows={tableRows} />
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <NoteCapture cases={cases} />
          <Card className="flex flex-col">
            <CardHeader title="Classification method" description="How labels are assigned" />
            <div className="space-y-2.5 p-4 pt-2 text-[10px] leading-relaxed text-muted">
              <p>
                Statements are matched against explicit language patterns for hardship, job loss, medical expense,
                technical issues, disputes and willingness to pay.
              </p>
              <p className="rounded-[10px] bg-mist px-3 py-2">
                Confidence reflects rule strength, not statistical accuracy. The method label is stored with every
                record.
              </p>
              <p>
                Hindi, Marathi and English patterns are included; Tamil, Telugu and Bengali are stored verbatim but
                may classify as unknown.
              </p>
              <p className="flex items-start gap-1.5 rounded-[10px] border border-lime-deep/30 bg-lime/20 px-3 py-2 text-ink/70">
                <Sparkles className="mt-0.5 h-3 w-3 shrink-0" />
                A human reads the statement before acting. Sentiment is a signal, not a decision.
              </p>
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 rounded-[16px] border border-ink/12 bg-white px-4 py-3 font-mono text-[9.5px] text-muted sm:flex-row sm:items-center sm:justify-between">
        <span className="inline-flex items-center gap-1.5">
          <ScanEye className="h-3 w-3" /> Rule-based classifier · originals preserved verbatim
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldAlert className="h-3 w-3" /> {notice}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   pieces                                   */
/* -------------------------------------------------------------------------- */

function FocusChip({ label, onClear, tone }: { label: string; onClear: () => void; tone?: SentimentLabel }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-ink px-2.5 py-1 font-mono text-[9px] text-white transition-opacity hover:opacity-80"
      aria-label={`Remove filter ${label}`}
    >
      {tone ? <span className="h-1.5 w-1.5 rounded-full" style={{ background: SENT_ON_DARK[tone] }} aria-hidden /> : null}
      {label}
      <span aria-hidden className="text-white/60">×</span>
    </button>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full border border-ink/12 bg-mist p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={cn(
            "rounded-full px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.05em] transition-colors",
            value === option.value ? "bg-white text-ink shadow-[0_1px_0_rgba(25,26,35,0.08)]" : "text-muted hover:text-ink"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Voiceprint({ points, label }: { points: SentimentPoint[]; label: SentimentLabel | "ALL" }) {
  const [hover, setHover] = useState<SentimentPoint | null>(null);
  const ordered = useMemo(
    () => [...points].sort((a, b) => a.observedAt.localeCompare(b.observedAt)),
    [points]
  );

  return (
    <div className="mt-3">
      <p className="h-3 font-mono text-[9px] tabular-nums text-white/60">
        {hover
          ? `${observedDate(hover.observedAt)} · ${hover.label.toLowerCase()} · ${confidencePercent(hover.confidence)}% · ${hover.city}`
          : "hover a bar to read a voice"}
      </p>
      <div
        className="mt-1 flex h-[80px] items-end gap-[1.5px] border-b border-white/10 pb-1"
        onMouseLeave={() => setHover(null)}
        aria-hidden
      >
        {ordered.map((row) => (
          <span
            key={row.id}
            onMouseEnter={() => setHover(row)}
            title={`${observedDate(row.observedAt)} · ${row.label.toLowerCase()} · ${confidencePercent(row.confidence)}% · ${row.city}`}
            className="flex-1 rounded-t-[1px] transition-opacity"
            style={{
              height: `${Math.max(10, Math.round(row.confidence * 100))}%`,
              background: SENT_ON_DARK[row.label],
              opacity: label === "ALL" || row.label === label ? 0.92 : 0.16,
            }}
          />
        ))}
      </div>
      <p className="sr-only">
        Distribution of {points.length} observations. {SENTIMENT_LABELS.map((entry) => `${countOf(points, entry)} ${entry.toLowerCase()}`).join(", ")}.
      </p>
    </div>
  );
}

function countOf(points: SentimentPoint[], label: SentimentLabel) {
  return points.filter((row) => row.label === label).length;
}

function VoiceSpotlight({
  record,
  pinned,
  onNext,
  onUnpin,
}: {
  record: SentimentPoint | null;
  pinned: boolean;
  onNext: () => void;
  onUnpin: () => void;
}) {
  if (!record) {
    return (
      <div className="mt-3 rounded-[20px] border border-dashed border-ink/15 bg-white px-4 py-6 text-center text-[10.5px] text-muted">
        No voice matches this focus. Clear a filter to bring the statements back.
      </div>
    );
  }

  return (
    <section
      id="voice-spotlight"
      className="relative mt-3 overflow-hidden rounded-[22px] border border-ink/12 bg-stock p-4 sm:p-5"
    >
      <Quote className="pointer-events-none absolute -right-2 -top-4 h-32 w-32 text-ink/[0.035]" aria-hidden />
      <div className="relative flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 border-l-[3px] pl-3.5" style={{ borderColor: SENT_COLOR[record.label] }}>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">Voice in focus</p>
            {pinned ? (
              <button type="button" onClick={onUnpin} aria-label="Unpin this voice" className="rounded-full">
                <Pill tone="lime">Pinned ×</Pill>
              </button>
            ) : (
              <span className="font-mono text-[8.5px] text-muted/70">latest in focus</span>
            )}
          </div>
          <p className="mt-1.5 max-w-4xl break-words text-[clamp(1.05rem,1.7vw,1.38rem)] font-medium leading-snug tracking-[-0.02em]">
            {record.statement ? `"${record.statement}"` : "No statement text was stored for this observation."}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[9.5px] text-muted">
            <SentimentBadge label={record.label} />
            <span className="font-mono">{confidencePercent(record.confidence)}% confidence</span>
            <span className="hidden h-3 w-px bg-ink/10 sm:block" aria-hidden />
            <span>{LANGUAGE_LABEL[record.language] ?? record.language}</span>
            <span>·</span>
            <span>{SOURCE_LABEL[record.source] ?? record.source}</span>
            <span>·</span>
            <span>
              {record.city}, {record.state}
            </span>
            <span>·</span>
            <span className="font-mono">{observedDate(record.observedAt)}</span>
            {record.caseCode ? (
              <>
                <span className="hidden h-3 w-px bg-ink/10 sm:block" aria-hidden />
                {record.caseId ? (
                  <Link href={`/portfolio/${record.caseId}`} className="font-mono hover:underline">
                    {record.caseCode}
                  </Link>
                ) : (
                  <span className="font-mono">{record.caseCode}</span>
                )}
              </>
            ) : null}
          </div>
          {record.reasons.length ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {record.reasons.slice(0, 4).map((item) => (
                <span
                  key={item}
                  className={cn("rounded-full px-2 py-0.5 font-mono text-[8.5px]", SENT_TINT[reasonTone(item)])}
                >
                  {item}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-end">
          <button type="button" onClick={onNext} className={buttonStyles("outline", "sm", "h-8 px-3 text-[11px]")}>
            Next voice <ArrowRight className="h-3 w-3" />
          </button>
          {record.caseId ? (
            <Link href={`/portfolio/${record.caseId}`} className={buttonStyles("dark", "sm", "h-8 px-3 text-[11px]")}>
              Open case <ArrowUpRight className="h-3 w-3" />
            </Link>
          ) : null}
          <span className="font-mono text-[8.5px] text-muted">verbatim · never rewritten</span>
        </div>
      </div>
    </section>
  );
}

function ShareBar({
  segments,
  height = 8,
  className,
}: {
  segments: { label: string; value: number; color: string }[];
  height?: number;
  className?: string;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  return (
    <div
      className={cn("flex overflow-hidden rounded-full bg-ink/[0.06]", className)}
      style={{ height }}
      role="img"
      aria-label={segments.map((segment) => `${segment.label}: ${segment.value}`).join(", ")}
    >
      {total === 0 ? (
        <span className="h-full w-full bg-ink/10" />
      ) : (
        segments.map((segment) =>
          segment.value > 0 ? (
            <span
              key={segment.label}
              className="h-full"
              style={{ width: `${((segment.value / total) * 100).toFixed(2)}%`, background: segment.color }}
              title={`${segment.label}: ${segment.value}`}
            />
          ) : null
        )
      )}
    </div>
  );
}

function GeoDetail({
  city,
  state,
  stateCities,
  topCities,
  onCity,
  onClearCity,
  onClearState,
}: {
  city: PlaceStat | null;
  state: PlaceStat | null;
  stateCities: PlaceStat[];
  topCities: PlaceStat[];
  onCity: (name: string) => void;
  onClearCity: () => void;
  onClearState: () => void;
}) {
  if (city) {
    return (
      <div className="rounded-[14px] border border-ink/12 bg-white p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">City focus</p>
            <p className="truncate text-[14px] font-semibold leading-tight">{city.name}</p>
            <p className="font-mono text-[9px] text-muted">
              {city.state} · {city.total} observations
            </p>
          </div>
          <button
            type="button"
            onClick={onClearCity}
            className="rounded-full border border-ink/15 px-2 py-0.5 font-mono text-[8px] text-muted hover:text-ink"
          >
            Clear city
          </button>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="num text-[20px] font-semibold leading-none tabular-nums">
            {formatPercent(city.negativeShare * 100, 0)}
          </span>
          <span className="font-mono text-[8.5px] text-muted">negative share</span>
        </div>
        <ShareBar className="mt-2" segments={placeSegments(city)} />
        <p className="mt-1.5 font-mono text-[8.5px] text-muted">
          {confidencePercent(city.confidence)}% avg confidence · {city.representative ? "representative sample" : "small sample"}
        </p>
        {city.topReasons.length ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {city.topReasons.map((item) => (
              <span key={item.reason} className="rounded-full bg-mist px-1.5 py-0.5 font-mono text-[8px] text-muted">
                {item.reason} {item.count}
              </span>
            ))}
          </div>
        ) : null}
        <p className="mt-2 text-[8.5px] leading-relaxed text-muted">
          {city.representative
            ? "Enough observations to read directionally at city level."
            : "Directional only, not representative of the city or state."}
        </p>
      </div>
    );
  }

  if (state) {
    return (
      <div className="rounded-[14px] border border-ink/12 bg-white p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">State focus</p>
            <p className="truncate text-[14px] font-semibold leading-tight">{state.name}</p>
            <p className="font-mono text-[9px] text-muted">
              {stateCities.length} cities · {state.total} observations
            </p>
          </div>
          <button
            type="button"
            onClick={onClearState}
            className="rounded-full border border-ink/15 px-2 py-0.5 font-mono text-[8px] text-muted hover:text-ink"
          >
            Clear state
          </button>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="num text-[20px] font-semibold leading-none tabular-nums">
            {formatPercent(state.negativeShare * 100, 0)}
          </span>
          <span className="font-mono text-[8.5px] text-muted">negative share</span>
        </div>
        <ShareBar className="mt-2" segments={placeSegments(state)} />
        <p className="mt-1.5 font-mono text-[8.5px] text-muted">{confidencePercent(state.confidence)}% avg confidence</p>
        <div className="mt-2 space-y-0.5">
          {stateCities
            .sort((a, b) => b.total - a.total)
            .slice(0, 4)
            .map((place) => (
              <button
                key={place.name}
                type="button"
                onClick={() => onCity(place.name)}
                className="flex w-full items-center justify-between gap-2 rounded-[7px] px-1.5 py-1 text-left hover:bg-mist"
              >
                <span className="truncate text-[9.5px]">{place.name}</span>
                <span className="shrink-0 font-mono text-[8.5px] text-muted">
                  {place.total} · {formatPercent(place.negativeShare * 100, 0)}
                </span>
              </button>
            ))}
        </div>
        <p className="mt-2 text-[8.5px] leading-relaxed text-muted">
          State totals aggregate cities; small cities are directional.
        </p>
      </div>
    );
  }

  return (
    <div>
      <p className="mb-1 font-mono text-[8px] uppercase tracking-[0.08em] text-muted">Most negative samples</p>
      <div className="space-y-1">
        {topCities.map((place) => (
          <button
            key={place.name}
            type="button"
            onClick={() => onCity(place.name)}
            className="w-full rounded-[9px] border border-ink/10 px-2 py-1.5 text-left transition-colors hover:border-ink/30 hover:bg-mist/50"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-[10px] font-medium">{place.name}</span>
              <span className="shrink-0 font-mono text-[8.5px] text-muted">
                {formatPercent(place.negativeShare * 100, 0)}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="font-mono text-[8px] text-muted">
                {place.total} obs · {confidencePercent(place.confidence)}% conf
              </span>
              <span className="ml-auto inline-flex items-center gap-1 font-mono text-[8px] text-muted">
                {place.representative ? "representative" : "directional"}
              </span>
            </div>
            <ShareBar className="mt-1" height={4} segments={placeSegments(place)} />
          </button>
        ))}
      </div>
      {topCities.length === 0 ? (
        <p className="rounded-[10px] border border-dashed border-ink/15 px-3 py-4 text-center text-[10px] text-muted">
          No city statements in this focus.
        </p>
      ) : null}
      <p className="mt-2 font-mono text-[8.5px] leading-relaxed text-muted">
        Click a city, or the map, to focus every chart.
      </p>
    </div>
  );
}

function MixCard({
  counts,
  total,
  label,
  onLabel,
  sources,
  source,
  onSource,
  languages,
  confidenceBuckets,
  confidence,
}: {
  counts: Record<SentimentLabel, number>;
  total: number;
  label: SentimentLabel | "ALL";
  onLabel: (label: SentimentLabel) => void;
  sources: { key: string; label: string; count: number }[];
  source: string;
  onSource: (key: string) => void;
  languages: { key: string; label: string; count: number }[];
  confidenceBuckets: number[];
  confidence: number;
}) {
  const [hover, setHover] = useState<SentimentLabel | null>(null);
  const active = hover ?? (label === "ALL" ? null : label);
  const activeCount = active ? counts[active] : 0;

  const radius = 66;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <Card className="flex min-w-0 flex-col self-start">
      <CardHeader
        title="Sentiment mix"
        description="Classification under the other filters."
        action={<span className="font-mono text-[9.5px] text-muted">click to focus</span>}
      />
      <div className="flex flex-1 flex-col p-4 pt-2">
        <div className="flex flex-col items-center">
          <div className="relative h-[176px] w-[176px]">
            <svg viewBox="0 0 180 180" className="h-full w-full" aria-hidden>
              <circle cx="90" cy="90" r={radius} fill="none" stroke="rgba(25,26,35,0.06)" strokeWidth={23} />
              {SENTIMENT_LABELS.map((entry) => {
                const count = counts[entry];
                const shareValue = total ? count / total : 0;
                const length = Math.max(0, shareValue * circumference - 3);
                const dash = `${length} ${circumference - length}`;
                const currentOffset = offset;
                offset += shareValue * circumference;
                if (!count) return null;
                const isActive = active === entry;
                return (
                  <circle
                    key={entry}
                    cx="90"
                    cy="90"
                    r={radius}
                    fill="none"
                    stroke={SENT_COLOR[entry]}
                    strokeWidth={isActive ? 29 : 23}
                    strokeDasharray={dash}
                    strokeDashoffset={-currentOffset}
                    transform="rotate(-90 90 90)"
                    opacity={active && !isActive ? 0.38 : 1}
                    onMouseEnter={() => setHover(entry)}
                    onMouseLeave={() => setHover(null)}
                    style={{ transition: "stroke-width 160ms ease, opacity 160ms ease" }}
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="num text-[29px] font-semibold leading-none tabular-nums">
                {active ? activeCount : total}
              </span>
              <span className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
                {active ? active.toLowerCase() : "statements"}
              </span>
              <span className="mt-0.5 font-mono text-[8.5px] tabular-nums text-muted/80">
                {active ? formatPercent(share(activeCount, total), 0) : "in this view"}
              </span>
            </div>
          </div>

          <div className="mt-2 grid w-full grid-cols-2 gap-1">
            {SENTIMENT_LABELS.map((entry) => {
              const count = counts[entry];
              const isActive = label === entry;
              return (
                <button
                  key={entry}
                  type="button"
                  onClick={() => count > 0 && onLabel(entry)}
                  onMouseEnter={() => count > 0 && setHover(entry)}
                  onMouseLeave={() => setHover(null)}
                  aria-pressed={isActive}
                  disabled={count === 0}
                  className={cn(
                    "flex items-center gap-1.5 rounded-[8px] px-1.5 py-1 text-left transition-colors",
                    isActive ? "bg-lime/25" : "hover:bg-mist",
                    count === 0 && "opacity-40"
                  )}
                >
                  <span className="h-2 w-2 shrink-0 rounded-[1px]" style={{ background: SENT_COLOR[entry] }} />
                  <span className="truncate text-[9.5px] text-ink/75">{entry.toLowerCase()}</span>
                  <span className="num ml-auto font-mono text-[9px] font-semibold tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 border-t border-ink/10 pt-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">Source</p>
            <span className="font-mono text-[8px] text-muted">click to filter</span>
          </div>
          <ShareBar
            className="mt-1.5"
            segments={sources.map((item) => ({
              label: item.label,
              value: item.count,
              color: item.key === "DIGITAL_FEEDBACK" ? CHART_COLORS.limeDeep : item.key === "FIELD_VISIT" ? CHART_COLORS.ink : CHART_COLORS.greyDark,
            }))}
          />
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {sources.map((item) => {
              const activeSource = source === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSource(item.key)}
                  aria-pressed={activeSource}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[8px] transition-colors",
                    activeSource ? "border-ink bg-ink text-white" : "border-ink/12 text-muted hover:border-ink/30"
                  )}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      background:
                        item.key === "DIGITAL_FEEDBACK" ? CHART_COLORS.limeDeep : item.key === "FIELD_VISIT" ? CHART_COLORS.ink : CHART_COLORS.greyDark,
                    }}
                  />
                  {item.label} {item.count}
                </button>
              );
            })}
            {sources.length === 0 ? <span className="font-mono text-[9px] text-muted">No source data</span> : null}
          </div>
        </div>

        <div className="mt-3 border-t border-ink/10 pt-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">Languages</p>
            <span className="font-mono text-[8px] text-muted">in focus</span>
          </div>
          <ShareBar
            className="mt-1.5"
            segments={languages.map((item, index) => ({
              label: item.label,
              value: item.count,
              color: LANGUAGE_COLOR[index % LANGUAGE_COLOR.length],
            }))}
          />
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
            {languages.map((item, index) => (
              <span key={item.key} className="inline-flex items-center gap-1 font-mono text-[8px] text-muted">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ background: LANGUAGE_COLOR[index % LANGUAGE_COLOR.length] }}
                />
                {item.label} {item.count}
              </span>
            ))}
            {languages.length === 0 ? <span className="font-mono text-[9px] text-muted">No language data</span> : null}
          </div>
        </div>

        <div className="mt-3 border-t border-ink/10 pt-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">Confidence bands</p>
            <span className="font-mono text-[8px] tabular-nums text-muted">avg {formatPercent(confidence * 100, 0)}</span>
          </div>
          <div className="mt-2 flex h-11 items-end gap-1">
            {confidenceBuckets.map((count, index) => {
              const maxBucket = Math.max(1, ...confidenceBuckets);
              return (
                <div key={index} className="flex h-full flex-1 items-end">
                  <span
                    className="w-full rounded-t-[2px]"
                    style={{
                      height: `${Math.max(count ? 4 : 1, Math.round((count / maxBucket) * 100))}%`,
                      background: index === 4 ? CHART_COLORS.limeDeep : `rgba(25,26,35,${0.24 + index * 0.12})`,
                    }}
                    title={`${count} statements at ${index * 20}–${index * 20 + 20}% confidence`}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-1 flex gap-1">
            {["0–20", "20–40", "40–60", "60–80", "80–100"].map((band) => (
              <span key={band} className="flex-1 text-center font-mono text-[7.5px] text-muted">
                {band}
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-[8.5px] leading-relaxed text-muted">
            Confidence reflects rule strength, not proof. Low-confidence statements stay in the record and are
            never silently dropped.
          </p>
        </div>
      </div>
    </Card>
  );
}

function WeekStream({
  data,
  mode,
  selected,
  onSelect,
}: {
  data: (SentimentWeek & { total: number; counts: Record<SentimentLabel, number> })[];
  mode: "volume" | "share";
  selected: string;
  onSelect: (key: string) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const width = 760;
  const height = 238;
  const margin = { top: 18, right: 12, bottom: 28, left: 34 };
  const plotW = width - margin.left - margin.right;
  const plotH = height - margin.top - margin.bottom;
  const n = data.length;
  const yMax = mode === "volume" ? Math.max(1, ...data.map((entry) => entry.total)) : 100;
  const x = (index: number) => margin.left + (n <= 1 ? plotW / 2 : (index / (n - 1)) * plotW);
  const y = (value: number) => margin.top + plotH - (value / yMax) * plotH;
  const yTicks = mode === "volume" ? [0, Math.round(yMax / 2), yMax] : [0, 25, 50, 75, 100];
  const order: SentimentLabel[] = ["NEGATIVE", "UNKNOWN", "NEUTRAL", "POSITIVE"];

  const layers: { label: SentimentLabel; color: string; top: number[]; bottom: number[] }[] = [];
  let base = data.map(() => 0);
  for (const entry of order) {
    const tops = data.map((row, index) => {
      const value_ = mode === "share" ? (row.total ? (row.counts[entry] / row.total) * 100 : 0) : row.counts[entry];
      return base[index] + value_;
    });
    layers.push({ label: entry, color: SENT_COLOR[entry], top: tops, bottom: [...base] });
    base = tops;
  }

  const hoverEntry = data.find((entry) => entry.key === hover) ?? null;
  const selectedEntry = data.find((entry) => entry.key === selected) ?? null;
  const readout = hoverEntry ?? selectedEntry;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[9px] tabular-nums text-muted">
          {readout
            ? `${readout.short} · ${readout.total} statements · ${formatPercent(share(readout.counts.NEGATIVE, readout.total), 0)} negative · ${formatPercent(share(readout.counts.POSITIVE, readout.total), 0)} positive`
            : "hover a week for the split"}
        </p>
        <span className="font-mono text-[8.5px] text-muted">
          {selected !== "ALL" ? "week focused" : "click a week to focus"}
        </span>
      </div>

      <div className="overflow-x-auto scrollbar-thin">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="mt-1 min-w-[620px] w-full"
          role="img"
          aria-label="Weekly sentiment volume and classification mix"
        >
          <defs>
            {order.map((entry) => (
              <linearGradient key={entry} id={`week-${entry.toLowerCase()}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={SENT_COLOR[entry]} stopOpacity={0.85} />
                <stop offset="100%" stopColor={SENT_COLOR[entry]} stopOpacity={0.55} />
              </linearGradient>
            ))}
          </defs>

          {yTicks.map((tick) => (
            <g key={tick}>
              <line
                x1={margin.left}
                x2={width - margin.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="rgba(25,26,35,0.06)"
                strokeWidth={1}
              />
              <text x={margin.left - 6} y={y(tick) + 3} textAnchor="end" fontSize={9} fontFamily="var(--font-mono)" fill="#9B9CA6">
                {mode === "share" ? `${tick}%` : tick}
              </text>
            </g>
          ))}

          {selected !== "ALL" ? (
            <rect
              x={x(Math.max(0, data.findIndex((entry) => entry.key === selected))) - (n > 1 ? plotW / (n - 1) / 2 : 0)}
              y={margin.top}
              width={n > 1 ? plotW / (n - 1) : plotW}
              height={plotH}
              fill={CHART_COLORS.lime}
              opacity={0.12}
            />
          ) : null}

          {layers.map((layer) => {
            const topPoints = data.map((entry, index): [number, number] => [x(index), y(layer.top[index])]);
            const bottomPoints = data
              .map((entry, index): [number, number] => [x(index), y(layer.bottom[index])])
              .reverse();
            const bottomPath = smoothLine(bottomPoints).replace(/^M /, "L ");
            return (
              <g key={layer.label}>
                <path
                  d={`${smoothLine(topPoints)} ${bottomPath} Z`}
                  fill={`url(#week-${layer.label.toLowerCase()})`}
                  stroke={layer.color}
                  strokeWidth={0.7}
                  strokeOpacity={0.35}
                />
                <path
                  d={smoothLine(topPoints)}
                  fill="none"
                  stroke={layer.color}
                  strokeWidth={1.1}
                  strokeOpacity={0.75}
                />
              </g>
            );
          })}

          {data.map((entry, index) => {
            const left = index === 0 ? margin.left : x(index) - plotW / (n - 1) / 2;
            const right = index === n - 1 ? width - margin.right : x(index) + plotW / (n - 1) / 2;
            return (
              <rect
                key={entry.key}
                x={left}
                y={margin.top}
                width={Math.max(0, right - left)}
                height={plotH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHover(entry.key)}
                onMouseLeave={() => setHover(null)}
                onClick={() => onSelect(entry.key)}
              >
                <title>{`${entry.label}: ${entry.total} statements`}</title>
              </rect>
            );
          })}

          {hoverEntry ? (
            <g>
              <line
                x1={x(data.findIndex((entry) => entry.key === hoverEntry.key))}
                x2={x(data.findIndex((entry) => entry.key === hoverEntry.key))}
                y1={margin.top}
                y2={margin.top + plotH}
                stroke={CHART_COLORS.ink}
                strokeOpacity={0.22}
                strokeDasharray="3 3"
              />
              <circle
                cx={x(data.findIndex((entry) => entry.key === hoverEntry.key))}
                cy={y(mode === "share" ? 100 : hoverEntry.total)}
                r={3}
                fill={CHART_COLORS.limeDeep}
                stroke="#191a23"
                strokeWidth={1}
              />
            </g>
          ) : null}

          <line
            x1={margin.left}
            x2={width - margin.right}
            y1={margin.top + plotH}
            y2={margin.top + plotH}
            stroke="rgba(25,26,35,0.18)"
          />
        </svg>
      </div>

      <div className="mt-1 flex gap-1">
        {data.map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => onSelect(entry.key)}
            aria-pressed={selected === entry.key}
            className={cn(
              "min-w-0 flex-1 rounded-[5px] py-1 text-center font-mono text-[8px] transition-colors",
              selected === entry.key ? "bg-lime/25 text-ink" : "text-muted hover:bg-mist"
            )}
          >
            {entry.short}
          </button>
        ))}
      </div>
    </div>
  );
}

function ConfidenceLanes({
  rows,
  label,
  active,
  onHover,
  onPin,
  onStep,
  onLabel,
}: {
  rows: SentimentPoint[];
  label: SentimentLabel | "ALL";
  active: SentimentPoint | null;
  onHover: (id: string | null) => void;
  onPin: (id: string) => void;
  onStep: (id: string) => void;
  onLabel: (label: SentimentLabel) => void;
}) {
  const ordered = [...rows].sort((a, b) => b.observedAt.localeCompare(a.observedAt));
  const avg = rows.length ? rows.reduce((sum, row) => sum + row.confidence, 0) / rows.length : 0;

  return (
    <div
      className="min-w-0 outline-none"
      tabIndex={0}
      role="group"
      aria-label="Confidence by sentiment. Use left and right arrows to step through statements."
      onKeyDown={(event) => {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        if (!ordered.length) return;
        event.preventDefault();
        const current = ordered.findIndex((row) => row.id === (active?.id ?? ""));
        const next = (current + (event.key === "ArrowRight" ? 1 : -1) + ordered.length) % ordered.length;
        onStep(ordered[next].id);
      }}
    >
      <div className="flex items-center justify-between gap-2 pl-[84px] pr-1">
        <div className="flex flex-1 justify-between font-mono text-[8px] tabular-nums text-muted">
          {[0, 25, 50, 75, 100].map((tick) => (
            <span key={tick}>{tick}%</span>
          ))}
        </div>
      </div>

      <div className="relative mt-1 space-y-1">
        {SENTIMENT_LABELS.map((entry) => {
          const lane = rows.filter((row) => row.label === entry);
          const laneAvg = lane.length ? lane.reduce((sum, row) => sum + row.confidence, 0) / lane.length : 0;
          const isActive = label === entry;
          const groups = new Map<string, SentimentPoint[]>();
          for (const row of lane) {
            const key = row.confidence.toFixed(2);
            const list = groups.get(key) ?? [];
            list.push(row);
            groups.set(key, list);
          }
          const offsets = new Map<string, { dx: number; dy: number }>();
          for (const group of groups.values()) {
            group.forEach((row, index) => {
              if (group.length === 1) {
                offsets.set(row.id, { dx: 0, dy: 0 });
                return;
              }
              // Golden-angle swarm keeps repeated confidence values countable and hoverable.
              const angle = index * 2.399963;
              const radius = 4 + Math.sqrt(index) * 3.3;
              offsets.set(row.id, { dx: Math.cos(angle) * radius, dy: Math.sin(angle) * radius });
            });
          }
          return (
            <div key={entry} className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onLabel(entry)}
                aria-pressed={isActive}
                className={cn(
                  "flex w-[76px] shrink-0 items-center gap-1.5 rounded-[7px] px-1.5 py-1 text-left transition-colors",
                  isActive ? "bg-lime/25" : "hover:bg-mist"
                )}
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: SENT_COLOR[entry] }} />
                <span className="min-w-0">
                  <span className="block truncate text-[9.5px] leading-tight text-ink/75">{entry.toLowerCase()}</span>
                  <span className="block font-mono text-[8px] leading-tight text-muted">
                    {lane.length} · {lane.length ? confidencePercent(laneAvg) : 0}%
                  </span>
                </span>
              </button>

              <div
                className="relative h-[58px] min-w-0 flex-1 rounded-[6px]"
                style={{ background: "linear-gradient(90deg, rgba(25,26,35,0.02), rgba(79,138,99,0.07))" }}
              >
                <div className="absolute inset-y-0 left-0 w-px bg-ink/10" aria-hidden />
                <div className="absolute inset-y-0 left-1/2 w-px bg-ink/[0.06]" aria-hidden />
                <div className="absolute inset-y-0 right-0 w-px bg-ink/10" aria-hidden />
                <div
                  className="pointer-events-none absolute inset-y-0 border-l border-dashed border-ink/20"
                  style={{ left: `${(8 + avg * 84).toFixed(2)}%` }}
                  aria-hidden
                  title={`Average confidence ${confidencePercent(avg)}%`}
                />
                {lane.map((row) => {
                  const isActiveDot = active?.id === row.id;
                  const offset = offsets.get(row.id) ?? { dx: 0, dy: 0 };
                  const dxSign = offset.dx >= 0 ? "+" : "-";
                  const dySign = offset.dy >= 0 ? "+" : "-";
                  return (
                    <button
                      key={row.id}
                      type="button"
                      tabIndex={-1}
                      onMouseEnter={() => onHover(row.id)}
                      onMouseLeave={() => onHover(null)}
                      onClick={() => onPin(row.id)}
                      aria-pressed={isActiveDot}
                      aria-label={`${row.city}: ${entry.toLowerCase()}, ${confidencePercent(row.confidence)}% confidence. ${row.statement ?? "No statement text."}`}
                      className={cn(
                        "absolute h-[16px] w-[16px] -translate-x-1/2 -translate-y-1/2 rounded-full outline-none transition-transform hover:scale-125",
                        isActiveDot && "z-10"
                      )}
                      style={{
                        left: `calc(${(8 + row.confidence * 84).toFixed(2)}% ${dxSign} ${Math.abs(
                          offset.dx
                        ).toFixed(2)}px)`,
                        top: `calc(50% ${dySign} ${Math.abs(offset.dy).toFixed(2)}px)`,
                      }}
                    >
                      <span
                        className={cn(
                          "block h-[8px] w-[8px] rounded-full border border-white transition-all",
                          isActiveDot && "ring-2 ring-ink ring-offset-1"
                        )}
                        style={{ background: SENT_COLOR[entry] }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex items-start gap-2 rounded-[10px] border border-ink/10 bg-mist/40 px-3 py-2">
        <Quote className="mt-0.5 h-3 w-3 shrink-0 text-muted" />
        {active ? (
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-[10px] leading-relaxed text-ink/80">
              "{active.statement ?? "No statement text stored."}"
            </p>
            <p className="mt-1 font-mono text-[8px] text-muted">
              {active.label.toLowerCase()} · {confidencePercent(active.confidence)}% · {active.city} ·{" "}
              {observedDate(active.observedAt)}
            </p>
          </div>
        ) : (
          <p className="text-[9.5px] text-muted">
            Hover a dot to read the words behind the confidence. Dots swarm where values repeat; click to pin the
            voice above.
          </p>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {active ? `${active.city}, ${active.label.toLowerCase()}, ${confidencePercent(active.confidence)} percent confidence.` : ""}
      </p>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="rounded-[8px] bg-mist/60 px-2.5 py-1.5">
          <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">80%+ confidence</p>
          <p className="num mt-0.5 font-mono text-[12px] font-semibold leading-none tabular-nums">
            {rows.filter((row) => row.confidence >= 0.8).length}
          </p>
          <p className="font-mono text-[8px] text-muted">strong rule match</p>
        </div>
        <div className="rounded-[8px] bg-mist/60 px-2.5 py-1.5">
          <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">Below 40%</p>
          <p className="num mt-0.5 font-mono text-[12px] font-semibold leading-none tabular-nums">
            {rows.filter((row) => row.confidence < 0.4).length}
          </p>
          <p className="font-mono text-[8px] text-muted">weak or unknown</p>
        </div>
      </div>
    </div>
  );
}

function SampleScatter({
  places,
  selectedCity,
  selectedState,
  onSelect,
}: {
  places: PlaceStat[];
  selectedCity: string;
  selectedState: string;
  onSelect: (name: string) => void;
}) {
  const [hover, setHover] = useState<PlaceStat | null>(null);
  const maxObs = Math.max(30, ...places.map((place) => place.total));
  const xMax = Math.ceil(maxObs / 5) * 5;
  // Square-root spacing keeps the many 1–5 observation cities legible.
  const x = (value: number) => 4 + Math.sqrt(Math.max(0, value) / xMax) * 92;
  const y = (value: number) => 4 + (value / 100) * 92;
  const ticks = [...new Set([0, 5, 10, 15, 25, xMax])].sort((a, b) => a - b);

  if (!places.length) {
    return (
      <div className="flex min-h-[230px] items-center justify-center rounded-[12px] border border-dashed border-ink/15 px-4 text-center text-[10.5px] text-muted">
        No city samples in this focus.
      </div>
    );
  }

  return (
    <div>
      <div className="flex min-h-[16px] items-center justify-between gap-2">
        <p className="font-mono text-[9px] tabular-nums text-muted">
          {hover
            ? `${hover.name} · ${hover.total} obs · ${formatPercent(hover.negativeShare * 100, 0)} negative · ${confidencePercent(hover.confidence)}% conf`
            : "hover a city for its sample"}
        </p>
        <span className="font-mono text-[8px] text-muted">negative share ↑</span>
      </div>

      <div className="mt-1 flex gap-2">
        <div className="relative w-7 shrink-0" aria-hidden>
          {[0, 25, 50, 75, 100].map((tick) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2 font-mono text-[8px] tabular-nums text-muted"
              style={{ bottom: `${y(tick).toFixed(2)}%` }}
            >
              {tick}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative h-[210px]">
            {[0, 25, 50, 75, 100].map((tick) => (
              <div
                key={tick}
                className="pointer-events-none absolute inset-x-0 border-t"
                style={{
                  bottom: `${y(tick).toFixed(2)}%`,
                  borderColor: tick === 0 ? "rgba(25,26,35,0.16)" : "rgba(25,26,35,0.06)",
                }}
                aria-hidden
              />
            ))}
            {ticks.map((tick) => (
              <div
                key={tick}
                className="pointer-events-none absolute inset-y-0 border-l"
                style={{
                  left: `${x(tick).toFixed(2)}%`,
                  borderColor: tick === 25 ? "rgba(217,100,74,0.35)" : "rgba(25,26,35,0.05)",
                }}
                aria-hidden
              />
            ))}

            {places.map((place) => {
              const active = selectedCity === place.name;
              const inState = selectedState === place.name || selectedState === place.state;
              const dim = (selectedCity !== "ALL" && !active) || (selectedCity === "ALL" && selectedState !== "ALL" && !inState);
              const radius = 6 + place.confidence * 4;
              const tone = place.negativeShare >= 0.45 ? "coral" : place.positiveShare >= 0.4 ? "sage" : "ink";
              return (
                <button
                  key={place.name}
                  type="button"
                  onMouseEnter={() => setHover(place)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(place)}
                  onBlur={() => setHover(null)}
                  onClick={() => onSelect(place.name)}
                  aria-pressed={active}
                  aria-label={`${place.name}: ${place.total} observations, ${formatPercent(
                    place.negativeShare * 100,
                    0
                  )} negative, ${confidencePercent(place.confidence)} percent confidence`}
                  className={cn(
                    "absolute grid h-6 w-6 -translate-x-1/2 translate-y-1/2 place-items-center rounded-full outline-none",
                    active && "z-10"
                  )}
                  style={{
                    left: `${x(place.total).toFixed(2)}%`,
                    bottom: `${y(place.negativeShare * 100).toFixed(2)}%`,
                    opacity: dim ? 0.2 : 1,
                  }}
                >
                  <span
                    className="rounded-full transition-transform hover:scale-110"
                    style={{
                      width: `${(radius * 2).toFixed(1)}px`,
                      height: `${(radius * 2).toFixed(1)}px`,
                      background: `color-mix(in srgb, ${
                        tone === "coral" ? CHART_COLORS.coral : tone === "sage" ? CHART_COLORS.sage : CHART_COLORS.ink
                      } 28%, transparent)`,
                      border: `1px solid ${tone === "coral" ? CHART_COLORS.coral : tone === "sage" ? CHART_COLORS.sage : CHART_COLORS.ink}`,
                      boxShadow: active ? `0 0 0 3px ${CHART_COLORS.lime}` : undefined,
                    }}
                  />
                  {place.total >= 10 || active ? (
                    <span className="pointer-events-none absolute left-1/2 top-full mt-0.5 hidden -translate-x-1/2 whitespace-nowrap font-mono text-[7.5px] text-muted sm:block">
                      {place.name}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="relative mt-1 h-4">
            {ticks.map((tick, index) => (
              <span
                key={tick}
                className={cn(
                  "absolute font-mono text-[8px] tabular-nums text-muted",
                  index === 0 ? "" : index === ticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2"
                )}
                style={{ left: `${x(tick).toFixed(2)}%` }}
              >
                {tick}
              </span>
            ))}
            <span className="absolute right-0 top-3 font-mono text-[8px] text-muted/70">sample size (√) →</span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1 font-mono text-[8px] text-muted">
              <span className="h-2 w-2 rounded-full bg-sage" /> positive-heavy
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[8px] text-muted">
              <span className="h-2 w-2 rounded-full bg-coral" /> negative-heavy
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[8px] text-muted">
              <span className="h-2 w-2 rounded-full bg-ink" /> mixed
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
