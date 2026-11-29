"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Info, Loader2, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/input";
import { useMediaQuery, usePrefersReducedMotion } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";

const MiniNetwork = dynamic(
  () => import("@/components/three/mini-network").then((m) => m.MiniNetwork),
  { ssr: false, loading: () => <div className="h-full w-full" /> }
);

const DEMO_ACCOUNTS = [
  { role: "Executive", email: "executive@recoveriq.demo", scope: "Portfolio-wide analytics", tone: "bg-ink text-white" },
  { role: "Level-1 Manager", email: "l1.manager@recoveriq.demo", scope: "West region", tone: "bg-white text-ink" },
  { role: "Level-2 Manager", email: "l2.manager@recoveriq.demo", scope: "Mumbai branch", tone: "bg-white text-ink" },
  { role: "Field Agent", email: "agent@recoveriq.demo", scope: "Assigned cases only", tone: "bg-lime text-ink" },
];

export function LoginView({ nextPath, expired }: { nextPath?: string; expired?: boolean }) {
  const router = useRouter();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const reduced = usePrefersReducedMotion();
  const [email, setEmail] = useState("executive@recoveriq.demo");
  const [password, setPassword] = useState("Demo@1234");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const errors: typeof fieldErrors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
    if (!password) errors.password = "Enter your password.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, remember }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Unable to sign in.");
        return;
      }
      const target =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : payload.data.redirect;
      router.replace(target);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-white lg:grid lg:grid-cols-[1.02fr_0.98fr]">
      <aside className="relative hidden overflow-hidden bg-lime p-10 lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 dot-grid-lime opacity-30" aria-hidden />
        <div className="relative z-10 flex items-center justify-between">
          <Logo />
          <span className="rounded-full border border-ink/25 bg-white/40 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]">
            Demo workspace
          </span>
        </div>

        <div className="relative z-10">
          <div className="relative mx-auto h-[300px] w-[300px]">
            <div className="absolute inset-0 rounded-full border border-ink/20" />
            <div className="absolute inset-8 rounded-full border border-ink/10" />
            <div className="absolute inset-0">
              {isDesktop && !reduced ? <MiniNetwork /> : <div className="h-full w-full rounded-full bg-ink/5" />}
            </div>
            <div className="absolute -right-2 top-6 rounded-2xl border border-ink bg-white px-3 py-2 shadow-sm">
              <p className="text-[9px] uppercase tracking-wider text-muted">Case record</p>
              <p className="text-[13px] font-semibold">One shared</p>
            </div>
            <div className="absolute -left-3 bottom-10 rounded-2xl border border-ink bg-ink px-3 py-2 text-white">
              <p className="text-[9px] uppercase tracking-wider text-white/50">Payments</p>
              <p className="text-[13px] font-semibold text-lime">Verified</p>
            </div>
          </div>

          <h1 className="mt-6 max-w-[16ch] text-[clamp(2.4rem,3.6vw,3.4rem)] font-medium leading-[0.98]">
            One case. One trail.
            <br />
            <span className="mt-1 inline-block rounded-[12px] bg-ink px-2.5 pb-1 text-lime">Full visibility.</span>
          </h1>
          <p className="mt-4 max-w-md text-[13px] leading-relaxed text-ink/65">
            Sign in to the recovery intelligence workspace. Every action is role-scoped, server-enforced and
            written to an append-only audit trail.
          </p>

          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            {[
              "Explainable risk scoring",
              "Field + digital channels",
              "Verified payment lifecycle",
              "Borrower sentiment intelligence",
            ].map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5 text-[11.5px] font-medium">
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-ink text-lime">
                  <Check className="h-2.5 w-2.5" />
                </span>
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-[10px] text-ink/50">
          <ShieldCheck className="h-3.5 w-3.5" />
          Synthetic demonstration data · no real borrower records
        </div>
      </aside>

      <main id="main" className="flex min-h-[100dvh] flex-col px-5 py-6 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between lg:hidden">
          <Logo />
          <span className="rounded-full bg-mist px-2.5 py-1 text-[10px] font-medium text-muted">Demo</span>
        </div>

        <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center py-10">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              <Sparkles className="h-3 w-3" /> Welcome back
            </span>
            <h2 className="mt-4 text-[clamp(2rem,4vw,2.6rem)] font-medium leading-[1.02]">Sign in to RecoverIQ</h2>
            <p className="mt-2 text-[13px] text-muted">
              Use a demo role below, or enter your workspace credentials.
            </p>
          </div>

          {expired ? (
            <div className="mt-5 flex items-start gap-2 rounded-2xl border border-amber/40 bg-[#FCF5E2] px-3.5 py-3 text-[12px] text-[#7A5C0E]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              Your session has ended or you need to sign in to view that page.
            </div>
          ) : null}

          {error ? (
            <div className="mt-5 flex items-start gap-2 rounded-2xl border border-coral/40 bg-[#FBEAE4] px-3.5 py-3 text-[12px] text-coral" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          ) : null}

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <Field label="Work email" htmlFor="email" error={fieldErrors.email} required>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@institution.com"
                aria-invalid={Boolean(fieldErrors.email)}
              />
            </Field>

            <Field label="Password" htmlFor="password" error={fieldErrors.password} required>
              <div className="relative">
                <Input
                  id="password"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-11"
                  aria-invalid={Boolean(fieldErrors.password)}
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-muted hover:bg-mist hover:text-ink"
                  aria-label={show ? "Hide password" : "Show password"}
                >
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>

            <div className="flex items-center justify-between gap-3">
              <Checkbox label="Remember me" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              <Link href="/forgot-password" className="text-[12px] font-medium text-ink underline decoration-lime decoration-2 underline-offset-4">
                Forgot password?
              </Link>
            </div>

            <Button type="submit" size="lg" className="w-full" loading={loading}>
              {loading ? "Signing in…" : "Sign in"}
              {!loading ? <ArrowRight className="h-4 w-4" /> : null}
            </Button>
          </form>

          <div className="mt-7">
            <div className="mb-3 flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Demo accounts</span>
              <span className="h-px flex-1 bg-line-soft" />
              <span className="text-[10px] text-muted">Password: Demo@1234</span>
            </div>
            <div className="grid gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword("Demo@1234");
                    setError(null);
                  }}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-2xl border border-ink/15 px-3.5 py-2.5 text-left transition-colors hover:border-ink",
                    email === account.email ? "border-ink bg-mist/60" : "bg-white"
                  )}
                >
                  <div>
                    <p className="text-[12px] font-semibold">{account.role}</p>
                    <p className="text-[10.5px] text-muted">{account.scope}</p>
                  </div>
                  <span className={cn("rounded-full px-2 py-0.5 text-[9.5px] font-semibold", account.tone)}>
                    {email === account.email ? "Selected" : "Use"}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-muted">
            <Lock className="mt-0.5 h-3 w-3 shrink-0" />
            Authentication uses bcrypt password hashing and an HTTP-only, signed session cookie. Demo data is
            synthetic and reset-safe.
          </p>
        </div>

        <div className="flex items-center justify-between text-[10.5px] text-muted">
          <Link href="/" className="hover:text-ink">← Back to site</Link>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3 w-3" /> Session expires automatically
          </span>
        </div>
      </main>
    </div>
  );
}
