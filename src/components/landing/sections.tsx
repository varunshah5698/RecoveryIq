import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { MaskLines, Reveal } from "./reveal";
import { ScorePanel } from "./score-panel";

const MODULES = [
  {
    name: "Portfolio & case management",
    body: "One row per account, twelve case tabs, one audit trail.",
    meta: "12 tabs",
    href: "/portfolio",
  },
  {
    name: "Risk intelligence",
    body: "Explainable scores with factor contributions and a stored rule version.",
    meta: "8 factors",
    href: "/risk",
  },
  {
    name: "Allocation & field operations",
    body: "Territory-aware assignment, workload balance, GPS-verified visits.",
    meta: "Territory ranked",
    href: "/field",
  },
  {
    name: "Digital recovery",
    body: "SMS, WhatsApp and email with consent, quiet hours and frequency caps.",
    meta: "3 channels",
    href: "/digital",
  },
  {
    name: "Payments & promise to pay",
    body: "Signed webhooks, idempotent transactions, receipts and commitments.",
    meta: "5-state lifecycle",
    href: "/payments",
  },
  {
    name: "Borrower sentiment",
    body: "Verbatim multilingual statements and regional samples with their size.",
    meta: "Sample sizes shown",
    href: "/sentiment",
  },
  {
    name: "Compliance & audit",
    body: "Append-only events, least-privilege roles and export monitoring.",
    meta: "Append-only",
    href: "/compliance",
  },
  {
    name: "Executive command centre",
    body: "Recovery, risk and field performance computed from the same rows.",
    meta: "Portfolio-wide",
    href: "/dashboard",
  },
];

const CONTROLS = [
  {
    title: "Authorisation on the server",
    body: "Every API route re-checks the session and the role. Hiding a button is not a control.",
  },
  {
    title: "Scope by role",
    body: "Agents see assigned cases, managers their branch or region, executives the portfolio.",
  },
  {
    title: "Append-only audit",
    body: "Database triggers reject updates and deletes on audit events, so history cannot be rewritten.",
  },
  {
    title: "Verified payments only",
    body: "A case is marked paid after a signed gateway confirmation is matched, never before.",
  },
];

const MATRIX = [
  { capability: "View assigned cases", roles: [true, true, true, true] },
  { capability: "Assign and reassign", roles: [false, true, true, true] },
  { capability: "Override channel", roles: [false, true, true, true] },
  { capability: "Verify payments", roles: [false, true, true, true] },
  { capability: "Export portfolio", roles: [false, true, true, true] },
  { capability: "Manage scoring rules", roles: [false, false, false, true] },
];

const ROLE_HEADERS = ["Agent", "L2", "L1", "Exec"];

function SectionHead({
  index,
  label,
  lines,
  description,
  meta,
}: {
  index: string;
  label: string;
  lines: string[];
  description: string;
  meta?: string;
}) {
  return (
    <div className="grid gap-7 border-t border-ink/12 pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.72fr)] lg:items-end lg:gap-16">
      <div>
        <p className="font-mono text-[11px] leading-none text-muted">
          <span className="text-ink/30">{index}</span> / {label}
        </p>
        <MaskLines
          className="mt-5 max-w-[22ch] text-[clamp(1.85rem,3.2vw,2.7rem)] font-medium leading-[1.03] tracking-[-0.035em]"
          lines={lines}
        />
      </div>
      <div className="lg:pb-1">
        <p className="max-w-[46ch] text-[14px] leading-[1.65] text-ink/60">{description}</p>
        {meta ? <p className="mt-4 font-mono text-[10px] leading-relaxed text-muted">{meta}</p> : null}
      </div>
    </div>
  );
}

