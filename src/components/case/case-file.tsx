import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import type { FullCase } from "@/lib/case-service";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { maskEmail } from "@/lib/masking";
import { formatDate, formatDateTime, formatINR, parseJson } from "@/lib/utils";
import { PrintButton } from "@/components/case/print-button";

const CHANGE_KEYS = [
  "status",
  "channel",
  "currentOutstanding",
  "riskScore",
  "riskCategory",
  "amount",
  "promisedDate",
  "nextActionAt",
] as const;

function show(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string" && value.length > 60) return `${value.slice(0, 57)}…`;
  return String(value);
}

/** A short, human diff for the audit table: only the fields an auditor asks about. */
function changeSummary(prev: Record<string, unknown> | null, next: Record<string, unknown> | null) {
  if (!prev || !next) return null;
  const parts: string[] = [];
  for (const key of CHANGE_KEYS) {
    const before = prev[key];
    const after = next[key];
    if (before === undefined && after === undefined) continue;
    if (JSON.stringify(before) === JSON.stringify(after)) continue;
    parts.push(`${key} ${show(before)} → ${show(after)}`);
  }
  return parts.slice(0, 3).join(" · ") || null;
}

function Section({
  title,
  meta,
  run,
  children,
}: {
  title: string;
  meta?: string;
  run?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="cf-section">
      <div className="cf-h2-row">
        <h2 className="cf-h2">{title}</h2>
        <p className="cf-h2-meta">
          {run ? <span className="cf-print-only">{run} · </span> : null}
          {meta}
        </p>
      </div>
      {children}
    </section>
  );
}

/** First row of a long table's head: repeated by the browser on every page. */
function RunHead({ cols, label }: { cols: number; label: string }) {
  return (
    <tr className="cf-thead-run">
      <th colSpan={cols}>{label}</th>
    </tr>
  );
}

