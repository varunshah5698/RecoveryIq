"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Play, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { PERIODS } from "@/lib/period";

export function PeriodFilter({ value }: { value: string }) {
  const router = useRouter();
  return (
    <div className="flex items-center gap-1.5 rounded-full border border-ink/15 bg-white px-2 py-1">
      <span className="pl-1 text-[10px] font-medium uppercase tracking-wider text-muted">Period</span>
      <Select
        value={value}
        onChange={(event) => router.push(`/dashboard?period=${event.target.value}`)}
        className="h-8 w-auto rounded-full border-0 bg-transparent pr-8 text-[12px] font-medium focus:ring-0"
        aria-label="Reporting period"
      >
        {PERIODS.map((period) => (
          <option key={period.key} value={period.key}>
            {period.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function RunAutomationButton({ label = "Run automation" }: { label?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    try {
      const response = await fetch("/api/automation/run", { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        toast.error("Automation failed", payload.error ?? "Please try again.");
        return;
      }
      const result = payload.data;
      toast.success(
        "Automation complete",
        `${result.brokenPromises} promises flagged · ${result.followUps} follow-ups · ${result.reminders} reminders`
      );
      router.refresh();
    } catch {
      toast.error("Network error", "Automation could not run.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={run} loading={loading}>
      {loading ? null : <Play className="h-3.5 w-3.5" />}
      {label}
    </Button>
  );
}

export function RefreshButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Refresh data"
      onClick={() => {
        setLoading(true);
        router.refresh();
        setTimeout(() => setLoading(false), 600);
      }}
    >
      <RotateCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
    </Button>
  );
}
