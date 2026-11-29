"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

export function ResetForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Use at least 8 characters with a letter and a number.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Unable to reset the password.");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="w-full max-w-[420px]">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-lime">
          <CheckCircle2 className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-[2rem] font-medium leading-tight">Password updated</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          Your password has been changed. Sign in with your new credentials.
        </p>
        <Link href="/login" className="mt-6 inline-flex h-11 items-center justify-center rounded-full border border-ink bg-lime px-5 text-sm font-medium">
          Continue to sign in <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="w-full max-w-[420px]" noValidate>
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-lime">
        <KeyRound className="h-5 w-5" />
      </span>
      <h1 className="mt-4 text-[2rem] font-medium leading-tight">Choose a new password</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        Use at least 8 characters with a letter and a number. The reset link can be used once.
      </p>
      {error ? (
        <div className="mt-4 flex items-start gap-2 rounded-2xl border border-coral/40 bg-[#FBEAE4] px-3.5 py-3 text-[12px] text-coral" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </div>
      ) : null}
      <div className="mt-6 space-y-4">
        <Field label="New password" htmlFor="password" required>
          <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm" required>
          <Input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Update password
          {!loading ? <ArrowRight className="h-4 w-4" /> : null}
        </Button>
      </div>
    </form>
  );
}
