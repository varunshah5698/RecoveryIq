import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { BorrowerTopBar } from "@/components/borrower/borrower-top-bar";
import { BorrowerNav } from "@/components/borrower/borrower-nav";

export default async function BorrowerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/borrower");
  if (user.role !== "BORROWER") redirect("/dashboard");
  const unread = await db.notification.count({ where: { userId: user.id, read: false } });

  return (
    <div className="flex min-h-[100dvh] flex-col bg-mist">
      <BorrowerTopBar name={user.name} email={user.email} unread={unread} />
      <BorrowerNav />
      <main id="main" className="flex-1">{children}</main>
      <footer className="border-t border-ink/10 px-4 py-4 text-center text-[9.5px] leading-relaxed text-muted">
        RecoverIQ borrower portal. Demo workspace with synthetic data. Repayments run in Razorpay test mode.
      </footer>
    </div>
  );
}