function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="cf-facts">
      {rows.map(([label, value]) => (
        <div key={label} className="cf-fact">
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Empty({ children }: { children: string }) {
  return <p className="cf-empty">{children}</p>;
}

export function CaseFile({ record, user, generatedAt }: { record: FullCase; user: SessionUser; generatedAt: Date }) {
  const preferences = record.borrower.preferences;
  const score = record.riskScores[0];
  const verified = record.payments.filter((payment) => payment.status === "VERIFIED");
  const verifiedTotal = verified.reduce((sum, payment) => sum + payment.amount, 0);
  const recoveryShare = record.loanAccount.disbursedAmount
    ? Math.round((verifiedTotal / record.loanAccount.disbursedAmount) * 100)
    : 0;
  const openPromises = record.promises.filter((promise) => promise.status === "ACTIVE");
  const roleLabel = ROLE_LABELS[user.role as Role] ?? user.role;
  const documentRef = `RF-${record.caseCode}-${generatedAt.toISOString().slice(0, 10).replaceAll("-", "")}`;
  const run = `${record.caseCode} · ${record.borrower.name}`;
  const Run = (props: { title: string; meta?: string; children: React.ReactNode }) => (
    <Section run={run} {...props} />
  );

  return (
    <div className="cf-shell">
      <div className="cf-toolbar cf-noprint">
        <Link href={`/portfolio/${record.id}`} className="cf-back">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to case
        </Link>
        <p className="cf-toolbar-note">
          A4 portrait · running header, numbered sections, unbroken tables
        </p>
        <PrintButton />
      </div>

      <article className="cf-page">
        <div className="cf-doc">
          <header className="cf-masthead">
            <div>
              <p className="cf-wordmark">
                Recover<span>IQ</span>
              </p>
              <p className="cf-kicker">Case file · point-in-time extract</p>
            </div>
            <div className="cf-masthead-right">
              <p className="cf-casecode">{record.caseCode}</p>
              <p className="cf-badge">{record.status.replaceAll("_", " ")}</p>
              <p className="cf-badge">{record.riskCategory.toLowerCase()} risk · {Math.round(record.riskScore)}</p>
            </div>
          </header>

          <div className="cf-titleblock">
            <div>
              <p className="cf-kicker">Subject</p>
              <h1 className="cf-h1">{record.borrower.name}</h1>
              <p className="cf-sub">
                {record.loanAccount.accountNumberMasked} · {record.loanAccount.product} · {record.branch.name}
              </p>
            </div>
            <div>
              <p className="cf-kicker">Current exposure</p>
              <p className="cf-h1 cf-num">{formatINR(record.currentOutstanding)}</p>
              <p className="cf-sub">
                {record.loanAccount.dpd} DPD · {record.loanAccount.missedEmis} missed EMI
                {record.loanAccount.missedEmis === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <p className="cf-statement">
            Generated directly from the live case record on {formatDateTime(generatedAt)} by {user.name}, {roleLabel}.
            Every row in this file is traceable to an append-only audit event; nothing here is entered by hand. Events
            recorded after the generation time are not included.
          </p>

          <Run title="1 · Summary">
            <Facts
              rows={[
                ["Case opened", formatDate(record.openedAt)],
                ["Last activity", formatDateTime(record.lastActivityAt)],
                ["Next action", record.nextActionAt ? formatDateTime(record.nextActionAt) : "None scheduled"],
                ["Owner", record.assignedAgent ? `${record.assignedAgent.name} · ${record.assignedAgent.employeeCode}` : "Unassigned"],
                ["Routing", `${record.channel === "FIELD" ? "Field recovery" : record.channel === "DIGITAL" ? "Digital self-cure" : "Not routed"}${record.channelOverridden ? " · overridden by manager" : ""}`],
                ["Branch / region", `${record.branch.name} · ${record.branch.region}`],
                ["Portfolio", record.portfolio.name],
                ["Recovered to date", `${formatINR(verifiedTotal)} · ${recoveryShare}% of disbursed`],
                ["Open promises", `${openPromises.length} of ${record.promises.length} recorded`],
                ["Contact attempts", `${record.calls.length} calls · ${record.visits.length} visits · ${record.messages.length} messages`],
                ["Record version", `v${record.version}`],
              ]}
            />
          </Run>

          <Run title="2 · Borrower and communication mandate">
            <Facts
              rows={[
                ["Masked mobile", record.borrower.phoneMasked],
                ["Email", record.borrower.email ? maskEmail(record.borrower.email) : "Not on record"],
                ["City / state", `${record.borrower.city}, ${record.borrower.state} — ${record.borrower.pincode}`],
                ["Language", record.borrower.language],
                ["Consent to contact", preferences ? (preferences.consent ? "Given" : "Withheld") : "Not recorded"],
                ["Opt-out", preferences ? (preferences.optOut ? "Opted out — no outreach permitted" : "No opt-out") : "Not recorded"],
                [
                  "Contact window",
                  preferences
                    ? `Quiet hours ${String(preferences.quietStart).padStart(2, "0")}:00–${String(preferences.quietEnd).padStart(2, "0")}:00 · max ${preferences.maxPerWeek}/week · ${preferences.preferredChannel}`
                    : "Defaults apply",
                ],
              ]}
            />
          </Run>

          <Run title="3 · Loan and exposure">
            <Facts
              rows={[
                ["Masked account", record.loanAccount.accountNumberMasked],
                ["Product", record.loanAccount.product],
                ["Disbursed", formatINR(record.loanAccount.disbursedAmount)],
                ["EMI", formatINR(record.loanAccount.emiAmount)],
                ["Outstanding", formatINR(record.currentOutstanding)],
                ["Overdue", formatINR(record.overdueAmount)],
                ["Days past due", `${record.loanAccount.dpd}`],
                ["Missed EMIs", `${record.loanAccount.missedEmis}`],
                ["Last payment", record.loanAccount.lastPaymentAt ? formatDate(record.loanAccount.lastPaymentAt) : "None recorded"],
                ["Account opened", formatDate(record.loanAccount.openedAt)],
                [
                  "Behaviour indices",
                  `repayment ${record.loanAccount.repaymentScore}/100 · contactability ${record.loanAccount.contactability}/100 · history ${record.loanAccount.recoveryHistory}/100`,
                ],
              ]}
            />
          </Run>

          <Run title="4 · Risk assessment" meta={score ? `rules ${score.ruleVersion}` : "no score stored"}>
            {score ? (
              <>
                <Facts
                  rows={[
                    ["Score", `${Math.round(score.score)}/100 · ${score.category.toLowerCase()}`],
                    ["Rule version", score.ruleVersion],
                    ["Scored at", formatDateTime(score.createdAt)],
                  ]}
                />
                <p className="cf-explain">{score.explanation}</p>
                <table className="cf-table">
                  <thead>
                    <tr>
                      <th>Factor</th>
                      <th>Observed</th>
                      <th className="cf-right">Weight</th>
                      <th className="cf-right">Contribution</th>
                      <th>Direction</th>
                    </tr>
                  </thead>
                  <tbody>
                    {score.factors.map((factor) => (
                      <tr key={factor.id}>
                        <td>{factor.label}</td>
                        <td>{factor.rawValue}</td>
                        <td className="cf-right cf-num">{factor.weight.toFixed(2)}</td>
                        <td className="cf-right cf-num">{factor.contribution.toFixed(1)}</td>
                        <td>{factor.direction.toLowerCase()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="cf-note">
                  Contributions sum to the stored score. Weights and thresholds are fixed per rule version, so a score
                  can be reproduced from the observations above.
                </p>
              </>
            ) : (
              <Empty>No stored risk score for this case.</Empty>
            )}
          </Run>

          <Run title="5 · Payments and receipts" meta={`${record.payments.length} transaction(s) · ${formatINR(verifiedTotal)} verified`}>
            {record.payments.length === 0 ? (
              <Empty>No payment transactions recorded.</Empty>
            ) : (
              <table className="cf-table cf-long">
                <thead>
                  <RunHead cols={7} label={`${run} · payments · ${documentRef}`} />
                  <tr>
                    <th>Reference</th>
                    <th className="cf-right">Amount</th>
                    <th>Channel</th>
                    <th>Status</th>
                    <th>Gateway reference</th>
                    <th>Created</th>
                    <th>Verified</th>
                  </tr>
                </thead>
                <tbody>
                  {record.payments.map((payment) => (
                    <tr key={payment.id}>
                      <td className="cf-num">{payment.txnRef}</td>
                      <td className="cf-right cf-num">{formatINR(payment.amount)}</td>
                      <td>{payment.channel}</td>
                      <td>
                        {payment.status.toLowerCase()}
                        {payment.failureReason ? ` · ${payment.failureReason}` : ""}
                      </td>
                      <td className="cf-num">{payment.gatewayRef ?? "—"}</td>
                      <td>{formatDateTime(payment.createdAt)}</td>
                      <td>{payment.verifiedAt ? formatDateTime(payment.verifiedAt) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="cf-note">
              A case is marked paid only after a signed gateway confirmation is matched to the transaction. Sandbox
              gateway: no real money moves.
            </p>
          </Run>

          <Run title="6 · Promises to pay" meta={`${record.promises.length} recorded`}>
            {record.promises.length === 0 ? (
              <Empty>No promises to pay recorded.</Empty>
            ) : (
              <table className="cf-table">
                <thead>
                  <tr>
                    <th>Recorded</th>
                    <th className="cf-right">Amount</th>
                    <th>Promised for</th>
                    <th>Status</th>
                    <th>Recorded by</th>
                    <th>Borrower statement</th>
                  </tr>
                </thead>
                <tbody>
                  {record.promises.map((promise) => (
                    <tr key={promise.id}>
                      <td>{formatDate(promise.recordedAt)}</td>
                      <td className="cf-right cf-num">{formatINR(promise.amount)}</td>
                      <td>{formatDate(promise.promisedDate)}</td>
                      <td>
                        {promise.status.toLowerCase()}
                        {promise.fulfilledAt ? ` ${formatDate(promise.fulfilledAt)}` : ""}
                        {promise.brokenAt ? ` ${formatDate(promise.brokenAt)}` : ""}
                      </td>
                      <td>{promise.recordedBy.name}</td>
                      <td className="cf-quote">“{promise.originalStatement}”</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Run>

          <Run title="7 · Field visits" meta={`${record.visits.length} recorded`}>
            {record.visits.length === 0 ? (
              <Empty>No field visits recorded.</Empty>
            ) : (
              <table className="cf-table">
                <thead>
                  <tr>
                    <th>Check-in</th>
                    <th>Check-out</th>
                    <th>Agent</th>
                    <th>Result</th>
                    <th>Coordinates</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {record.visits.map((visit) => (
                    <tr key={visit.id}>
                      <td>{formatDateTime(visit.checkInAt)}</td>
                      <td>{visit.checkOutAt ? formatDateTime(visit.checkOutAt) : "—"}</td>
                      <td>{visit.agent.name}</td>
                      <td>{visit.result.replaceAll("_", " ").toLowerCase()}</td>
                      <td className="cf-num">
                        {visit.lat.toFixed(4)}, {visit.lng.toFixed(4)}
                        {visit.accuracy ? ` ±${Math.round(visit.accuracy)}m` : ""}
                      </td>
                      <td>{visit.notes ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Run>

          <Run title="8 · Digital contact log" meta={`${record.messages.length} message(s)`}>
            {record.messages.length === 0 ? (
              <Empty>No digital messages sent.</Empty>
            ) : (
              <table className="cf-table">
                <thead>
                  <tr>
                    <th>Channel</th>
                    <th>Status</th>
                    <th>Sent</th>
                    <th>Delivered</th>
                    <th>Clicked</th>
                  </tr>
                </thead>
                <tbody>
                  {record.messages.map((message) => (
                    <tr key={message.id}>
                      <td>{message.channel}</td>
                      <td>{message.status.toLowerCase()}</td>
                      <td>{message.sentAt ? formatDateTime(message.sentAt) : "—"}</td>
                      <td>{message.deliveredAt ? formatDateTime(message.deliveredAt) : "—"}</td>
                      <td>{message.clickedAt ? formatDateTime(message.clickedAt) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Run>

          <Run title="9 · Borrower notes" meta="verbatim, never paraphrased">
            {record.notes.length === 0 ? (
              <Empty>No borrower notes recorded.</Empty>
            ) : (
              <table className="cf-table">
                <thead>
                  <tr>
                    <th>Captured</th>
                    <th>Source</th>
                    <th>Language</th>
                    <th>Author</th>
                    <th>Statement</th>
                    <th>Classified</th>
                  </tr>
                </thead>
                <tbody>
                  {record.notes.map((note) => (
                    <tr key={note.id}>
                      <td>{formatDateTime(note.createdAt)}</td>
                      <td>{note.source.replaceAll("_", " ").toLowerCase()}</td>
                      <td>{note.language}</td>
                      <td>{note.author.name}</td>
                      <td className="cf-quote">“{note.text}”</td>
                      <td>
                        {note.sentiment ? note.sentiment.toLowerCase() : "—"}
                        {note.confidence ? ` · ${Math.round(note.confidence * 100)}%` : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Run>

          <Run title="10 · Disputes and escalations" meta={`${record.disputes.length} dispute(s) · ${record.escalations.length} escalation(s)`}>
            {record.disputes.length === 0 && record.escalations.length === 0 ? (
              <Empty>No disputes or escalations recorded.</Empty>
            ) : (
              <table className="cf-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Raised</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Raised by</th>
                    <th>Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {record.disputes.map((dispute) => (
                    <tr key={dispute.id}>
                      <td>Dispute</td>
                      <td>{formatDate(dispute.raisedAt)}</td>
                      <td>{dispute.category.replaceAll("_", " ").toLowerCase()}</td>
                      <td>
                        {dispute.status.toLowerCase()}
                        {dispute.resolvedAt ? ` ${formatDate(dispute.resolvedAt)}` : ""}
                      </td>
                      <td>{dispute.raisedBy.name}</td>
                      <td>
                        {dispute.description}
                        {dispute.resolution ? ` — resolution: ${dispute.resolution}` : ""}
                      </td>
                    </tr>
                  ))}
                  {record.escalations.map((escalation) => (
                    <tr key={escalation.id}>
                      <td>Escalation</td>
                      <td>{formatDate(escalation.createdAt)}</td>
                      <td>{escalation.type.replaceAll("_", " ").toLowerCase()}</td>
                      <td>
                        {escalation.status.toLowerCase()}
                        {escalation.resolvedAt ? ` ${formatDate(escalation.resolvedAt)}` : ""}
                      </td>
                      <td>{escalation.createdBy.name}</td>
                      <td>{escalation.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Run>

          <Run title="11 · Assignment and status history">
            <table className="cf-table">
              <thead>
                <tr>
                  <th>Assigned</th>
                  <th>Agent</th>
                  <th>By</th>
                  <th>Reason</th>
                  <th>Released</th>
                </tr>
              </thead>
              <tbody>
                {record.assignments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="cf-muted">
                      No assignment history.
                    </td>
                  </tr>
                ) : (
                  record.assignments.map((assignment) => (
                    <tr key={assignment.id}>
                      <td>{formatDateTime(assignment.assignedAt)}</td>
                      <td>{assignment.agent.name}</td>
                      <td>{assignment.assignedBy.name}</td>
                      <td>{assignment.reason ?? "—"}</td>
                      <td>{assignment.unassignedAt ? formatDateTime(assignment.unassignedAt) : "Current"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <table className="cf-table cf-table-spaced">
              <thead>
                <tr>
                  <th>Status change</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Actor</th>
                  <th>When</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {record.statusHistory.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="cf-muted">
                      No status changes recorded.
                    </td>
                  </tr>
                ) : (
                  record.statusHistory.map((change, index) => (
                    <tr key={change.id}>
                      <td className="cf-num">{record.statusHistory.length - index}</td>
                      <td>{(change.fromStatus ?? "—").replaceAll("_", " ").toLowerCase()}</td>
                      <td>{(change.toStatus ?? "—").replaceAll("_", " ").toLowerCase()}</td>
                      <td>{change.actor?.name ?? "System"}</td>
                      <td>{formatDateTime(change.createdAt)}</td>
                      <td>{change.note ?? "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Run>

          <Run title="12 · Audit trail" meta={`${record.auditEvents.length} most recent event(s) · append-only`}>
              <table className="cf-table cf-audit cf-long">
                <thead>
                  <RunHead cols={7} label={`${run} · audit trail · ${documentRef}`} />
                  <tr>
                    <th>When</th>
                    <th>Actor</th>
                    <th>Role</th>
                    <th>Action</th>
                    <th>Source</th>
                    <th>Change</th>
                    <th>Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {record.auditEvents.map((event) => {
                    const summary = changeSummary(
                      parseJson<Record<string, unknown> | null>(event.prevValue, null),
                      parseJson<Record<string, unknown> | null>(event.newValue, null)
                    );
                    return (
                      <tr key={event.id}>
                        <td>{formatDateTime(event.createdAt)}</td>
                        <td>{event.actor?.name ?? "System"}</td>
                        <td>{event.actorRole.toLowerCase()}</td>
                        <td>{event.action.replaceAll("_", " ").toLowerCase()}</td>
                        <td>{event.source.toLowerCase()}</td>
                        <td>{summary ?? "—"}</td>
                        <td className="cf-num">{event.correlationId.slice(0, 8)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="cf-note">
                Events are written by database triggers and rejected on update or delete, so the sequence above cannot
                be rewritten. Full before/after payloads are retained in the audit module; this file prints the
                fields that matter to a reviewer.
              </p>
          </Run>

          <Run title="13 · Statement of record">
            <ul className="cf-controls">
              <li>Identifiers are masked at the API boundary; full values are never exported.</li>
              <li>Access is role-scoped: this extract is limited to what {roleLabel.toLowerCase()} may see.</li>
              <li>Payments are shown as verified only where a signed gateway confirmation was matched.</li>
              <li>Score factors, weights and the rule version are stored with the score, so it can be reproduced.</li>
            </ul>
            <p className="cf-statement cf-statement-tight">
              RecoverIQ is a demonstration product built on synthetic portfolio data. No real borrower, bank or payment
              provider records are represented. This document is an extract, not a legal notice.
            </p>

            <div className="cf-signoff cf-keep">
              <div>
                <p className="cf-kicker">Prepared by</p>
                <p className="cf-signoff-name">{user.name}</p>
                <p className="cf-sub">{roleLabel} · {formatDateTime(generatedAt)}</p>
                <p className="cf-signline">Signature</p>
              </div>
              <div>
                <p className="cf-kicker">Reviewed by</p>
                <p className="cf-signoff-name">&nbsp;</p>
                <p className="cf-sub">Name, role and date</p>
                <p className="cf-signline">Signature</p>
              </div>
            </div>
          </Run>

          <footer className="cf-doc-foot">
            <span>{documentRef}</span>
            <span>
              {record.caseCode} · {record.borrower.name} · generated {formatDateTime(generatedAt)}
            </span>
            <span>Page copies retain this reference</span>
          </footer>
        </div>
      </article>
    </div>
  );
}
