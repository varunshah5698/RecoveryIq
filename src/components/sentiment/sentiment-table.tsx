"use client";

import Link from "next/link";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { SentimentBadge } from "@/components/ui/badge";
import { formatDateTime, formatPercent } from "@/lib/utils";

export interface SentimentRow {
  id: string;
  caseId: string | null;
  caseCode: string | null;
  borrower: string;
  city: string;
  state: string;
  label: string;
  confidence: number;
  reasons: string;
  source: string;
  language: string;
  statement: string | null;
  observedAt: string;
}

export function SentimentTable({ rows }: { rows: SentimentRow[] }) {
  const columns: DataTableColumn<SentimentRow>[] = [
    {
      key: "statement",
      header: "Original statement",
      render: (row) => (
        <div className="max-w-[360px]">
          <p className="whitespace-pre-wrap text-[11px] leading-relaxed">{row.statement ?? "No statement text"}</p>
          <p className="mt-1 text-[9px] text-muted">{row.language} · {row.source.replaceAll("_", " ").toLowerCase()}</p>
        </div>
      ),
    },
    {
      key: "borrower",
      header: "Borrower / case",
      render: (row) => (
        <div>
          <p className="text-[10.5px] font-medium">{row.borrower}</p>
          {row.caseId ? (
            <Link href={`/portfolio/${row.caseId}`} className="text-[9px] text-muted hover:underline">{row.caseCode}</Link>
          ) : null}
        </div>
      ),
    },
    {
      key: "city",
      header: "Location",
      render: (row) => <span className="text-[10px] text-muted">{row.city}, {row.state}</span>,
    },
    { key: "label", header: "Classification", render: (row) => <SentimentBadge label={row.label} /> },
    {
      key: "confidence",
      header: "Confidence",
      sortValue: (row) => row.confidence,
      render: (row) => <span className="num text-[10px]">{formatPercent(row.confidence * 100, 0)}</span>,
    },
    {
      key: "reasons",
      header: "Reasons",
      render: (row) => {
        let reasons: string[] = [];
        try {
          reasons = JSON.parse(row.reasons);
        } catch {
          reasons = [];
        }
        return <span className="text-[9.5px] text-muted">{reasons.slice(0, 2).join(" · ") || "—"}</span>;
      },
    },
    { key: "observedAt", header: "Observed", render: (row) => <span className="text-[9.5px] text-muted">{formatDateTime(row.observedAt)}</span> },
  ];

  return (
    <div className="rounded-[24px] border border-ink/15 bg-white">
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(row) => row.id}
        searchKeys={["statement", "borrower", "city", "caseCode"]}
        filters={[
          {
            key: "label",
            label: "Sentiment",
            options: ["POSITIVE", "NEUTRAL", "NEGATIVE", "UNKNOWN"].map((value) => ({ value, label: value.toLowerCase() })),
            getValue: (row) => row.label,
          },
          {
            key: "source",
            label: "Source",
            options: ["FIELD_VISIT", "DIGITAL_FEEDBACK", "VISIT", "CALL", "DIGITAL", "BORROWER_FEEDBACK"].map((value) => ({
              value,
              label: value.replaceAll("_", " ").toLowerCase(),
            })),
            getValue: (row) => row.source,
          },
        ]}
        pageSize={10}
        emptyTitle="No sentiment observations"
        emptyBody="Capture a borrower statement to begin building the regional view."
      />
    </div>
  );
}
