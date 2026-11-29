import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { BorrowerTopBar } from "@/components/borrower/borrower-top-bar";

export default async function BorrowerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/borrower");
  if (user.role !== "BORROWER") redirect("/dashboard");

  return (
    <div className="min-h-[100dvh] bg-mist">
      <BorrowerTopBar name={user.name} email={user.email} />
      <main id="main">{children}</main>
      <footer className="border-t border-ink/10 px-4 py-4 text-center text-[9.5px] leading-relaxed text-muted">
        RecoverIQ borrower portal. Demo workspace with synthetic data. Repayments run in Razorpay test mode.
      </footer>
    </div>
  );
}
