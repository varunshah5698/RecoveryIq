"use client";

import Link from "next/link";
import { Download, ShieldCheck } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";

export interface AuditRow {
  id: string;
  eventId: string;
  actor: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  caseId: string | null;
  caseCode: string | null;
  source: string;
  correlationId: string;
  createdAt: string;
  prevValue: string | null;
  newValue: string | null;
}

export function AuditTable({ rows, canExport }: { rows: AuditRow[]; canExport: boolean }) {
  const columns: DataTableColumn<AuditRow>[] = [
    {
      key: "createdAt",
      header: "Timestamp",
      sortValue: (row) => row.createdAt,
      render: (row) => <span className="text-[10px] text-muted">{formatDateTime(row.createdAt)}</span>,
    },
    {
      key: "action",
      header: "Action",
      render: (row) => (
        <div>
          <p className="text-[10.5px] font-semibold">{row.action.replaceAll("_", " ").toLowerCase()}</p>
          <p className="text-[9px] text-muted">{row.entityType}</p>
        </div>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      render: (row) => (
        <div>
          <p className="text-[10.5px]">{row.actor}</p>
          <p className="text-[9px] text-muted">{row.actorRole}</p>
        </div>
      ),
    },
    {
      key: "caseCode",
      header: "Case",
      render: (row) =>
        row.caseId ? (
          <Link href={`/portfolio/${row.caseId}`} className="text-[10px] font-medium hover:underline">{row.caseCode}</Link>
        ) : (
          <span className="text-[9.5px] text-muted">—</span>
        ),
    },
    { key: "source", header: "Source", render: (row) => <span className="rounded-full bg-mist px-2 py-0.5 text-[8.5px] text-muted">{row.source}</span> },
    {
      key: "correlationId",
      header: "Correlation",
      render: (row) => <span className="num text-[8.5px] text-muted">{row.correlationId.slice(0, 8)}</span>,
    },
    {
      key: "diff",
      header: "Change",
      render: (row) =>
        row.prevValue || row.newValue ? (
          <details>
            <summary className="cursor-pointer text-[9.5px] text-muted hover:text-ink">View</summary>
            <div className="mt-1 grid gap-1 rounded-lg bg-mist p-2 text-[8px]">
              <pre className="max-w-[280px] overflow-x-auto whitespace-pre-wrap text-muted">{row.prevValue ?? "null"}</pre>
              <pre className="max-w-[280px] overflow-x-auto whitespace-pre-wrap">{row.newValue ?? "null"}</pre>
            </div>
          </details>
        ) : (
          <span className="text-[9px] text-muted">—</span>
        ),
    },
  ];

  return (
    <div className="rounded-[24px] border border-ink/15 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-lime"><ShieldCheck className="h-3.5 w-3.5" /></span>
          <div>
            <p className="text-[12px] font-semibold">Append-only audit trail</p>
            <p className="text-[9.5px] text-muted">Database triggers block UPDATE and DELETE on audit events.</p>
          </div>
        </div>
        {canExport ? (
          <Button variant="outline" size="sm" onClick={() => { window.location.href = "/api/export/audit"; }}>
            <Download className="h-3.5 w-3.5" /> Export audit CSV
          </Button>
        ) : null}
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(row) => row.id}
        searchKeys={["action", "actor", "caseCode", "source", "entityType"]}
        filters={[
          {
            key: "role",
            label: "Role",
            options: ["AGENT", "L2_MANAGER", "L1_MANAGER", "EXECUTIVE", "SYSTEM"].map((value) => ({ value, label: value.replace("_", "-") })),
            getValue: (row) => row.actorRole,
          },
          {
            key: "source",
            label: "Source",
            options: ["WEB_APP", "AGENT_MOBILE", "IMPORT", "AUTOMATION", "SANDBOX_PROVIDER", "PAYMENT_WEBHOOK", "SEED"].map((value) => ({ value, label: value })),
            getValue: (row) => row.source,
          },
        ]}
        pageSize={15}
        emptyTitle="No audit events"
        emptyBody="Actions recorded against the portfolio will appear here."
      />
    </div>
  );
}
