"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownUp,
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Cloud,
  CloudOff,
  Copy,
  Inbox,
  Link2,
  LocateFixed,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  Phone,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Star,
  UserRound,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { LogoMark } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { RiskBadge, StatusBadge, Pill } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { cn, formatDate, formatINR, startOfDay, timeAgo } from "@/lib/utils";
import { RISK_LABELS, type CaseStatus, type RiskCategory } from "@/lib/constants";

interface AgentCase {
  id: string;
  caseCode: string;
  status: string;
  riskCategory: string;
  riskScore: number;
  currentOutstanding: number;
  nextActionAt: string | null;
  version: number;
  borrower: { name: string; city: string; pincode: string; phoneMasked: string };
  loanAccount: { dpd: number; accountNumberMasked: string };
}

type QueueItem =
  | {
      type: "visit";
      caseId: string;
      lat: number;
      lng: number;
      accuracy?: number;
      result: string;
      notes?: string;
      idempotencyKey: string;
      clientCreatedAt: string;
      checkOutAt?: string;
    }
  | {
      type: "note";
      caseId: string;
      text: string;
      language: string;
      caseVersion: number;
      idempotencyKey: string;
    };

type ModalType = "visit" | "note" | "payment" | "ptp" | "call" | null;
type SortKey = "priority" | "outstanding" | "dpd" | "next";
type RiskFilter = "ALL" | RiskCategory;

const RISK_ORDER: RiskCategory[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

const RISK_STYLE: Record<RiskCategory, { accent: string; soft: string; text: string }> = {
  CRITICAL: { accent: "#191a23", soft: "bg-ink/[0.06]", text: "text-ink" },
  HIGH: { accent: "#d9644a", soft: "bg-[#FBEAE4]", text: "text-coral" },
  MEDIUM: { accent: "#e3b341", soft: "bg-[#FCF5E2]", text: "text-[#8A6A12]" },
  LOW: { accent: "#4f8a63", soft: "bg-[#EDF6EF]", text: "text-sage" },
};

const FILTERS: { key: RiskFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "CRITICAL", label: "Critical" },
  { key: "HIGH", label: "High" },
  { key: "MEDIUM", label: "Medium" },
  { key: "LOW", label: "Low" },
];

function riskStyle(category: string) {
  return RISK_STYLE[(category as RiskCategory) in RISK_STYLE ? (category as RiskCategory) : "MEDIUM"];
}

function dueMeta(iso: string | null) {
  if (!iso) return { label: "No next action", sub: "Plan a contact", tone: "text-muted" };
  const today = startOfDay(new Date()).getTime();
  const day = startOfDay(new Date(iso)).getTime();
  const diff = Math.round((day - today) / 86_400_000);
  if (diff < 0) return { label: `${Math.abs(diff)}d overdue`, sub: formatDate(iso), tone: "text-coral" };
  if (diff === 0) return { label: "Due today", sub: formatDate(iso), tone: "text-[#8A6A12]" };
  if (diff === 1) return { label: "Due tomorrow", sub: formatDate(iso), tone: "text-ink" };
  return { label: `In ${diff}d`, sub: formatDate(iso), tone: "text-ink" };
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className="mt-0.5 truncate text-[11px] font-medium">{value}</p>
    </div>
  );
}

function ProtocolStep({ index, title, detail }: { index: string; title: string; detail: string }) {
  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-ink/15 bg-white font-mono text-[8.5px] font-semibold">
        {index}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold leading-tight">{title}</p>
        <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{detail}</p>
      </div>
    </div>
  );
}

