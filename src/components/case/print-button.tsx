"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="cf-print-btn">
      <Printer className="h-3.5 w-3.5" /> Print case file
    </button>
  );
}
