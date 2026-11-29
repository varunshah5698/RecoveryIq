"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Play, Plus, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { gazettedHolidayOn, istDateLabel, nextWorkingDay } from "@/lib/holidays";

interface TemplateOption {
  id: string;
  name: string;
  channel: string;
  language: string;
}

interface PortfolioOption {
  id: string;
  name: string;
}

export function CampaignToolbar({
  templates,
  portfolios,
  canCreate,
  canApprove,
}: {
  templates: TemplateOption[];
  portfolios: PortfolioOption[];
  canCreate: boolean;
  canApprove: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [channel, setChannel] = useState("SMS");
  const [templateId, setTemplateId] = useState(templates.find((t) => t.channel === "SMS")?.id ?? "");
  const [portfolioId, setPortfolioId] = useState(portfolios[0]?.id ?? "");
  const [dpdMin, setDpdMin] = useState("1");
  const [dpdMax, setDpdMax] = useState("60");
  const [risk, setRisk] = useState<string[]>(["LOW", "MEDIUM"]);
  const [scheduledAt, setScheduledAt] = useState("");

  const [templateName, setTemplateName] = useState("");
  const [templateChannel, setTemplateChannel] = useState("SMS");
  const [templateLanguage, setTemplateLanguage] = useState("en-IN");
  const [templateBody, setTemplateBody] = useState("");

  const channelTemplates = templates.filter((t) => t.channel === channel);
  const scheduledDate = scheduledAt ? new Date(scheduledAt) : new Date();
  const scheduledHoliday = gazettedHolidayOn(scheduledDate);

  async function createCampaign() {
    if (name.trim().length < 3) return setError("Give the campaign a name.");
    if (!templateId) return setError("Select a message template.");
    if (Number(dpdMax) < Number(dpdMin)) return setError("DPD range is invalid.");
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          channel,
          templateId,
          portfolioId,
          dpdMin: Number(dpdMin),
          dpdMax: Number(dpdMax),
          risk,
          scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Campaign could not be created.");
        return;
      }
      toast.success("Campaign created", canApprove ? "It is ready to approve." : "Awaiting Level-1 approval.");
      setOpen(false);
      setName("");
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  async function createTemplate() {
    if (templateName.trim().length < 3) return setError("Give the template a name.");
    if (templateBody.trim().length < 10) return setError("Template body is too short.");
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: templateName, channel: templateChannel, language: templateLanguage, body: templateBody }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Template could not be created.");
        return;
      }
      toast.success("Template saved");
      setTemplateOpen(false);
      setTemplateName("");
      setTemplateBody("");
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  if (!canCreate) return null;

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => { setError(null); setTemplateOpen(true); }}>
        <Plus className="h-3.5 w-3.5" /> New template
      </Button>
      <Button size="sm" onClick={() => { setError(null); setOpen(true); }}>
        <Send className="h-3.5 w-3.5" /> New campaign
      </Button>

      <Modal open={open} onClose={() => setOpen(false)} title="Create digital campaign" description="Draft first. Approval is required before any message is sent." size="lg" footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
          <Button size="sm" onClick={createCampaign} loading={loading}>Save draft</Button>
        </>
      }>
        <div className="space-y-3">
          {error ? <p className="rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11.5px] text-coral">{error}</p> : null}
          <Field label="Campaign name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 31–60 DPD WhatsApp reminder" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Channel" required>
              <Select
                value={channel}
                onChange={(e) => {
                  setChannel(e.target.value);
                  setTemplateId(templates.find((t) => t.channel === e.target.value)?.id ?? "");
                }}
              >
                <option value="SMS">SMS</option>
                <option value="WHATSAPP">WhatsApp</option>
                <option value="EMAIL">Email</option>
              </Select>
            </Field>
            <Field label="Portfolio" required>
              <Select value={portfolioId} onChange={(e) => setPortfolioId(e.target.value)}>
                {portfolios.map((portfolio) => <option key={portfolio.id} value={portfolio.id}>{portfolio.name}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Message template" required hint="Templates are channel-specific and support regional languages.">
            <Select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              <option value="">Select template</option>
              {channelTemplates.map((template) => (
                <option key={template.id} value={template.id}>{template.name} · {template.language}</option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="DPD from" required>
              <Input type="number" min={0} value={dpdMin} onChange={(e) => setDpdMin(e.target.value)} />
            </Field>
            <Field label="DPD to" required>
              <Input type="number" min={0} value={dpdMax} onChange={(e) => setDpdMax(e.target.value)} />
            </Field>
            <Field label="Schedule (optional)">
              <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            </Field>
          </div>
          {scheduledHoliday ? (
            <p className="-mt-1 flex items-start gap-1.5 rounded-xl border border-coral/30 bg-[#FBEAE4] px-2.5 py-2 text-[10px] leading-relaxed text-coral" role="status">
              {scheduledHoliday.name} is a gazetted public holiday. Sends pause until{" "}
              {istDateLabel(nextWorkingDay(scheduledDate))}.
            </p>
          ) : null}
          <Field label="Risk targeting">
            <div className="grid grid-cols-2 gap-2">
              {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((category) => (
                <Checkbox
                  key={category}
                  label={category.charAt(0) + category.slice(1).toLowerCase()}
                  checked={risk.includes(category)}
                  onChange={(e) =>
                    setRisk((prev) => (e.target.checked ? [...prev, category] : prev.filter((r) => r !== category)))
                  }
                />
              ))}
            </div>
          </Field>
          <div className="rounded-xl bg-mist px-3 py-2 text-[10px] leading-relaxed text-muted">
            <Sparkles className="mr-1 inline h-3 w-3" />
            Consent, opt-out, quiet hours (20:00–09:00 IST) and the weekly frequency cap are enforced at run time. The sandbox provider does not deliver real messages.
          </div>
        </div>
      </Modal>

      <Modal open={templateOpen} onClose={() => setTemplateOpen(false)} title="New message template" footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setTemplateOpen(false)}>Cancel</Button>
          <Button size="sm" onClick={createTemplate} loading={loading}>Save template</Button>
        </>
      }>
        <div className="space-y-3">
          {error ? <p className="rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11.5px] text-coral">{error}</p> : null}
          <Field label="Template name" required>
            <Input value={templateName} onChange={(e) => setTemplateName(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Channel">
              <Select value={templateChannel} onChange={(e) => setTemplateChannel(e.target.value)}>
                <option value="SMS">SMS</option>
                <option value="WHATSAPP">WhatsApp</option>
                <option value="EMAIL">Email</option>
              </Select>
            </Field>
            <Field label="Language">
              <Select value={templateLanguage} onChange={(e) => setTemplateLanguage(e.target.value)}>
                <option value="en-IN">English</option>
                <option value="hi-IN">Hindi</option>
                <option value="mr-IN">Marathi</option>
                <option value="ta-IN">Tamil</option>
                <option value="te-IN">Telugu</option>
                <option value="bn-IN">Bengali</option>
              </Select>
            </Field>
          </div>
          <Field label="Body" required hint="Placeholders: {{name}}, {{amount}}, {{case}}, {{link}}">
            <Textarea value={templateBody} onChange={(e) => setTemplateBody(e.target.value)} rows={4} />
          </Field>
        </div>
      </Modal>
    </>
  );
}

export function CampaignRowActions({
  campaign,
  canApprove,
  canRun,
}: {
  campaign: { id: string; status: string; name: string };
  canApprove: boolean;
  canRun: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState<string | null>(null);

  async function action(path: string, label: string) {
    setLoading(path);
    try {
      const response = await fetch(path, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        toast.error(`${label} failed`, payload.error ?? "Try again.");
        return;
      }
      if (path.endsWith("/run")) {
        const data = payload.data;
        toast.success(
          "Campaign run complete",
          `${data.sent} sent · ${data.clicked} clicked · ${data.blockedReasons.reduce((s: number, r: { count: number }) => s + r.count, 0)} blocked by compliance`
        );
      } else {
        toast.success("Campaign approved", "Ready to run.");
      }
      router.refresh();
    } catch {
      toast.error("Network error", `${label} could not complete.`);
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {campaign.status === "DRAFT" && canApprove ? (
        <Button size="sm" variant="outline" loading={loading === `/api/campaigns/${campaign.id}/approve`} onClick={() => action(`/api/campaigns/${campaign.id}/approve`, "Approval")}>
          <CheckCircle2 className="h-3 w-3" /> Approve
        </Button>
      ) : null}
      {["SCHEDULED", "RUNNING"].includes(campaign.status) && canRun ? (
        <Button size="sm" loading={loading === `/api/campaigns/${campaign.id}/run`} onClick={() => action(`/api/campaigns/${campaign.id}/run`, "Run")}>
          <Play className="h-3 w-3" /> Run now
        </Button>
      ) : null}
      {campaign.status === "DRAFT" && !canApprove ? (
        <span className="text-[9.5px] text-muted">Awaiting L1 approval</span>
      ) : null}
    </div>
  );
}
