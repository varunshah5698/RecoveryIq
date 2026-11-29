"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Eye, ReceiptText, RotateCcw } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Field, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { formatDateTime, formatINR, formatNumber } from "@/lib/utils";

export interface PaymentRow {
  id: string;
  txnRef: string;
  amount: number;
  channel: string;
  status: string;
  gatewayRef: string | null;
  createdAt: string;
  verifiedAt: string | null;
  caseId: string;
  caseCode: string;
  borrower: string;
  receiptNo: string | null;
  reconciliation: string | null;
}

const TONES: Record<string, string> = {
  VERIFIED: "bg-lime text-ink",
  GATEWAY_CONFIRMED: "bg-[#FCF5E2] text-[#8A6A12]",
  PENDING: "bg-mist text-ink",
  INITIATED: "bg-mist text-muted",
  FAILED: "bg-[#FBEAE4] text-coral",
  REFUNDED: "bg-[#F5EDF8] text-[#7A4B8C]",
};

export function TransactionsTable({
  rows,
  canVerify,
  canExport,
  canRefund,
}: {
  rows: PaymentRow[];
  canVerify: boolean;
  canExport: boolean;
  canRefund: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PaymentRow | null>(null);
  const [refundRow, setRefundRow] = useState<PaymentRow | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [refundError, setRefundError] = useState<string | null>(null);

  async function verify(row: PaymentRow) {
    setBusy(row.id);
    try {
      const response = await fetch(`/api/payments/verify/${row.id}`, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        toast.error("Verification failed", payload.error ?? "Try again.");
        return;
      }
      toast.success("Payment verified", `Receipt ${payload.data.receipt.receiptNo} issued. Case balance updated.`);
      router.refresh();
    } catch {
      toast.error("Network error", "Verification could not complete.");
    } finally {
      setBusy(null);
    }
  }

  async function refund() {
    if (!refundRow) return;
    if (refundReason.trim().length < 3) {
      setRefundError("Add a refund reason.");
      return;
    }
    setBusy(refundRow.id);
    setRefundError(null);
    try {
      const response = await fetch(`/api/payments/refund/${refundRow.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: refundReason }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setRefundError(payload.error ?? "Refund failed.");
        return;
      }
      toast.success("Payment refunded", "Case balance restored and the refund recorded in the audit trail.");
      setRefundRow(null);
      setRefundReason("");
      router.refresh();
    } catch {
      setRefundError("Network error.");
    } finally {
      setBusy(null);
    }
  }

  const columns: DataTableColumn<PaymentRow>[] = [
    {
      key: "txnRef",
      header: "Transaction",
      sortValue: (row) => row.txnRef,
      render: (row) => (
        <div>
          <p className="num text-[11px] font-semibold">{row.txnRef}</p>
          <p className="num text-[9px] text-muted">{row.gatewayRef ?? "No gateway ref"}</p>
        </div>
      ),
    },
    {
      key: "caseCode",
      header: "Case / borrower",
      sortValue: (row) => row.caseCode,
      render: (row) => (
        <div>
          <Link href={`/portfolio/${row.caseId}`} className="text-[11px] font-medium hover:underline">{row.caseCode}</Link>
          <p className="text-[9px] text-muted">{row.borrower}</p>
        </div>
      ),
    },
    { key: "amount", header: "Amount", sortValue: (row) => row.amount, render: (row) => <span className="num font-semibold">{formatINR(row.amount)}</span> },
    { key: "channel", header: "Channel" },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${TONES[row.status] ?? "bg-mist"}`}>
          {row.status.replaceAll("_", " ").toLowerCase()}
        </span>
      ),
    },
    { key: "createdAt", header: "Created", render: (row) => <span className="text-muted">{formatDateTime(row.createdAt)}</span> },
    { key: "verifiedAt", header: "Verified", render: (row) => <span className="text-muted">{row.verifiedAt ? formatDateTime(row.verifiedAt) : "—"}</span> },
    {
      key: "receiptNo",
      header: "Receipt",
      render: (row) =>
        row.receiptNo ? (
          <button onClick={() => setReceipt(row)} className="inline-flex items-center gap-1 text-[10px] font-medium underline decoration-lime decoration-2 underline-offset-2">
            <ReceiptText className="h-3 w-3" /> {row.receiptNo}
          </button>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "actions",
      header: "",
      render: (row) =>
        canVerify && row.status === "GATEWAY_CONFIRMED" ? (
          <Button size="sm" variant="outline" loading={busy === row.id} onClick={() => verify(row)}>
            {busy !== row.id ? <BadgeCheck className="h-3 w-3" /> : null} Verify
          </Button>
        ) : row.status === "VERIFIED" ? (
          <div className="flex items-center gap-1">
            <button onClick={() => setReceipt(row)} className="rounded-full border border-ink/10 p-1.5 hover:bg-mist" aria-label="View receipt">
              <Eye className="h-3 w-3" />
            </button>
            {canRefund ? (
              <button
                onClick={() => { setRefundRow(row); setRefundReason(""); setRefundError(null); }}
                className="rounded-full border border-coral/30 p-1.5 text-coral hover:bg-[#FBEAE4]"
                aria-label="Refund payment"
                title="Refund payment"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            ) : null}
          </div>
        ) : (
          <span className="text-[9px] text-muted">—</span>
        ),
    },
  ];

  return (
    <>
      <div className="rounded-[24px] border border-ink/15 bg-white">
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.id}
          searchKeys={["txnRef", "caseCode", "borrower", "gatewayRef"]}
          filters={[
            {
              key: "status",
              label: "Status",
              options: ["VERIFIED", "GATEWAY_CONFIRMED", "PENDING", "INITIATED", "FAILED"].map((value) => ({
                value,
                label: value.replaceAll("_", " ").toLowerCase(),
              })),
              getValue: (row) => row.status,
            },
            {
              key: "channel",
              label: "Channel",
              options: ["LINK", "SMS", "WHATSAPP", "EMAIL", "FIELD"].map((value) => ({ value, label: value })),
              getValue: (row) => row.channel,
            },
          ]}
          pageSize={12}
          canExport={canExport}
          exportName="recoveriq-payments"
          emptyTitle="No payment transactions"
          emptyBody="Generate a secure payment link from a case to start the lifecycle."
        />
      </div>

      <Modal
        open={Boolean(refundRow)}
        onClose={() => setRefundRow(null)}
        title="Refund verified payment"
        description={refundRow ? `${refundRow.txnRef} · ${formatINR(refundRow.amount)}` : ""}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setRefundRow(null)}>Cancel</Button>
            <Button size="sm" variant="danger" onClick={refund} loading={busy === refundRow?.id}>Record refund</Button>
          </>
        }
      >
        <div className="space-y-3">
          {refundError ? <p className="rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11.5px] text-coral">{refundError}</p> : null}
          <p className="rounded-xl border border-amber/30 bg-[#FCF5E2]/60 px-3 py-2 text-[10.5px] leading-relaxed text-[#7A5C0E]">
            The case balance is restored by the refunded amount and the case reopens if it was paid. The original receipt is retained for audit.
          </p>
          <Field label="Refund reason" required>
            <Textarea value={refundReason} onChange={(e) => setRefundReason(e.target.value)} rows={3} placeholder="Why is this payment being refunded?" />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Payment receipt"
        description={receipt?.receiptNo ?? ""}
        size="sm"
        footer={<Button size="sm" variant="outline" onClick={() => setReceipt(null)}>Close</Button>}
      >
        {receipt ? (
          <div className="space-y-2 text-[11.5px]">
            {[
              ["Receipt", receipt.receiptNo ?? "—"],
              ["Transaction", receipt.txnRef],
              ["Case", receipt.caseCode],
              ["Amount", formatINR(receipt.amount)],
              ["Verified", receipt.verifiedAt ? formatDateTime(receipt.verifiedAt) : "—"],
              ["Gateway reference", receipt.gatewayRef ?? "—"],
              ["Reconciliation", receipt.reconciliation ?? "—"],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-3 border-b border-line-soft/60 py-1.5 last:border-0">
                <span className="text-muted">{label}</span>
                <span className="num text-right font-medium">{value}</span>
              </div>
            ))}
            <p className="rounded-xl bg-mist px-3 py-2 text-[10px] leading-relaxed text-muted">
              Sandbox receipt. No real funds were transferred.
            </p>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
