"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

export function ForgotForm() {
  const [email, setEmail] = useState("executive@recoveriq.demo");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [demoUrl, setDemoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Unable to process the request.");
        return;
      }
      setSent(true);
      setDemoUrl(payload.data?.demoResetUrl ?? null);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[420px]">
      {sent ? (
        <div>
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-lime">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-[2rem] font-medium leading-tight">Check your reset link</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            If an account exists for <strong>{email}</strong>, a password reset link has been generated. It
            expires in 30 minutes.
          </p>
          {demoUrl ? (
            <div className="mt-5 rounded-2xl border border-amber/40 bg-[#FCF5E2] p-4">
              <p className="text-[11px] font-semibold text-[#7A5C0E]">No email provider is connected in this demo</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[#7A5C0E]/80">
                Use this generated link to continue the reset flow.
              </p>
              <Link href={demoUrl} className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold underline">
                Open reset link <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : null}
          <Link href="/login" className="mt-6 inline-flex items-center gap-1.5 text-[12.5px] font-medium">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-lime">
            <Mail className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-[2rem] font-medium leading-tight">Reset your password</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            Enter your work email. We&apos;ll generate a single-use reset link valid for 30 minutes.
          </p>
          <div className="mt-6 space-y-4">
            <Field label="Work email" htmlFor="email" error={error ?? undefined} required>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Generate reset link
              {!loading ? <ArrowRight className="h-4 w-4" /> : null}
            </Button>
          </div>
          <Link href="/login" className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-ink">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
          </Link>
        </form>
      )}
    </div>
  );
}
