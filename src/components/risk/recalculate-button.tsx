"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function RecalculateRiskButton() {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    try {
      const response = await fetch("/api/risk/recalculate", { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        toast.error("Recalculation failed", payload.error ?? "Try again.");
        return;
      }
      toast.success("Risk scores refreshed", `${payload.data.updated} open cases recalculated with factor explanations.`);
      router.refresh();
    } catch {
      toast.error("Network error", "Risk recalculation could not run.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={run} loading={loading}>
      {!loading ? <RefreshCw className="h-3.5 w-3.5" /> : null}
      Recalculate queue
    </Button>
  );
}
