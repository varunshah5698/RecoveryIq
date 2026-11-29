"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CalendarClock, X, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

export function PtpActions({ ptpId, status }: { ptpId: string; status: string }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [reschedule, setReschedule] = useState(false);
  const [date, setDate] = useState(new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);

  if (status !== "ACTIVE") return <span className="text-[10px] text-muted">—</span>;

  async function act(action: "fulfil" | "cancel" | "break" | "reschedule", newDate?: string) {
    if ((action === "cancel" || action === "break") && !window.confirm(`Mark this promise as ${action === "break" ? "broken" : "cancelled"}?`)) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/ptp/${ptpId}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, newDate }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Action failed.");
        return;
      }
      toast.success("Promise updated", `Status: ${payload.data.status.toLowerCase()}`);
      setReschedule(false);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      <button onClick={() => act("fulfil")} disabled={loading} className="rounded-full border border-ink/15 p-1.5 hover:bg-lime" title="Mark fulfilled" aria-label="Mark fulfilled">
        <Check className="h-3 w-3" />
      </button>
      <button onClick={() => setReschedule(true)} disabled={loading} className="rounded-full border border-ink/15 p-1.5 hover:bg-mist" title="Reschedule" aria-label="Reschedule">
        <CalendarClock className="h-3 w-3" />
      </button>
      <button onClick={() => act("cancel")} disabled={loading} className="rounded-full border border-ink/15 p-1.5 hover:bg-mist" title="Cancel" aria-label="Cancel promise">
        <X className="h-3 w-3" />
      </button>
      <button onClick={() => act("break")} disabled={loading} className="rounded-full border border-coral/30 p-1.5 text-coral hover:bg-[#FBEAE4]" title="Mark broken" aria-label="Mark broken">
        <AlertTriangle className="h-3 w-3" />
      </button>

      <Modal
        open={reschedule}
        onClose={() => setReschedule(false)}
        title="Reschedule promise"
        description="The original promise is preserved as rescheduled and a new active promise is created."
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setReschedule(false)}>Cancel</Button>
            <Button size="sm" loading={loading} onClick={() => act("reschedule", new Date(`${date}T10:00:00`).toISOString())}>
              Reschedule
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error ? <p className="text-[11.5px] text-coral">{error}</p> : null}
          <Field label="New promised date" required>
            <Input type="date" min={new Date().toISOString().slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
