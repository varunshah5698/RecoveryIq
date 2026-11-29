"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  Info,
  Landmark,
  Lock,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wallet,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/input";
import { PortalGate } from "@/components/auth/portal-gate";
import { PixelCanvas } from "@/components/fx/pixel-canvas";
import { cn } from "@/lib/utils";

const DEMO_ACCOUNTS = [
  { role: "Executive", email: "executive@recoveriq.demo", scope: "Portfolio-wide analytics", tone: "bg-ink text-white" },
  { role: "Level-1 Manager", email: "l1.manager@recoveriq.demo", scope: "West region", tone: "bg-white text-ink" },
  { role: "Level-2 Manager", email: "l2.manager@recoveriq.demo", scope: "Mumbai branch", tone: "bg-white text-ink" },
  { role: "Field Agent", email: "agent@recoveriq.demo", scope: "Assigned cases only", tone: "bg-lime text-ink" },
];

const DEMO_BORROWER = { email: "borrower@recoveriq.demo", password: "Demo@1234" };

// Only ever bounce back to an in-app, known-prefix path. `?next=` is attacker
// controllable, so reject protocol-relative (`//host`), backslash tricks and
// anything that is not one of our own app sections.
const NEXT_PREFIXES = [
  "/dashboard",
  "/portfolio",
  "/risk",
  "/field",
  "/agent",
  "/digital",
  "/payments",
  "/sentiment",
  "/compliance",
  "/notifications",
  "/audit",
  "/applications",
  "/borrower",
];

function safeNextPath(value: string | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  if (value.includes("\\") || /[\u0000-\u001f]/.test(value)) return null;
  const pathname = value.split("?")[0].split("#")[0];
  return NEXT_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
    ? value
    : null;
}

type Portal = "STAFF" | "BORROWER";
type BorrowerMode = "SIGN_IN" | "APPLY";

