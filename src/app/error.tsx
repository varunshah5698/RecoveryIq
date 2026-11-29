"use client";

import { RotateCcw } from "lucide-react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="flex min-h-[100dvh] items-center justify-center bg-mist px-5">
      <div className="max-w-md rounded-[26px] border border-ink/15 bg-white p-8 text-center">
        <h1 className="text-[22px] font-medium">Something went wrong</h1>
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
          The page could not render. Try again; if the problem continues, share the reference below with support.
        </p>
        {error.digest ? <p className="mt-3 text-[10px] num text-muted">Reference {error.digest}</p> : null}
        <button
          onClick={reset}
          className="mt-5 inline-flex h-10 items-center gap-2 rounded-full border border-ink bg-lime px-5 text-[13px] font-medium"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Try again
        </button>
      </div>
    </main>
  );
}
