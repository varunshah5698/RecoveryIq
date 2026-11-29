"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronDown,
  Download,
  Keyboard,
  Rows3,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Segmented } from "@/components/command/ui";
import { SECTIONS } from "@/components/command/sections";
import { useBoard, type RangeDays } from "@/components/command/context";
import { useCommandMenu } from "@/components/app/command-menu";
import { cn } from "@/lib/utils";

const RANGES: { value: RangeDays; label: string }[] = [
  { value: 7, label: "7D" },
  { value: 14, label: "14D" },
  { value: 30, label: "30D" },
];

export function CommandBar() {
  const board = useBoard();
  const { openMenu } = useCommandMenu();
  const [now, setNow] = useState<string>("");
  const [viewsOpen, setViewsOpen] = useState(false);
  const [viewName, setViewName] = useState("");
  const viewsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const update = () =>
      setNow(
        new Intl.DateTimeFormat("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
          timeZone: "Asia/Kolkata",
        }).format(new Date())
      );
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (viewsRef.current && !viewsRef.current.contains(event.target as Node)) setViewsOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div className="sticky top-[60px] z-30 -mx-4 mb-3 border-y border-ink/10 bg-mist/90 px-4 backdrop-blur-md lg:-mx-6 lg:px-6 print-hidden">
      <div className="flex flex-wrap items-center gap-2 py-2">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime-deep opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-lime-deep" />
          </span>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink/70">Live desk</span>
          <span className="num rounded-[3px] border border-ink/10 bg-white px-1.5 py-0.5 font-mono text-[9px] tabular-nums text-muted">
            {now || "—:—:—"} IST
          </span>
        </div>

        <button
          type="button"
          onClick={openMenu}
          className="group flex h-7 min-w-[190px] flex-1 items-center gap-2 rounded-full border border-ink/12 bg-white px-2.5 text-left text-[10.5px] text-muted transition-colors hover:border-ink/30 sm:max-w-[280px]"
          aria-label="Open the command palette"
        >
          <Search className="h-3 w-3" />
          <span className="truncate">Search cases, agents, actions…</span>
          <span className="ml-auto hidden shrink-0 items-center gap-0.5 rounded border border-ink/12 bg-mist px-1 py-0.5 font-mono text-[8.5px] text-muted sm:flex">
            ⌘K
          </span>
        </button>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <Segmented
            label="Analysis window"
            value={board.rangeDays}
            options={RANGES}
            onChange={board.setRangeDays}
          />

          <button
            type="button"
            onClick={() => board.setDensity(board.density === "cozy" ? "compact" : "cozy")}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-full border px-2 font-mono text-[9px] uppercase tracking-[0.04em] transition-colors",
              board.density === "compact"
                ? "border-ink bg-ink text-white"
                : "border-ink/12 bg-white text-muted hover:border-ink/35 hover:text-ink"
            )}
            aria-pressed={board.density === "compact"}
            title="Toggle table density"
          >
            <Rows3 className="h-3 w-3" />
            {board.density}
          </button>

          <button
            type="button"
            onClick={() => board.setBrief(!board.brief)}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 font-mono text-[9px] uppercase tracking-[0.04em] transition-colors",
              board.brief
                ? "border-ink bg-ink text-white"
                : "border-ink/12 bg-white text-muted hover:border-ink/35 hover:text-ink"
            )}
            aria-pressed={board.brief}
            title="Collapse to the executive brief"
          >
            <Check className={cn("h-3 w-3", board.brief ? "text-lime" : "opacity-40")} />
            Brief
          </button>

          <div className="relative" ref={viewsRef}>
            <button
              type="button"
              onClick={() => setViewsOpen((value) => !value)}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-ink/12 bg-white px-2.5 font-mono text-[9px] uppercase tracking-[0.04em] text-muted hover:border-ink/35 hover:text-ink"
              aria-expanded={viewsOpen}
              aria-label="Saved views"
            >
              <Bookmark className="h-3 w-3" />
              Views
              {board.savedViews.length ? (
                <span className="rounded-full bg-ink px-1 text-[8px] leading-3 text-lime">{board.savedViews.length}</span>
              ) : null}
              <ChevronDown className="h-2.5 w-2.5" />
            </button>

            {viewsOpen ? (
              <div className="absolute right-0 top-9 z-40 w-[260px] rounded-2xl border border-ink/15 bg-white p-2 shadow-xl">
                <form
                  className="flex items-center gap-1"
                  onSubmit={(event) => {
                    event.preventDefault();
                    board.saveView(viewName);
                    setViewName("");
                  }}
                >
                  <input
                    value={viewName}
                    onChange={(event) => setViewName(event.target.value)}
                    placeholder="Name this view"
                    className="h-7 min-w-0 flex-1 rounded-full border border-ink/12 px-2.5 text-[10.5px] outline-none focus:border-ink"
                    aria-label="Saved view name"
                  />
                  <button
                    type="submit"
                    className="h-7 rounded-full bg-ink px-2.5 font-mono text-[9px] uppercase text-lime"
                  >
                    Save
                  </button>
                </form>
                <div className="mt-1.5 space-y-0.5">
                  {board.savedViews.length === 0 ? (
                    <p className="px-2 py-2 text-[10px] leading-snug text-muted">
                      Saves the window, focus and risk filter.
                    </p>
                  ) : (
                    board.savedViews.map((view) => (
                      <div key={view.id} className="flex items-center gap-1 rounded-lg px-1 hover:bg-mist">
                        <button
                          type="button"
                          onClick={() => {
                            board.applyView(view);
                            setViewsOpen(false);
                          }}
                          className="min-w-0 flex-1 py-1.5 text-left"
                        >
                          <p className="truncate text-[10.5px] font-medium">{view.name}</p>
                          <p className="truncate font-mono text-[8.5px] text-muted">
                            {view.rangeDays}d · {view.risk ?? "all risk"} · {view.focus ?? "no focus"}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => board.deleteView(view.id)}
                          className="rounded p-1 text-muted hover:text-coral"
                          aria-label={`Delete ${view.name}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={board.exportCsv}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-ink/12 bg-white text-muted hover:border-ink/35 hover:text-ink"
            aria-label="Export the current queue to CSV"
            title="Export to CSV"
          >
            <Download className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() => board.setShortcutsOpen(true)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-ink/12 bg-white text-muted hover:border-ink/35 hover:text-ink"
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
          >
            <Keyboard className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto pb-1.5 scrollbar-none">
        {SECTIONS.map((section, index) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-transparent px-2 py-1 font-mono text-[9px] uppercase tracking-[0.04em] text-ink/50 transition-colors hover:border-ink/10 hover:bg-white hover:text-ink"
          >
            <span className="text-[8px] text-muted/60">{String(index + 1).padStart(2, "0")}</span>
            {section.label}
          </a>
        ))}
        <span className="ml-auto hidden shrink-0 items-center gap-2 font-mono text-[8.5px] uppercase tracking-[0.06em] text-muted lg:flex">
          <span className="h-1 w-1 rounded-full bg-coral" />
          {board.remaining.length} open actions
          <span className="h-1 w-1 rounded-full bg-sage" />
          {board.watchedCases.length} watched
        </span>
      </div>
    </div>
  );
}

export function ShortcutSheet() {
  const board = useBoard();
  if (!board.shortcutsOpen) return null;
  const rows = [
    ["⌘ K", "Search cases, agents, modules and actions"],
    ["/", "Search from anywhere"],
    ["G then P", "Jump to the portfolio explorer"],
    ["G then B", "Jump back to the top of the board"],
    ["B", "Toggle the executive brief"],
    ["D", "Toggle table density"],
    ["E", "Export the action queue"],
    ["?", "This sheet"],
    ["Esc", "Close any overlay"],
  ];
  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center bg-ink/40 p-4 backdrop-blur-sm" role="dialog" aria-modal aria-label="Keyboard shortcuts">
      <button className="absolute inset-0 -z-10 cursor-default" onClick={() => board.setShortcutsOpen(false)} aria-label="Close" />
      <div className="mt-[12vh] w-full max-w-[420px] rounded-[22px] border border-ink/15 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Control surface</p>
            <h2 className="mt-1 text-[17px] font-semibold">Keyboard shortcuts</h2>
          </div>
          <button onClick={() => board.setShortcutsOpen(false)} className="rounded-full border border-ink/12 p-1.5 text-muted hover:text-ink" aria-label="Close shortcuts">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <dl className="mt-4 divide-y divide-ink/8">
          {rows.map(([key, label]) => (
            <div key={key} className="flex items-center justify-between gap-3 py-2">
              <dt className="text-[11px] text-ink/70">{label}</dt>
              <dd className="shrink-0 rounded border border-ink/15 bg-mist px-1.5 py-0.5 font-mono text-[9px] text-ink">{key}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