export function LoginView({ nextPath, expired }: { nextPath?: string; expired?: boolean }) {
  const router = useRouter();

  const [portal, setPortal] = useState<Portal>("STAFF");
  const [borrowerMode, setBorrowerMode] = useState<BorrowerMode>("SIGN_IN");

  const [email, setEmail] = useState("executive@recoveriq.demo");
  const [password, setPassword] = useState("Demo@1234");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [consent, setConsent] = useState(false);

  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pincodeNote, setPincodeNote] = useState<{
    tone: "loading" | "found" | "error";
    text: string;
  } | null>(null);
  const pincodeRequest = useRef<AbortController | null>(null);

  function switchPortal(next: Portal) {
    setPortal(next);
    setError(null);
    setFieldErrors({});
    setPincodeNote(null);
    setBorrowerMode("SIGN_IN");
    if (next === "STAFF") {
      setEmail("executive@recoveriq.demo");
      setPassword("Demo@1234");
    } else {
      setEmail(DEMO_BORROWER.email);
      setPassword(DEMO_BORROWER.password);
    }
  }

  async function lookupPincode(raw: string) {
    const clean = raw.trim();
    if (!/^\d{6}$/.test(clean)) {
      setPincodeNote(null);
      return;
    }

    pincodeRequest.current?.abort();
    const controller = new AbortController();
    pincodeRequest.current = controller;
    setPincodeNote({ tone: "loading", text: "Checking this PIN code…" });

    try {
      const response = await fetch(`/api/public/pincode/${clean}`, { signal: controller.signal });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.data) {
        setPincodeNote({
          tone: "error",
          text: payload?.error ?? "Couldn't verify this PIN. Enter city and state manually.",
        });
        return;
      }

      setCity(payload.data.city);
      setState(payload.data.state);
      setFieldErrors((current) => {
        const next = { ...current };
        delete next.city;
        delete next.state;
        delete next.pincode;
        return next;
      });
      setPincodeNote({
        tone: "found",
        text: `${payload.data.postOffice ? `${payload.data.postOffice} · ` : ""}${payload.data.city}, ${payload.data.state}`,
      });
    } catch (lookupError) {
      if ((lookupError as Error).name !== "AbortError") {
        setPincodeNote({
          tone: "error",
          text: "PIN lookup is unavailable. Enter city and state manually.",
        });
      }
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const errors: Record<string, string> = {};
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email)) errors.email = "Enter a valid email address.";
    if (!password) errors.password = "Enter your password.";

    const registering = portal === "BORROWER" && borrowerMode === "APPLY";
    if (registering) {
      if (name.trim().length < 2) errors.name = "Enter your full name.";
      if (!/^[6-9]\d{9}$/.test(phone.replace(/\D/g, "").slice(-10))) {
        errors.phone = "Enter a valid 10-digit mobile number.";
      }
      if (city.trim().length < 2) errors.city = "Enter your city.";
      if (state.trim().length < 2) errors.state = "Enter your state.";
      if (!/^\d{6}$/.test(pincode.trim())) errors.pincode = "Enter a valid 6-digit pincode.";
      if (password.length < 8) errors.password = "Use at least 8 characters.";
      if (!consent) errors.consent = "Please accept the demo data notice.";
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setLoading(true);
    try {
      const endpoint = registering ? "/api/borrower/register" : "/api/auth/login";
      const payloadBody = registering
        ? { name, email, password, phone, city, state, pincode }
        : { email, password, remember };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadBody),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Unable to continue.");
        return;
      }

      const target =
        portal === "BORROWER"
          ? "/borrower"
          : safeNextPath(nextPath) ?? payload.data.redirect;
      router.replace(target);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const registering = portal === "BORROWER" && borrowerMode === "APPLY";

  return (
    <div className="min-h-[100dvh] bg-white lg:grid lg:grid-cols-[0.95fr_1.05fr]">
      {/* ------------------------------------------------------- brand panel */}
      <aside className="relative hidden overflow-hidden bg-ink p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 field-grid-night opacity-40" aria-hidden />
        <PixelCanvas
          id="weather/shooting-stars"
          palette="lime"
          speed={0.45}
          loop
          className="pointer-events-none absolute inset-0 z-0 h-full w-full"
          style={{ opacity: 0.9, mixBlendMode: "screen" }}
        />
        <div
          className="pointer-events-none absolute left-1/2 top-[38%] z-0 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime/[0.07] blur-[90px]"
          aria-hidden
        />
        <div
          className="absolute -right-24 -top-24 h-[340px] w-[340px] rounded-full border border-white/10"
          aria-hidden
        />
        <div
          className="absolute -bottom-32 -left-20 h-[280px] w-[280px] rounded-full bg-lime/[0.05]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-44 bg-gradient-to-t from-ink via-ink/85 to-transparent"
          aria-hidden
        />

        <div className="relative z-10 flex items-center justify-between">
          <Logo href="/" inverse />
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/70">
            Demo workspace
          </span>
        </div>

        <div className="relative z-10">
          <div
            className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[320px] w-[430px] -translate-x-1/2 opacity-60"
            style={{
              maskImage: "radial-gradient(closest-side, #000 55%, transparent 100%)",
              WebkitMaskImage: "radial-gradient(closest-side, #000 55%, transparent 100%)",
              mixBlendMode: "screen",
            }}
            aria-hidden
          >
            <PixelCanvas id="arcane/rune-circle" palette="lime" speed={0.7} loop className="h-full w-full" />
          </div>
          <PortalGate active={portal} />

          <h1 className="mt-7 max-w-[18ch] text-[clamp(2.3rem,3.4vw,3.2rem)] font-medium leading-[0.98] text-white">
            Sign in as staff
            <br />
            <span className="mt-1 inline-block rounded-[12px] bg-lime px-2.5 pb-1 text-ink">
              or a borrower.
            </span>
          </h1>
          <p className="mt-4 max-w-md text-[13px] leading-relaxed text-white/60">
            Staff open the recovery command centre. Borrowers open a private portal to request funds and repay
            through Razorpay.
          </p>

          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/15 bg-white/[0.06] p-3.5 text-white">
              <div className="flex items-center justify-between">
                <Landmark className="h-4 w-4 text-lime" />
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[8.5px] uppercase tracking-wider text-white/60">
                  Staff
                </span>
              </div>
              <p className="mt-2 text-[12.5px] font-semibold">Recovery command centre</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-white/45">
                Risk, field work, payments and approvals.
              </p>
            </div>
            <div className="rounded-2xl border border-lime bg-lime p-3.5 text-ink">
              <div className="flex items-center justify-between">
                <Wallet className="h-4 w-4" />
                <span className="rounded-full bg-ink px-2 py-0.5 text-[8.5px] uppercase tracking-wider text-lime">
                  Borrower
                </span>
              </div>
              <p className="mt-2 text-[12.5px] font-semibold">Private borrower portal</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-ink/60">
                Request money, track approval and repay.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-[10px] text-white/45">
          <ShieldCheck className="h-3.5 w-3.5" />
          Synthetic demonstration data. Razorpay test mode. No real money moves.
        </div>
      </aside>

      {/* ------------------------------------------------------------- forms */}
      <main id="main" className="relative isolate flex min-h-[100dvh] flex-col overflow-hidden px-5 py-6 sm:px-10 lg:px-12">
        <div className="relative z-10 flex items-center justify-between lg:hidden">
          <Logo href="/" />
          <span className="rounded-full bg-mist px-2.5 py-1 text-[10px] font-medium text-muted">Demo</span>
        </div>

        <div className="relative z-10 mx-auto flex w-full max-w-[470px] flex-1 flex-col justify-center py-8">
          <div className="flex items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                <Sparkles className="h-3 w-3" /> Choose your portal
              </span>
              <h2 className="mt-3.5 text-[clamp(1.9rem,3.6vw,2.4rem)] font-medium leading-[1.02] tracking-[-0.02em]">
                {portal === "STAFF" ? "Sign in to RecoverIQ" : registering ? "Apply as a borrower" : "Sign in to your borrower portal"}
              </h2>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                {portal === "STAFF"
                  ? "Executives, managers and field agents share one case record."
                  : registering
                    ? "Create a borrower account to request funds and repay online."
                    : "See your credit line, application status and repayments."}
              </p>
            </div>
          </div>

          {/* portal switch */}
          <div className="mt-5 grid grid-cols-2 gap-2" role="group" aria-label="Choose portal">
            <button
              type="button"
              onClick={() => switchPortal("STAFF")}
              aria-pressed={portal === "STAFF"}
              className={cn(
                "group relative overflow-hidden rounded-2xl border p-3 text-left transition-all",
                portal === "STAFF"
                  ? "border-ink bg-ink text-white shadow-[0_4px_0_#191a23]"
                  : "border-ink/15 bg-white hover:border-ink/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-xl",
                    portal === "STAFF" ? "bg-lime text-ink" : "bg-mist text-ink"
                  )}
                >
                  <ShieldCheck className="h-4 w-4" />
                </span>
                {portal === "STAFF" ? (
                  <CheckCircle2 className="h-4 w-4 text-lime" />
                ) : (
                  <ArrowUpRight className="h-3.5 w-3.5 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                )}
              </div>
              <p className="mt-2 text-[12.5px] font-semibold">Staff</p>
              <p className={cn("text-[10px] leading-snug", portal === "STAFF" ? "text-white/45" : "text-muted")}>
                Demo logins for every role
              </p>
            </button>

            <button
              type="button"
              onClick={() => switchPortal("BORROWER")}
              aria-pressed={portal === "BORROWER"}
              className={cn(
                "group relative overflow-hidden rounded-2xl border p-3 text-left transition-all",
                portal === "BORROWER"
                  ? "border-ink bg-lime shadow-[0_4px_0_#191a23]"
                  : "border-ink/15 bg-white hover:border-ink/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-ink text-lime">
                  <UserRound className="h-4 w-4" />
                </span>
                {portal === "BORROWER" ? (
                  <CheckCircle2 className="h-4 w-4 text-ink" />
                ) : (
                  <ArrowUpRight className="h-3.5 w-3.5 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                )}
              </div>
              <p className="mt-2 text-[12.5px] font-semibold">Borrower</p>
              <p className={cn("text-[10px] leading-snug", portal === "BORROWER" ? "text-ink/55" : "text-muted")}>
                Request funds and repay
              </p>
            </button>
          </div>

          {expired ? (
            <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber/40 bg-[#FCF5E2] px-3.5 py-2.5 text-[11.5px] text-[#7A5C0E]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              Your session has ended or you need to sign in to view that page.
            </div>
          ) : null}

          {error ? (
            <div
              className="mt-4 flex items-start gap-2 rounded-2xl border border-coral/40 bg-[#FBEAE4] px-3.5 py-2.5 text-[11.5px] text-coral"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          ) : null}

          {portal === "BORROWER" ? (
            <div className="mt-4 inline-flex w-fit items-center gap-0.5 rounded-full border border-ink/10 bg-mist/70 p-0.5">
              {(
                [
                  { key: "SIGN_IN" as const, label: "Sign in" },
                  { key: "APPLY" as const, label: "Apply as borrower" },
                ]
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setBorrowerMode(tab.key);
                    setError(null);
                    setFieldErrors({});
                    if (tab.key === "SIGN_IN") {
                      setEmail(DEMO_BORROWER.email);
                      setPassword(DEMO_BORROWER.password);
                    } else {
                      setEmail("");
                      setPassword("");
                    }
                  }}
                  aria-pressed={borrowerMode === tab.key}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors",
                    borrowerMode === tab.key ? "bg-ink text-white" : "text-muted hover:text-ink"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}

          <form onSubmit={submit} className="mt-4 space-y-3.5" noValidate>
            {registering ? (
              <>
                <Field label="Full name" htmlFor="name" error={fieldErrors.name} required>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    placeholder="As printed on your PAN"
                    aria-invalid={Boolean(fieldErrors.name)}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Mobile" htmlFor="phone" error={fieldErrors.phone} required>
                    <Input
                      id="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      inputMode="numeric"
                      autoComplete="tel"
                      placeholder="98765 43210"
                      aria-invalid={Boolean(fieldErrors.phone)}
                    />
                  </Field>
                  <Field
                    label="Pincode"
                    htmlFor="pincode"
                    error={fieldErrors.pincode}
                    hint={
                      <span
                        aria-live="polite"
                        className={pincodeNote?.tone === "found" ? "text-sage" : undefined}
                      >
                        {pincodeNote?.text ?? "City and state fill automatically from your PIN."}
                      </span>
                    }
                    required
                  >
                    <Input
                      id="pincode"
                      value={pincode}
                      onChange={(e) => {
                        const next = e.target.value.replace(/\D/g, "").slice(0, 6);
                        setPincode(next);
                        if (next.length < 6) setPincodeNote(null);
                      }}
                      onBlur={() => lookupPincode(pincode)}
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="400001"
                      maxLength={6}
                      aria-invalid={Boolean(fieldErrors.pincode)}
                    />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="City" htmlFor="city" error={fieldErrors.city} required>
                    <Input
                      id="city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      autoComplete="address-level2"
                      placeholder="Mumbai"
                      aria-invalid={Boolean(fieldErrors.city)}
                    />
                  </Field>
                  <Field label="State" htmlFor="state" error={fieldErrors.state} required>
                    <Input
                      id="state"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      autoComplete="address-level1"
                      placeholder="Maharashtra"
                      aria-invalid={Boolean(fieldErrors.state)}
                    />
                  </Field>
                </div>
              </>
            ) : null}

            <Field
              label={portal === "BORROWER" ? "Email" : "Work email"}
              htmlFor="email"
              error={fieldErrors.email}
              required
            >
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={portal === "BORROWER" ? "you@email.com" : "you@institution.com"}
                aria-invalid={Boolean(fieldErrors.email)}
              />
            </Field>

            <Field
              label="Password"
              htmlFor="password"
              error={fieldErrors.password}
              hint={registering ? "At least 8 characters." : undefined}
              required
            >
              <div className="relative">
                <Input
                  id="password"
                  type={show ? "text" : "password"}
                  autoComplete={registering ? "new-password" : "current-password"}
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

            {registering ? (
              <div>
                <Checkbox
                  label="I understand this is a demo workspace with synthetic data."
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                {fieldErrors.consent ? (
                  <p className="mt-1 text-[11px] font-medium text-coral" role="alert">
                    {fieldErrors.consent}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <Checkbox label="Remember me" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                <Link
                  href="/forgot-password"
                  className="text-[12px] font-medium text-ink underline decoration-lime decoration-2 underline-offset-4"
                >
                  Forgot password?
                </Link>
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" loading={loading}>
              {loading
                ? registering
                  ? "Creating account…"
                  : "Signing in…"
                : registering
                  ? "Create borrower account"
                  : "Sign in"}
              {!loading ? <ArrowRight className="h-4 w-4" /> : null}
            </Button>
          </form>

          {portal === "STAFF" ? (
            <div className="mt-6">
              <div className="mb-2.5 flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Demo staff accounts</span>
                <span className="h-px flex-1 bg-line-soft" />
                <span className="text-[10px] text-muted">Password: Demo@1234</span>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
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
                      "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors",
                      email === account.email ? "border-ink bg-mist/60" : "border-ink/12 bg-white hover:border-ink/40"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-semibold">{account.role}</p>
                      <p className="truncate text-[9.5px] text-muted">{account.scope}</p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold",
                        email === account.email ? "bg-ink text-lime" : "bg-mist text-muted"
                      )}
                    >
                      {email === account.email ? "Selected" : "Use"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-ink/12 bg-mist/50 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11.5px] font-semibold">
                    {registering ? "What happens next" : "Demo borrower account"}
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                    {registering
                      ? "You start with no credit line. Request funds, then repay through Razorpay after the credit team approves."
                      : "Sign in as the demo borrower to see an approved ₹40,000 loan with one EMI paid and the next one due."}
                  </p>
                </div>
                <BadgeCheck className="h-4 w-4 shrink-0 text-sage" />
              </div>
              {!registering ? (
                <button
                  type="button"
                  onClick={() => {
                    setEmail(DEMO_BORROWER.email);
                    setPassword(DEMO_BORROWER.password);
                    setError(null);
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-ink hover:bg-lime"
                >
                  Fill borrower@recoveriq.demo <ArrowRight className="h-3 w-3" />
                </button>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {["No documents needed", "Razorpay test mode"].map((item) => (
                    <span key={item} className="rounded-full bg-white px-2 py-0.5 text-[9px] font-medium text-muted">
                      {item}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <p className="mt-5 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted">
            <Lock className="mt-0.5 h-3 w-3 shrink-0" />
            Passwords are hashed with bcrypt. Sessions use a signed, HTTP-only cookie.
          </p>
        </div>

        <div className="relative z-10 flex items-center justify-between text-[10.5px] text-muted">
          <Link href="/" className="hover:text-ink">
            ← Back to site
          </Link>
          <span className="inline-flex items-center gap-1">
            <Fingerprint className="h-3 w-3" /> Session expires automatically
          </span>
        </div>
      </main>
    </div>
  );
}
