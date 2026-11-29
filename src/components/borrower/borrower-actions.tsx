"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  Plus,
} from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { cn, formatINR } from "@/lib/utils";
import type { BorrowerApplication } from "@/lib/borrower-types";

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  order_id: string;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  handler?: (response: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayInstance {
  open: () => void;
}

type RazorpayConstructor = new (options: RazorpayCheckoutOptions) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

const EMPLOYMENT_LABELS: Record<string, string> = {
  SALARIED: "Salaried",
  SELF_EMPLOYED: "Self-employed",
  BUSINESS_OWNER: "Business owner",
  STUDENT: "Student",
  OTHER: "Other",
};

function loadCheckout() {
  return new Promise<void>((resolve, reject) => {
    if (window.Razorpay) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Could not load Razorpay Checkout.")), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Razorpay Checkout. Check your connection."));
    document.body.appendChild(script);
  });
}

export function RequestFundsButton({
  hasOpenApplication = false,
  label = "Request funds",
  size = "md",
  variant = "primary",
  className,
}: {
  hasOpenApplication?: boolean;
  label?: string;
  size?: ButtonProps["size"];
  variant?: ButtonProps["variant"];
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        size={size}
        variant={variant}
        className={className}
        onClick={() => setOpen(true)}
        disabled={hasOpenApplication}
      >
        <Plus className="h-4 w-4" /> {label}
      </Button>
      <RequestModal
        open={open}
        onClose={() => setOpen(false)}
        hasOpenApplication={hasOpenApplication}
      />
    </>
  );
}

