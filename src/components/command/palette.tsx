"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  CornerDownLeft,
  Download,
  FileSpreadsheet,
  Play,
  Search,
  Star,
  X,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { Avatar } from "@/components/ui/avatar";
import { SECTIONS } from "@/components/command/sections";
import { useBoard } from "@/components/command/context";
import { cn, formatINR } from "@/lib/utils";

interface PaletteItem {
  id: string;
  group: "Actions" | "Cases" | "Agents" | "Sections";
  label: string;
  sub: string;
  href?: string;
  run?: () => void;
  watchId?: string;
}

export function CommandPalette() {
  const board = useBoard();
  const router = useRouter();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (board.paletteOpen) {
      setQuery("");
      setCursor(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [board.paletteOpen]);

  async function runAutomation() {
    setBusy(true);
    try {
      const response = await fetch("/api/automation/run", { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        toast.error("Automation failed", payload.error ?? "Please try again.");
        return;
      }
      const result = payload.data;
      toast.success(
        "Automation complete",
        `${result.brokenPromises} promises · ${result.followUps} follow-ups · ${result.reminders} reminders`
      );
      router.refresh();
    } catch {
      toast.error("Network error", "Automation could not run.");
    } finally {
      setBusy(false);
    }
  }

  const buildItems = (): PaletteItem[] => {
    const actions: PaletteItem[] = [
      {
        id: "act-brief",
        group: "Actions",
        label: `${board.brief ? "Exit" : "Enter"} executive brief`,
        sub: "Collapse the board to the four decision panels",
        run: () => board.setBrief(!board.brief),
      },
      {
        id: "act-density",
        group: "Actions",
        label: `Switch to ${board.density === "cozy" ? "compact" : "cozy"} density`,
        sub: "Applies to queues and tables",
        run: () => board.setDensity(board.density === "cozy" ? "compact" : "cozy"),
      },
      { id: "act-export", group: "Actions", label: "Export the queue as CSV", sub: "Current filters, 36 rows max", run: board.exportCsv },
      {
        id: "act-copy",
        group: "Actions",
        label: "Copy this board's link",
        sub: "Share the live command centre",
        run: () => board.copyLink("overview"),
      },
      {
        id: "act-portfolio",
        group: "Actions",
        label: "Open the case explorer",
        sub: "Filter, sort and drill into every account",
        href: "/portfolio",
      },
      {
        id: "act-shortcuts",
        group: "Actions",
        label: "Keyboard shortcuts",
        sub: "Every control on this desk",
        run: () => board.setShortcutsOpen(true),
      },
    ];
    if (board.role !== "AGENT") {
      actions.push({
        id: "act-automation",
        group: "Actions",
        label: busy ? "Running automation…" : "Run the recovery automation",
        sub: "Flag broken promises, queue follow-ups and reminders",
        run: runAutomation,
      });
    }

    const sections: PaletteItem[] = SECTIONS.map((section) => ({
      id: `sec-${section.id}`,
      group: "Sections",
      label: section.label,
      sub: section.hint,
      run: () => {
        document.getElementById(section.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
        history.replaceState(null, "", `#${section.id}`);
      },
    }));

    const needle = query.trim().toLowerCase();
    const cases: PaletteItem[] = board.data.caseRows
      .filter((record) =>
        needle
          ? `${record.code} ${record.borrower} ${record.city} ${record.riskCategory}`.toLowerCase().includes(needle)
          : record.riskScore >= 62
      )
      .slice(0, 8)
      .map((record) => ({
        id: `case-${record.id}`,
        group: "Cases",
        label: `${record.code} · ${record.borrower}`,
        sub: `${record.city} · ${record.dpd} DPD · ${formatINR(record.outstanding, { compact: true })} · risk ${record.riskScore}`,
        href: `/portfolio/${record.id}`,
        watchId: record.id,
      }));

    const agents: PaletteItem[] = board.data.agentStats
      .filter((agent) => (needle ? agent.name.toLowerCase().includes(needle) : true))
      .slice(0, 4)
      .map((agent) => ({
        id: `agent-${agent.id}`,
        group: "Agents",
        label: agent.name,
        sub: `${agent.open} open · ${formatINR(agent.recovery, { compact: true })} recovered · PTP ${agent.ptpRate ?? "—"}%`,
        href: "/field",
      }));

    const matches = (item: PaletteItem) =>
      !needle || `${item.label} ${item.sub}`.toLowerCase().includes(needle);

    return [...actions.filter(matches), ...cases, ...agents, ...sections.filter(matches)];
  };

  const items = buildItems();

  const grouped = useMemo(() => {
    const order: PaletteItem["group"][] = ["Actions", "Cases", "Agents", "Sections"];
    return order
      .map((group) => ({ group, rows: items.filter((item) => item.group === group) }))
      .filter((entry) => entry.rows.length > 0);
  }, [items]);

  if (!board.paletteOpen) return null;

  function activate(item: PaletteItem) {
    board.setPaletteOpen(false);
    if (item.run) item.run();
    if (item.href) router.push(item.href);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((value) => Math.min(items.length - 1, value + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((value) => Math.max(0, value - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = items[cursor];
      if (item) activate(item);
    } else if (event.key === "Escape") {
      board.setPaletteOpen(false);
    }
  }

  let flatIndex = -1;

  return (
    <div className="fixed inset-0 z-[95] flex items-start justify-center bg-ink/45 p-4 backdrop-blur-sm" role="dialog" aria-modal aria-label="Command palette">
      <button className="absolute inset-0 -z-10 cursor-default" onClick={() => board.setPaletteOpen(false)} aria-label="Close command palette" />
      <div className="mt-[8vh] w-full max-w-[620px] overflow-hidden rounded-[22px] border border-ink/15 bg-white shadow-2xl">
        <div className="flex items-center gap-2 border-b border-ink/10 px-4 py-3">
          <Search className="h-4 w-4 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCursor(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search a case, a borrower, an agent or an action…"
            className="h-6 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted/70"
            aria-label="Command palette search"
          />
          <button onClick={() => board.setPaletteOpen(false)} className="rounded-full border border-ink/10 p-1 text-muted hover:text-ink" aria-label="Close">
            <X className="h-3 w-3" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto scrollbar-thin p-2">
          {items.length === 0 ? (
            <p className="px-3 py-8 text-center text-[11.5px] text-muted">No matches. Try a case code, a name or “export”.</p>
          ) : (
            grouped.map((entry) => (
              <div key={entry.group} className="mb-1.5">
                <p className="px-2 py-1 font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted">{entry.group}</p>
                {entry.rows.map((item) => {
                  flatIndex += 1;
                  const index = flatIndex;
                  const active = index === cursor;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "group flex items-center gap-2 rounded-xl px-2 py-1.5",
                        active ? "bg-ink text-white" : "hover:bg-mist"
                      )}
                      onMouseMove={() => setCursor(index)}
                    >
                      {item.group === "Cases" ? (
                        <Avatar name={item.label.split(" · ")[1] ?? item.label} size={24} />
                      ) : item.group === "Agents" ? (
                        <Avatar name={item.label} size={24} />
                      ) : (
                        <span className={cn("grid h-6 w-6 place-items-center rounded-full border", active ? "border-white/20" : "border-ink/12")}>
                          {item.group === "Sections" ? (
                            <Bookmark className="h-3 w-3" />
                          ) : item.id === "act-export" ? (
                            <Download className="h-3 w-3" />
                          ) : item.id === "act-automation" ? (
                            <Play className="h-3 w-3" />
                          ) : (
                            <FileSpreadsheet className="h-3 w-3" />
                          )}
                        </span>
                      )}
                      <button type="button" onClick={() => activate(item)} className="min-w-0 flex-1 text-left">
                        <p className={cn("truncate text-[11.5px] font-medium", active && "text-white")}>{item.label}</p>
                        <p className={cn("truncate font-mono text-[9px]", active ? "text-white/55" : "text-muted")}>{item.sub}</p>
                      </button>
                      {item.watchId ? (
                        <button
                          type="button"
                          onClick={() => board.toggleWatch(item.watchId!)}
                          className={cn(
                            "shrink-0 rounded-full p-1.5",
                            board.watch.includes(item.watchId)
                              ? "text-lime-deep"
                              : active
                                ? "text-white/40 hover:text-white"
                                : "text-muted hover:text-ink"
                          )}
                          aria-label="Toggle watchlist"
                        >
                          <Star className={cn("h-3 w-3", board.watch.includes(item.watchId) && "fill-current")} />
                        </button>
                      ) : null}
                      <ArrowRight className={cn("h-3 w-3 shrink-0", active ? "text-lime" : "text-muted/40")} />
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-ink/10 bg-mist/50 px-4 py-2 font-mono text-[8.5px] uppercase tracking-[0.06em] text-muted">
          <span className="flex items-center gap-2">
            <CornerDownLeft className="h-3 w-3" /> open
            <span className="text-line-soft">·</span>
            ↑↓ move
            <span className="text-line-soft">·</span>
            esc close
          </span>
          <span>{items.length} results</span>
        </div>
      </div>
    </div>
  );
}
