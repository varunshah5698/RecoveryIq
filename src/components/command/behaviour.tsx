"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CalendarDays, MapPin, MessageSquareText, Radio, Search } from "lucide-react";
import { useBoard } from "@/components/command/context";
import { Panel, Segmented, Switch } from "@/components/command/ui";
import { CHART_COLORS } from "@/lib/chart-colors";
import { cn, formatINR, formatNumber, formatPercent } from "@/lib/utils";

const compact = (value: number) => formatINR(value, { compact: true });

/* --------------------------------------------------------------- channels */

export function ChannelPanel() {
  const board = useBoard();
  const [metric, setMetric] = useState<"rate" | "recovery">("rate");
  const [selected, setSelected] = useState<string | null>(null);
  const rows = board.data.channelPerf;
  const valueOf = (row: (typeof rows)[number]) => (metric === "rate" ? row.successRate : row.recovery);
  const max = Math.max(1, ...rows.map(valueOf));
  const focus = rows.find((row) => row.channel === selected) ?? null;

  return (
    <Panel
      id="channels"
      className="xl:col-span-4"
      eyebrow="Routing"
      title="Channel performance"
      description="Field recovery against digital self-cure."
      action={
        <Segmented<"rate" | "recovery">
          label="Channel metric"
          value={metric}
          options={[
            { value: "rate", label: "Rate" },
            { value: "recovery", label: "₹" },
          ]}
          onChange={setMetric}
        />
      }
      footnote={focus ? `${focus.channel === "FIELD" ? "Field" : "Digital"} · ${focus.recovered} of ${focus.cases} accounts recovered` : "Click a channel for its detail."}
    >
      <div className="flex flex-1 flex-col justify-center gap-3">
        {rows.map((row) => {
          const active = selected === row.channel;
          return (
            <button
              key={row.channel}
              type="button"
              onClick={() => setSelected(active ? null : row.channel)}
              aria-pressed={active}
              className={cn(
                "rounded-xl border p-2 text-left transition-colors",
                active ? "border-ink bg-mist/70" : "border-transparent hover:bg-mist/50"
              )}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-medium">
                  {row.channel === "FIELD" ? "Field recovery" : "Digital self-cure"}
                </span>
                <span className="num font-mono text-[11px] font-semibold tabular-nums">
                  {metric === "rate" ? formatPercent(row.successRate, 0) : compact(row.recovery)}
                </span>
              </span>
              <span className="mt-1 flex h-2 overflow-hidden rounded-[2px] bg-ink/[0.05]">
                <span
                  className="h-full rounded-[2px] transition-[width] duration-500"
                  style={{
                    width: `${Math.max(2, (valueOf(row) / max) * 100)}%`,
                    background: row.channel === "FIELD" ? CHART_COLORS.ink : CHART_COLORS.limeDeep,
                  }}
                />
              </span>
              <span className="mt-1 flex items-center justify-between font-mono text-[8.5px] text-muted">
                <span>{row.recovered}/{row.cases} recovered</span>
                <span className="num">{compact(row.recovery)}</span>
              </span>
            </button>
          );
        })}
      </div>

      {focus ? (
        <div className="mt-auto grid grid-cols-2 gap-2 border-t border-ink/10 pt-2">
          <div>
            <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">Share of open cases</p>
            <p className="num text-[12px] font-medium tabular-nums">
              {formatPercent((focus.cases / Math.max(1, board.data.totalCases)) * 100, 0)}
            </p>
          </div>
          <div>
            <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">Recovery in window</p>
            <p className="num text-[12px] font-medium tabular-nums">{compact(focus.recovery)}</p>
          </div>
        </div>
      ) : null}
    </Panel>
  );
}

/* --------------------------------------------------------------- promises */

const PTP_COLORS: Record<string, string> = {
  ACTIVE: CHART_COLORS.ink,
  FULFILLED: CHART_COLORS.sage,
  BROKEN: CHART_COLORS.coral,
  RESCHEDULED: CHART_COLORS.amber,
  CANCELLED: "#C9C9CE",
};