export function RepayButton({
  application,
  keyId,
  label = "Repay",
  size = "md",
  variant = "primary",
  className,
}: {
  application: BorrowerApplication;
  keyId: string | null;
  label?: string;
  size?: ButtonProps["size"];
  variant?: ButtonProps["variant"];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <Button size={size} variant={variant} className={className} onClick={() => setOpen(true)}>
        <CreditCard className="h-4 w-4" /> {label}
      </Button>
      {open ? (
        <RepayModal
          application={application}
          keyId={keyId}
          onClose={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

function RequestModal({
  open,
  onClose,
  hasOpenApplication,
}: {
  open: boolean;
  onClose: () => void;
  hasOpenApplication: boolean;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("50000");
  const [purpose, setPurpose] = useState("");
  const [tenure, setTenure] = useState("12");
  const [income, setIncome] = useState("45000");
  const [employment, setEmployment] = useState("SALARIED");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ reference: string } | null>(null);

  function close() {
    onClose();
    if (done) {
      setDone(null);
      setPurpose("");
      router.refresh();
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const amountValue = Number(amount);
    const incomeValue = Number(income);
    if (!Number.isFinite(amountValue) || amountValue < 5000) {
      setError("Enter an amount of at least ₹5,000.");
      return;
    }
    if (amountValue > 500000) {
      setError("Requests are capped at ₹5,00,000.");
      return;
    }
    if (purpose.trim().length < 10) {
      setError("Describe what the funds are for (at least 10 characters).");
      return;
    }
    if (!Number.isFinite(incomeValue) || incomeValue < 5000) {
      setError("Enter a monthly income of at least ₹5,000.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/borrower/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountValue,
          purpose,
          tenureMonths: Number(tenure),
          monthlyIncome: incomeValue,
          employment,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "The request could not be submitted.");
        return;
      }
      setDone({ reference: payload.data.reference });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={done ? "Request submitted" : "Request funds"}
      description={
        done
          ? "The credit team now has your request."
          : "Tell us the amount, purpose and tenure. The credit team reviews it."
      }
    >
      {done ? (
        <div className="py-3 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lime">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <p className="mt-3 text-[15px] font-semibold">Request received, {done.reference}.</p>
          <p className="mx-auto mt-1 max-w-sm text-[11.5px] leading-relaxed text-muted">
            You will get a notification when the credit team decides. If approved, your EMI and repayment
            button appear here.
          </p>
          <Button className="mt-4" onClick={close}>
            Back to portal <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3.5" noValidate>
          {hasOpenApplication ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber/40 bg-[#FCF5E2] px-3 py-2 text-[11px] text-[#7A5C0E]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              You already have an open request. You can request again after the credit team decides.
            </div>
          ) : null}

          <Field label="How much do you need?" htmlFor="amount" required>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-muted">
                ₹
              </span>
              <Input
                id="amount"
                value={amount}
                onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="num pl-7 text-[15px] font-semibold"
              />
            </div>
          </Field>
          <div className="flex flex-wrap gap-1.5">
            {[25000, 50000, 100000, 200000].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setAmount(String(value))}
                className={cn(
                  "rounded-full border px-2.5 py-1 font-mono text-[9.5px] transition-colors",
                  Number(amount) === value
                    ? "border-ink bg-ink text-white"
                    : "border-ink/12 bg-white text-muted hover:border-ink/40"
                )}
              >
                {formatINR(value, { compact: true })}
              </button>
            ))}
          </div>

          <Field
            label="What is it for?"
            htmlFor="purpose"
            required
            hint="For example: shop inventory, school fees, medical bill."
          >
            <Textarea
              id="purpose"
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
              maxLength={240}
              placeholder="Working capital for my tailoring shop ahead of the festive season."
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Tenure" htmlFor="tenure" required>
              <Select id="tenure" value={tenure} onChange={(event) => setTenure(event.target.value)}>
                {[3, 6, 9, 12, 18, 24, 36].map((months) => (
                  <option key={months} value={months}>
                    {months} months
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Monthly income" htmlFor="income" required>
              <Input
                id="income"
                value={income}
                onChange={(event) => setIncome(event.target.value.replace(/[^\d]/g, ""))}
                inputMode="numeric"
                className="num"
              />
            </Field>
          </div>

          <Field label="Employment" htmlFor="employment">
            <Select
              id="employment"
              value={employment}
              onChange={(event) => setEmployment(event.target.value)}
            >
              {Object.entries(EMPLOYMENT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>

          {error ? (
            <div
              className="flex items-start gap-2 rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11px] text-coral"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </div>
          ) : null}

          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={loading}
            disabled={hasOpenApplication}
          >
            {loading ? "Submitting…" : "Submit request"} {!loading ? <ArrowRight className="h-4 w-4" /> : null}
          </Button>
          <p className="flex items-start gap-1.5 text-[9px] leading-relaxed text-muted">
            <Lock className="mt-0.5 h-2.5 w-2.5 shrink-0" /> This is a demo workspace. No credit check runs and no
            money is paid out.
          </p>
        </form>
      )}
    </Modal>
  );
}

function RepayModal({
  application,
  keyId,
  onClose,
}: {
  application: BorrowerApplication;
  keyId: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const summary = application.summary;
  const [amount, setAmount] = useState(String(Math.min(summary.emi, summary.outstanding)));
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ receipt: string; outstanding: number; status: string } | null>(
    null
  );

  const chips = [
    { label: "EMI", value: Math.min(summary.emi, summary.outstanding) },
    { label: "Half", value: Math.round(summary.outstanding / 2) },
    { label: "Full balance", value: summary.outstanding },
  ].filter(
    (chip, index, all) =>
      chip.value > 0 && all.findIndex((item) => item.value === chip.value) === index
  );

  async function pay() {
    setError(null);
    const amountValue = Number(amount);
    if (!Number.isFinite(amountValue) || amountValue < 1) {
      setError("Enter a valid repayment amount.");
      return;
    }
    if (amountValue > summary.outstanding + 1) {
      setError("The amount exceeds the outstanding balance.");
      return;
    }
    if (!keyId) {
      setError("Razorpay test keys are not configured on this workspace.");
      return;
    }

    setPaying(true);
    try {
      const response = await fetch("/api/borrower/repay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: application.id, amount: amountValue }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Could not start the repayment.");
        setPaying(false);
        return;
      }

      await loadCheckout();
      const Razorpay = window.Razorpay;
      if (!Razorpay) throw new Error("Razorpay Checkout is unavailable.");

      const checkout = new Razorpay({
        key: payload.data.keyId,
        amount: Math.round(payload.data.amount * 100),
        currency: payload.data.currency ?? "INR",
        name: "RecoverIQ",
        description: `Loan repayment · ${payload.data.applicationRef}`,
        order_id: payload.data.orderId,
        prefill: { name: payload.data.name, email: payload.data.email },
        notes: { application: payload.data.applicationRef, kind: "loan_repayment" },
        theme: { color: "#B9FF66" },
        handler: async (result) => {
          try {
            const verify = await fetch("/api/borrower/repay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: result.razorpay_order_id,
                paymentId: result.razorpay_payment_id,
                signature: result.razorpay_signature,
              }),
            });
            const verified = await verify.json();
            if (!verify.ok) {
              setError(verified.error ?? "Payment could not be verified.");
              setPaying(false);
              return;
            }
            setSuccess({
              receipt: verified.data.receipt,
              outstanding: verified.data.outstanding,
              status: verified.data.applicationStatus,
            });
            setPaying(false);
            router.refresh();
          } catch {
            setError("Payment was received but verification failed. Do not pay again. Contact support.");
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      });
      checkout.open();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open Razorpay Checkout.");
      setPaying(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={success ? "Payment verified" : "Repay with Razorpay"}
      description={
        success
          ? "Razorpay verified the payment and we updated the balance."
          : `Loan ${application.reference} · outstanding ${formatINR(summary.outstanding)}`
      }
      size="sm"
    >
      {success ? (
        <div className="py-2 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lime">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <p className="mt-3 text-[15px] font-semibold">
            {success.status === "REPAID" ? "Loan fully repaid" : "Repayment received"}
          </p>
          <p className="mt-1 text-[11.5px] text-muted">
            Receipt <span className="num font-semibold text-ink">{success.receipt}</span>
          </p>
          <div className="mt-4 rounded-2xl bg-mist p-3 text-left">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted">Remaining outstanding</span>
              <span className="num font-semibold">{formatINR(success.outstanding)}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px]">
              <span className="text-muted">Verified via</span>
              <span className="font-semibold">Razorpay signature</span>
            </div>
          </div>
          <Button className="mt-4 w-full" onClick={onClose}>
            Done
          </Button>
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="rounded-2xl border border-ink bg-ink p-4 text-white">
            <div className="flex items-center justify-between">
              <p className="text-[9px] uppercase tracking-[0.1em] text-white/45">Outstanding</p>
              <span className="rounded-full bg-lime px-2 py-0.5 text-[8px] font-bold uppercase text-ink">
                Test mode
              </span>
            </div>
            <p className="num mt-1.5 text-[26px] font-medium leading-none">{formatINR(summary.outstanding)}</p>
            <p className="mt-1 text-[9.5px] text-white/40">
              Next EMI {formatINR(summary.emi)} · {summary.months} month plan
            </p>
          </div>

          <Field label="Amount to pay" htmlFor="repay-amount" required>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-muted">
                ₹
              </span>
              <Input
                id="repay-amount"
                value={amount}
                onChange={(event) => setAmount(event.target.value.replace(/[^\d.]/g, ""))}
                inputMode="decimal"
                className="num pl-7 text-[15px] font-semibold"
              />
            </div>
          </Field>
          <div className="flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setAmount(String(chip.value))}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[9.5px] font-semibold transition-colors",
                  Number(amount) === chip.value
                    ? "border-ink bg-ink text-white"
                    : "border-ink/12 bg-white text-muted hover:border-ink/40"
                )}
              >
                {chip.label} · {formatINR(chip.value)}
              </button>
            ))}
          </div>

          {error ? (
            <div
              className="flex items-start gap-2 rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11px] text-coral"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </div>
          ) : null}

          <Button size="lg" className="w-full" onClick={pay} loading={paying}>
            {paying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Waiting for Razorpay…
              </>
            ) : (
              <>
                <CreditCard className="h-4 w-4" /> Pay {formatINR(Number(amount) || 0)}
              </>
            )}
          </Button>

          <div className="space-y-1.5 rounded-xl bg-mist/70 p-3 text-[9px] leading-relaxed text-muted">
            <p className="flex items-center gap-1.5">
              <CalendarClock className="h-3 w-3" /> The receipt appears in your history immediately.
            </p>
            <p className="flex items-center gap-1.5">
              <Lock className="h-3 w-3" /> Test card 4111 1111 1111 1111 · any future expiry · CVV 123.
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