export function AgentWorkspace({
  agent,
  cases,
  userId,
  readOnly,
  lastSync,
}: {
  agent: { id: string; name: string; branch: string; rating: number; capacity: number; workload: number; pincodes: string[] };
  cases: AgentCase[];
  userId: string;
  readOnly: boolean;
  lastSync: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const storageKey = `riq.agent.queue.${userId}`;
  const [online, setOnline] = useState(true);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [modal, setModal] = useState<ModalType>(null);
  const [activeCase, setActiveCase] = useState<AgentCase | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [visitResult, setVisitResult] = useState("MET_BORROWER");
  const [visitNotes, setVisitNotes] = useState("");
  const [gps, setGps] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [checkOutNow, setCheckOutNow] = useState(true);

  const [noteText, setNoteText] = useState("");
  const [noteLanguage, setNoteLanguage] = useState("hi-IN");
  const [recording, setRecording] = useState(false);
  const recognitionRef = useRef<any>(null);

  const [payAmount, setPayAmount] = useState("");
  const [paymentLink, setPaymentLink] = useState<string | null>(null);

  const [ptpAmount, setPtpAmount] = useState("");
  const [ptpDate, setPtpDate] = useState(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  const [ptpStatement, setPtpStatement] = useState("");
  const [callOutcome, setCallOutcome] = useState("CONNECTED");
  const [callMinutes, setCallMinutes] = useState("3");
  const [callNotes, setCallNotes] = useState("");

  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("ALL");
  const [sort, setSort] = useState<SortKey>("priority");
  const [visible, setVisible] = useState(6);
  const [expanded, setExpanded] = useState<string | null>(cases[0]?.id ?? null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setQueue(JSON.parse(raw));
    } catch {
      /* ignore corrupt local storage */
    }
    setOnline(navigator.onLine);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      try {
        recognitionRef.current?.stop();
      } catch {
        /* noop */
      }
    };
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(queue));
    } catch {
      /* storage full */
    }
  }, [queue, storageKey]);

  const stats = useMemo(() => {
    const today = startOfDay(new Date()).getTime();
    const byRisk: Record<RiskCategory, number> = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
    let exposure = 0;
    let inProgress = 0;
    let dueToday = 0;
    let overdue = 0;

    for (const record of cases) {
      const key = record.riskCategory as RiskCategory;
      if (key in byRisk) byRisk[key] += 1;
      exposure += record.currentOutstanding;
      if (record.status === "IN_PROGRESS") inProgress += 1;
      if (record.nextActionAt) {
        const day = startOfDay(new Date(record.nextActionAt)).getTime();
        if (day === today) dueToday += 1;
        else if (day < today) overdue += 1;
      }
    }

    return {
      exposure,
      byRisk,
      inProgress,
      dueToday,
      overdue,
      priority: byRisk.CRITICAL + byRisk.HIGH,
      overdueValue: cases
        .filter((record) => record.nextActionAt && startOfDay(new Date(record.nextActionAt)).getTime() < today)
        .reduce((sum, record) => sum + record.currentOutstanding, 0),
    };
  }, [cases]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = cases.filter((record) => {
      if (riskFilter !== "ALL" && record.riskCategory !== riskFilter) return false;
      if (!needle) return true;
      return [record.caseCode, record.borrower.name, record.borrower.city, record.borrower.pincode]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });

    const nextValue = (record: AgentCase) =>
      record.nextActionAt ? new Date(record.nextActionAt).getTime() : Number.POSITIVE_INFINITY;

    return [...rows].sort((a, b) => {
      if (sort === "outstanding") return b.currentOutstanding - a.currentOutstanding;
      if (sort === "dpd") return b.loanAccount.dpd - a.loanAccount.dpd;
      if (sort === "next") return nextValue(a) - nextValue(b);
      return b.riskScore - a.riskScore || nextValue(a) - nextValue(b);
    });
  }, [cases, query, riskFilter, sort]);

  useEffect(() => {
    setVisible(6);
  }, [query, riskFilter, sort]);

  const shown = filtered.slice(0, visible);
  const capacity = Math.max(1, agent.capacity);
  const loadRatio = Math.min(1, agent.workload / capacity);
  const loadTone =
    loadRatio >= 1 ? "At capacity" : loadRatio >= 0.8 ? "Nearly full" : loadRatio >= 0.4 ? "Balanced" : "Headroom";
  const loadPill = loadRatio >= 1 ? "coral" : loadRatio >= 0.8 ? "white" : "lime";

  function openModal(type: ModalType, record: AgentCase) {
    if (readOnly) return;
    setActiveCase(record);
    setModal(type);
    setError(null);
    setPaymentLink(null);
    setVisitNotes("");
    setVisitResult("MET_BORROWER");
    setGps(null);
    setGpsError(null);
    setNoteText("");
    setPayAmount(String(Math.round(record.currentOutstanding)));
    setPtpAmount(String(Math.round(record.currentOutstanding * 0.3)));
    setPtpStatement("");
    setCallOutcome("CONNECTED");
    setCallMinutes("3");
    setCallNotes("");
  }

  function locate() {
    if (!navigator.geolocation) {
      setGpsError("Geolocation is not available on this device.");
      return;
    }
    setLocating(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGps({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: Math.round(position.coords.accuracy),
        });
        setLocating(false);
      },
      (err) => {
        setGpsError(`Location unavailable: ${err.message}. A visit requires GPS capture.`);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }

  async function saveVisit() {
    if (!activeCase) return;
    if (!gps) return setError("Capture GPS coordinates before checking in.");
    setLoading(true);
    setError(null);
    const item: QueueItem = {
      type: "visit",
      caseId: activeCase.id,
      lat: gps.lat,
      lng: gps.lng,
      accuracy: gps.accuracy,
      result: visitResult,
      notes: visitNotes || undefined,
      idempotencyKey: crypto.randomUUID(),
      clientCreatedAt: new Date().toISOString(),
      checkOutAt: checkOutNow ? new Date().toISOString() : undefined,
    };

    if (!online) {
      setQueue((prev) => [...prev, item]);
      toast.info("Visit saved offline", "It will sync when connectivity returns.");
      setModal(null);
      setLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/agent/visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Visit could not be saved.");
        return;
      }
      toast.success("Visit recorded", payload.data.duplicate ? "Duplicate ignored." : "GPS check-in stored.");
      setModal(null);
      router.refresh();
    } catch {
      setQueue((prev) => [...prev, item]);
      toast.info("Saved to offline queue", "Network failed; the visit will sync later.");
      setModal(null);
    } finally {
      setLoading(false);
    }
  }

  function startDictation() {
    const w = window as any;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      toast.error("Dictation unavailable", "This browser does not support speech recognition. Type the note instead.");
      return;
    }
    const recognition = new Ctor();
    recognition.lang = noteLanguage;
    recognition.continuous = true;
    recognition.interimResults = true;
    let finalText = noteText ? `${noteText} ` : "";
    recognition.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) finalText += event.results[i][0].transcript;
        else interim += event.results[i][0].transcript;
      }
      setNoteText(`${finalText}${interim}`);
    };
    recognition.onend = () => setRecording(false);
    recognition.onerror = () => setRecording(false);
    recognition.start();
    recognitionRef.current = recognition;
    setRecording(true);
  }

  function stopDictation() {
    try {
      recognitionRef.current?.stop();
    } catch {
      /* noop */
    }
    setRecording(false);
  }

  async function saveNote() {
    if (!activeCase) return;
    if (noteText.trim().length < 2) return setError("Enter the borrower's statement.");
    setLoading(true);
    setError(null);
    const item: QueueItem = {
      type: "note",
      caseId: activeCase.id,
      text: noteText,
      language: noteLanguage,
      caseVersion: activeCase.version,
      idempotencyKey: crypto.randomUUID(),
    };

    if (!online) {
      setQueue((prev) => [...prev, item]);
      toast.info("Note saved offline", "It will sync with a version check.");
      setModal(null);
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`/api/cases/${activeCase.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: noteText, language: noteLanguage, source: "AGENT_MOBILE" }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Note could not be saved.");
        return;
      }
      toast.success("Note captured", `${payload.data.classification.label} · ${Math.round(payload.data.classification.confidence * 100)}% confidence`);
      setModal(null);
      router.refresh();
    } catch {
      setQueue((prev) => [...prev, item]);
      toast.info("Saved to offline queue", "The note will sync later.");
      setModal(null);
    } finally {
      setLoading(false);
    }
  }

  async function createLink() {
    if (!activeCase) return;
    if (!online) return setError("A payment link needs connectivity.");
    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) return setError("Enter a valid amount.");
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/cases/${activeCase.id}/payment-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, channel: "FIELD" }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Could not create the link.");
        return;
      }
      setPaymentLink(`${window.location.origin}${payload.data.url}`);
      toast.success("Payment link ready");
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  async function createPtp() {
    if (!activeCase) return;
    if (!online) return setError("A promise needs connectivity to record.");
    const amount = Number(ptpAmount);
    if (!Number.isFinite(amount) || amount <= 0) return setError("Enter a valid amount.");
    if (!ptpStatement.trim()) return setError("Record the borrower's statement.");
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/cases/${activeCase.id}/ptp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, promisedDate: ptpDate, statement: ptpStatement, source: "AGENT_MOBILE" }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Could not record the promise.");
        return;
      }
      toast.success("Promise recorded");
      setModal(null);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  async function logCall() {
    if (!activeCase) return;
    if (!online) return setError("Call logging needs connectivity.");
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/cases/${activeCase.id}/calls`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outcome: callOutcome,
          durationSec: Math.max(0, Math.round(Number(callMinutes) * 60)),
          notes: callNotes || undefined,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Call could not be logged.");
        return;
      }
      toast.success("Call logged", `${callOutcome.replaceAll("_", " ").toLowerCase()} · ${callMinutes} min`);
      setModal(null);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  function navigateToBorrower(target?: AgentCase | null) {
    const record = target ?? activeCase;
    if (!record) return;
    const location = encodeURIComponent(`${record.borrower.pincode} ${record.borrower.city}`);
    window.open(`https://www.google.com/maps/search/?api=1&query=${location}`, "_blank", "noopener");
  }

  async function syncNow() {
    if (!queue.length) return;
    if (!online) {
      toast.error("Still offline", "Reconnect before syncing.");
      return;
    }
    setSyncing(true);
    try {
      const response = await fetch("/api/agent/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: queue }),
      });
      const payload = await response.json();
      if (!response.ok) {
        toast.error("Sync failed", payload.error ?? "Try again.");
        return;
      }
      const conflicts = payload.data.results.filter((r: { status: string }) => r.status === "conflict").length;
      toast.success(
        "Sync complete",
        `${payload.data.synced} synced${conflicts ? ` · ${conflicts} conflict${conflicts > 1 ? "s" : ""} left unapplied` : ""}`
      );
      setQueue([]);
      router.refresh();
    } catch {
      toast.error("Sync failed", "Check connectivity and try again.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-mist pb-12 text-ink">
      <div className="mx-auto w-full max-w-[1180px] px-3.5 py-3.5 sm:px-4 lg:px-6 lg:py-6">
        {/* ---------------------------------------------------------------- */}
        {/* Command band                                                      */}
        {/* ---------------------------------------------------------------- */}
        <section className="relative overflow-hidden rounded-[26px] border border-ink bg-ink text-white grain lg:rounded-[30px]">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-lime/25 blur-[80px]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.14]"
            style={{
              backgroundImage: "radial-gradient(rgba(255,255,255,0.5) 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          />

          <div className="relative px-4 pb-4 pt-4 sm:px-5 sm:pb-5 lg:px-7 lg:pb-6 lg:pt-6">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <LogoMark size={30} />
                <div className="min-w-0">
                  <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-lime">RecoverIQ Field</p>
                  <p className="hidden truncate text-[10.5px] text-white/50 sm:block">Agent workspace · mobile console</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  onClick={() => setOnline((value) => !value)}
                  title={online ? "Simulate offline mode (demo)" : "Return online (demo)"}
                  aria-label={online ? "Simulate offline mode" : "Go online"}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-semibold transition-colors",
                    online
                      ? "border-white/15 bg-white/[0.08] text-white hover:bg-white/[0.14]"
                      : "border-lime bg-lime text-ink"
                  )}
                >
                  <span className="relative flex h-1.5 w-1.5" aria-hidden>
                    <span
                      className={cn(
                        "absolute inline-flex h-full w-full rounded-full opacity-70",
                        online ? "animate-ping bg-lime" : "bg-coral"
                      )}
                    />
                    <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", online ? "bg-lime" : "bg-coral")} />
                  </span>
                  {online ? "Online" : "Offline"}
                </button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={syncNow}
                  loading={syncing}
                  disabled={!queue.length || !online}
                  className="h-8 gap-1.5 border-white/15 bg-white/[0.06] px-3 text-[11px] text-white hover:border-white/30 hover:bg-white/[0.14]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Sync
                </Button>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-4 lg:mt-6 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
              <div className="flex min-w-0 items-center gap-3 lg:items-start">
                <Avatar name={agent.name} size={54} ring status={online ? "online" : "idle"} />
                <div className="min-w-0">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/40">
                    Field agent · {agent.branch}
                  </p>
                  <h1 className="mt-1 truncate text-[25px] font-medium leading-none tracking-[-0.045em] sm:text-[28px] lg:text-[34px]">
                    {agent.name}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium">
                      <Star className="h-3 w-3 fill-lime text-lime" aria-hidden />
                      <span className="num">{agent.rating.toFixed(1)}</span>
                      <span className="text-white/40">rating</span>
                    </span>
                    {agent.pincodes.slice(0, 3).map((pincode) => (
                      <span
                        key={pincode}
                        className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2 py-0.5 font-mono text-[9.5px] text-white/65"
                      >
                        <MapPin className="h-2.5 w-2.5" aria-hidden />
                        {pincode}
                      </span>
                    ))}
                    {agent.pincodes.length > 3 ? (
                      <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[9.5px] text-white/45">
                        +{agent.pincodes.length - 3}
                      </span>
                    ) : null}
                    {agent.pincodes.length === 0 ? (
                      <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[9.5px] text-white/45">
                        No territory mapped
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 divide-x divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] lg:min-w-[330px]">
                {[
                  { label: "Open", value: cases.length, sub: "assigned" },
                  { label: "Priority", value: stats.priority, sub: "critical + high" },
                  { label: "In progress", value: stats.inProgress, sub: "on the road" },
                ].map((cell) => (
                  <div key={cell.label} className="px-3 py-2.5 lg:px-4 lg:py-3">
                    <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-white/40">{cell.label}</p>
                    <p className="num mt-1 text-[21px] font-medium leading-none lg:text-[24px]">{cell.value}</p>
                    <p className="mt-1 hidden text-[8.5px] text-white/30 sm:block">{cell.sub}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-3">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-white/40">Book load</p>
                  <p className="mt-0.5 text-[10px] text-white/45">
                    {agent.branch} · {loadTone.toLowerCase()}
                  </p>
                </div>
                <p className="num text-[11px] text-white/40">
                  <span className="text-[16px] font-semibold text-white">{agent.workload}</span>/{agent.capacity} cases
                </p>
              </div>
              <div className="mt-2 flex gap-[3px]" role="img" aria-label={`Workload ${agent.workload} of ${agent.capacity} capacity`}>
                {Array.from({ length: Math.min(capacity, 32) }).map((_, index) => (
                  <span
                    key={index}
                    className={cn(
                      "h-2 flex-1 rounded-[2px]",
                      index < Math.round(loadRatio * Math.min(capacity, 32))
                        ? loadRatio >= 0.9
                          ? "bg-coral"
                          : "bg-lime"
                        : "bg-white/12"
                    )}
                  />
                ))}
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.08em]">
                <span className={loadRatio >= 0.9 ? "text-coral" : "text-lime"}>{loadTone}</span>
                <span className="text-white/35">{Math.round(loadRatio * 100)}% utilised</span>
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-3 text-[9.5px] text-white/45">
              <span className="inline-flex items-center gap-1.5">
                {online ? <Cloud className="h-3 w-3 text-lime" aria-hidden /> : <CloudOff className="h-3 w-3 text-coral" aria-hidden />}
                {online ? "Connected" : "Offline"}
                <span className="text-white/25">·</span>
                last sync {lastSync ? timeAgo(lastSync) : "—"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Inbox className="h-3 w-3" aria-hidden />
                <span className="num">{queue.length}</span> queued
              </span>
              <span className="hidden items-center gap-1.5 sm:inline-flex">
                <BadgeCheck className="h-3 w-3" aria-hidden /> GPS visit verification
              </span>
              <span className="ml-auto font-mono text-[8px] uppercase tracking-[0.14em] text-white/25">
                Synthetic demo data
              </span>
            </div>
          </div>
        </section>

        {readOnly ? (
          <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-amber/40 bg-[#FCF5E2] px-3.5 py-2.5 text-[10.5px] leading-relaxed text-[#7A5C0E]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <p>
              <span className="font-semibold">Preview mode.</span> Sign in as the field agent to record visits, notes,
              payments or promises. This view is read-only.
            </p>
          </div>
        ) : null}

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_336px] lg:items-start">
          {/* -------------------------------------------------------------- */}
          {/* Worklist                                                        */}
          {/* -------------------------------------------------------------- */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-2.5">
              <div className="min-w-0">
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">01 · Route plan</p>
                <h2 className="mt-1 text-[21px] font-medium tracking-[-0.035em] sm:text-[23px]">
                  Today&apos;s prioritised worklist
                </h2>
                <p className="mt-1 max-w-[52ch] text-[11px] leading-relaxed text-muted">
                  Sorted by risk, then by the nearest promise date. Open a case for its field brief.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Pill tone="white" className="font-mono text-[10px]">
                  {filtered.length} {filtered.length === 1 ? "case" : "cases"}
                </Pill>
                <Pill tone="lime" className="font-mono text-[10px]">
                  {formatINR(stats.exposure, { compact: true })}
                </Pill>
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search case, borrower, city or PIN…"
                  aria-label="Search worklist"
                  className="h-10 w-full rounded-full border border-ink/12 bg-white pl-9 pr-9 text-[11.5px] outline-none transition-colors placeholder:text-muted/70 hover:border-ink/25 focus:border-ink focus:ring-2 focus:ring-lime/50"
                />
                {query ? (
                  <button
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:bg-mist hover:text-ink"
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
              </div>
              <div className="relative shrink-0">
                <ArrowDownUp className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                  aria-label="Sort worklist"
                  className="h-10 w-full appearance-none rounded-full border border-ink/12 bg-white pl-9 pr-8 text-[11px] font-medium outline-none transition-colors hover:border-ink/25 focus:border-ink focus:ring-2 focus:ring-lime/50 sm:w-auto"
                  style={{
                    backgroundImage:
                      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23191a23' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "right 12px center",
                  }}
                >
                  <option value="priority">Priority</option>
                  <option value="next">Next action</option>
                  <option value="outstanding">Outstanding</option>
                  <option value="dpd">Days past due</option>
                </select>
              </div>
            </div>

            <div className="scrollbar-none -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
              {FILTERS.map((filter) => {
                const count = filter.key === "ALL" ? cases.length : stats.byRisk[filter.key];
                const active = riskFilter === filter.key;
                return (
                  <button
                    key={filter.key}
                    onClick={() => setRiskFilter(filter.key)}
                    aria-pressed={active}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10.5px] font-medium transition-colors",
                      active
                        ? "border-ink bg-ink text-white"
                        : "border-ink/12 bg-white text-muted hover:border-ink/30 hover:text-ink"
                    )}
                  >
                    {filter.label}
                    <span
                      className={cn(
                        "num rounded-full px-1.5 py-0.5 text-[9px] leading-none tabular-nums",
                        active ? "bg-white/15 text-white" : "bg-mist text-muted"
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 space-y-2.5">
              {cases.length === 0 ? (
                <div className="rounded-[22px] border border-dashed border-ink/20 bg-white px-6 py-10 text-center">
                  <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-ink/10 bg-mist">
                    <CheckCircle2 className="h-5 w-5 text-sage" aria-hidden />
                  </span>
                  <p className="mt-3 text-[13px] font-semibold">No assigned cases</p>
                  <p className="mx-auto mt-1 max-w-[36ch] text-[11px] leading-relaxed text-muted">
                    New allocations appear here with a risk band, outstanding and the next planned action.
                  </p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-[22px] border border-dashed border-ink/20 bg-white px-6 py-10 text-center">
                  <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-ink/10 bg-mist">
                    <Search className="h-5 w-5 text-muted" aria-hidden />
                  </span>
                  <p className="mt-3 text-[13px] font-semibold">No cases in this view</p>
                  <p className="mt-1 text-[11px] text-muted">
                    {query ? `Nothing matches "${query}".` : "Nothing sits in this risk band right now."}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3"
                    onClick={() => {
                      setQuery("");
                      setRiskFilter("ALL");
                    }}
                  >
                    Clear filters
                  </Button>
                </div>
              ) : (
                shown.map((record, index) => {
                  const style = riskStyle(record.riskCategory);
                  const isOpen = expanded === record.id;
                  const due = dueMeta(record.nextActionAt);
                  return (
                    <article
                      key={record.id}
                      className={cn(
                        "group animate-rise relative overflow-hidden rounded-[22px] border bg-white transition-colors",
                        isOpen ? "border-ink/40" : "border-ink/12 hover:border-ink/25"
                      )}
                      style={{ animationDelay: `${Math.min(index, 6) * 35}ms` }}
                    >
                      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: style.accent }} aria-hidden />

                      <button
                        onClick={() => setExpanded(isOpen ? null : record.id)}
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? "Collapse" : "Expand"} ${record.caseCode}`}
                        className="block w-full px-3.5 pb-2.5 pt-3 text-left sm:px-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[9px] tabular-nums text-muted/70">
                                {String(index + 1).padStart(2, "0")}
                              </span>
                              <span className="font-mono text-[10px] tracking-[0.04em] text-ink/60">{record.caseCode}</span>
                              <RiskBadge category={record.riskCategory as RiskCategory} />
                            </div>
                            <div className="mt-2 flex items-center gap-2.5">
                              <Avatar name={record.borrower.name} size={34} />
                              <div className="min-w-0">
                                <p className="truncate text-[14px] font-semibold leading-tight tracking-[-0.01em]">
                                  {record.borrower.name}
                                </p>
                                <p className="mt-0.5 flex items-center gap-1 text-[10px] text-muted">
                                  <MapPin className="h-2.5 w-2.5 shrink-0" aria-hidden />
                                  <span className="truncate">
                                    {record.borrower.city} · {record.borrower.pincode}
                                  </span>
                                </p>
                              </div>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="num text-[16px] font-semibold leading-none">
                              {formatINR(record.currentOutstanding, { compact: true })}
                            </p>
                            <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted">outstanding</p>
                            <span
                              className={cn(
                                "mt-1.5 inline-flex rounded-full px-1.5 py-0.5 font-mono text-[8.5px] font-semibold",
                                record.loanAccount.dpd >= 90
                                  ? "bg-[#FBEAE4] text-coral"
                                  : record.loanAccount.dpd >= 30
                                    ? "bg-[#FCF5E2] text-[#8A6A12]"
                                    : "bg-mist text-muted"
                              )}
                            >
                              {record.loanAccount.dpd} DPD
                            </span>
                          </div>
                        </div>

                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <div className="rounded-xl border border-ink/[0.07] bg-ink/[0.02] px-2.5 py-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">Risk</span>
                              <span className="num text-[11.5px] font-semibold leading-none">{record.riskScore}</span>
                            </div>
                            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-ink/10">
                              <div
                                className="h-full rounded-full transition-[width] duration-500"
                                style={{ width: `${Math.max(3, Math.min(100, record.riskScore))}%`, background: style.accent }}
                              />
                            </div>
                          </div>
                          <div className="flex items-center gap-2 rounded-xl border border-ink/[0.07] bg-ink/[0.02] px-2.5 py-2">
                            <CalendarClock className={cn("h-3.5 w-3.5 shrink-0", due.tone)} aria-hidden />
                            <div className="min-w-0">
                              <p className={cn("truncate text-[10.5px] font-semibold leading-tight", due.tone)}>{due.label}</p>
                              <p className="mt-0.5 truncate font-mono text-[8px] uppercase tracking-[0.06em] text-muted">
                                <span className="hidden sm:inline">next action · </span>
                                {due.sub}
                              </p>
                            </div>
                          </div>
                        </div>
                      </button>

                      <div className="grid grid-cols-4 gap-1.5 px-3.5 pb-2 pt-1 sm:px-4">
                        {[
                          { key: "visit" as ModalType, label: "Visit", icon: Navigation, primary: true },
                          { key: "note" as ModalType, label: "Note", icon: UserRound, primary: false },
                          { key: "payment" as ModalType, label: "Pay link", icon: Link2, primary: false },
                          { key: "ptp" as ModalType, label: "PTP", icon: ReceiptText, primary: false },
                        ].map((action) => {
                          const Icon = action.icon;
                          return (
                            <button
                              key={action.label}
                              onClick={() => openModal(action.key, record)}
                              disabled={readOnly}
                              className={cn(
                                "flex flex-col items-center gap-1 rounded-xl border py-2 text-[9px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                                action.primary
                                  ? "border-ink/20 bg-lime/50 text-ink hover:border-ink hover:bg-lime"
                                  : "border-ink/10 bg-white text-ink/65 hover:border-ink/30 hover:bg-mist hover:text-ink"
                              )}
                            >
                              <Icon className="h-3.5 w-3.5" aria-hidden />
                              {action.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-ink/[0.06] px-3.5 py-2 sm:px-4">
                        <div className="flex min-w-0 items-center gap-2">
                          <StatusBadge status={record.status as CaseStatus} className="text-[10px]" />
                          <span className="hidden truncate font-mono text-[8.5px] uppercase tracking-[0.06em] text-muted sm:inline">
                            next {record.nextActionAt ? formatDate(record.nextActionAt) : "not set"}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            onClick={() => openModal("call", record)}
                            disabled={readOnly}
                            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-medium text-muted transition-colors hover:bg-mist hover:text-ink disabled:opacity-40"
                          >
                            <Phone className="h-2.5 w-2.5" aria-hidden /> Call
                          </button>
                          <button
                            onClick={() => navigateToBorrower(record)}
                            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-medium text-muted transition-colors hover:bg-mist hover:text-ink"
                          >
                            <Navigation className="h-2.5 w-2.5" aria-hidden /> Navigate
                          </button>
                          <button
                            onClick={() => setExpanded(isOpen ? null : record.id)}
                            aria-expanded={isOpen}
                            aria-label={isOpen ? "Hide field brief" : "Show field brief"}
                            className="rounded-full border border-ink/10 p-1 text-muted transition-colors hover:border-ink/30 hover:bg-mist hover:text-ink"
                          >
                            <ChevronDown className={cn("h-3 w-3 transition-transform duration-200", isOpen && "rotate-180")} />
                          </button>
                        </div>
                      </div>

                      {isOpen ? (
                        <div className="animate-rise border-t border-dashed border-ink/12 bg-[#FBFBF8] px-3.5 py-3 sm:px-4">
                          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-4">
                            <Meta label="Account" value={record.loanAccount.accountNumberMasked} />
                            <Meta label="DPD" value={`${record.loanAccount.dpd} days`} />
                            <Meta label="Case version" value={`v${record.version}`} />
                            <Meta label="Risk band" value={RISK_LABELS[record.riskCategory as RiskCategory] ?? record.riskCategory} />
                          </div>
                          <div className="mt-3 rounded-xl border border-ink/[0.08] bg-white p-2.5">
                            <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">Before you move</p>
                            <ul className="mt-1.5 grid gap-1.5 text-[10px] text-ink/75 sm:grid-cols-3">
                              <li className="flex items-center gap-1.5">
                                <LocateFixed className="h-3 w-3 shrink-0 text-sage" aria-hidden /> GPS capture required
                              </li>
                              <li className="flex items-center gap-1.5">
                                <ShieldCheck className="h-3 w-3 shrink-0 text-sage" aria-hidden /> Statement kept verbatim
                              </li>
                              <li className="flex items-center gap-1.5">
                                <CloudOff className="h-3 w-3 shrink-0 text-sage" aria-hidden /> Queues offline, syncs once
                              </li>
                            </ul>
                          </div>
                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <Link
                              href={`/portfolio/${record.id}`}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-ink underline-offset-4 hover:underline"
                            >
                              Open full case file <ArrowUpRight className="h-3 w-3" aria-hidden />
                            </Link>
                            <span className="truncate font-mono text-[8.5px] text-muted">
                              {record.borrower.phoneMasked}
                            </span>
                          </div>
                        </div>
                      ) : null}
                    </article>
                  );
                })
              )}
            </div>

            {filtered.length > visible ? (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-white px-3.5 py-2.5">
                <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                  showing {shown.length} of {filtered.length}
                </p>
                <Button size="sm" variant="outline" className="h-8 text-[11px]" onClick={() => setVisible((value) => value + 6)}>
                  Load more
                </Button>
              </div>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-ink" aria-hidden /> risk-first order
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-deep" aria-hidden /> offline-safe capture
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-sage" aria-hidden /> identifiers masked
              </span>
            </div>
          </div>

          {/* -------------------------------------------------------------- */}
          {/* Side rail                                                       */}
          {/* -------------------------------------------------------------- */}
          <aside className="space-y-3.5 lg:sticky lg:top-5">
            <section className="overflow-hidden rounded-[24px] border border-ink/12 bg-white">
              <div className="flex items-start justify-between gap-2 px-4 pt-4">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">Field readiness</p>
                  <h3 className="mt-1 text-[14px] font-semibold tracking-[-0.02em]">Shift snapshot</h3>
                </div>
                <Pill tone={loadPill as "lime" | "coral" | "white"} className="text-[9.5px]">
                  {loadTone}
                </Pill>
              </div>

              <div className="mt-3 flex items-end justify-between px-4">
                <p className="num text-[32px] font-medium leading-none tracking-[-0.04em]">
                  {agent.workload}
                  <span className="text-[15px] font-normal text-muted">/{agent.capacity}</span>
                </p>
                <p className="pb-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">cases in hand</p>
              </div>
              <div className="mt-2 flex gap-[3px] px-4" role="img" aria-label={`Workload ${agent.workload} of ${agent.capacity} capacity`}>
                {Array.from({ length: Math.min(capacity, 24) }).map((_, index) => (
                  <span
                    key={index}
                    className={cn(
                      "h-2.5 flex-1 rounded-[2px]",
                      index < Math.round(loadRatio * Math.min(capacity, 24))
                        ? loadRatio >= 0.9
                          ? "bg-coral"
                          : "bg-ink"
                        : "bg-ink/[0.08]"
                    )}
                  />
                ))}
              </div>

              <dl className="mt-4 divide-y divide-ink/[0.06] border-t border-ink/[0.06] px-4">
                {[
                  { label: "Open exposure", value: formatINR(stats.exposure, { compact: true }), tone: "text-ink" },
                  { label: "Due today", value: String(stats.dueToday), tone: stats.dueToday ? "text-[#8A6A12]" : "text-ink" },
                  { label: "Overdue follow-up", value: String(stats.overdue), tone: stats.overdue ? "text-coral" : "text-ink" },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-2 py-2">
                    <dt className="text-[10.5px] text-muted">{row.label}</dt>
                    <dd className={cn("num text-[11.5px] font-semibold", row.tone)}>{row.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="border-t border-ink/[0.06] bg-[#FBFBF8] px-4 py-3">
                <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">Book mix</p>
                <div className="mt-1.5 flex h-2 overflow-hidden rounded-[2px] bg-ink/[0.06]">
                  {RISK_ORDER.map((category) =>
                    stats.byRisk[category] ? (
                      <span
                        key={category}
                        title={`${RISK_LABELS[category]}: ${stats.byRisk[category]}`}
                        style={{
                          width: `${(stats.byRisk[category] / Math.max(1, cases.length)) * 100}%`,
                          background: RISK_STYLE[category].accent,
                        }}
                      />
                    ) : null
                  )}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                  {RISK_ORDER.map((category) => (
                    <span key={category} className="inline-flex items-center gap-1.5 font-mono text-[8.5px] text-muted">
                      <span className="h-1.5 w-1.5 rounded-[1px]" style={{ background: RISK_STYLE[category].accent }} aria-hidden />
                      {RISK_LABELS[category].toLowerCase()}
                      <span className="num ml-auto text-ink/70">{stats.byRisk[category]}</span>
                    </span>
                  ))}
                </div>
              </div>
            </section>

            <section className="overflow-hidden rounded-[24px] border border-ink/12 bg-white">
              <div className="flex items-center justify-between gap-2 px-4 pt-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-ink/10 bg-mist">
                    <Inbox className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-[13px] font-semibold leading-tight">Offline queue</h3>
                    <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                      {online ? "connected" : "no signal"}
                    </p>
                  </div>
                </div>
                <span className={cn("num rounded-full px-2 py-0.5 text-[10px] font-semibold", queue.length ? "bg-lime text-ink" : "bg-mist text-muted")}>
                  {queue.length}
                </span>
              </div>

              <div className="px-4 pb-1 pt-2.5">
                {queue.length ? (
                  <ul className="space-y-1">
                    {queue.map((item) => (
                      <li
                        key={item.idempotencyKey}
                        className="flex items-center justify-between gap-2 rounded-lg border border-ink/[0.07] bg-[#FBFBF8] px-2.5 py-1.5"
                      >
                        <span className="flex min-w-0 items-center gap-1.5 text-[9.5px]">
                          {item.type === "visit" ? (
                            <LocateFixed className="h-3 w-3 shrink-0 text-sage" aria-hidden />
                          ) : (
                            <Mic className="h-3 w-3 shrink-0 text-sky" aria-hidden />
                          )}
                          <span className="truncate capitalize">
                            {item.type === "visit"
                              ? `Visit · ${item.result.replaceAll("_", " ").toLowerCase()}`
                              : `Note · ${item.language}`}
                          </span>
                        </span>
                        <span className="num shrink-0 font-mono text-[8.5px] text-muted">{item.caseId.slice(0, 6)}…</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex items-start gap-2 rounded-xl bg-[#FBFBF8] px-2.5 py-2.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage" aria-hidden />
                    <div>
                      <p className="text-[10.5px] font-semibold leading-tight">Queue clear</p>
                      <p className="mt-0.5 text-[9.5px] leading-relaxed text-muted">
                        Visits and notes save locally when signal drops.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-2">
                <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-muted">
                  last sync {lastSync ? timeAgo(lastSync) : "—"}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={syncNow}
                  loading={syncing}
                  disabled={!queue.length || !online}
                  className="h-8 text-[11px]"
                >
                  <RefreshCw className="h-3 w-3" /> Sync now
                </Button>
              </div>
            </section>

            <section className="rounded-[24px] border border-ink/12 bg-[#FBFBF8] px-4 py-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                <h3 className="text-[13px] font-semibold leading-tight">Field protocol</h3>
              </div>
              <div className="mt-3 space-y-2.5">
                <ProtocolStep index="01" title="Verify presence" detail="A visit needs a GPS fix before check-in is accepted." />
                <ProtocolStep index="02" title="Keep the words" detail="Borrower statements are stored verbatim, never paraphrased." />
                <ProtocolStep index="03" title="Sync once" detail="Offline items carry idempotency keys and a case version check." />
              </div>
              <div className="mt-3 flex items-center gap-1.5 border-t border-ink/10 pt-2.5 font-mono text-[8px] uppercase tracking-[0.1em] text-muted">
                <Smartphone className="h-3 w-3" aria-hidden /> Mobile-first · {online ? "online" : "offline"} · v
                {cases[0]?.version ?? 1}
              </div>
            </section>
          </aside>
        </div>

        <p className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Wifi className="h-3 w-3" aria-hidden /> {online ? "connected" : "offline"}
          </span>
          <span className="text-line-soft">/</span>
          <span className="inline-flex items-center gap-1.5">
            {online ? <Wifi className="h-3 w-3" aria-hidden /> : <WifiOff className="h-3 w-3" aria-hidden />} GPS-verified
            visits
          </span>
          <span className="text-line-soft">/</span>
          <span>identifiers masked end to end</span>
        </p>
      </div>

      <Modal
        open={modal === "visit"}
        onClose={() => setModal(null)}
        title="Record field visit"
        description={activeCase ? `${activeCase.caseCode} · ${activeCase.borrower.name}` : ""}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setModal(null)}>
              Cancel
            </Button>
            <Button size="sm" onClick={saveVisit} loading={loading}>
              Check in
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error ? <p className="rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11.5px] text-coral">{error}</p> : null}
          <Field label="Visit result" required>
            <Select value={visitResult} onChange={(event) => setVisitResult(event.target.value)}>
              <option value="MET_BORROWER">Met borrower</option>
              <option value="PROMISE_COLLECTED">Promise collected</option>
              <option value="PART_PAYMENT">Part payment</option>
              <option value="NOT_AVAILABLE">Borrower not available</option>
              <option value="ADDRESS_NOT_FOUND">Address not found</option>
              <option value="REFUSED">Refused engagement</option>
            </Select>
          </Field>
          <div className="rounded-2xl border border-ink/10 bg-mist/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold">GPS check-in</p>
              <Button size="sm" variant="outline" onClick={locate} loading={locating}>
                <Navigation className="h-3 w-3" /> {gps ? "Refresh" : "Use my location"}
              </Button>
            </div>
            {gps ? (
              <p className="mt-2 inline-flex items-center gap-1 text-[10px] text-sage">
                <BadgeCheck className="h-3 w-3" /> {gps.lat.toFixed(5)}, {gps.lng.toFixed(5)} {gps.accuracy ? `±${gps.accuracy}m` : ""}
              </p>
            ) : (
              <p className="mt-2 text-[10px] text-muted">{gpsError ?? "Location is required to verify this visit."}</p>
            )}
          </div>
          <Field label="Visit notes">
            <Textarea value={visitNotes} onChange={(event) => setVisitNotes(event.target.value)} rows={2} />
          </Field>
          <Checkbox
            label="Check out immediately after this visit"
            checked={checkOutNow}
            onChange={(event) => setCheckOutNow(event.target.checked)}
          />
          {!online ? <p className="text-[10px] text-[#8A6A12]">Offline: this visit will be queued and synced idempotently.</p> : null}
        </div>
      </Modal>

      <Modal
        open={modal === "note"}
        onClose={() => setModal(null)}
        title="Capture borrower statement"
        description={activeCase ? `${activeCase.caseCode} · ${activeCase.borrower.name}` : ""}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setModal(null)}>
              Cancel
            </Button>
            <Button size="sm" onClick={saveNote} loading={loading}>
              Save note
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error ? <p className="rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11.5px] text-coral">{error}</p> : null}
          <Field label="Language">
            <Select value={noteLanguage} onChange={(event) => setNoteLanguage(event.target.value)}>
              <option value="hi-IN">Hindi</option>
              <option value="mr-IN">Marathi</option>
              <option value="en-IN">English</option>
              <option value="ta-IN">Tamil</option>
              <option value="te-IN">Telugu</option>
              <option value="bn-IN">Bengali</option>
            </Select>
          </Field>
          <Field label="Original statement" required hint="Preserved verbatim. Do not paraphrase.">
            <Textarea value={noteText} onChange={(event) => setNoteText(event.target.value)} rows={4} />
          </Field>
          <Button size="sm" variant={recording ? "danger" : "outline"} onClick={recording ? stopDictation : startDictation}>
            {recording ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
            {recording ? "Stop dictation" : "Dictate"}
          </Button>
          {!online ? <p className="text-[10px] text-[#8A6A12]">Offline: the note is queued with a case version for conflict checks.</p> : null}
        </div>
      </Modal>

      <Modal
        open={modal === "payment"}
        onClose={() => setModal(null)}
        title="Generate payment link"
        description="Sandbox gateway · no real money moves"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setModal(null)}>
              Close
            </Button>
            <Button size="sm" onClick={createLink} loading={loading}>
              Generate
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error ? <p className="rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11.5px] text-coral">{error}</p> : null}
          <Field label="Amount (₹)" required>
            <Input type="number" min={1} value={payAmount} onChange={(event) => setPayAmount(event.target.value)} />
          </Field>
          {paymentLink ? (
            <div className="rounded-xl border border-lime-deep/40 bg-lime/25 p-2.5">
              <input readOnly value={paymentLink} className="h-8 w-full rounded-lg border border-ink/15 bg-white px-2 text-[9.5px] text-muted" />
              <div className="mt-2 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(paymentLink);
                    toast.success("Link copied");
                  }}
                >
                  <Copy className="h-3 w-3" /> Copy
                </Button>
                <Button size="sm" onClick={() => window.open(paymentLink, "_blank")}>
                  Open <ArrowUpRight className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={modal === "call"}
        onClose={() => setModal(null)}
        title="Log a call"
        description={activeCase ? `${activeCase.caseCode} · ${activeCase.borrower.phoneMasked}` : ""}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setModal(null)}>
              Cancel
            </Button>
            <Button size="sm" onClick={logCall} loading={loading}>
              Save call
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error ? <p className="rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11.5px] text-coral">{error}</p> : null}
          <div className="grid grid-cols-2 gap-2">
            <Field label="Outcome" required>
              <Select value={callOutcome} onChange={(event) => setCallOutcome(event.target.value)}>
                <option value="CONNECTED">Connected</option>
                <option value="NO_ANSWER">No answer</option>
                <option value="CALLBACK_REQUESTED">Callback requested</option>
                <option value="WRONG_NUMBER">Wrong number</option>
                <option value="REFUSED">Refused to speak</option>
              </Select>
            </Field>
            <Field label="Duration (minutes)" required>
              <Input type="number" min={0} step={0.5} value={callMinutes} onChange={(event) => setCallMinutes(event.target.value)} />
            </Field>
          </div>
          <Field label="Call notes">
            <Textarea value={callNotes} onChange={(event) => setCallNotes(event.target.value)} rows={2} />
          </Field>
          <p className="rounded-xl bg-mist px-3 py-2 text-[9.5px] leading-relaxed text-muted">
            Calls are logged against the shared case with agent, outcome and duration. The borrower&apos;s number stays masked in
            the interface.
          </p>
        </div>
      </Modal>

      <Modal
        open={modal === "ptp"}
        onClose={() => setModal(null)}
        title="Record promise to pay"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setModal(null)}>
              Cancel
            </Button>
            <Button size="sm" onClick={createPtp} loading={loading}>
              Record
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error ? <p className="rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11.5px] text-coral">{error}</p> : null}
          <div className="grid grid-cols-2 gap-2">
            <Field label="Amount (₹)" required>
              <Input type="number" min={1} value={ptpAmount} onChange={(event) => setPtpAmount(event.target.value)} />
            </Field>
            <Field label="Promised date" required>
              <Input
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                value={ptpDate}
                onChange={(event) => setPtpDate(event.target.value)}
              />
            </Field>
          </div>
          <Field label="Borrower statement" required>
            <Textarea value={ptpStatement} onChange={(event) => setPtpStatement(event.target.value)} rows={3} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
