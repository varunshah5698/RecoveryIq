"use client";

import { useCommandMenu } from "@/components/app/command-menu";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ListFilter,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { QUEUE_LABELS, useBoard, type QueueKind } from "@/components/command/context";
import { Chip, Panel, Progress, Slider } from "@/components/command/ui";
import { cn, formatINR, timeAgo } from "@/lib/utils";

const KINDS: QueueKind[] = ["ALLOCATE", "PROMISE", "ESCALATE", "RE-ENGAGE", "LINK", "REVIEW"];

const KIND_DOT: Record<QueueKind, string> = {
  ALLOCATE: "bg-amber",
  PROMISE: "bg-coral",
  ESCALATE: "bg-ink",
  "RE-ENGAGE": "bg-sky",
  LINK: "bg-sage",
  REVIEW: "bg-line-soft",
};

export function QueuePanel() {
  const board = useBoard();
  const [expanded, setExpanded] = useState<string | null>(null);
  const rows = board.queue;
  const doneCount = rows.length - board.remaining.length;

  return (
    <Panel
      id="queue"
      className="xl:col-span-5"
      eyebrow="Prioritisation"
      title="Next best actions"
      description="Ranked from risk, days past due, promises and activity."
      action={
        <span className="rounded-full border border-ink/12 bg-mist px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.05em] text-muted">
          {board.remaining.length} open
        </span>
      }
      footnote="Tick actions to work the list. Ticks, filters and notes persist in this browser only."
    >
      <div className="flex items-center gap-1.5">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted" />
          <input
            value={board.queueQuery}
            onChange={(event) => board.setQueueQuery(event.target.value)}
            placeholder="Filter actions…"
            className="h-7 w-full rounded-full border border-ink/12 bg-white pl-7 pr-6 text-[10.5px] outline-none transition-colors placeholder:text-muted/70 focus:border-ink"
            aria-label="Filter priority actions"
          />
          {board.queueQuery ? (
            <button
              onClick={() => board.setQueueQuery("")}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-ink"
              aria-label="Clear action search"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          ) : null}
        </div>
        <span className="shrink-0 font-mono text-[8.5px] tabular-nums text-muted">{doneCount}/{rows.length}</span>
      </div>

      <div className="mt-1.5">
        <Progress value={board.queueProgress} tone="lime" height={4} />
      </div>

      <div className="-mx-1 mt-1.5 flex gap-1 overflow-x-auto px-1 pb-0.5 scrollbar-none">
        <Chip active={board.queueFilter === "ALL"} onClick={() => board.setQueueFilter("ALL")}>
          All
        </Chip>
        {KINDS.map((kind) => {
          const count = rows.filter((action) => action.kind === kind).length;
          if (count === 0 && board.queueFilter !== kind) return null;
          return (
            <Chip
              key={kind}
              active={board.queueFilter === kind}
              onClick={() => board.setQueueFilter(board.queueFilter === kind ? "ALL" : kind)}
              count={count}
            >
              {QUEUE_LABELS[kind]}
            </Chip>
          );
        })}
      </div>

      <div className="mt-1.5 flex-1 overflow-y-auto scrollbar-thin" style={{ maxHeight: 330 }}>
        {rows.length === 0 ? (
          <div className="flex h-[220px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-ink/15 text-center">
            <ListFilter className="h-5 w-5 text-ink/20" />
            <p className="text-[10.5px] text-muted">No actions match this lens.</p>
            <button
              type="button"
              onClick={() => {
                board.setQueueFilter("ALL");
                board.setQueueQuery("");
                board.setFocus(null);
                board.setRisk(null);
                board.setCell(null);
              }}
              className="rounded-full bg-ink px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-lime"
            >
              reset filters
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-ink/8">
            {rows.map((action) => {
              const isDone = Boolean(board.done[action.id]);
              const isWatched = board.watch.includes(action.caseId);
              const isOpen = expanded === action.id;
              const priorityTone = action.priority >= 86 ? "bg-coral" : action.priority >= 72 ? "bg-amber" : "bg-ink";
              return (
                <li key={action.id} className={cn(board.density === "compact" ? "py-1" : "py-1.5")}>
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => board.toggleDone(action.id)}
                      aria-pressed={isDone}
                      aria-label={isDone ? "Mark action open" : "Mark action done"}
                      className={cn(
                        "mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-[4px] border transition-colors",
                        isDone ? "border-sage bg-sage text-white" : "border-ink/25 bg-white hover:border-ink"
                      )}
                    >
                      {isDone ? <Check className="h-3 w-3" /> : null}
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : action.id)}
                      className="min-w-0 flex-1 text-left"
                      aria-expanded={isOpen}
                    >
                      <span className="flex items-center gap-1.5">
                        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", KIND_DOT[action.kind])} />
                        <span className={cn("truncate text-[11px] font-medium", isDone && "text-muted line-through")}>
                          {action.label}
                        </span>
                        <span className="ml-auto shrink-0 font-mono text-[8px] uppercase tracking-[0.04em] text-muted">
                          {action.priority}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 font-mono text-[8.5px] text-muted">
                        <span className="truncate">{action.code} · {action.borrower}</span>
                        <span className="ml-auto shrink-0 tabular-nums">{formatINR(action.amount, { compact: true })}</span>
                      </span>
                      <span className="mt-1 flex h-0.5 overflow-hidden rounded-full bg-ink/[0.06]">
                        <span className={cn("h-full rounded-full", priorityTone)} style={{ width: `${action.priority}%` }} />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => board.toggleWatch(action.caseId)}
                      className={cn("mt-0.5 shrink-0 rounded p-0.5", isWatched ? "text-amber" : "text-muted/50 hover:text-ink")}
                      aria-label={isWatched ? "Remove from watchlist" : "Add to watchlist"}
                    >
                      <Star className={cn("h-3 w-3", isWatched && "fill-current")} />
                    </button>
                  </div>

                  {isOpen ? (
                    <div className="ml-6 mt-1 flex flex-wrap items-center gap-1.5 rounded-lg bg-mist/70 px-2 py-1.5">
                      <p className="w-full text-[10px] leading-snug text-ink/65">{action.detail}</p>
                      <Link
                        href={`/portfolio/${action.caseId}`}
                        className="inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.05em] text-lime"
                      >
                        open case <ArrowUpRight className="h-2.5 w-2.5" />
                      </Link>
                      <span className="font-mono text-[8px] uppercase tracking-[0.05em] text-muted">
                        {QUEUE_LABELS[action.kind]} · {action.city}
                      </span>
                      {isDone ? (
                        <span className="ml-auto inline-flex items-center gap-1 font-mono text-[8px] uppercase text-sage">
                          <CheckCircle2 className="h-2.5 w-2.5" /> done
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-ink/10 pt-2 font-mono text-[8.5px] uppercase tracking-[0.05em] text-muted">
        <span>
          exposure in view ·{" "}
          <span className="num text-ink">{formatINR(board.remaining.reduce((sum, action) => sum + action.amount, 0), { compact: true })}</span>
        </span>
        <Link href="/portfolio" className="inline-flex items-center gap-1 text-ink/60 hover:text-ink">
          explorer <ArrowUpRight className="h-2.5 w-2.5" />
        </Link>
      </div>
    </Panel>
  );
}

export function WatchlistPanel() {
  const board = useBoard();
  const { openMenu } = useCommandMenu();
  const cases = board.watchedCases;
  const exposure = cases.reduce((sum, record) => sum + record.outstanding, 0);

  return (
    <Panel
      id="watch"
      className="xl:col-span-4"
      eyebrow="Personal"
      title="Watchlist"
      description="Accounts you are tracking across screens."
      action={
        <button
          type="button"
          onClick={openMenu}
          className="rounded-full border border-ink/12 px-2 py-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-muted hover:border-ink/30 hover:text-ink"
        >
          + add
        </button>
      }
      footnote={`${cases.length} tracked · ${formatINR(exposure, { compact: true })} exposure`}
    >
      {cases.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-ink/15 py-8 text-center">
          <Star className="h-5 w-5 text-ink/20" />
          <p className="max-w-[220px] text-[10.5px] leading-snug text-muted">
            Star a case in the action queue or the command palette to pin it here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-ink/8">
          {cases.slice(0, 6).map((record) => (
            <li key={record.id} className="flex items-center gap-2 py-1.5">
              <Avatar name={record.borrower} size={26} />
              <Link href={`/portfolio/${record.id}`} className="min-w-0 flex-1 hover:opacity-70">
                <p className="truncate text-[10.5px] font-medium">{record.borrower}</p>
                <p className="truncate font-mono text-[8.5px] text-muted">
                  {record.code} · {record.dpd} DPD · risk {record.riskScore}
                </p>
              </Link>
              <span className="num shrink-0 font-mono text-[9px] tabular-nums">
                {formatINR(record.outstanding, { compact: true })}
              </span>
              <button
                type="button"
                onClick={() => board.toggleWatch(record.id)}
                className="shrink-0 rounded p-0.5 text-amber hover:text-coral"
                aria-label={`Remove ${record.borrower} from watchlist`}
              >
                <Star className="h-3 w-3 fill-current" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {cases.length > 0 ? (
        <div className="mt-auto grid grid-cols-2 gap-2 border-t border-ink/10 pt-2">
          <div>
            <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">Avg risk</p>
            <p className="num text-[12px] font-medium tabular-nums">
              {Math.round(cases.reduce((sum, record) => sum + record.riskScore, 0) / cases.length)}
            </p>
          </div>
          <div>
            <p className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">Overdue</p>
            <p className="num text-[12px] font-medium tabular-nums text-coral">
              {formatINR(cases.reduce((sum, record) => sum + record.overdue, 0), { compact: true })}
            </p>
          </div>
        </div>
      ) : null}
    </Panel>
  );
}

export function DeskPanel() {
  const board = useBoard();
  const [draft, setDraft] = useState("");
  const overdueShare = (board.data.kpis.overdue.value / Math.max(1, board.data.kpis.outstanding.value)) * 100;

  return (
    <Panel
      id="notes"
      className="xl:col-span-4"
      eyebrow="Desk log"
      title="Notes & alert limits"
      description="Pin decisions and set the thresholds that raise a flag."
      footnote="Notes and thresholds live in this browser. Nothing is written to the case record."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          board.addNote(draft);
          setDraft("");
        }}
        className="flex items-start gap-1.5"
      >
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          rows={2}
          placeholder="Pin a decision, an owner or a follow-up…"
          className="min-w-0 flex-1 resize-none rounded-lg border border-ink/12 px-2 py-1.5 text-[10.5px] outline-none focus:border-ink"
          aria-label="New desk note"
        />
        <button
          type="submit"
          className="mt-0.5 rounded-full bg-ink px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-lime"
        >
          pin
        </button>
      </form>

      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2">
        <Slider
          label="Overdue alert"
          value={board.thresholds.overduePct}
          min={5}
          max={60}
          onChange={(value) => board.setThresholds({ ...board.thresholds, overduePct: value })}
          format={(value) => `${value}%`}
          hint={`Actual ${overdueShare.toFixed(0)}%`}
          tone={overdueShare > board.thresholds.overduePct ? "coral" : "ink"}
        />
        <Slider
          label="Broken PTP alert"
          value={board.thresholds.brokenPtp}
          min={1}
          max={40}
          onChange={(value) => board.setThresholds({ ...board.thresholds, brokenPtp: value })}
          format={(value) => `${value}`}
          hint={`Actual ${board.data.kpis.brokenPromises.value}`}
          tone={board.data.kpis.brokenPromises.value > board.thresholds.brokenPtp ? "coral" : "ink"}
        />
      </div>

      <div className="mt-2 flex-1 overflow-y-auto scrollbar-thin" style={{ maxHeight: 132 }}>
        {board.notes.length === 0 ? (
          <p className="rounded-lg border border-dashed border-ink/15 px-2 py-4 text-center text-[10px] text-muted">
            No notes pinned yet. Scenario runs can log here too.
          </p>
        ) : (
          <ul className="space-y-1">
            {board.notes.map((note) => (
              <li key={note.id} className="group flex items-start gap-1.5 rounded-lg bg-mist/60 px-2 py-1.5">
                <p className="min-w-0 flex-1 text-[10px] leading-snug text-ink/75">{note.text}</p>
                <div className="flex shrink-0 flex-col items-end gap-0.5">
                  <span className="font-mono text-[7.5px] text-muted">{timeAgo(note.at)}</span>
                  <button
                    type="button"
                    onClick={() => board.removeNote(note.id)}
                    className="text-muted/50 opacity-0 transition-opacity hover:text-coral group-hover:opacity-100"
                    aria-label="Delete note"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
