"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { PtpActions } from "@/components/case/ptp-actions";
import { formatDate, formatDateTime, formatINR } from "@/lib/utils";

export interface PtpRow {
  id: string;
  caseId: string;
  caseCode: string;
  borrower: string;
  amount: number;
  promisedDate: string;
  recordedAt: string;
  status: string;
  recordedBy: string;
  statement: string;
}

const PTP_TONES: Record<string, string> = {
  ACTIVE: "bg-[#FCF5E2] text-[#8A6A12]",
  FULFILLED: "bg-lime text-ink",
  BROKEN: "bg-[#FBEAE4] text-coral",
  RESCHEDULED: "bg-mist text-ink",
  CANCELLED: "bg-mist text-muted",
};

export function PtpTable({ rows }: { rows: PtpRow[] }) {
  const columns: DataTableColumn<PtpRow>[] = [
    {
      key: "caseCode",
      header: "Case",
      sortValue: (row) => row.caseCode,
      render: (row) => (
        <div>
          <Link href={`/portfolio/${row.caseId}`} className="text-[11px] font-medium hover:underline">{row.caseCode}</Link>
          <p className="text-[9px] text-muted">{row.borrower}</p>
        </div>
      ),
    },
    { key: "amount", header: "Amount", sortValue: (row) => row.amount, render: (row) => <span className="num font-semibold">{formatINR(row.amount)}</span> },
    { key: "promisedDate", header: "Promised", sortValue: (row) => row.promisedDate, render: (row) => formatDate(row.promisedDate) },
    { key: "recordedAt", header: "Recorded", render: (row) => <span className="text-muted">{formatDate(row.recordedAt)}</span> },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${PTP_TONES[row.status] ?? "bg-mist"}`}>
          {row.status.toLowerCase()}
        </span>
      ),
    },
    { key: "recordedBy", header: "Recorded by", render: (row) => <span className="text-muted">{row.recordedBy}</span> },
    {
      key: "statement",
      header: "Original statement",
      render: (row) => <span className="line-clamp-2 max-w-[240px] text-[9.5px] text-muted">{row.statement}</span>,
    },
    { key: "actions", header: "Actions", render: (row) => <PtpActions ptpId={row.id} status={row.status} /> },
  ];

  return (
    <div className="rounded-[24px] border border-ink/15 bg-white">
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(row) => row.id}
        searchKeys={["caseCode", "borrower", "statement"]}
        filters={[
          {
            key: "status",
            label: "Status",
            options: ["ACTIVE", "FULFILLED", "BROKEN", "RESCHEDULED", "CANCELLED"].map((value) => ({
              value,
              label: value.toLowerCase(),
            })),
            getValue: (row) => row.status,
          },
        ]}
        pageSize={12}
        emptyTitle="No promises recorded"
        emptyBody="Record a promise from a case detail page to start tracking commitments."
      />
    </div>
  );
}

export interface ReconciliationRow {
  id: string;
  status: string;
  notes: string | null;
  createdAt: string;
  resolvedAt: string | null;
  txnRef: string;
  amount: number;
  caseId: string;
  caseCode: string;
  borrower: string;
}

export function ReconciliationTable({ rows, canResolve }: { rows: ReconciliationRow[]; canResolve: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [selected, setSelected] = useState<ReconciliationRow | null>(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function resolve() {
    if (!selected) return;
    if (note.trim().length < 3) return setError("Add a resolution note.");
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/payments/reconciliation/${selected.id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Could not resolve.");
        return;
      }
      toast.success("Exception resolved", "Resolution recorded in the audit trail.");
      setSelected(null);
      setNote("");
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="rounded-[24px] border border-ink/15 bg-white">
        <DataTable
          rows={rows}
          columns={[
            {
              key: "txnRef",
              header: "Transaction",
              render: (row) => (
                <div>
                  <p className="num text-[10.5px] font-semibold">{row.txnRef}</p>
                  <Link href={`/portfolio/${row.caseId}`} className="text-[9px] text-muted hover:underline">{row.caseCode}</Link>
                </div>
              ),
            },
            { key: "borrower", header: "Borrower" },
            { key: "amount", header: "Amount", render: (row) => <span className="num">{formatINR(row.amount)}</span> },
            {
              key: "status",
              header: "Status",
              render: (row) => (
                <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${
                  row.status === "MATCHED" ? "bg-lime text-ink" : row.status === "EXCEPTION" ? "bg-[#FBEAE4] text-coral" : "bg-mist"
                }`}>{row.status.toLowerCase()}</span>
              ),
            },
            { key: "notes", header: "Notes", render: (row) => <span className="line-clamp-2 max-w-[280px] text-[9.5px] text-muted">{row.notes ?? "—"}</span> },
            { key: "createdAt", header: "Created", render: (row) => <span className="text-muted">{formatDateTime(row.createdAt)}</span> },
            {
              key: "actions",
              header: "",
              render: (row) =>
                row.status === "EXCEPTION" && canResolve ? (
                  <Button size="sm" variant="outline" onClick={() => { setSelected(row); setError(null); }}>
                    Resolve
                  </Button>
                ) : row.resolvedAt ? (
                  <span className="text-[9px] text-muted">{formatDate(row.resolvedAt)}</span>
                ) : (
                  <span className="text-[9px] text-muted">—</span>
                ),
            },
          ]}
          rowKey={(row) => row.id}
          searchKeys={["txnRef", "caseCode", "borrower"]}
          pageSize={10}
          emptyTitle="No reconciliation records"
          emptyBody="Verified and gateway-confirmed transactions appear here."
        />
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Resolve reconciliation exception"
        description={selected ? `${selected.txnRef} · ${formatINR(selected.amount)}` : ""}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>Cancel</Button>
            <Button size="sm" onClick={resolve} loading={loading}>Resolve</Button>
          </>
        }
      >
        <div className="space-y-3">
          {error ? <p className="rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11.5px] text-coral">{error}</p> : null}
          <div className="flex items-start gap-2 rounded-xl border border-amber/30 bg-[#FCF5E2]/60 px-3 py-2 text-[10.5px] text-[#7A5C0E]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Resolving records the decision but does not automatically change the case balance. Verify the transaction separately if the amounts match.
          </div>
          <Field label="Resolution note" required>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="What was checked and what action was taken?" />
          </Field>
        </div>
      </Modal>
    </>
  );
}