export function PromisePanel() {
  const board = useBoard();
  const [selected, setSelected] = useState<string | null>(null);
  const rows = board.data.ptp.filter((row) => row.count > 0 || row.status === "BROKEN");
  const total = rows.reduce((sum, row) => sum + row.count, 0) || 1;
  const active = rows.find((row) => row.status === selected) ?? null;

  return (
    <Panel
      id="promises"
      className="xl:col-span-4"
      eyebrow="Commitments"
      title="Promise outcomes"
      description="Every promise-to-pay by final state."
      action={
        <button
          type="button"
          onClick={() => {
            board.setQueueFilter("PROMISE");
            document.getElementById("queue")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          className="inline-flex items-center gap-1 rounded-full border border-ink/12 px-2 py-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-muted hover:border-ink/30 hover:text-ink"
        >
          queue <ArrowUpRight className="h-2.5 w-2.5" />
        </button>
      }
      footnote={`${formatNumber(total)} promises in scope · ${formatPercent((rows.find((row) => row.status === "BROKEN")?.count ?? 0) / total * 100, 0)} broken`}
    >
      <div className="flex h-4 overflow-hidden rounded-[2px]">
        {rows.map((row) => (
          <button
            key={row.status}
            type="button"
            onMouseEnter={() => setSelected(row.status)}
            onMouseLeave={() => setSelected(null)}
            onClick={() => setSelected(selected === row.status ? null : row.status)}
            style={{ width: `${(row.count / total) * 100}%`, background: PTP_COLORS[row.status] ?? "#C9C9CE" }}
            title={`${row.status}: ${row.count}`}
            aria-label={`${row.status} promises: ${row.count}`}
            className="h-full transition-opacity first:rounded-l-[2px] last:rounded-r-[2px] hover:opacity-80"
          />
        ))}
      </div>

      <div className="mt-2 flex-1 space-y-0.5">
        {rows.map((row) => {
          const isActive = selected === row.status;
          return (
            <button
              key={row.status}
              type="button"
              onClick={() => setSelected(isActive ? null : row.status)}
              onMouseEnter={() => setSelected(row.status)}
              onMouseLeave={() => setSelected(null)}
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors",
                isActive ? "bg-mist" : "hover:bg-mist/60"
              )}
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: PTP_COLORS[row.status] }} />
              <span className="min-w-0 flex-1 truncate text-[10px] capitalize text-ink/70">{row.status.toLowerCase()}</span>
              <span className="num font-mono text-[9px] tabular-nums">{formatNumber(row.count)}</span>
              <span className="num w-[46px] shrink-0 text-right font-mono text-[8.5px] tabular-nums text-muted">
                {compact(row.amount)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-auto rounded-lg bg-ink px-2.5 py-2 text-white">
        <p className="text-[9.5px] leading-snug">
          {active ? (
            <>
              <span className="font-semibold capitalize">{active.status.toLowerCase()}</span> · {formatNumber(active.count)} promises ·{" "}
              {compact(active.amount)} promised
              {active.status === "BROKEN" ? (
                <span className="text-white/50"> — broken promises are routed to the queue automatically.</span>
              ) : null}
            </>
          ) : (
            <>Hover a band for its count and promised value.</>
          )}
        </p>
      </div>
    </Panel>
  );
}

/* --------------------------------------------------------------- weekday */

export function WeekdayPanel() {
  const board = useBoard();
  const [selected, setSelected] = useState<string | null>(null);
  const rows = board.data.weekday;
  const max = Math.max(1, ...rows.map((row) => row.recovery));
  const total = rows.reduce((sum, row) => sum + row.recovery, 0) || 1;
  const peak = rows.reduce((top, row) => (row.recovery > top.recovery ? row : top), rows[0]);
  const active = rows.find((row) => row.day === selected) ?? null;

  return (
    <Panel
      id="weekday"
      className="xl:col-span-4"
      eyebrow="Timing"
      title="Day-of-week rhythm"
      description="Where verified payments actually land."
      action={
        <span className="inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-muted">
          <CalendarDays className="h-3 w-3" /> peak {peak?.day}
        </span>
      }
      footnote="Six months of verified payments. A Sunday spike usually means weekend UPI clearing, not new field activity."
    >
      <div className="flex flex-1 items-end gap-1.5">
        {rows.map((row) => {
          const isActive = selected === row.day;
          const ratio = row.recovery / max;
          return (
            <button
              key={row.day}
              type="button"
              onClick={() => setSelected(isActive ? null : row.day)}
              onMouseEnter={() => setSelected(row.day)}
              onMouseLeave={() => setSelected(null)}
              className="group flex h-full min-w-0 flex-1 flex-col justify-end"
              aria-pressed={isActive}
              aria-label={`${row.day}: ${compact(row.recovery)}`}
            >
              <span className={cn("num mb-1 text-center font-mono text-[8px] tabular-nums", isActive ? "text-ink" : "text-muted")}>
                {Math.round((row.recovery / total) * 100)}%
              </span>
              <span
                className={cn(
                  "w-full rounded-t-[3px] transition-all duration-300",
                  isActive ? "bg-lime-deep" : row.recovery === peak.recovery ? "bg-ink" : "bg-ink/25 group-hover:bg-ink/45"
                )}
                style={{ height: `${Math.max(4, ratio * 100)}%` }}
              />
              <span className={cn("mt-1 border-t pt-1 text-center font-mono text-[8.5px]", isActive ? "border-ink text-ink" : "border-ink/10 text-muted")}>
                {row.day}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2 border-t border-ink/10 pt-2">
        <div>
          <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">{active ? active.day : "Week"}</p>
          <p className="num text-[12px] font-medium tabular-nums">{compact(active ? active.recovery : total)}</p>
        </div>
        <div>
          <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">Payments</p>
          <p className="num text-[12px] font-medium tabular-nums">
            {formatNumber(active ? active.payments : rows.reduce((sum, row) => sum + row.payments, 0))}
          </p>
        </div>
        <div>
          <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">Avg ticket</p>
          <p className="num text-[12px] font-medium tabular-nums">
            {active && active.payments > 0 ? compact(active.recovery / active.payments) : "—"}
          </p>
        </div>
      </div>
    </Panel>
  );
}

/* --------------------------------------------------------------- sentiment */

const SENTIMENT_COLORS: Record<string, string> = {
  POSITIVE: CHART_COLORS.sage,
  NEUTRAL: CHART_COLORS.amber,
  NEGATIVE: CHART_COLORS.coral,
  UNKNOWN: "#C9C9CE",
};

export function SentimentPanel() {
  const board = useBoard();
  const rows = board.data.sentimentMix;
  const total = rows.reduce((sum, row) => sum + row.count, 0) || 1;
  const active = board.sentiment;
  const states = board.data.sentimentStates;

  return (
    <Panel
      id="sentiment"
      className="xl:col-span-4"
      eyebrow="Voice of borrower"
      title="Sentiment mix"
      description="Rule-classified contact notes, not a model guess."
      action={
        <span className="inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-muted">
          <MessageSquareText className="h-3 w-3" /> {formatNumber(total)}
        </span>
      }
      footnote="States appear only where the sample is large enough (4+ records). Small samples are hidden."
    >
      <div className="flex h-3 overflow-hidden rounded-[2px]">
        {rows.map((row) => (
          <button
            key={row.label}
            type="button"
            onClick={() => board.setSentiment(active === row.label ? null : row.label)}
            aria-pressed={active === row.label}
            aria-label={`${row.label}: ${row.count}`}
            style={{
              width: `${(row.count / total) * 100}%`,
              background: SENTIMENT_COLORS[row.label],
              opacity: active && active !== row.label ? 0.3 : 1,
            }}
            className="h-full transition-opacity"
          />
        ))}
      </div>

      <div className="mt-2 flex flex-wrap gap-1">
        {rows.map((row) => (
          <button
            key={row.label}
            type="button"
            onClick={() => board.setSentiment(active === row.label ? null : row.label)}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.04em] transition-colors",
              active === row.label ? "border-ink bg-ink text-white" : "border-ink/10 text-muted hover:border-ink/30 hover:text-ink"
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: SENTIMENT_COLORS[row.label] }} />
            {row.label.toLowerCase()} {Math.round((row.count / total) * 100)}%
          </button>
        ))}
      </div>

      <div className="mt-2 flex-1 space-y-1 overflow-y-auto scrollbar-thin" style={{ maxHeight: 150 }}>
        <div className="flex items-center justify-between font-mono text-[7.5px] uppercase tracking-[0.05em] text-muted">
          <span>{active === "NEGATIVE" ? "Most negative states" : "Highest negative share"}</span>
          <span>share</span>
        </div>
        {states.map((state) => (
          <div key={state.state} className="flex items-center gap-1.5">
            <span className="w-[52px] shrink-0 truncate text-[9.5px] text-ink/70">{state.state}</span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-ink/[0.06]">
              <div
                className="h-full rounded-full bg-coral"
                style={{ width: `${Math.max(2, state.negativeShare)}%` }}
              />
            </div>
            <span className="num w-[58px] shrink-0 text-right font-mono text-[8.5px] tabular-nums text-muted">
              {state.negativeShare.toFixed(0)}% · {formatNumber(state.total)}
            </span>
          </div>
        ))}
        {states.length === 0 ? <p className="py-4 text-center text-[9.5px] text-muted">No state has a sufficient sample.</p> : null}
      </div>
    </Panel>
  );
}

/* ----------------------------------------------------------------- scatter */

export function ScatterPanel() {
  const board = useBoard();
  const router = useRouter();
  const [hover, setHover] = useState<number | null>(null);
  const points = board.data.scatter.filter(
    (point) => board.scatterChannel === "ALL" || point.channel === board.scatterChannel
  );
  const maxOutstanding = Math.max(1, ...points.map((point) => point.outstanding));
  const width = 640;
  const height = 258;
  const padL = 44;
  const padR = 12;
  const padT = 10;
  const padB = 24;
  const x = (risk: number) => padL + (risk / 100) * (width - padL - padR);
  const y = (value: number) => height - padB - Math.sqrt(value / maxOutstanding) * (height - padT - padB);
  const active = hover != null ? points[hover] : null;
  const activeCase = active ? board.data.caseRows.find((record) => record.code === active.code) : null;

  return (
    <Panel
      id="scatter"
      className="xl:col-span-8"
      eyebrow="Dispersion"
      title="Risk against exposure"
      description="Every dot is an open case. The shaded corner is the priority zone."
      action={
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Segmented<"ALL" | "FIELD" | "DIGITAL">
            label="Scatter channel filter"
            value={board.scatterChannel}
            options={[
              { value: "ALL", label: "All" },
              { value: "FIELD", label: "Field" },
              { value: "DIGITAL", label: "Digital" },
            ]}
            onChange={board.setScatterChannel}
          />
          <Switch checked={board.scatterDpd} onChange={board.setScatterDpd} label="Size by DPD" />
        </div>
      }
      footnote={`${points.length} of ${board.data.scatter.length} sampled cases. Hover for the case file, click to open it.`}
    >
      <div className="relative flex-1">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full"
          role="img"
          aria-label="Risk score against outstanding exposure"
          onMouseLeave={() => setHover(null)}
        >
          <rect
            x={x(62)}
            y={padT}
            width={x(100) - x(62)}
            height={height - padB - padT}
            fill={CHART_COLORS.coral}
            opacity="0.07"
          />
          <text x={x(63)} y={padT + 12} fontSize="8" className="fill-[#D9644A] font-mono">
            PRIORITY ZONE
          </text>

          {[0, 25, 50, 75, 100].map((risk) => (
            <g key={risk}>
              <line x1={x(risk)} x2={x(risk)} y1={padT} y2={height - padB} stroke="#EDEDF0" strokeDasharray="3 5" />
              <text x={x(risk)} y={height - 8} textAnchor="middle" fontSize="8" className="fill-[#8A8B96] font-mono">
                {risk}
              </text>
            </g>
          ))}
          {[0.25, 0.5, 0.75, 1].map((fraction) => (
            <g key={fraction}>
              <line x1={padL} x2={width - padR} y1={y(maxOutstanding * fraction)} y2={y(maxOutstanding * fraction)} stroke="#EDEDF0" strokeDasharray="3 5" />
              <text x={padL - 6} y={y(maxOutstanding * fraction) + 3} textAnchor="end" fontSize="8" className="fill-[#8A8B96] font-mono">
                {compact(maxOutstanding * fraction)}
              </text>
            </g>
          ))}

          {points.map((point, index) => (
            <circle
              key={`${point.code}-${index}`}
              cx={x(point.risk)}
              cy={y(point.outstanding)}
              r={board.scatterDpd ? 2.2 + (point.dpd / 180) * 4 : 3.1}
              fill={point.channel === "DIGITAL" ? CHART_COLORS.limeDeep : CHART_COLORS.ink}
              fillOpacity={hover === index ? 1 : 0.55}
              stroke={hover === index ? "#191A23" : "none"}
              strokeWidth="1.2"
              className="cursor-pointer transition-opacity"
              onMouseEnter={() => setHover(index)}
              onClick={() => {
                const match = board.data.caseRows.find((record) => record.code === point.code);
                if (match) router.push(`/portfolio/${match.id}`);
              }}
            />
          ))}
        </svg>

        {active ? (
          <div className="pointer-events-none absolute right-1 top-1 z-10 w-[160px] rounded-xl border border-ink/15 bg-white/95 px-2.5 py-2 shadow-lg backdrop-blur">
            <p className="font-mono text-[8.5px] text-muted">{active.code}</p>
            <p className="num mt-0.5 text-[12px] font-semibold tabular-nums">{compact(active.outstanding)}</p>
            <p className="font-mono text-[8px] text-muted">
              risk {active.risk} · {active.dpd} DPD · {active.channel.toLowerCase()}
            </p>
            {activeCase ? (
              <p className="mt-1 truncate text-[9px] font-medium text-ink/70">{activeCase.borrower}</p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-1 flex items-center gap-3 font-mono text-[8px] uppercase tracking-[0.05em] text-muted">
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-ink" /> field
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-lime-deep" /> digital
        </span>
        <span className="ml-auto">x · risk score</span>
        <span>y · outstanding (√ scale)</span>
      </div>
    </Panel>
  );
}

/* --------------------------------------------------------------------- geo */

export function GeoPanel() {
  const board = useBoard();
  const [query, setQuery] = useState("");
  const [metric, setMetric] = useState<"recovery" | "payments">("recovery");
  const rows = useMemo(() => {
    const filtered = board.data.geo.filter((row) => row.state.toLowerCase().includes(query.toLowerCase()));
    return board.geoSorted ? filtered : [...filtered].sort((a, b) => a.state.localeCompare(b.state));
  }, [board.data.geo, board.geoSorted, query]);
  const max = Math.max(1, ...rows.map((row) => row[metric]));

  return (
    <Panel
      id="geo"
      className="xl:col-span-4"
      eyebrow="Geography"
      title="Recovery by state"
      description="Where the cash is coming from."
      action={
        <Segmented<"recovery" | "payments">
          label="Geo metric"
          value={metric}
          options={[
            { value: "recovery", label: "₹" },
            { value: "payments", label: "Pmts" },
          ]}
          onChange={setMetric}
        />
      }
      footnote="Only states with verified payments in the window appear. No projected geography."
    >
      <div className="flex items-center gap-1.5">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a state…"
            className="h-7 w-full rounded-full border border-ink/12 bg-white pl-7 pr-2 text-[10px] outline-none focus:border-ink"
            aria-label="Search states"
          />
        </div>
        <button
          type="button"
          onClick={() => board.setGeoSorted(!board.geoSorted)}
          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-ink/12 px-2 font-mono text-[8px] uppercase tracking-[0.04em] text-muted hover:border-ink/30 hover:text-ink"
          aria-pressed={board.geoSorted}
        >
          {board.geoSorted ? "by value" : "A–Z"}
        </button>
      </div>

      <ul className="mt-1.5 flex-1 space-y-1 overflow-y-auto scrollbar-thin" style={{ maxHeight: 208 }}>
        {rows.map((row) => (
          <li key={row.state}>
            <div className="flex items-center gap-1.5">
              <span className="w-[62px] shrink-0 truncate text-[9.5px] text-ink/70">{row.state}</span>
              <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-ink/[0.06]">
                <div
                  className={cn("h-full rounded-full", metric === "recovery" ? "bg-ink/75" : "bg-lime-deep")}
                  style={{ width: `${Math.max(2, (row[metric] / max) * 100)}%` }}
                />
              </div>
              <span className="num w-[58px] shrink-0 text-right font-mono text-[8.5px] tabular-nums">
                {metric === "recovery" ? compact(row.recovery) : formatNumber(row.payments)}
              </span>
            </div>
          </li>
        ))}
        {rows.length === 0 ? (
          <li className="flex items-center justify-center py-6 text-[9.5px] text-muted">
            <MapPin className="mr-1 h-3 w-3 opacity-40" /> No state matches that search.
          </li>
        ) : null}
      </ul>

      <div className="mt-auto flex items-center justify-between border-t border-ink/10 pt-2 font-mono text-[8px] uppercase tracking-[0.05em] text-muted">
        <span className="inline-flex items-center gap-1">
          <Radio className="h-2.5 w-2.5" /> {rows.length} states
        </span>
        <span className="num">{compact(rows.reduce((sum, row) => sum + row.recovery, 0))} total</span>
      </div>
    </Panel>
  );
}
