"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Flame, MousePointerClick, RotateCcw, Send, Wallet } from "lucide-react";
import { CHART_COLORS } from "@/lib/chart-colors";
import { cn, formatINR, formatNumber, formatPercent } from "@/lib/utils";

export interface DigitalMessageEvent {
  id: string;
  channel: string;
  status: string;
  cost: number;
  createdAt: string;
}

export interface DigitalCampaignSummary {
  id: string;
  name: string;
  channel: string;
  status: string;
  sent: number;
  delivered: number;
  clicked: number;
  failed: number;
  paid: number;
  cost: number;
  createdAt: string;
}

const CHANNELS = ["SMS", "WHATSAPP", "EMAIL"] as const;
const CHANNEL_META: Record<string, { label: string; color: string }> = {
  SMS: { label: "SMS", color: CHART_COLORS.ink },
  WHATSAPP: { label: "WhatsApp", color: CHART_COLORS.sage },
  EMAIL: { label: "Email", color: CHART_COLORS.amber },
};
const STAGES = [
  { key: "sent", label: "Attempted", color: CHART_COLORS.ink },
  { key: "delivered", label: "Delivered", color: CHART_COLORS.sky },
  { key: "clicked", label: "Clicked", color: CHART_COLORS.limeDeep },
  { key: "paid", label: "Sandbox paid", color: CHART_COLORS.sage },
] as const;
const DAY = 86_400_000;
const RANGES = [
  { key: 7, label: "7D" },
  { key: 30, label: "30D" },
  { key: 0, label: "All" },
] as const;
const HEAT_COLS = ["00", "03", "06", "09", "12", "15", "18", "21"];
const HEAT_ROWS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const STATUS_COLORS: Record<string, string> = {
  CLICKED: CHART_COLORS.limeDeep,
  DELIVERED: CHART_COLORS.sage,
  FAILED: CHART_COLORS.coral,
  IN_FLIGHT: CHART_COLORS.grey,
};

const axis = { fontSize: 9.5, fill: "#6B6C78" } as const;

const isDelivered = (status: string) => status === "DELIVERED" || status === "CLICKED";
const isClick = (status: string) => status === "CLICKED";

function dayLabel(date: Date) {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(date);
}

/* ------------------------------------------------------------------ tooltip */

function EventTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const delivered = (row.delivered ?? 0) + (row.clicked ?? 0);
  return (
    <div className="min-w-[168px] rounded-xl border border-ink/70 bg-ink px-3 py-2 text-white shadow-xl">
      <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-white/40">
        {label} · {row.total} events
      </p>
      <div className="mt-1.5 space-y-1">
        {[
          { key: "delivered", label: "Delivered", color: STATUS_COLORS.DELIVERED },
          { key: "clicked", label: "Clicked", color: STATUS_COLORS.CLICKED },
          { key: "failed", label: "Failed", color: STATUS_COLORS.FAILED },
          { key: "pending", label: "In flight", color: STATUS_COLORS.IN_FLIGHT },
        ].map((series) => (
          <p key={series.key} className="flex items-center justify-between gap-3 text-[10px]">
            <span className="flex items-center gap-1.5 text-white/55">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: series.color }} />
              {series.label}
            </span>
            <span className="num font-semibold text-white">{(row as Record<string, number>)[series.key] ?? 0}</span>
          </p>
        ))}
      </div>
      <p className="mt-1.5 flex items-center justify-between border-t border-white/10 pt-1.5 font-mono text-[8px] uppercase tracking-[0.08em] text-white/40">
        <span>click-through</span>
        <span className="text-lime">{delivered ? formatPercent((row.clicked / delivered) * 100, 1) : "—"}</span>
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ board */

