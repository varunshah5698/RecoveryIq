import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "@/components/auth/reset-form";
import { Logo } from "@/components/ui/logo";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <main id="main" className="flex min-h-[100dvh] flex-col bg-white">
      <div className="mx-auto flex w-full max-w-[1100px] items-center justify-between px-5 py-6 sm:px-8">
        <Logo />
        <Link href="/login" className="text-[12px] font-medium text-muted hover:text-ink">
          Back to sign in
        </Link>
      </div>
      <div className="flex flex-1 items-center justify-center px-5 py-10">
        {token ? (
          <ResetForm token={token} />
        ) : (
          <div className="max-w-md text-center">
            <h1 className="text-2xl font-medium">Reset link required</h1>
            <p className="mt-2 text-[13px] text-muted">
              This page needs a valid single-use token. Request a new reset link to continue.
            </p>
            <Link href="/forgot-password" className="mt-4 inline-flex text-[12.5px] font-semibold underline">
              Request a reset link
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
