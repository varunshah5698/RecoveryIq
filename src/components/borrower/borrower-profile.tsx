import {
  BadgeCheck,
  CalendarClock,
  CreditCard,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { InfoRow, PageHeader } from "@/components/borrower/borrower-ui";
import type { BorrowerPortalData } from "@/lib/borrower-types";
import { formatDate } from "@/lib/utils";

export function BorrowerProfile({ data }: { data: BorrowerPortalData }) {
  const { borrower, user } = data;
  if (!borrower) return null;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-14 pt-5 lg:px-6">
      <PageHeader
        eyebrow="Account"
        title="Profile & security"
        description="The contact details on your borrower account and how this workspace keeps it secure."
      />

      <div className="mt-4 grid items-start gap-3 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-[24px] border border-ink/12 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <Avatar name={borrower.name} size={52} />
            <div className="min-w-0">
              <p className="text-[17px] font-semibold leading-tight">{borrower.name}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-muted">
                <BadgeCheck className="h-3 w-3 text-sage" /> Borrower account
              </p>
            </div>
            <span className="ml-auto rounded-full border border-ink/10 bg-mist px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.08em] text-muted">
              Verified demo
            </span>
          </div>

          <div className="mt-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Personal details</p>
            <div className="mt-1">
              <InfoRow label="Full name" value={borrower.name} />
              <InfoRow label="Email" value={user.email} />
              <InfoRow label="Mobile" value={borrower.phoneMasked} />
              <InfoRow label="City" value={`${borrower.city}, ${borrower.state}`} />
              <InfoRow label="Pincode" value={borrower.pincode} />
              <InfoRow label="Language" value={borrower.language === "hi-IN" ? "Hindi" : borrower.language} />
              <InfoRow label="Member since" value={formatDate(borrower.createdAt)} />
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-2xl bg-mist/70 p-3.5">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sage" />
            <p className="text-[9.5px] leading-relaxed text-muted">
              Your mobile number is encrypted at rest and shown masked. To change a contact detail, contact your
              branch so the borrower record stays accurate.
            </p>
          </div>
        </section>

        <aside className="space-y-3">
          <div className="rounded-[24px] border border-ink/12 bg-white p-4">
            <div className="flex items-center justify-between">
              <p className="text-[9px] uppercase tracking-[0.12em] text-muted">Security</p>
              <ShieldCheck className="h-3.5 w-3.5 text-sage" />
            </div>
            <div className="mt-2">
              <InfoRow
                label="Password"
                value={
                  <span className="inline-flex items-center gap-1">
                    <Lock className="h-3 w-3 text-muted" /> Hashed with bcrypt
                  </span>
                }
              />
              <InfoRow
                label="Session"
                value={
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3 text-muted" /> Signed, HTTP-only cookie
                  </span>
                }
              />
              <InfoRow label="Role" value="Borrower" />
            </div>
            <p className="mt-3 border-t border-line-soft pt-2.5 text-[9px] leading-relaxed text-muted">
              Sessions expire automatically. Sign out from the menu when you finish.
            </p>
          </div>

          <div className="rounded-[24px] border border-ink/12 bg-ink p-4 text-white">
            <div className="flex items-center justify-between">
              <p className="text-[9px] uppercase tracking-[0.12em] text-white/40">Repayments</p>
              <CreditCard className="h-3.5 w-3.5 text-lime" />
            </div>
            <p className="mt-2 text-[13px] font-semibold">Razorpay test mode</p>
            <p className="mt-1 text-[10px] leading-relaxed text-white/45">
              Test card 4100 2800 0000 1007 · any future expiry · CVV 123. No real money moves.
            </p>
          </div>

          <div className="rounded-[24px] border border-ink/12 bg-white p-4">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold">
              <UserRound className="h-3.5 w-3.5 text-ink/35" /> Need a change?
            </p>
            <p className="mt-1 text-[9.5px] leading-relaxed text-muted">
              Contact your branch to update your name, mobile number or address. Your loan terms and repayment
              history stay unchanged.
            </p>
            <div className="mt-3 flex flex-wrap gap-3 text-[9px] text-muted">
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3 w-3" /> {user.email}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {borrower.city}
              </span>
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="h-3 w-3" /> Member since {formatDate(borrower.createdAt)}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
