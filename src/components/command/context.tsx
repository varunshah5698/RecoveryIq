"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useToast } from "@/components/ui/toast";
import { pctChange, toCsv } from "@/lib/utils";
import type { DashboardData } from "@/lib/dashboard";

/* ------------------------------------------------------------------- types */

export interface CommandCase {
  id: string;
  code: string;
  borrower: string;
  city: string;
  state: string;
  outstanding: number;
  overdue: number;
  dpd: number;
  riskScore: number;
  riskCategory: string;
  channel: string;
  status: string;
  lastActivityAt: string;
  openedAt: string;
  agent: string | null;
  agentId: string | null;
  activePromises: number;
  brokenPromises: number;
}

export type BoardData = DashboardData & { caseRows: CommandCase[] };
export type RangeDays = 7 | 14 | 30;
export type FocusKey = "recovery" | "outstanding" | "overdue" | "highRisk";
export type QueueKind = "ALLOCATE" | "PROMISE" | "ESCALATE" | "RE-ENGAGE" | "LINK" | "REVIEW";
export type Granularity = "monthly" | "daily";
export type MatrixMode = "cases" | "outstanding";

export interface QueueAction {
  id: string;
  caseId: string;
  code: string;
  borrower: string;
  city: string;
  kind: QueueKind;
  label: string;
  detail: string;
  priority: number;
  amount: number;
}

export interface SavedView {
  id: string;
  name: string;
  rangeDays: RangeDays;
  focus: FocusKey | null;
  risk: string | null;
  matrixMode: MatrixMode;
}

export interface BoardNote {
  id: string;
  text: string;
  at: string;
}

export interface Scenario {
  coverage: number;
  keep: number;
  avg: number;
  uplift: number;
}

export const QUEUE_LABELS: Record<QueueKind, string> = {
  ALLOCATE: "Allocate",
  PROMISE: "Promise",
  ESCALATE: "Escalate",
  "RE-ENGAGE": "Re-engage",
  LINK: "Payment link",
  REVIEW: "Review",
};

const DPD_BUCKETS = [
  { key: "1-30", label: "1–30", min: 1, max: 30 },
  { key: "31-60", label: "31–60", min: 31, max: 60 },
  { key: "61-90", label: "61–90", min: 61, max: 90 },
  { key: "91-180", label: "91–180", min: 91, max: 180 },
  { key: "180+", label: "180+", min: 181, max: 100_000 },
];

export function dpdBucketOf(dpd: number) {
  return DPD_BUCKETS.find((bucket) => dpd >= bucket.min && dpd <= bucket.max)?.key ?? "1-30";
}

/* ---------------------------------------------------------------- storage */

function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch {
      /* keep the default */
    }
  }, [key]);

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage may be unavailable */
    }
  }, [key, value]);

  return [value, setValue] as const;
}

/* ------------------------------------------------------------------ queue */

const daysSince = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.round(diff / 86_400_000));
};

function buildQueue(cases: CommandCase[]): QueueAction[] {
  const actions: QueueAction[] = [];
  const push = (record: CommandCase, kind: QueueKind, label: string, detail: string, base: number) => {
    actions.push({
      id: `${record.id}-${kind}`,
      caseId: record.id,
      code: record.code,
      borrower: record.borrower,
      city: record.city,
      kind,
      label,
      detail,
      priority: Math.min(
        99,
        Math.round(base + record.riskScore * 0.14 + Math.min(9, record.outstanding / 120_000))
      ),
      amount: record.outstanding,
    });
  };

  for (const record of cases) {
    if (record.status === "UNASSIGNED") {
      push(record, "ALLOCATE", "Allocate an owner", `${record.city} · no field agent assigned`, 78);
    }
    if (record.brokenPromises > 0) {
      push(
        record,
        "PROMISE",
        "Recover the broken promise",
        `${record.brokenPromises} missed · last touch ${daysSince(record.lastActivityAt)}d ago`,
        82
      );
    }
    if (record.riskScore >= 76 && record.dpd >= 45) {
      push(record, "ESCALATE", "Escalate to L2", `Risk ${record.riskScore} at ${record.dpd} DPD`, 76);
    }
    if (record.dpd >= 90) {
      push(record, "RE-ENGAGE", "Re-engage the cohort", `${record.dpd} days past due · ${record.channel.toLowerCase()} route`, 70);
    }
    if (record.channel === "DIGITAL" && record.outstanding >= 15_000) {
      push(
        record,
        "LINK",
        "Send a payment link",
        record.activePromises > 0 ? "Active promise on file" : "Digital self-cure, no promise yet",
        62
      );
    }
    if (daysSince(record.lastActivityAt) >= 10) {
      push(record, "REVIEW", "Review a stale case", `No activity for ${daysSince(record.lastActivityAt)} days`, 55);
    }
  }

  return actions.sort((a, b) => b.priority - a.priority).slice(0, 36);
}

