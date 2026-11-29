"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRightLeft,
  Ban,
  CalendarClock,
  Check,
  Copy,
  Download,
  FileWarning,
  Link2,
  MessageSquarePlus,
  MoreHorizontal,
  Printer,
  ReceiptText,
  RefreshCw,
  ShieldAlert,
  UserRoundCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface AgentOption {
  id: string;
  name: string;
  workload: number;
  capacity: number;
  status: string;
  branchName: string;
}

type ModalType =
  | "assign"
  | "note"
  | "payment"
  | "ptp"
  | "dispute"
  | "escalate"
  | "followup"
  | "status"
  | "channel"
  | null;

export function CaseActions({
  caseId,
  caseCode,
  status,
  channel,
  outstanding,
  borrowerName,
  agents,
  closed,
  can,
}: {
  caseId: string;
  caseCode: string;
  status: string;
  channel: string;
  outstanding: number;
  borrowerName: string;
  agents: AgentOption[];
  closed: boolean;
  can: {
    assign: boolean;
    override: boolean;
    recalculate: boolean;
    export: boolean;
    close: boolean;
  };
}) {
  const router = useRouter();
  const toast = useToast();
  const [modal, setModal] = useState<ModalType>(null);
  const [menu, setMenu] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentLink, setPaymentLink] = useState<string | null>(null);

  const [agentId, setAgentId] = useState(agents[0]?.id ?? "");
  const [assignReason, setAssignReason] = useState("Territory alignment and workload balance");
  const [noteText, setNoteText] = useState("");
  const [noteLanguage, setNoteLanguage] = useState("hi-IN");
  const [noteSource, setNoteSource] = useState("VISIT");
  const [payAmount, setPayAmount] = useState(String(Math.round(outstanding)));
  const [payChannel, setPayChannel] = useState("LINK");
  const [ptpAmount, setPtpAmount] = useState(String(Math.round(outstanding * 0.3)));
  const [ptpDate, setPtpDate] = useState(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  const [ptpStatement, setPtpStatement] = useState("");
  const [disputeCategory, setDisputeCategory] = useState("CHARGES");
  const [disputeDescription, setDisputeDescription] = useState("");
  const [escalationReason, setEscalationReason] = useState("");
  const [followUpDate, setFollowUpDate] = useState(new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10));
  const [followUpNote, setFollowUpNote] = useState("");
  const [nextStatus, setNextStatus] = useState("IN_PROGRESS");
  const [statusNote, setStatusNote] = useState("");
  const [overrideChannel, setOverrideChannel] = useState(channel === "FIELD" ? "DIGITAL" : "FIELD");
  const [overrideReason, setOverrideReason] = useState("");

  function open(type: ModalType) {
    setError(null);
    setPaymentLink(null);
    setModal(type);
    setMenu(false);
  }

  async function submit(path: string, body: unknown, successMessage: string) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Action failed.");
        return null;
      }
      toast.success(successMessage);
      router.refresh();
      return payload.data;
    } catch {
      setError("Network error. Please try again.");
      return null;
    } finally {
      setLoading(false);
    }
  }

  async function handleAssign() {
    if (!agentId) return setError("Select an agent.");
    const result = await submit(`/api/cases/${caseId}/assign`, { agentId, reason: assignReason }, "Case assigned");
    if (result) setModal(null);
  }

  async function handleNote() {
    if (noteText.trim().length < 2) return setError("Enter the borrower's statement.");
    const result = await submit(
      `/api/cases/${caseId}/notes`,
      { text: noteText, language: noteLanguage, source: noteSource },
      "Borrower note captured"
    );
    if (result) {
      toast.info("Sentiment recorded", `${result.classification.label} · ${Math.round(result.classification.confidence * 100)}% confidence · rule-based demo`);
      setNoteText("");
      setModal(null);
    }
  }

  async function handlePayment() {
    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) return setError("Enter a valid amount.");
    const result = await submit(
      `/api/cases/${caseId}/payment-link`,
      { amount, channel: payChannel },
      "Secure payment link created"
    );
    if (result) {
      const absolute = `${window.location.origin}${result.url}`;
      setPaymentLink(absolute);
    }
  }

  async function handlePtp() {
    const amount = Number(ptpAmount);
    if (!Number.isFinite(amount) || amount <= 0) return setError("Enter a valid amount.");
    if (!ptpStatement.trim()) return setError("Record the borrower's statement.");
    const result = await submit(
      `/api/cases/${caseId}/ptp`,
      { amount, promisedDate: ptpDate, statement: ptpStatement },
      "Promise to pay recorded"
    );
    if (result) setModal(null);
  }

  async function handleDispute() {
    if (disputeDescription.trim().length < 5) return setError("Describe the dispute.");
    const result = await submit(
      `/api/cases/${caseId}/dispute`,
      { category: disputeCategory, description: disputeDescription },
      "Dispute raised"
    );
    if (result) setModal(null);
  }

  async function handleEscalate() {
    if (escalationReason.trim().length < 3) return setError("Add an escalation reason.");
    const result = await submit(`/api/cases/${caseId}/escalate`, { reason: escalationReason }, "Case escalated");
    if (result) setModal(null);
  }

  async function handleFollowUp() {
    if (followUpNote.trim().length < 2) return setError("Add a follow-up note.");
    const result = await submit(
      `/api/cases/${caseId}/follow-up`,
      { dueAt: new Date(`${followUpDate}T10:00:00`).toISOString(), note: followUpNote },
      "Follow-up scheduled"
    );
    if (result) setModal(null);
  }

  async function handleStatus() {
    const result = await submit(
      `/api/cases/${caseId}/status`,
      { status: nextStatus, note: statusNote || undefined },
      "Status updated"
    );
    if (result) setModal(null);
  }

  async function handleOverride() {
    if (overrideReason.trim().length < 5) return setError("Provide a reason for the override.");
    const result = await submit(
      `/api/cases/${caseId}/channel`,
      { channel: overrideChannel, reason: overrideReason },
      "Channel recommendation overridden"
    );
    if (result) setModal(null);
  }

  async function handleRecalculate() {
    setMenu(false);
    setLoading(true);
    try {
      const response = await fetch(`/api/cases/${caseId}/recalculate`, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        toast.error("Could not recalculate", payload.error ?? "Try again.");
        return;
      }
      toast.success("Risk recalculated", `Score ${payload.data.score}/100 · ${payload.data.category.toLowerCase()}`);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {can.assign && !closed ? (
          <Button variant="primary" size="sm" onClick={() => open("assign")}>
            <UserRoundCheck className="h-3.5 w-3.5" /> {agents.length ? "Assign" : "Assign"}
          </Button>
        ) : null}
        <Button variant="outline" size="sm" onClick={() => open("note")}>
          <MessageSquarePlus className="h-3.5 w-3.5" /> Add note
        </Button>
        <Button variant="outline" size="sm" onClick={() => open("payment")} disabled={closed}>
          <Link2 className="h-3.5 w-3.5" /> Payment link
        </Button>
        <div className="relative">
          <Button variant="outline" size="sm" onClick={() => setMenu((v) => !v)} aria-expanded={menu}>
            <MoreHorizontal className="h-4 w-4" /> More
          </Button>
          {menu ? (
            <>
              <button className="fixed inset-0 z-30 cursor-default" onClick={() => setMenu(false)} aria-label="Close menu" />
              <div className="absolute right-0 top-10 z-40 w-[230px] rounded-2xl border border-ink/15 bg-white p-1.5 shadow-xl">
                {[
                  ...(!closed ? [
                    { label: "Record promise to pay", icon: ReceiptText, action: () => open("ptp") },
                    { label: "Raise dispute", icon: FileWarning, action: () => open("dispute") },
                    { label: "Escalate to manager", icon: ShieldAlert, action: () => open("escalate") },
                    { label: "Schedule follow-up", icon: CalendarClock, action: () => open("followup") },
                  ] : []),
                  ...(!closed ? [{ label: "Change status", icon: ArrowRightLeft, action: () => open("status") }] : []),
                  {
                    label: "Print case file",
                    icon: Printer,
                    action: () => {
                      setMenu(false);
                      router.push(`/portfolio/${caseId}/file`);
                    },
                  },
                  ...(can.recalculate ? [{ label: "Recalculate risk", icon: RefreshCw, action: handleRecalculate }] : []),
                  ...(can.override ? [{ label: "Override channel", icon: Ban, action: () => open("channel") }] : []),
                  ...(can.export
                    ? [
                        {
                          label: "Export this case",
                          icon: Download,
                          action: () => {
                            setMenu(false);
                            window.location.href = `/api/export/cases?q=${encodeURIComponent(caseCode)}`;
                          },
                        },
                      ]
                    : []),
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      onClick={item.action}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[11.5px] hover:bg-mist"
                    >
                      <Icon className="h-3.5 w-3.5 text-muted" /> {item.label}
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}
        </div>
      </div>

      <Modal open={modal === "assign"} onClose={() => setModal(null)} title="Assign case" description={`${caseCode} · ${borrowerName}`} footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
          <Button size="sm" onClick={handleAssign} loading={loading}>Confirm assignment</Button>
        </>
      }>
        <div className="space-y-3">
          {error ? <ErrorBox message={error} /> : null}
          <Field label="Agent" required hint="Ranked by territory coverage, workload headroom and rating.">
            <Select value={agentId} onChange={(e) => setAgentId(e.target.value)}>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name} · {agent.branchName} · {agent.workload}/{agent.capacity} cases
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Reason" required>
            <Input value={assignReason} onChange={(e) => setAssignReason(e.target.value)} />
          </Field>
        </div>
      </Modal>

      <Modal open={modal === "note"} onClose={() => setModal(null)} title="Capture borrower statement" description="The original words are preserved verbatim. Sentiment is rule-based and never rewrites the statement." footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
          <Button size="sm" onClick={handleNote} loading={loading}>Save note</Button>
        </>
      }>
        <div className="space-y-3">
          {error ? <ErrorBox message={error} /> : null}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Language">
              <Select value={noteLanguage} onChange={(e) => setNoteLanguage(e.target.value)}>
                <option value="hi-IN">Hindi</option>
                <option value="mr-IN">Marathi</option>
                <option value="en-IN">English</option>
                <option value="ta-IN">Tamil</option>
                <option value="te-IN">Telugu</option>
                <option value="bn-IN">Bengali</option>
              </Select>
            </Field>
            <Field label="Source">
              <Select value={noteSource} onChange={(e) => setNoteSource(e.target.value)}>
                <option value="VISIT">Field visit</option>
                <option value="CALL">Call</option>
                <option value="DIGITAL">Digital interaction</option>
                <option value="BORROWER_FEEDBACK">Borrower feedback</option>
              </Select>
            </Field>
          </div>
          <Field label="Borrower's statement" required hint="Type the borrower's words. Do not paraphrase.">
            <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="e.g. पैसा नहीं है, नौकरी चली गई है। कुछ दिन का समय चाहिए।" rows={4} />
          </Field>
        </div>
      </Modal>

      <Modal open={modal === "payment"} onClose={() => setModal(null)} title="Create secure payment link" description={`Sandbox gateway · ${borrowerName}`} footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Close</Button>
          <Button size="sm" onClick={handlePayment} loading={loading}>Generate link</Button>
        </>
      }>
        <div className="space-y-3">
          {error ? <ErrorBox message={error} /> : null}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount (₹)" required>
              <Input type="number" min={1} max={outstanding} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            </Field>
            <Field label="Channel">
              <Select value={payChannel} onChange={(e) => setPayChannel(e.target.value)}>
                <option value="LINK">Direct link</option>
                <option value="SMS">SMS</option>
                <option value="WHATSAPP">WhatsApp</option>
                <option value="EMAIL">Email</option>
                <option value="FIELD">On-spot field</option>
              </Select>
            </Field>
          </div>
          <p className="rounded-xl bg-mist px-3 py-2 text-[10.5px] leading-relaxed text-muted">
            The case is not marked paid until a signed gateway confirmation is verified. Sandbox only. No real money moves.
          </p>
          {paymentLink ? (
            <div className="rounded-2xl border border-lime-deep/40 bg-lime/25 p-3">
              <p className="text-[10.5px] font-semibold">Payment link ready</p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <input readOnly value={paymentLink} className="h-8 min-w-0 flex-1 rounded-lg border border-ink/15 bg-white px-2 text-[10px] text-muted" />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(paymentLink);
                    toast.success("Link copied");
                  }}
                >
                  <Copy className="h-3 w-3" /> Copy
                </Button>
                <Button size="sm" onClick={() => window.open(paymentLink, "_blank")}>
                  Open <ArrowRightLeft className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </Modal>

      <Modal open={modal === "ptp"} onClose={() => setModal(null)} title="Record promise to pay" description={borrowerName} footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
          <Button size="sm" onClick={handlePtp} loading={loading}>Record PTP</Button>
        </>
      }>
        <div className="space-y-3">
          {error ? <ErrorBox message={error} /> : null}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Promised amount (₹)" required>
              <Input type="number" min={1} max={outstanding} value={ptpAmount} onChange={(e) => setPtpAmount(e.target.value)} />
            </Field>
            <Field label="Promised date" required>
              <Input type="date" min={new Date().toISOString().slice(0, 10)} value={ptpDate} onChange={(e) => setPtpDate(e.target.value)} />
            </Field>
          </div>
          <Field label="Borrower's statement" required>
            <Textarea value={ptpStatement} onChange={(e) => setPtpStatement(e.target.value)} placeholder="Exact words from the borrower about the commitment." rows={3} />
          </Field>
          <p className="rounded-xl bg-mist px-3 py-2 text-[10.5px] text-muted">
            A reminder task is scheduled before the promised date. An expired promise is flagged automatically as broken.
          </p>
        </div>
      </Modal>

      <Modal open={modal === "dispute"} onClose={() => setModal(null)} title="Raise a dispute" description="The case status will move to Disputed." footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
          <Button size="sm" onClick={handleDispute} loading={loading}>Raise dispute</Button>
        </>
      }>
        <div className="space-y-3">
          {error ? <ErrorBox message={error} /> : null}
          <Field label="Category" required>
            <Select value={disputeCategory} onChange={(e) => setDisputeCategory(e.target.value)}>
              <option value="CHARGES">Charges</option>
              <option value="PAYMENT_NOT_CREDITED">Payment not credited</option>
              <option value="ACCOUNT_DETAILS">Account details</option>
              <option value="SETTLEMENT_AMOUNT">Settlement amount</option>
              <option value="OTHER">Other</option>
            </Select>
          </Field>
          <Field label="Description" required>
            <Textarea value={disputeDescription} onChange={(e) => setDisputeDescription(e.target.value)} rows={3} />
          </Field>
        </div>
      </Modal>

      <Modal open={modal === "escalate"} onClose={() => setModal(null)} title="Escalate to manager" footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
          <Button size="sm" onClick={handleEscalate} loading={loading}>Escalate</Button>
        </>
      }>
        <div className="space-y-3">
          {error ? <ErrorBox message={error} /> : null}
          <Field label="Reason" required>
            <Textarea value={escalationReason} onChange={(e) => setEscalationReason(e.target.value)} rows={3} placeholder="Why does this need manager attention?" />
          </Field>
        </div>
      </Modal>

      <Modal open={modal === "followup"} onClose={() => setModal(null)} title="Schedule follow-up" footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
          <Button size="sm" onClick={handleFollowUp} loading={loading}>Schedule</Button>
        </>
      }>
        <div className="space-y-3">
          {error ? <ErrorBox message={error} /> : null}
          <Field label="Due date" required>
            <Input type="date" min={new Date().toISOString().slice(0, 10)} value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} />
          </Field>
          <Field label="Follow-up note" required>
            <Textarea value={followUpNote} onChange={(e) => setFollowUpNote(e.target.value)} rows={3} />
          </Field>
        </div>
      </Modal>

      <Modal open={modal === "status"} onClose={() => setModal(null)} title="Change case status" footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
          <Button size="sm" onClick={handleStatus} loading={loading}>Update status</Button>
        </>
      }>
        <div className="space-y-3">
          {error ? <ErrorBox message={error} /> : null}
          <Field label="New status" required hint="Paid can only be set by a verified payment.">
            <Select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
              <option value="IN_PROGRESS">In progress</option>
              <option value="PTP_ACTIVE">PTP active</option>
              <option value="DISPUTED">Disputed</option>
              <option value="ESCALATED">Escalated</option>
              {can.close ? <option value="CLOSED">Closed</option> : null}
            </Select>
          </Field>
          <Field label="Note">
            <Input value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="Optional context for the audit trail" />
          </Field>
        </div>
      </Modal>

      <Modal open={modal === "channel"} onClose={() => setModal(null)} title="Override channel routing" description="The override is stored with your identity and reason." footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
          <Button size="sm" onClick={handleOverride} loading={loading}>Apply override</Button>
        </>
      }>
        <div className="space-y-3">
          {error ? <ErrorBox message={error} /> : null}
          <Field label="Channel" required>
            <Select value={overrideChannel} onChange={(e) => setOverrideChannel(e.target.value)}>
              <option value="FIELD">Field recovery</option>
              <option value="DIGITAL">Digital self-cure</option>
            </Select>
          </Field>
          <Field label="Reason" required>
            <Textarea value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} rows={3} />
          </Field>
        </div>
      </Modal>
    </>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11.5px] text-coral" role="alert">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {message}
    </div>
  );
}
