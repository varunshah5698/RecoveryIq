"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Crosshair, Layers } from "lucide-react";
import { dpdBucketOf, useBoard, type MatrixMode } from "@/components/command/context";
import { Panel, Segmented } from "@/components/command/ui";
import { cn, formatINR, formatNumber } from "@/lib/utils";

const RISK_LABELS: Record<string, string> = { LOW: "Low", MEDIUM: "Medium", HIGH: "High", CRITICAL: "Critical" };

export function MatrixPanel() {
  const board = useBoard();
  const { data } = board;
  const [hoverCell, setHoverCell] = useState<{ row: string; col: string } | null>(null);

  const table = board.matrixMode === "cases" ? data.matrix.cases : data.matrix.value;
  const all = Object.values(table).flatMap((row) => Object.values(row));
  const max = Math.max(1, ...all);
  const rowTotals = data.matrix.rows.map((row) =>
    data.matrix.cols.reduce((sum, col) => sum + (table[row]?.[col] ?? 0), 0)
  );
  const colTotals = data.matrix.cols.map((col) =>
    data.matrix.rows.reduce((sum, row) => sum + (table[row]?.[col] ?? 0), 0)
  );
  const grandTotal = rowTotals.reduce((sum, value) => sum + value, 0);

  const selected = board.cell;
  const cohortCases = useMemo(() => {
    if (!selected) return [];
    return data.caseRows
      .filter((record) => dpdBucketOf(record.dpd) === selected.row && record.riskCategory === selected.col)
      .slice(0, 5);
  }, [data.caseRows, selected]);

  const selectedCases = selected ? data.matrix.cases[selected.row]?.[selected.col] ?? 0 : 0;
  const selectedValue = selected ? data.matrix.value[selected.row]?.[selected.col] ?? 0 : 0;
  const hotCell = useMemo(() => {
    let best = { row: data.matrix.rows[0], col: data.matrix.cols[0], value: 0 };
    for (const row of data.matrix.rows) {
      for (const col of data.matrix.cols) {
        const value = data.matrix.value[row]?.[col] ?? 0;
        if (value > best.value) best = { row, col, value };
      }
    }
    return best;
  }, [data.matrix]);

  const fmt = (value: number) =>
    board.matrixMode === "cases" ? formatNumber(value) : formatINR(value, { compact: true });

  return (
    <Panel
      id="book"
      className="xl:col-span-7"
      eyebrow="Exposure map"
      title="Where the book sits"
      description="Days past due against risk. Click a cell to inspect the cohort."
      action={
        <Segmented<MatrixMode>
          label="Matrix metric"
          value={board.matrixMode}
          options={[
            { value: "cases", label: "Cases" },
            { value: "outstanding", label: "₹ book" },
          ]}
          onChange={board.setMatrixMode}
        />
      }
      footnote="Darker cells carry more volume. The bottom-right is the recovery priority; the inspector links straight into the case file."
    >
      <div role="img" aria-label="Case count and outstanding by DPD bucket and risk category">
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `64px repeat(${data.matrix.cols.length}, minmax(0, 1fr)) 52px` }}
        >
          <div />
          {data.matrix.cols.map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => board.setRisk(board.risk === col.toUpperCase() ? null : col.toUpperCase())}
              className={cn(
                "pb-1 text-center font-mono text-[8.5px] uppercase tracking-[0.05em] transition-colors",
                board.risk === col.toUpperCase() ? "text-ink" : "text-muted hover:text-ink"
              )}
            >
              {col}
            </button>
          ))}
          <div className="pb-1 text-right font-mono text-[8px] uppercase tracking-[0.04em] text-muted">Σ</div>

          {data.matrix.rows.map((row, rowIndex) => (
            <div key={row} className="contents">
              <div className="flex flex-col justify-center pr-1">
                <span className="font-mono text-[9px] leading-tight text-muted">{row}</span>
              </div>
              {data.matrix.cols.map((col) => {
                const value = table[row]?.[col] ?? 0;
                const intensity = value / max;
                const isSelected = selected?.row === row && selected?.col === col;
                const isHover = hoverCell?.row === row || hoverCell?.col === col;
                const isHot = hotCell.row === row && hotCell.col === col;
                return (
                  <button
                    key={col}
                    type="button"
                    onMouseEnter={() => setHoverCell({ row, col })}
                    onMouseLeave={() => setHoverCell(null)}
                    onClick={() => board.setCell(isSelected ? null : { row, col })}
                    disabled={value === 0}
                    aria-pressed={isSelected}
                    className={cn(
                      "group relative flex h-[42px] flex-col items-center justify-center rounded-[4px] border text-center transition-transform duration-150 disabled:cursor-default",
                      isSelected
                        ? "z-10 scale-[1.04] border-ink shadow-[0_4px_14px_rgba(25,26,35,0.18)]"
                        : isHover
                          ? "border-ink/25"
                          : "border-white/70"
                    )}
                    style={{
                      background:
                        value === 0
                          ? "rgba(25,26,35,0.035)"
                          : `rgba(25,26,35,${0.1 + intensity * 0.82})`,
                      color: intensity > 0.5 ? "#fff" : "#191a23",
                    }}
                    title={`${row} · ${RISK_LABELS[col] ?? col}: ${fmt(value)}`}
                  >
                    <span className="num text-[11px] font-semibold leading-none tabular-nums">
                      {value > 0 ? (board.matrixMode === "cases" ? value : formatINR(value, { compact: true })) : "·"}
                    </span>
                    {isHot && !isSelected ? (
                      <span className="absolute right-1 top-1 h-1 w-1 rounded-full bg-lime" aria-label="largest cohort" />
                    ) : null}
                  </button>
                );
              })}
              <div className="flex items-center justify-end pr-0.5">
                <span className="num font-mono text-[8.5px] tabular-nums text-muted">
                  {board.matrixMode === "cases" ? formatNumber(rowTotals[rowIndex]) : formatINR(rowTotals[rowIndex], { compact: true })}
                </span>
              </div>
            </div>
          ))}

          <div className="pt-1 font-mono text-[7.5px] uppercase text-muted/60">Σ</div>
          {colTotals.map((value, index) => (
            <div key={data.matrix.cols[index]} className="pt-1 text-center">
              <span className="num font-mono text-[8.5px] tabular-nums text-muted">
                {board.matrixMode === "cases" ? formatNumber(value) : formatINR(value, { compact: true })}
              </span>
            </div>
          ))}
          <div className="pt-1 text-right">
            <span className="num font-mono text-[8.5px] font-semibold tabular-nums">
              {board.matrixMode === "cases" ? formatNumber(grandTotal) : formatINR(grandTotal, { compact: true })}
            </span>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <span className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">light</span>
          <div className="flex h-1.5 flex-1 overflow-hidden rounded-full">
            {[0.08, 0.24, 0.42, 0.62, 0.92].map((opacity) => (
              <div key={opacity} className="flex-1" style={{ background: `rgba(25,26,35,${opacity})` }} />
            ))}
          </div>
          <span className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-muted">heavy</span>
        </div>
      </div>

      <div className="mt-3 flex-1 rounded-xl border border-ink/10 bg-mist/40 p-2.5">
        {selected ? (
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.05em] text-lime">
                <Crosshair className="h-2.5 w-2.5" />
                {selected.row} · {RISK_LABELS[selected.col] ?? selected.col}
              </span>
              <span className="num font-mono text-[9.5px] tabular-nums text-ink/70">
                {formatNumber(selectedCases)} cases · {formatINR(selectedValue, { compact: true })}
              </span>
              <button
                type="button"
                onClick={() => board.setCell(null)}
                className="ml-auto font-mono text-[8.5px] uppercase tracking-[0.05em] text-muted hover:text-ink"
              >
                clear
              </button>
            </div>
            <ul className="mt-1.5 divide-y divide-ink/8">
              {cohortCases.map((record) => (
                <li key={record.id}>
                  <Link href={`/portfolio/${record.id}`} className="flex items-center gap-2 py-1.5 hover:opacity-70">
                    <span className="font-mono text-[8.5px] text-muted">{record.code}</span>
                    <span className="min-w-0 flex-1 truncate text-[10.5px] font-medium">{record.borrower}</span>
                    <span className="num font-mono text-[9px] tabular-nums">{formatINR(record.outstanding, { compact: true })}</span>
                    <ArrowUpRight className="h-2.5 w-2.5 text-muted" />
                  </Link>
                </li>
              ))}
              {cohortCases.length === 0 ? (
                <li className="py-1.5 text-[10px] text-muted">No top-ranked cases in this cohort.</li>
              ) : null}
            </ul>
            <Link
              href="/portfolio"
              className="mt-1 inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-ink/60 hover:text-ink"
            >
              Open the cohort in the explorer <ArrowUpRight className="h-2.5 w-2.5" />
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 shrink-0 text-ink/30" />
            <p className="text-[10px] leading-snug text-muted">
              Hottest cohort: <span className="font-medium text-ink">{hotCell.row} DPD · {RISK_LABELS[hotCell.col] ?? hotCell.col}</span> at{" "}
              {formatINR(hotCell.value, { compact: true })}. Select any cell for the case list and a queue filter.
            </p>
          </div>
        )}
      </div>
    </Panel>
  );
}