/* ------------------------------------------------------------------ value */

function useBoardValue({
  data,
  target: initialTarget,
  scope,
  role,
}: {
  data: BoardData;
  target: number;
  scope: string;
  role: string;
}) {
  const toast = useToast();

  const [rangeDays, setRangeDays] = useState<RangeDays>(14);
  const [focus, setFocus] = useState<FocusKey | null>(null);
  const [density, setDensity] = useStored<"cozy" | "compact">("riq.cc.density", "cozy");
  const [brief, setBrief] = useStored<boolean>("riq.cc.brief", false);
  const [target, setTarget] = useState(initialTarget);
  const [risk, setRisk] = useState<string | null>(null);
  const [series, setSeries] = useState({ total: true, field: true, digital: false });
  const [granularity, setGranularity] = useState<Granularity>("monthly");
  const [forecast, setForecast] = useState(true);
  const [matrixMode, setMatrixMode] = useState<MatrixMode>("cases");
  const [cell, setCell] = useState<{ row: string; col: string } | null>(null);
  const [channelMetric, setChannelMetric] = useState<"rate" | "recovery">("rate");
  const [queueFilter, setQueueFilter] = useState<QueueKind | "ALL">("ALL");
  const [queueQuery, setQueueQuery] = useState("");
  const [scenario, setScenario] = useState<Scenario>(() => {
    const average = data.kpis.paymentCount > 0 ? data.kpis.recoveryMtd.value / data.kpis.paymentCount : 9_000;
    return {
      coverage: Math.min(
        96,
        Math.round((data.funnel[1]?.cases ?? data.openCasesCount) === 0 ? 70 : ((data.funnel[1]?.cases ?? 0) / Math.max(1, data.openCasesCount)) * 100)
      ) || 70,
      keep: 68,
      avg: Math.max(1_000, Math.min(60_000, Math.round(average / 500) * 500)),
      uplift: 12,
    };
  });
  const [agentMetric, setAgentMetric] = useState<"recovery" | "visits" | "ptpRate" | "open">("recovery");
  const [agentQuery, setAgentQuery] = useState("");
  const [compareAgents, setCompareAgents] = useState<string[]>([]);
  const [branchMetric, setBranchMetric] = useState<"recovery" | "outstanding" | "payments">("recovery");
  const [branchQuery, setBranchQuery] = useState("");
  const [branchCompare, setBranchCompare] = useState<string[]>([]);
  const [scatterChannel, setScatterChannel] = useState<"ALL" | "FIELD" | "DIGITAL">("ALL");
  const [scatterDpd, setScatterDpd] = useState(true);
  const [sentiment, setSentiment] = useState<string | null>(null);
  const [geoQuery, setGeoQuery] = useState("");
  const [geoSorted, setGeoSorted] = useState(true);
  const [thresholds, setThresholds] = useStored("riq.cc.thresholds", { overduePct: 30, brokenPtp: 8 });
  const [watch, setWatch] = useStored<string[]>("riq.cc.watch", []);
  const [done, setDone] = useStored<Record<string, boolean>>("riq.cc.done", {});
  const [notes, setNotes] = useStored<BoardNote[]>("riq.cc.notes", []);
  const [savedViews, setSavedViews] = useStored<SavedView[]>("riq.cc.views", []);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  /* ---------------------------------------------------------- derived series */

  const rangeDaily = useMemo(() => data.daily.slice(-rangeDays), [data.daily, rangeDays]);
  const rangeRecovery = useMemo(() => rangeDaily.reduce((total, row) => total + row.recovery, 0), [rangeDaily]);
  const rangePayments = useMemo(() => rangeDaily.reduce((total, row) => total + row.payments, 0), [rangeDaily]);
  const prevRangeRecovery = useMemo(() => {
    const end = data.daily.length - rangeDays;
    const start = Math.max(0, end - rangeDays);
    return data.daily.slice(start, end).reduce((total, row) => total + row.recovery, 0);
  }, [data.daily, rangeDays]);
  const rangeDelta = pctChange(rangeRecovery, prevRangeRecovery);

  const casesById = useMemo(() => {
    const map = new Map<string, CommandCase>();
    for (const record of data.caseRows) map.set(record.id, record);
    return map;
  }, [data.caseRows]);

  const allActions = useMemo(() => buildQueue(data.caseRows), [data.caseRows]);

  const queue = useMemo(() => {
    const cellBucket = cell ? cell.row : null;
    return allActions.filter((action) => {
      const record = casesById.get(action.caseId);
      if (risk && record?.riskCategory !== risk) return false;
      if (cellBucket && record && dpdBucketOf(record.dpd) !== cellBucket) return false;
      if (cell && record && record.riskCategory !== cell.col) return false;
      if (focus === "highRisk" && record && record.riskCategory !== "HIGH" && record.riskCategory !== "CRITICAL") return false;
      if (focus === "overdue" && record && record.overdue <= 0) return false;
      if (queueFilter !== "ALL" && action.kind !== queueFilter) return false;
      if (queueQuery.trim()) {
        const needle = queueQuery.trim().toLowerCase();
        const haystack = `${action.code} ${action.borrower} ${action.city} ${action.label}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [allActions, casesById, risk, cell, focus, queueFilter, queueQuery]);

  const remaining = queue.filter((action) => !done[action.id]);
  const queueProgress = queue.length ? ((queue.length - remaining.length) / queue.length) * 100 : 0;

  const watchedCases = useMemo(() => data.caseRows.filter((record) => watch.includes(record.id)), [data.caseRows, watch]);

  const alerts = useMemo(() => {
    const items: { id: string; label: string; href: string; tone: "amber" | "coral" | "sage" | "lime" }[] = [];
    if (data.unassigned > 0) items.push({ id: "unassigned", label: `${data.unassigned} unassigned`, href: "/field", tone: "amber" });
    if (data.openDisputes > 0) items.push({ id: "disputes", label: `${data.openDisputes} open disputes`, href: "/compliance", tone: "coral" });
    if (data.kpis.brokenPromises.value > 0) {
      items.push({ id: "promises", label: `${data.kpis.brokenPromises.value} broken promises`, href: "/payments?tab=ptp", tone: "coral" });
    }
    if (data.reconciliationExceptions > 0) {
      items.push({ id: "recon", label: `${data.reconciliationExceptions} recon exceptions`, href: "/payments?tab=reconciliation", tone: "amber" });
    }
    const overdueShare = (data.kpis.overdue.value / Math.max(1, data.kpis.outstanding.value)) * 100;
    if (overdueShare > thresholds.overduePct) {
      items.push({ id: "overdue", label: `Overdue at ${overdueShare.toFixed(0)}% of book`, href: "/portfolio", tone: "coral" });
    }
    if (data.kpis.brokenPromises.value > thresholds.brokenPtp) {
      items.push({ id: "promise-threshold", label: "Promise threshold breached", href: "/payments?tab=ptp", tone: "amber" });
    }
    return items;
  }, [data, thresholds]);

  /* --------------------------------------------------------------- actions */

  const toggleWatch = useCallback(
    (id: string) => {
      const record = casesById.get(id);
      setWatch((prev) => {
        if (prev.includes(id)) {
          toast.info("Removed from watchlist", record?.code);
          return prev.filter((entry) => entry !== id);
        }
        toast.success("Added to watchlist", record ? `${record.code} · ${record.borrower}` : undefined);
        return [...prev, id];
      });
    },
    [casesById, setWatch, toast]
  );

  const toggleDone = useCallback(
    (id: string) => {
      setDone((prev) => ({ ...prev, [id]: !prev[id] }));
    },
    [setDone]
  );

  const addNote = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setNotes((prev) => [{ id: Math.random().toString(36).slice(2), text: trimmed, at: new Date().toISOString() }, ...prev].slice(0, 20));
      toast.success("Note pinned to the board");
    },
    [setNotes, toast]
  );

  const removeNote = useCallback(
    (id: string) => setNotes((prev) => prev.filter((note) => note.id !== id)),
    [setNotes]
  );

  const saveView = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setSavedViews((prev) => [
        { id: Math.random().toString(36).slice(2), name: trimmed, rangeDays, focus, risk, matrixMode },
        ...prev,
      ].slice(0, 8));
      toast.success("View saved", trimmed);
    },
    [rangeDays, focus, risk, matrixMode, setSavedViews, toast]
  );

  const applyView = useCallback(
    (view: SavedView) => {
      setRangeDays(view.rangeDays);
      setFocus(view.focus);
      setRisk(view.risk);
      setMatrixMode(view.matrixMode);
      toast.info("View restored", view.name);
    },
    [toast]
  );

  const deleteView = useCallback(
    (id: string) => setSavedViews((prev) => prev.filter((view) => view.id !== id)),
    [setSavedViews]
  );

  const exportCsv = useCallback(() => {
    const rows = queue.map((action) => ({
      priority: action.priority,
      action: action.label,
      case: action.code,
      borrower: action.borrower,
      city: action.city,
      exposure: action.amount,
      kind: action.kind,
      state: done[action.id] ? "done" : "open",
    }));
    if (!rows.length) {
      toast.info("Nothing to export", "The current queue is empty.");
      return;
    }
    const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `recoveriq-command-centre-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Board exported", `${rows.length} priority actions as CSV`);
  }, [queue, done, toast]);

  const copyLink = useCallback(
    async (id: string) => {
      const url = `${window.location.origin}${window.location.pathname}#${id}`;
      history.replaceState(null, "", `#${id}`);
      try {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied", `#${id}`);
      } catch {
        toast.info("Section anchored", `#${id}`);
      }
    },
    [toast]
  );

  const toggleCompareAgent = useCallback((id: string) => {
    setCompareAgents((prev) => (prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id].slice(-3)));
  }, []);

  const toggleCompareBranch = useCallback((id: string) => {
    setBranchCompare((prev) => (prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id].slice(-3)));
  }, []);

  return {
    data,
    scope,
    role,
    target,
    setTarget,
    rangeDays,
    setRangeDays,
    rangeDaily,
    rangeRecovery,
    rangePayments,
    rangeDelta,
    focus,
    setFocus,
    density,
    setDensity,
    brief,
    setBrief,
    risk,
    setRisk,
    series,
    setSeries,
    granularity,
    setGranularity,
    forecast,
    setForecast,
    matrixMode,
    setMatrixMode,
    cell,
    setCell,
    channelMetric,
    setChannelMetric,
    queue,
    queueFilter,
    setQueueFilter,
    queueQuery,
    setQueueQuery,
    queueProgress,
    remaining,
    done,
    toggleDone,
    scenario,
    setScenario,
    agentMetric,
    setAgentMetric,
    agentQuery,
    setAgentQuery,
    compareAgents,
    setCompareAgents,
    toggleCompareAgent,
    branchMetric,
    setBranchMetric,
    branchQuery,
    setBranchQuery,
    branchCompare,
    setBranchCompare,
    toggleCompareBranch,
    scatterChannel,
    setScatterChannel,
    scatterDpd,
    setScatterDpd,
    sentiment,
    setSentiment,
    geoQuery,
    setGeoQuery,
    geoSorted,
    setGeoSorted,
    thresholds,
    setThresholds,
    watch,
    watchedCases,
    toggleWatch,
    notes,
    addNote,
    removeNote,
    savedViews,
    saveView,
    applyView,
    deleteView,
    exportCsv,
    copyLink,
    alerts,
    casesById,
    paletteOpen,
    setPaletteOpen,
    shortcutsOpen,
    setShortcutsOpen,
  };
}

type Board = ReturnType<typeof useBoardValue>;
const BoardContext = createContext<Board | null>(null);

export function BoardProvider({
  data,
  target,
  scope,
  role,
  children,
}: {
  data: BoardData;
  target: number;
  scope: string;
  role: string;
  children: ReactNode;
}) {
  const value = useBoardValue({ data, target, scope, role });
  return <BoardContext.Provider value={value}>{children}</BoardContext.Provider>;
}

export function useBoard() {
  const value = useContext(BoardContext);
  if (!value) throw new Error("useBoard must be used inside BoardProvider");
  return value;
}
