import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import { Logo } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-[100dvh] flex-col bg-white">
      <div className="mx-auto flex w-full max-w-[1100px] items-center justify-between px-5 py-6 sm:px-8">
        <Logo />
      </div>
      <div className="flex flex-1 items-center justify-center px-5">
        <div className="max-w-md text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-mist">
            <SearchX className="h-7 w-7" />
          </span>
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">404</p>
          <h1 className="mt-2 text-[2rem] font-medium leading-tight">This page is not in the trail</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            The page may have moved, or your role may not have access to this record. Case records are scoped by
            role and assignment.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/dashboard" className="inline-flex h-10 items-center rounded-full border border-ink bg-lime px-5 text-[13px] font-medium">
              Go to command centre
            </Link>
            <Link href="/portfolio" className="inline-flex h-10 items-center gap-1.5 rounded-full border border-ink/20 px-5 text-[13px] font-medium hover:bg-mist">
              <ArrowLeft className="h-3.5 w-3.5" /> Portfolio
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