export function ModulesSection() {
  return (
    <section id="platform" className="scroll-mt-16">
      <div className="mx-auto max-w-[1200px] px-6 py-20 lg:px-10 lg:py-28">
        <Reveal>
          <SectionHead
            index="02"
            label="Platform"
            lines={["Seven modules,", "one case record"]}
            description="Plus the executive command centre. Every figure on every screen is computed from the same rows, so a visit, a reminder and a receipt never disagree."
            meta="Each module opens in the demo"
          />
        </Reveal>

        <Reveal delay={0.05}>
          <ul className="mt-14 grid gap-px border border-ink/12 bg-ink/12 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((module, index) => (
              <li key={module.name} className="bg-stock">
                <Link
                  href={`/login?next=${encodeURIComponent(module.href)}`}
                  className="group relative flex h-full min-h-[178px] flex-col justify-between gap-8 px-5 py-5 transition-colors duration-300 hover:bg-lime-soft/45 sm:px-6 sm:py-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="font-mono text-[10px] tabular-nums text-ink/30 transition-colors group-hover:text-ink/60">
                      0{index + 1}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-ink/20 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
                  </div>
                  <div>
                    <p className="max-w-[24ch] text-[14.5px] font-medium leading-snug">{module.name}</p>
                    <p className="mt-2 max-w-[36ch] text-[12.5px] leading-[1.55] text-ink/55">{module.body}</p>
                    <p className="mt-3.5 font-mono text-[9px] leading-none text-ink/40">{module.meta}</p>
                  </div>
                  <span
                    className="absolute inset-x-0 bottom-0 h-[2px] origin-left scale-x-0 bg-lime-deep transition-transform duration-300 group-hover:scale-x-100"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}

            <li className="bg-lime">
              <Link
                href="/login?next=/dashboard"
                className="group flex h-full min-h-[178px] flex-col justify-between gap-8 px-5 py-5 text-ink transition-colors hover:bg-lime-deep sm:px-6 sm:py-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="font-mono text-[10px] tabular-nums text-ink/50">09</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                </div>
                <div>
                  <p className="max-w-[20ch] text-[15px] font-medium leading-snug">
                    Walk the whole trail in the demo
                  </p>
                  <p className="mt-2 max-w-[32ch] text-[12.5px] leading-[1.55] text-ink/65">
                    Four accounts, one per role. Import, score, assign, verify.
                  </p>
                </div>
              </Link>
            </li>
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

export function ScoringSection() {
  return (
    <section id="scoring" className="scroll-mt-16 border-t border-ink/10 bg-stock-deep/50">
      <div className="mx-auto max-w-[1200px] px-6 py-20 lg:px-10 lg:py-28">
        <Reveal>
          <SectionHead
            index="03"
            label="Scoring"
            lines={["A score you", "can defend"]}
            description="A weighted rule set scores each account. Weights, thresholds and the rule version are stored with the score, so a manager can see why a case went to the field rather than a reminder."
            meta="Deterministic · no trained model claimed"
          />
        </Reveal>

        <div className="mt-14 grid gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
          <Reveal delay={0.04}>
            <ScorePanel />
          </Reveal>

          <Reveal delay={0.08}>
            <div className="lg:pt-2">
              <p className="max-w-[42ch] text-[14.5px] leading-[1.7] text-ink/65">
                Every point is attributable. Inspect each factor&apos;s contribution, override the routing
                with a reason, and compare outcomes against a stored rule version.
              </p>

              <dl className="mt-8 border-t border-ink/12">
                {[
                  ["Weights", "6 factors, fixed per version"],
                  ["Explanation", "Stored with every score"],
                  ["Routing", "Field above 55, digital below"],
                  ["Overrides", "Reason required, audited"],
                ].map(([term, value]) => (
                  <div
                    key={term}
                    className="flex items-baseline justify-between gap-4 border-b border-ink/12 py-3"
                  >
                    <dt className="text-[12px] text-ink/55">{term}</dt>
                    <dd className="text-right font-mono text-[10.5px] text-ink/80">{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-8 flex items-start gap-3 rounded-[10px] border border-ink/12 bg-white px-4 py-3.5">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] bg-lime">
                  <Check className="h-2.5 w-2.5 text-ink" />
                </span>
                <p className="text-[12px] leading-[1.55] text-ink/60">
                  Routing decisions are reversible. An override keeps the original score intact and records
                  who changed it, when, and why.
                </p>
              </div>

              <div className="mt-6 overflow-hidden rounded-[10px] border border-ink/12">
                <div className="flex items-center justify-between border-b border-ink/10 bg-white px-4 py-2.5">
                  <p className="font-mono text-[9px] leading-none text-muted">Same rule set, two accounts</p>
                  <p className="font-mono text-[9px] leading-none text-muted">rules-1.0.0</p>
                </div>
                <div className="divide-y divide-ink/10">
                  {[
                    { id: "RIQ-2026-0115", score: 62, route: "Field recovery", note: "Above 55" },
                    { id: "RIQ-2026-0104", score: 41, route: "Digital reminder", note: "Below 55" },
                  ].map((row) => (
                    <div key={row.id} className="flex items-center gap-4 bg-white px-4 py-3">
                      <span className="font-mono text-[9.5px] text-ink/45">{row.id}</span>
                      <span className="ml-auto font-mono text-[11px] tabular-nums text-ink/80">
                        {row.score}
                      </span>
                      <span
                        className={`w-[104px] shrink-0 rounded-[3px] px-1.5 py-1 text-center text-[9px] font-medium leading-none ${
                          row.score > 55 ? "bg-lime text-ink" : "bg-ink/[0.06] text-ink/60"
                        }`}
                      >
                        {row.route}
                      </span>
                      <span className="w-[54px] shrink-0 text-right font-mono text-[8.5px] text-muted">
                        {row.note}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function SecuritySection() {
  return (
    <section id="security" className="scroll-mt-16">
      <div className="mx-auto max-w-[1200px] px-6 py-20 lg:px-10 lg:py-28">
        <Reveal>
          <SectionHead
            index="04"
            label="Security"
            lines={["Recovery data", "is sensitive"]}
            description="Role-aware access, masked identifiers and an immutable trail are part of the data model, not an edge layer added later."
            meta="Least privilege, enforced at the API"
          />
        </Reveal>

        <div className="mt-14 grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <Reveal delay={0.04}>
            <dl className="border-t border-ink/12">
              {CONTROLS.map((control) => (
                <div key={control.title} className="group border-b border-ink/12 py-5">
                  <dt className="flex items-baseline gap-3 text-[14.5px] font-medium">
                    <span className="mt-1 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[2px] border border-ink/25 transition-colors group-hover:border-ink group-hover:bg-lime">
                      <Check className="h-2.5 w-2.5 text-ink" />
                    </span>
                    {control.title}
                  </dt>
                  <dd className="mt-1.5 max-w-[46ch] pl-[26px] text-[12.5px] leading-relaxed text-ink/60">
                    {control.body}
                  </dd>
                </div>
              ))}
            </dl>
          </Reveal>

          <Reveal delay={0.08}>
            <div className="sheet overflow-hidden rounded-[14px]">
              <div className="flex items-center justify-between gap-4 border-b border-ink/10 px-5 py-3.5">
                <p className="text-[12px] font-medium">Permission matrix</p>
                <p className="font-mono text-[9px] text-muted">Least privilege</p>
              </div>
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-ink/10 bg-ink/[0.02]">
                    <th className="px-5 py-2.5 text-[9px] font-medium tracking-[0.02em] text-muted">
                      Capability
                    </th>
                    {ROLE_HEADERS.map((role) => (
                      <th
                        key={role}
                        className="px-2 py-2.5 text-center text-[9px] font-medium tracking-[0.02em] text-muted"
                      >
                        {role}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {MATRIX.map((row) => (
                    <tr key={row.capability} className="border-b border-ink/10 last:border-0">
                      <td className="px-5 py-3 text-[11.5px] text-ink/70">{row.capability}</td>
                      {row.roles.map((allowed, i) => (
                        <td key={i} className="px-2 py-3 text-center">
                          {allowed ? (
                            <span className="mx-auto flex h-4 w-4 items-center justify-center rounded-[2px] bg-lime">
                              <Check className="h-2.5 w-2.5 text-ink" aria-label="Allowed" />
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-ink/20" aria-label="Not allowed">
                              ·
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="border-t border-ink/10 px-5 py-3 font-mono text-[9px] leading-relaxed text-muted">
                Agents see assigned cases · L2 branch · L1 region · Exec portfolio
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function CtaSection() {
  return (
    <section id="contact" className="scroll-mt-16 bg-lime text-ink">
      <div className="mx-auto max-w-[1200px] px-6 py-14 lg:px-10 lg:py-16">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[10.5px] leading-none text-ink/55">05 / Demo</p>
            <MaskLines
              className="mt-4 max-w-[24ch] text-[clamp(1.7rem,3.1vw,2.4rem)] font-medium leading-[1.06] tracking-[-0.03em]"
              lines={["Work a case end to end"]}
            />
            <p className="mt-3.5 max-w-[54ch] text-[13.5px] leading-[1.65] text-ink/70">
              Import a portfolio, score a case, assign an agent, verify a sandbox payment and read the audit
              trail. Four accounts, one per role.
            </p>
          </div>
          <Link
            href="/login?next=/dashboard"
            className="group inline-flex h-12 shrink-0 items-center gap-2.5 rounded-[10px] bg-ink px-6 text-[13.5px] font-medium text-white transition-colors hover:bg-ink-soft"
          >
            Open the demo
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function DemoNote() {
  return (
    <section className="border-b border-ink/10">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-2.5 px-6 py-7 font-mono text-[10px] leading-relaxed text-muted sm:flex-row sm:items-center sm:justify-between lg:px-10">
        <p className="max-w-[64ch]">
          RecoverIQ is a demonstration product. No real bank partnership, credit bureau connection or live
          payment provider is implied.
        </p>
        <p className="shrink-0">Synthetic portfolio · 145 accounts</p>
      </div>
    </section>
  );
}
