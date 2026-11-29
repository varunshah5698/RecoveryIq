import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  FileText,
  ReceiptText,
  Sparkles,
} from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { RepayButton, RequestFundsButton } from "@/components/borrower/borrower-actions";
import {
  ApplicationTimeline,
  EmptyPanel,
  PageHeader,
  Progress,
  StatusBadge,
} from "@/components/borrower/borrower-ui";
import type { BorrowerApplication, BorrowerPortalData } from "@/lib/borrower-types";
import { formatDate, formatINR } from "@/lib/utils";

export function BorrowerRequests({
  data,
  razorpayKeyId,
}: {
  data: BorrowerPortalData;
  razorpayKeyId: string | null;
}) {
  const openApplication = data.openApplication;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-14 pt-5 lg:px-6">
      <PageHeader
        eyebrow="Requests"
        title="Your loan requests"
        description="Follow every application from submission to decision, and start a new one when you are ready."
        action={
          openApplication ? undefined : <RequestFundsButton label="New request" size="md" />
        }
      />

      {openApplication ? (
        <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber/35 bg-[#FCF5E2] px-4 py-3 text-[11px] leading-relaxed text-[#7A5C0E]">
          <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            <span className="font-semibold">{openApplication.reference} is still open.</span> You can request
            again after the credit team records a decision.
          </p>
        </div>
      ) : null}

      {data.applications.length === 0 ? (
        <div className="mt-3">
          <EmptyPanel
            icon={<Sparkles className="h-5 w-5" />}
            title="No requests yet"
            body="Tell us how much you need and what it is for. The credit team reviews it, sets your EMI and you repay online."
            action={<RequestFundsButton label="Request funds" />}
          />
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {data.applications.map((application) => (
            <RequestCard
              key={application.id}
              application={application}
              openApplication={openApplication}
              razorpayKeyId={razorpayKeyId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function RequestCard({
  application,
  openApplication,
  razorpayKeyId,
}: {
  application: BorrowerApplication;
  openApplication: BorrowerApplication | null;
  razorpayKeyId: string | null;
}) {
  const pending = ["SUBMITTED", "UNDER_REVIEW"].includes(application.status);
  const approved = application.status === "APPROVED";
  const repaid = application.status === "REPAID";

  return (
    <article className="overflow-hidden rounded-[24px] border border-ink/12 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-soft px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
              {application.reference}
            </p>
            <StatusBadge status={application.status} />
          </div>
          <h2 className="mt-1 text-[14px] font-semibold leading-snug">{application.purpose}</h2>
          <p className="mt-0.5 text-[9.5px] text-muted">
            Requested {formatDate(application.createdAt)}
            {application.decidedAt ? ` · decided ${formatDate(application.decidedAt)}` : ""}
          </p>
        </div>

        <div className="shrink-0 text-right">
          <p className="text-[8.5px] uppercase tracking-[0.1em] text-muted">Requested</p>
          <p className="num mt-0.5 text-[16px] font-semibold">{formatINR(application.amount)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 px-4 py-3 sm:grid-cols-4 sm:px-5">
        <Cell
          label={application.status === "REJECTED" ? "Decision" : "Sanctioned"}
          value={application.sanctionedAmount ? formatINR(application.sanctionedAmount) : "—"}
        />
        <Cell label="Tenure" value={`${application.summary.months} months`} />
        <Cell
          label="Interest"
          value={application.interestRate != null ? `${application.interestRate}% p.a.` : "—"}
        />
        <Cell
          label="EMI"
          value={application.emiAmount ? formatINR(application.emiAmount) : "—"}
        />
      </div>

      {approved || repaid ? (
        <div className="px-4 pb-4 sm:px-5">
          <div className="rounded-2xl bg-mist/70 p-3.5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[8.5px] uppercase tracking-wider text-muted">Outstanding</p>
                <p className="num mt-0.5 text-[20px] font-semibold leading-none">
                  {formatINR(application.summary.outstanding)}
                </p>
              </div>
              <p className="num text-[10px] text-muted">
                {formatINR(application.summary.paid)} of {formatINR(application.summary.totalPayable)} repaid
              </p>
            </div>
            <Progress value={application.summary.progress} className="mt-2.5" />
            {approved ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white px-2 py-0.5 text-[9.5px] font-medium">
                  EMI {formatINR(application.summary.emi)}
                </span>
                <RepayButton
                  application={application}
                  keyId={razorpayKeyId}
                  label="Repay"
                  size="sm"
                  className="ml-auto"
                />
              </div>
            ) : (
              <Link
                href="/borrower/payments"
                className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold"
              >
                <ReceiptText className="h-3 w-3" /> View receipts
              </Link>
            )}
          </div>
        </div>
      ) : null}

      {application.decisionNote ? (
        <div className="px-4 pb-3 sm:px-5">
          <div className="flex items-start gap-2 rounded-xl border border-ink/10 bg-mist/60 px-3 py-2">
            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-wider text-muted">Credit team note</p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink/70">{application.decisionNote}</p>
            </div>
          </div>
        </div>
      ) : null}

      {pending ? (
        <div className="mx-4 mb-3 flex items-start gap-2 rounded-xl border border-amber/30 bg-[#FCF8EC] px-3 py-2 text-[10.5px] leading-relaxed text-[#7A5C0E] sm:mx-5">
          <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          The credit team has your request. You can request again after this decision.
        </div>
      ) : null}

      {application.status === "REJECTED" ? (
        <div className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-coral/25 bg-[#FBEAE4] px-3 py-2 text-[10.5px] text-coral sm:mx-5">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" /> This request was not approved.
          </span>
          {openApplication ? null : (
            <RequestFundsButton
              label="Request again"
              size="sm"
              variant="outline"
              hasOpenApplication={false}
            />
          )}
        </div>
      ) : null}

      <div className="border-t border-line-soft px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-[230px] flex-1">
            <ApplicationTimeline status={application.status} />
          </div>
          <Link href="/borrower/loan" className={buttonStyles("ghost", "sm")}>
            Loan details <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-mist/70 px-2.5 py-2">
      <p className="text-[8px] uppercase tracking-wider text-muted">{label}</p>
      <p className="num mt-0.5 text-[11.5px] font-semibold">{value}</p>
    </div>
  );
}
