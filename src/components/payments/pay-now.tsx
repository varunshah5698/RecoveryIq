"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";

export function PayNow({
  token,
  amount,
  status,
  receiptNo,
  caseCode,
}: {
  token: string;
  amount: number;
  status: string;
  receiptNo: string | null;
  caseCode: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(status === "VERIFIED");
  const [receipt, setReceipt] = useState(receiptNo);

  async function pay() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/payments/${token}/pay`, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "The sandbox payment could not be completed.");
        return;
      }
      setDone(true);
      setReceipt(payload.data.receipt?.receiptNo ?? "Issued");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-[24px] border border-ink bg-white p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lime">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <h2 className="mt-3 text-[22px] font-medium">Payment verified</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">
          Your sandbox payment for {caseCode} has been verified and the case balance updated.
        </p>
        {receipt ? (
          <p className="mt-3 inline-flex rounded-full bg-mist px-3 py-1 text-[10.5px] font-medium num">Receipt {receipt}</p>
        ) : null}
        <p className="mt-4 text-[9.5px] text-muted">Sandbox transaction. No real money was transferred.</p>
      </div>
    );
  }

  if (status === "FAILED") {
    return (
      <div className="rounded-[24px] border border-coral/40 bg-[#FBEAE4] p-6 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-coral" />
        <h2 className="mt-2 text-[18px] font-medium">Payment attempt failed</h2>
        <p className="mt-1 text-[12px] text-muted">Please ask the agent for a fresh payment link.</p>
      </div>
    );
  }

  if (status === "GATEWAY_CONFIRMED") {
    return (
      <div className="rounded-[24px] border border-amber/40 bg-[#FCF5E2] p-6 text-center">
        <Loader2 className="mx-auto h-8 w-8 text-[#8A6A12]" />
        <h2 className="mt-2 text-[18px] font-medium">Awaiting verification</h2>
        <p className="mt-1 text-[12px] text-[#7A5C0E]">The gateway has confirmed your payment. A manager must verify it before the case balance updates.</p>
      </div>
    );
  }

  return (
    <div className="rounded-[24px] border border-ink bg-white p-6">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Amount due</p>
        <span className="rounded-full bg-lime px-2.5 py-1 text-[9.5px] font-semibold">Sandbox</span>
      </div>
      <p className="num mt-2 text-[40px] font-medium leading-none">{formatINR(amount)}</p>
      <p className="mt-1 text-[11px] text-muted">Case {caseCode}</p>

      {error ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11.5px] text-coral" role="alert">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
        </div>
      ) : null}

      <Button size="lg" className="mt-5 w-full" onClick={pay} loading={loading}>
        {loading ? "Processing sandbox payment…" : `Pay ${formatINR(amount)}`}
      </Button>
      <div className="mt-3 space-y-1.5 text-[9.5px] text-muted">
        <p className="flex items-center gap-1.5"><Lock className="h-3 w-3" /> Secure, single-use payment link</p>
        <p className="flex items-center gap-1.5"><ShieldCheck className="h-3 w-3" /> Verified by signed gateway webhook before the case balance changes</p>
        <p>Sandbox gateway. No real money moves and no card details are collected.</p>
      </div>
    </div>
  );
}