export interface WebhookRow {
  id: string;
  eventId: string;
  provider: string;
  signatureValid: boolean;
  result: string | null;
  receivedAt: string;
  processedAt: string | null;
  payload: string;
}

export function WebhookTable({ rows }: { rows: WebhookRow[] }) {
  const columns: DataTableColumn<WebhookRow>[] = [
    { key: "eventId", header: "Event", render: (row) => <span className="num text-[9.5px]">{row.eventId.slice(0, 24)}…</span> },
    { key: "provider", header: "Provider" },
    {
      key: "signatureValid",
      header: "Signature",
      render: (row) => (
        <span className={`inline-flex items-center gap-1 text-[9.5px] font-semibold ${row.signatureValid ? "text-sage" : "text-coral"}`}>
          <ShieldCheck className="h-3 w-3" /> {row.signatureValid ? "Valid" : "Invalid"}
        </span>
      ),
    },
    { key: "result", header: "Result", render: (row) => <span className="text-[9.5px]">{row.result ?? "Pending"}</span> },
    { key: "receivedAt", header: "Received", render: (row) => <span className="text-muted">{formatDateTime(row.receivedAt)}</span> },
    {
      key: "payload",
      header: "Payload",
      render: (row) => (
        <details>
          <summary className="cursor-pointer text-[9.5px] text-muted hover:text-ink">View</summary>
          <pre className="mt-1 max-w-[320px] overflow-x-auto rounded-lg bg-mist p-2 text-[8.5px]">{row.payload}</pre>
        </details>
      ),
    },
  ];

  return (
    <div className="rounded-[24px] border border-ink/15 bg-white">
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(row) => row.id}
        searchKeys={["eventId", "result"]}
        pageSize={10}
        emptyTitle="No webhook events"
        emptyBody="Signed sandbox gateway events will be logged here."
      />
    </div>
  );
}