export function DigitalIntelligence({
  messages,
  campaigns,
}: {
  messages: DigitalMessageEvent[];
  campaigns: DigitalCampaignSummary[];
}) {
  const [channel, setChannel] = useState<"ALL" | string>("ALL");
  const [range, setRange] = useState(30);
  const [stage, setStage] = useState<string | null>("delivered");
  const [pinnedDay, setPinnedDay] = useState<string | null>(null);
  const [heatHover, setHeatHover] = useState<{ row: number; col: number } | null>(null);
  const [heatPinned, setHeatPinned] = useState<{ row: number; col: number } | null>(null);
  const [hoverChannel, setHoverChannel] = useState<string | null>(null);

  const anchor = useMemo(() => {
    const stamps = [
      ...messages.map((message) => new Date(message.createdAt).getTime()),
      ...campaigns.map((campaign) => new Date(campaign.createdAt).getTime()),
    ];
    return stamps.length ? Math.max(...stamps) : 0;
  }, [messages, campaigns]);

  const cutoff = range ? anchor - (range - 1) * DAY : 0;
  const viewMessages = useMemo(
    () =>
      messages.filter(
        (message) =>
          (channel === "ALL" || message.channel === channel) &&
          new Date(message.createdAt).getTime() >= cutoff
      ),
    [messages, channel, cutoff]
  );

  const viewCampaigns = useMemo(
    () =>
      campaigns.filter(
        (campaign) =>
          (channel === "ALL" || campaign.channel === channel) &&
          new Date(campaign.createdAt).getTime() >= cutoff
      ),
    [campaigns, channel, cutoff]
  );

  const channelMessages = useMemo(
    () => messages.filter((message) => new Date(message.createdAt).getTime() >= cutoff),
    [messages, cutoff]
  );

  const totals = useMemo(
    () =>
      viewCampaigns.reduce(
        (acc, campaign) => ({
          sent: acc.sent + campaign.sent,
          delivered: acc.delivered + campaign.delivered,
          clicked: acc.clicked + campaign.clicked,
          failed: acc.failed + campaign.failed,
          paid: acc.paid + campaign.paid,
          cost: acc.cost + campaign.cost,
        }),
        { sent: 0, delivered: 0, clicked: 0, failed: 0, paid: 0, cost: 0 }
      ),
    [viewCampaigns]
  );

  const events = {
    total: viewMessages.length,
    delivered: viewMessages.filter((message) => isDelivered(message.status)).length,
    clicked: viewMessages.filter((message) => isClick(message.status)).length,
    failed: viewMessages.filter((message) => message.status === "FAILED").length,
    pending: viewMessages.filter((message) => message.status === "SENT" || message.status === "QUEUED").length,
  };

  const funnel = STAGES.map((entry) => ({
    ...entry,
    value: totals[entry.key],
  }));
  const top = Math.max(1, funnel[0].value);
  const selectedStage = funnel.find((entry) => entry.key === stage) ?? funnel[0];
  const selectedIndex = funnel.findIndex((entry) => entry.key === selectedStage.key);
  const previous = selectedIndex > 0 ? funnel[selectedIndex - 1] : null;
  const conversion = previous && previous.value ? (selectedStage.value / previous.value) * 100 : null;

  /* ---------------------------------------------------------- daily trend */
  const daily = useMemo(() => {
    if (!viewMessages.length) return [];
    const startStamp =
      range === 0
        ? new Date(
            Math.min(...viewMessages.map((message) => new Date(message.createdAt).getTime()))
          ).setHours(0, 0, 0, 0)
        : anchor - (range - 1) * DAY;
    const start = new Date(startStamp).setHours(0, 0, 0, 0);
    const end = new Date(anchor).setHours(0, 0, 0, 0);
    const buckets = new Map<number, { delivered: number; clicked: number; failed: number; pending: number }>();
    for (let cursor = start; cursor <= end; cursor += DAY) {
      buckets.set(cursor, { delivered: 0, clicked: 0, failed: 0, pending: 0 });
    }
    for (const message of viewMessages) {
      const at = new Date(message.createdAt).setHours(0, 0, 0, 0);
      const bucket = buckets.get(at);
      if (!bucket) continue;
      if (message.status === "CLICKED") bucket.clicked += 1;
      else if (message.status === "DELIVERED") bucket.delivered += 1;
      else if (message.status === "FAILED") bucket.failed += 1;
      else bucket.pending += 1;
    }
    return Array.from(buckets.entries()).map(([stamp, value]) => ({
      label: dayLabel(new Date(stamp)),
      ...value,
      total: value.delivered + value.clicked + value.failed + value.pending,
    }));
  }, [viewMessages, range, anchor]);

  const pinned = daily.find((row) => row.label === pinnedDay) ?? null;
  const peak = daily.reduce(
    (best, row) => (row.total > (best?.total ?? 0) ? row : best),
    daily[0] ?? null
  );

  /* ---------------------------------------------------------- heatmap */
  const heatGrid = useMemo(() => {
    const grid = Array.from({ length: 7 }, () => Array.from({ length: 8 }, () => 0));
    for (const message of viewMessages) {
      const date = new Date(message.createdAt);
      const row = (date.getDay() + 6) % 7;
      const col = Math.floor(date.getHours() / 3);
      grid[row][col] += 1;
    }
    return grid;
  }, [viewMessages]);
  const heatMax = Math.max(1, ...heatGrid.flat());
  const heat = heatPinned ?? heatHover;
  const heatCell = heat === null ? null : { row: heat.row, col: heat.col, value: heatGrid[heat.row][heat.col] };
  const heatEvents =
    heatCell === null
      ? []
      : viewMessages.filter((message) => {
          const date = new Date(message.createdAt);
          return (date.getDay() + 6) % 7 === heatCell.row && Math.floor(date.getHours() / 3) === heatCell.col;
        });

  /* ---------------------------------------------------------- channel split */
  const channelRows = CHANNELS.map((key) => {
    const rows = channelMessages.filter((message) => message.channel === key);
    const delivered = rows.filter((message) => isDelivered(message.status)).length;
    const clicked = rows.filter((message) => isClick(message.status)).length;
    const failed = rows.filter((message) => message.status === "FAILED").length;
    return {
      key,
      label: CHANNEL_META[key].label,
      color: CHANNEL_META[key].color,
      total: rows.length,
      delivered,
      clicked,
      failed,
      ctr: delivered ? (clicked / delivered) * 100 : 0,
    };
  });
  const channelEventTotal = channelRows.reduce((sum, row) => sum + row.total, 0);
  const channelTotal = Math.max(1, channelEventTotal);
  const hovered = channelRows.find((row) => row.key === hoverChannel) ?? null;
  const focusChannel = hovered ?? (channel === "ALL" ? null : channelRows.find((row) => row.key === channel) ?? null);
  const donutData = channelRows.filter((row) => row.total > 0);

  const statusMix = [
    { key: "clicked", label: "Clicked", value: events.clicked, color: STATUS_COLORS.CLICKED },
    { key: "delivered", label: "Delivered", value: events.delivered - events.clicked, color: STATUS_COLORS.DELIVERED },
    { key: "failed", label: "Failed", value: events.failed, color: STATUS_COLORS.FAILED },
    { key: "pending", label: "In flight", value: events.pending, color: STATUS_COLORS.IN_FLIGHT },
  ].filter((row) => row.value > 0);

  const filtersActive = channel !== "ALL" || range !== 30;
  const reset = () => {
    setChannel("ALL");
    setRange(30);
    setStage("delivered");
    setPinnedDay(null);
    setHeatHover(null);
    setHeatPinned(null);
    setHoverChannel(null);
  };

  return (
    <section className="overflow-hidden rounded-[26px] border border-ink/15 bg-white">
      {/* ---------------------------------------------------------- toolbar */}
      <div className="flex flex-col gap-3 border-b border-ink/10 bg-[#FAFAFA] px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted">
            Interactive · cross-filtered
          </p>
          <h2 className="mt-1 text-[15px] font-semibold tracking-tight">Digital signal board</h2>
          <p className="mt-0.5 text-[10.5px] text-muted">
            Hover any mark. Click a funnel stage, a day, a heat cell or a channel to pin it.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-full border border-ink/10 bg-white p-0.5">
            <button
              onClick={() => setChannel("ALL")}
              aria-pressed={channel === "ALL"}
              className={cn(
                "rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-colors",
                channel === "ALL" ? "bg-ink text-white" : "text-muted hover:text-ink"
              )}
            >
              All
            </button>
            {CHANNELS.map((key) => (
              <button
                key={key}
                onClick={() => setChannel((current) => (current === key ? "ALL" : key))}
                aria-pressed={channel === key}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-colors",
                  channel === key ? "bg-ink text-white" : "text-muted hover:text-ink"
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: CHANNEL_META[key].color }} />
                {CHANNEL_META[key].label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-0.5 rounded-full border border-ink/10 bg-white p-0.5">
            {RANGES.map((option) => (
              <button
                key={option.key}
                onClick={() => setRange(option.key)}
                aria-pressed={range === option.key}
                className={cn(
                  "rounded-full px-2.5 py-1 font-mono text-[9.5px] font-semibold transition-colors",
                  range === option.key ? "bg-lime text-ink" : "text-muted hover:text-ink"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          {filtersActive ? (
            <button
              onClick={reset}
              className="inline-flex items-center gap-1 rounded-full border border-ink/10 bg-white px-2.5 py-1 text-[10px] font-medium text-muted transition-colors hover:border-ink/40 hover:text-ink"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          ) : null}
        </div>
      </div>

      {/* ---------------------------------------------------------- filtered KPIs */}
      <div
        className="grid grid-cols-2 divide-x divide-ink/10 border-b border-ink/10 sm:grid-cols-3 xl:grid-cols-6"
        aria-live="polite"
      >
        {[
          { label: "Attempted", value: formatNumber(totals.sent), note: `${viewCampaigns.length} campaigns`, icon: Send },
          {
            label: "Delivery",
            value: totals.sent ? formatPercent((totals.delivered / totals.sent) * 100, 1) : "—",
            note: `${formatNumber(totals.delivered)} delivered`,
            icon: MousePointerClick,
          },
          {
            label: "Click-through",
            value: totals.delivered ? formatPercent((totals.clicked / totals.delivered) * 100, 1) : "—",
            note: `${formatNumber(totals.clicked)} clicks`,
            icon: Flame,
          },
          {
            label: "Conversions",
            value: formatNumber(totals.paid),
            note: "sandbox paid",
            icon: MousePointerClick,
          },
          {
            label: "Spend",
            value: formatINR(totals.cost, { compact: true }),
            note: "campaign cost",
            icon: Wallet,
          },
          {
            label: "Cost / conversion",
            value: totals.paid ? formatINR(totals.cost / totals.paid) : "—",
            note: "spend ÷ paid",
            icon: Wallet,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="px-3.5 py-2.5">
              <p className="flex items-center justify-between gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                {kpi.label}
                <Icon className="h-2.5 w-2.5 text-muted/60" />
              </p>
              <p className="num mt-1 text-[19px] font-semibold leading-none">{kpi.value}</p>
              <p className="mt-1 font-mono text-[8px] text-muted">{kpi.note}</p>
            </div>
          );
        })}
      </div>

      <div className="xl:grid xl:grid-cols-12">
        {/* ---------------------------------------------------------- funnel */}
        <div className="border-b border-ink/10 p-4 xl:col-span-4 xl:border-b-0 xl:border-r">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted">Campaign funnel</p>
              <h3 className="mt-1 text-[13px] font-semibold">Where messages leak</h3>
            </div>
            <span className="rounded-full bg-mist px-2 py-0.5 font-mono text-[8.5px] text-muted">
              {formatNumber(totals.sent)} sends
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {funnel.map((entry, index) => {
              const share = entry.value / top;
              const stepRate = index === 0 ? 100 : funnel[index - 1].value ? (entry.value / funnel[index - 1].value) * 100 : 0;
              const active = selectedStage.key === entry.key;
              return (
                <button
                  key={entry.key}
                  onClick={() => setStage(entry.key)}
                  aria-pressed={active}
                  className={cn(
                    "group w-full rounded-xl border px-2.5 py-2 text-left transition-all",
                    active ? "border-ink bg-mist/60" : "border-transparent hover:border-ink/15 hover:bg-mist/40"
                  )}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[10.5px] font-medium">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: entry.color }} />
                      {entry.label}
                    </span>
                    <span className="num text-[11.5px] font-semibold">
                      {formatNumber(entry.value)}
                      <span className="ml-1.5 font-mono text-[8.5px] font-normal text-muted">
                        {index === 0 ? "base" : formatPercent(stepRate, 0)}
                      </span>
                    </span>
                  </span>
                  <span className="mt-1.5 block h-4 overflow-hidden rounded-md bg-mist">
                    <span
                      className="flex h-full items-center rounded-md px-1.5 font-mono text-[7.5px] uppercase tracking-[0.06em] transition-[width] duration-500"
                      style={{
                        width: `${Math.max(entry.value ? 3 : 0, share * 100)}%`,
                        background: `linear-gradient(90deg, ${entry.color}, ${entry.color}bb)`,
                        color: entry.key === "sent" ? "rgba(255,255,255,0.85)" : "#191a23",
                      }}
                    >
                      {entry.value ? `${Math.round(share * 100)}%` : ""}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {totals.sent ? (
            <div className="mt-3 rounded-xl border border-ink/10 bg-mist/50 px-3 py-2">
              <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">
                {selectedStage.label} · {formatNumber(selectedStage.value)}
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed">
                {conversion === null
                  ? `${Math.round((selectedStage.value / top) * 100)}% of all attempted sends.`
                  : `${formatPercent(conversion, 1)} of ${previous?.label.toLowerCase()} · ${formatNumber(
                      Math.max(0, (previous?.value ?? 0) - selectedStage.value)
                    )} dropped.`}
              </p>
            </div>
          ) : (
            <p className="mt-3 rounded-xl border border-dashed border-ink/15 px-3 py-5 text-center text-[10px] text-muted">
              No campaigns in this filter. Widen the range or pick another channel.
            </p>
          )}
          <p className="mt-2 flex items-center gap-1 font-mono text-[8px] text-muted">
            <span className="h-1 w-1 rounded-full bg-lime-deep" /> campaign report · counts from campaign execution
          </p>
        </div>

        {/* ---------------------------------------------------------- trend */}
        <div className="border-b border-ink/10 p-4 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted">Message events</p>
              <h3 className="mt-1 text-[13px] font-semibold">Delivery rhythm</h3>
            </div>
            <div className="flex items-center gap-2">
              {pinned ? (
                <button
                  onClick={() => setPinnedDay(null)}
                  className="inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 font-mono text-[8.5px] text-lime"
                >
                  {pinned.label} · {pinned.total} events
                  <span className="text-white/50">×</span>
                </button>
              ) : (
                <span className="font-mono text-[8.5px] text-muted">
                  {peak ? `peak ${peak.label} · ${peak.total}` : "no events"}
                </span>
              )}
              <div className="hidden items-center gap-2 font-mono text-[8px] text-muted sm:flex">
                {[
                  { label: "delivered", color: STATUS_COLORS.DELIVERED },
                  { label: "clicked", color: STATUS_COLORS.CLICKED },
                  { label: "failed", color: STATUS_COLORS.FAILED },
                  { label: "in flight", color: STATUS_COLORS.IN_FLIGHT },
                ].map((series) => (
                  <span key={series.label} className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-[1px]" style={{ background: series.color }} />
                    {series.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div
            className="mt-2 h-[212px] w-full [&_.recharts-wrapper]:cursor-pointer"
            role="img"
            aria-label="Daily message events by status"
          >
            {daily.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={daily}
                  margin={{ top: 8, right: 4, bottom: 0, left: -16 }}
                  barCategoryGap="24%"
                  onClick={(state: any) => {
                    const label = state?.activeLabel;
                    if (label) setPinnedDay((current) => (current === label ? null : label));
                  }}
                >
                  <CartesianGrid stroke="#EDEDF0" vertical={false} />
                  <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                  <YAxis allowDecimals={false} tick={axis} axisLine={false} tickLine={false} width={34} />
                  <Tooltip content={<EventTip />} cursor={{ fill: "rgba(25,26,35,0.045)" }} />
                  <Bar dataKey="delivered" stackId="events" fill={STATUS_COLORS.DELIVERED} maxBarSize={26} />
                  <Bar dataKey="clicked" stackId="events" fill={STATUS_COLORS.CLICKED} maxBarSize={26} />
                  <Bar dataKey="failed" stackId="events" fill={STATUS_COLORS.FAILED} maxBarSize={26} />
                  <Bar dataKey="pending" stackId="events" fill={STATUS_COLORS.IN_FLIGHT} maxBarSize={26} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="dot-grid flex h-full items-center justify-center rounded-xl border border-dashed border-ink/15 text-[10px] text-muted">
                No message events in this range
              </div>
            )}
          </div>

          {pinned ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-ink/10 bg-mist/50 px-3 py-2 font-mono text-[9px] text-muted">
              <span className="uppercase tracking-[0.1em] text-ink">{pinned.label}</span>
              <span>delivered {pinned.delivered + pinned.clicked}</span>
              <span className="text-lime-deep">clicked {pinned.clicked}</span>
              <span className="text-coral">failed {pinned.failed}</span>
              <span>in flight {pinned.pending}</span>
              <span className="ml-auto">
                CTR{" "}
                {pinned.delivered + pinned.clicked
                  ? formatPercent((pinned.clicked / (pinned.delivered + pinned.clicked)) * 100, 1)
                  : "—"}
              </span>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[8.5px] text-muted">
              <span>{formatNumber(events.total)} events · {formatNumber(events.delivered)} delivered</span>
              <span className="text-lime-deep">{formatNumber(events.clicked)} clicked</span>
              <span className="text-coral">{formatNumber(events.failed)} failed</span>
              <span className="ml-auto hidden sm:inline">click a bar to pin the day</span>
            </div>
          )}
        </div>

        {/* ---------------------------------------------------------- heatmap */}
        <div className="border-b border-ink/10 p-4 xl:col-span-7 xl:border-b-0 xl:border-r">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted">Send windows</p>
              <h3 className="mt-1 text-[13px] font-semibold">When messages leave the building</h3>
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[8px] text-muted">
              fewer
              <span className="h-2 w-10 rounded-[2px]" style={{ background: "linear-gradient(90deg, rgba(155,232,74,0.18), rgba(155,232,74,1))" }} />
              more
            </span>
          </div>

          <div className="mt-3 overflow-x-auto">
            <div className="min-w-[420px]">
              <div className="grid gap-1" style={{ gridTemplateColumns: "34px repeat(8, minmax(0,1fr))" }}>
                <div />
                {HEAT_COLS.map((col) => (
                  <div key={col} className="pb-1 text-center font-mono text-[8px] text-muted">
                    {col}
                  </div>
                ))}
                {HEAT_ROWS.map((rowLabel, row) => (
                  <div key={rowLabel} className="contents">
                    <div className="flex items-center font-mono text-[8.5px] text-muted">{rowLabel}</div>
                    {HEAT_COLS.map((col, colIndex) => {
                      const value = heatGrid[row][colIndex];
                      const intensity = value / heatMax;
                      const active = heat?.row === row && heat?.col === colIndex;
                      return (
                        <button
                          key={`${row}-${colIndex}`}
                          onClick={() =>
                            setHeatPinned((current) =>
                              current?.row === row && current?.col === colIndex ? null : { row, col: colIndex }
                            )
                          }
                          onMouseEnter={() => setHeatHover({ row, col: colIndex })}
                          onMouseLeave={() => setHeatHover(null)}
                          aria-label={`${rowLabel} ${col}:00 to ${Number(col) + 3}:00, ${value} events`}
                          aria-pressed={active}
                          className={cn(
                            "flex h-7 items-center justify-center rounded-[3px] border font-mono text-[9px] transition-all",
                            value ? "border-transparent text-ink" : "border-ink/[0.04] bg-mist/70 text-muted/40",
                            active ? "ring-2 ring-ink ring-offset-1" : "hover:ring-1 hover:ring-ink/30"
                          )}
                          style={{
                            background: value
                              ? `rgba(155,232,74,${0.14 + intensity * 0.86})`
                              : undefined,
                            color: intensity > 0.6 ? "#191a23" : undefined,
                          }}
                        >
                          {value || ""}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-2 flex min-h-[24px] flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-mist/50 px-2.5 py-1.5 font-mono text-[8.5px] text-muted">
            {heatCell ? (
              <>
                <span className="uppercase tracking-[0.08em] text-ink">
                  {HEAT_ROWS[heatCell.row]} · {HEAT_COLS[heatCell.col]}:00–{String(Number(HEAT_COLS[heatCell.col]) + 3).padStart(2, "0")}:00
                </span>
                <span>{heatCell.value} events</span>
                <span className="text-lime-deep">{heatEvents.filter((m) => isClick(m.status)).length} clicked</span>
                <span className="ml-auto">{heatCell.value ? formatPercent((heatEvents.filter((m) => isDelivered(m.status)).length / heatCell.value) * 100, 0) : "—"} delivered</span>
              </>
            ) : (
              <span>Hover a cell to inspect a send window. Click to pin.</span>
            )}
          </div>
        </div>

        {/* ---------------------------------------------------------- channels */}
        <div className="p-4 xl:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted">Channel mix</p>
              <h3 className="mt-1 text-[13px] font-semibold">Who is answering</h3>
            </div>
            <span className="font-mono text-[8px] text-muted">
              {formatNumber(events.total)} filtered · {formatNumber(channelEventTotal)} in range
            </span>
          </div>

          <div className="mt-1 grid grid-cols-[112px_minmax(0,1fr)] items-center gap-3">
            <div className="relative h-[112px]" role="img" aria-label="Message events by channel">
              {donutData.length ? (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutData}
                        dataKey="total"
                        nameKey="label"
                        innerRadius="64%"
                        outerRadius="94%"
                        paddingAngle={2}
                        stroke="#ffffff"
                        strokeWidth={2}
                        onMouseEnter={(entry: any) => setHoverChannel(entry?.key ?? entry?.payload?.key ?? null)}
                        onMouseLeave={() => setHoverChannel(null)}
                      >
                        {donutData.map((row) => (
                          <Cell
                            key={row.key}
                            fill={row.color}
                            opacity={channel === "ALL" || channel === row.key ? 1 : 0.28}
                            className="cursor-pointer"
                            onClick={() => setChannel((current) => (current === row.key ? "ALL" : row.key))}
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="num text-[17px] font-semibold leading-none">
                      {focusChannel
                        ? formatPercent(focusChannel.ctr, 0)
                        : formatPercent(
                            channelRows.reduce((sum, row) => sum + row.clicked, 0) /
                              Math.max(1, channelRows.reduce((sum, row) => sum + row.delivered, 0)) *
                              100,
                            0
                          )}
                    </span>
                    <span className="mt-0.5 font-mono text-[7px] uppercase tracking-[0.12em] text-muted">
                      {focusChannel ? `${focusChannel.label} CTR` : "blended CTR"}
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex h-full items-center justify-center rounded-full border border-dashed border-ink/15 font-mono text-[8px] text-muted">
                  no events
                </div>
              )}
            </div>

            <div className="space-y-1">
              {channelRows.map((row) => {
                const active = channel === row.key;
                return (
                  <button
                    key={row.key}
                    onClick={() => setChannel((current) => (current === row.key ? "ALL" : row.key))}
                    onMouseEnter={() => setHoverChannel(row.key)}
                    onMouseLeave={() => setHoverChannel(null)}
                    aria-pressed={active}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors",
                      active ? "bg-mist" : "hover:bg-mist/60"
                    )}
                  >
                    <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: row.color }} />
                    <span className="min-w-0 flex-1 truncate text-[10px] font-medium">{row.label}</span>
                    <span className="num text-[10px] font-semibold">{row.total}</span>
                    <span className="w-[42px] text-right font-mono text-[8.5px] text-muted">
                      {formatPercent(row.ctr, 0)}
                    </span>
                  </button>
                );
              })}
              <p className="px-1.5 pt-0.5 font-mono text-[7.5px] uppercase tracking-[0.08em] text-muted/70">
                range totals · click to filter
              </p>
            </div>
          </div>

          <div className="mt-3 border-t border-ink/10 pt-2">
            <div className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
              <span>Status mix</span>
              <span>
                {formatNumber(events.total)} events · {viewCampaigns.length} campaigns
              </span>
            </div>
            <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-mist">
              {statusMix.map((row) => (
                <div
                  key={row.key}
                  style={{ width: `${(row.value / Math.max(1, events.total)) * 100}%`, background: row.color }}
                  title={`${row.label}: ${row.value}`}
                />
              ))}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[8px] text-muted">
              {statusMix.map((row) => (
                <span key={row.key} className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-[1px]" style={{ background: row.color }} />
                  {row.label.toLowerCase()} {row.value}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink/10 bg-[#FAFAFA] px-4 py-2 font-mono text-[8px] text-muted">
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-lime-deep" /> Sandbox provider events · no live delivery claimed
        </span>
        <span className="ml-auto hidden sm:inline">
          Filters: {channel === "ALL" ? "all channels" : CHANNEL_META[channel].label} ·{" "}
          {RANGES.find((option) => option.key === range)?.label}
        </span>
      </div>
    </section>
  );
}
