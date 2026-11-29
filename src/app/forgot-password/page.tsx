import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/components/auth/forgot-form";
import { Logo } from "@/components/ui/logo";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <main id="main" className="flex min-h-[100dvh] flex-col bg-white">
      <div className="mx-auto flex w-full max-w-[1100px] items-center justify-between px-5 py-6 sm:px-8">
        <Logo />
        <Link href="/" className="text-[12px] font-medium text-muted hover:text-ink">
          Back to site
        </Link>
      </div>
      <div className="flex flex-1 items-center justify-center px-5 py-10">
        <ForgotForm />
      </div>
      <div className="mx-auto w-full max-w-[1100px] px-5 py-6 text-[10.5px] text-muted sm:px-8">
        Demo environment · synthetic data only
      </div>
    </main>
  );
}
