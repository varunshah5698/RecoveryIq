"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl rounded-[24px] border border-ink/15 bg-white p-8 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBEAE4] text-coral">
        <AlertTriangle className="h-6 w-6" />
      </span>
      <h1 className="mt-4 text-[22px] font-medium">Something went wrong</h1>
      <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
        This view could not load. Your session and data are unaffected. Try again, and if it keeps failing check
        the server logs with the reference below.
      </p>
      {error.digest ? (
        <p className="mt-3 inline-flex rounded-full bg-mist px-3 py-1 text-[10px] num text-muted">
          Reference {error.digest}
        </p>
      ) : null}
      <button
        onClick={reset}
        className="mt-5 inline-flex h-10 items-center gap-2 rounded-full border border-ink bg-lime px-5 text-[13px] font-medium"
      >
        <RotateCcw className="h-3.5 w-3.5" /> Try again
      </button>
    </div>
  );
}
