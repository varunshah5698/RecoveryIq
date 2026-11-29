"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { CircleDollarSign, Command } from "lucide-react";
import { BoardProvider, useBoard, type BoardData } from "@/components/command/context";
import { CommandBar, ShortcutSheet } from "@/components/command/command-bar";
import { CommandPalette } from "@/components/command/palette";
import { Hero } from "@/components/command/hero";
import { TrendPanel } from "@/components/command/trend";
import { RiskMixPanel } from "@/components/command/risk-mix";
import { MatrixPanel } from "@/components/command/matrix";
import { FunnelPanel } from "@/components/command/funnel";
import { ScenarioPanel } from "@/components/command/scenario";
import { DeskPanel, QueuePanel, WatchlistPanel } from "@/components/command/queue";
import { AgentsPanel, BranchesPanel } from "@/components/command/people";
import {
  ChannelPanel,
  GeoPanel,
  PromisePanel,
  ScatterPanel,
  SentimentPanel,
  WeekdayPanel,
} from "@/components/command/behaviour";
import { DEMO_NOTICE } from "@/lib/constants";

export function CommandCentre({
  data,
  target,
  scope,
  role,
}: {
  data: BoardData;
  target: number;
  scope: string;
  role: string;
}) {
  return (
    <BoardProvider data={data} target={target} scope={scope} role={role}>
      <Board />
    </BoardProvider>
  );
}

function Board() {
  const board = useBoard();
  const router = useRouter();
  const lastG = useRef(0);

  useEffect(() => {
    function isTyping(target: EventTarget | null) {
      if (!(target instanceof HTMLElement)) return false;
      return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable;
    }

    function onKeyDown(event: KeyboardEvent) {
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "k") {
        event.preventDefault();
        board.setPaletteOpen(!board.paletteOpen);
        return;
      }
      if (event.key === "Escape") {
        board.setPaletteOpen(false);
        board.setShortcutsOpen(false);
        return;
      }
      if (isTyping(event.target) || meta) return;

      const key = event.key.toLowerCase();
      if (event.key === "?") {
        event.preventDefault();
        board.setShortcutsOpen(true);
        return;
      }
      if (key === "b") {
        board.setBrief(!board.brief);
        return;
      }
      if (key === "d") {
        board.setDensity(board.density === "cozy" ? "compact" : "cozy");
        return;
      }
      if (key === "e") {
        board.exportCsv();
        return;
      }
      if (key === "g") {
        lastG.current = Date.now();
        return;
      }
      if (Date.now() - lastG.current < 1200) {
        if (key === "p") {
          router.push("/portfolio");
          lastG.current = 0;
        } else if (key === "b") {
          window.scrollTo({ top: 0, behavior: "smooth" });
          lastG.current = 0;
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [board, router]);

  return (
    <>
      <CommandBar />
      <Hero />

      <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-12">
        <TrendPanel />
        <RiskMixPanel />
        <MatrixPanel />
        <FunnelPanel />
        <ScenarioPanel />
        <QueuePanel />

        {!board.brief ? (
          <>
            <AgentsPanel />
            <BranchesPanel />
            <ChannelPanel />
            <PromisePanel />
            <WeekdayPanel />
            <ScatterPanel />
            <SentimentPanel />
          </>
        ) : null}

        <GeoPanel />
        <WatchlistPanel />
        <DeskPanel />
      </div>

      <div className="mt-3 flex flex-col gap-2 rounded-[14px] border border-ink/12 bg-white px-4 py-3 font-mono text-[9px] text-muted sm:flex-row sm:items-center sm:justify-between">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1 text-ink/70">
            <Command className="h-3 w-3" /> {board.brief ? "Brief mode" : "Full surface"}
          </span>
          <span>scope: {board.scope}</span>
          <span>{board.rangeDays}-day window</span>
          <span>{board.savedViews.length} saved views</span>
          <span>{board.remaining.length} open actions</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CircleDollarSign className="h-3 w-3" /> {DEMO_NOTICE}
        </span>
      </div>

      <CommandPalette />
      <ShortcutSheet />
    </>
  );
}
