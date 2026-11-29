"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function WhatsAppTest() {
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function send() {
    setLoading(true);
    try {
      const response = await fetch("/api/whatsapp/test", { method: "POST" });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error("WhatsApp test failed", payload?.error ?? "The test message was not accepted.");
        return;
      }
      const data = payload?.data as
        | { messageId?: string | null; template?: string; language?: string; toMasked?: string }
        | undefined;
      toast.success(
        "WhatsApp test accepted",
        `${data?.template ?? "template"} (${data?.language ?? "—"}) · ${data?.toMasked ?? "test number"} · ${
          data?.messageId ?? "no message id"
        }`
      );
    } catch {
      toast.error("WhatsApp test failed", "Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={send} loading={loading} title="Sends one template to the configured test number">
      <MessageCircle className="h-3.5 w-3.5" /> Test WhatsApp
    </Button>
  );
}
