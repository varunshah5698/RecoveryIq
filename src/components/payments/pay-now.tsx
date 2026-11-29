"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";

export function PayNow({
  token,
  amount,
  outstanding,
  status,
  receiptNo,
  verifiedAt,
  caseCode,
}: {
  token: string;
  amount: number;
  outstanding: number;
  status: string;
  receiptNo: string | null;
  verifiedAt: string | null;
  caseCode: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(status === "VERIFIED");
  const [receipt, setReceipt] = useState(receiptNo);
  const remaining = Math.max(0, outstanding - amount);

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
      <div role="status" className="overflow-hidden rounded-[26px] border border-ink bg-white">
        <div className="flex items-center gap-2.5 bg-lime px-5 py-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-lime">
            <CheckCircle2 className="h-4 w-4" />
          </span>
          <div>
            <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-ink/55">Payment complete</p>
            <h2 className="text-[19px] font-semibold leading-tight">Payment verified</h2>
          </div>
        </div>
        <div className="p-5">
          <p className="num text-[clamp(1.9rem,4vw,2.3rem)] font-semibold leading-none">{formatINR(amount)}</p>
          <p className="mt-1 text-[10.5px] text-muted">Case {caseCode}</p>

          <dl className="mt-4 divide-y divide-ink/10 rounded-xl border border-ink/10">
            {[
              ["Receipt", receipt ?? "Issued"],
              ["Verified", verifiedAt ?? "Just now"],
              ["Balance now", formatINR(outstanding)],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-2 px-3 py-2 text-[10.5px]">
                <dt className="text-muted">{label}</dt>
                <dd className="num text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-3 flex items-start gap-1.5 text-[9.5px] leading-relaxed text-muted">
            <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-sage" />
            The receipt is stored against this case and is visible in Payment activity below.
          </p>
          <p className="mt-3 rounded-lg bg-mist px-2.5 py-1.5 text-[9px] leading-relaxed text-muted">
            Sandbox transaction. No real money was transferred and no card details were collected.
          </p>
        </div>
      </div>
    );
  }

  if (status === "FAILED") {
    return (
      <div role="status" className="rounded-[26px] border border-coral/40 bg-[#FBEAE4] p-5 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-coral" />
        <h2 className="mt-2 text-[18px] font-medium">This link can’t be paid</h2>
        <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
          The previous attempt on this link failed. Ask the issuing branch for a fresh payment link — do not retry this
          one.
        </p>
        <a href="#help" className="mt-3 inline-flex text-[10.5px] font-semibold underline underline-offset-2">
          See who to contact
        </a>
      </div>
    );
  }

  if (status === "GATEWAY_CONFIRMED") {
    return (
      <div role="status" className="rounded-[26px] border border-amber/40 bg-[#FCF5E2] p-5 text-center">
        <Loader2 className="mx-auto h-8 w-8 text-[#8A6A12]" />
        <h2 className="mt-2 text-[18px] font-medium">Verification in progress</h2>
        <p className="mt-1 text-[11.5px] leading-relaxed text-[#7A5C0E]">
          The gateway confirmed your payment. A manager verifies it before the balance updates and the receipt is
          issued.
        </p>
        <p className="num mt-3 text-[22px] font-semibold text-[#5F470B]">{formatINR(amount)}</p>
      </div>
    );
  }

  if (status === "REFUNDED") {
    return (
      <div role="status" className="rounded-[26px] border border-ink/15 bg-white p-5 text-center">
        <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Refunded</p>
        <h2 className="mt-2 text-[18px] font-medium">This payment was refunded</h2>
        <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
          The amount was returned and the case balance was restored. Contact the issuing branch if you need a new link.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[26px] border border-ink bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-ink/10 bg-[#FAFAFA] px-5 py-3.5">
        <div>
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">Amount due</p>
          <p className="mt-0.5 text-[10px] text-muted">Case {caseCode}</p>
        </div>
        <span className="rounded-full bg-lime px-2.5 py-1 font-mono text-[8.5px] font-semibold uppercase tracking-[0.06em]">
          Sandbox
        </span>
      </div>

      <div className="p-5">
        <p className="num text-[clamp(2.1rem,4.6vw,2.6rem)] font-semibold leading-none">{formatINR(amount)}</p>
        <p className="mt-1.5 text-[10px] leading-relaxed text-muted">
          This single-use link pays the amount above. The balance updates after verification.
        </p>

        <dl className="mt-4 divide-y divide-ink/10 rounded-xl bg-mist/60">
          {[
            ["Outstanding today", formatINR(outstanding)],
            ["After this payment", formatINR(remaining)],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-2 px-3 py-2 text-[10.5px]">
              <dt className="text-muted">{label}</dt>
              <dd className="num font-medium">{value}</dd>
            </div>
          ))}
        </dl>

        {error ? (
          <div
            className="mt-3 flex items-start gap-2 rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11px] text-coral"
            role="alert"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </div>
        ) : null}

        <Button size="lg" className="mt-4 w-full" onClick={pay} loading={loading}>
          {loading ? "Processing sandbox payment…" : `Pay ${formatINR(amount)}`}
        </Button>

        <div className="mt-3 space-y-1.5 text-[9.5px] leading-relaxed text-muted">
          <p className="flex items-start gap-1.5">
            <Lock className="mt-0.5 h-3 w-3 shrink-0" /> Single-use link, tied to this case only
          </p>
          <p className="flex items-start gap-1.5">
            <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" /> Balance changes only after a signed gateway
            confirmation is verified
          </p>
          <p className="rounded-lg bg-mist px-2.5 py-1.5 text-[9px] leading-relaxed">
            Sandbox gateway. No card details are collected and no real money moves.
          </p>
        </div>
      </div>
    </div>
  );
}
