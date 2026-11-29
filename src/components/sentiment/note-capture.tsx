"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Mic, MicOff, Save, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface CaseOption {
  id: string;
  caseCode: string;
  borrower: string;
}

export function NoteCapture({ cases }: { cases: CaseOption[] }) {
  const router = useRouter();
  const toast = useToast();
  const [caseId, setCaseId] = useState(cases[0]?.id ?? "");
  const [language, setLanguage] = useState("hi-IN");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [supported, setSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const finalRef = useRef("");

  useEffect(() => {
    const w = window as any;
    setSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        /* noop */
      }
    };
  }, []);

  function startRecording() {
    const w = window as any;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setError("Speech recognition is not available in this browser. Type the statement instead.");
      return;
    }
    try {
      const recognition = new Ctor();
      recognition.lang = language;
      recognition.continuous = true;
      recognition.interimResults = true;
      finalRef.current = text ? `${text} ` : "";
      recognition.onresult = (event: any) => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal) finalRef.current += result[0].transcript;
          else interim += result[0].transcript;
        }
        setText(`${finalRef.current}${interim}`);
      };
      recognition.onerror = (event: any) => {
        setError(`Speech recognition error: ${event.error}. You can type the statement instead.`);
        setRecording(false);
      };
      recognition.onend = () => setRecording(false);
      recognition.start();
      recognitionRef.current = recognition;
      setRecording(true);
      setError(null);
    } catch {
      setError("Could not start microphone capture. Check browser permissions.");
    }
  }

  function stopRecording() {
    try {
      recognitionRef.current?.stop();
    } catch {
      /* noop */
    }
    setRecording(false);
  }

  async function save() {
    if (!caseId) return setError("Select a case.");
    if (text.trim().length < 2) return setError("Enter or dictate the borrower's statement.");
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/cases/${caseId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language, source: "BORROWER_FEEDBACK" }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error ?? "Could not save the note.");
        return;
      }
      toast.success(
        "Statement preserved",
        `${payload.data.classification.label} · ${Math.round(payload.data.classification.confidence * 100)}% confidence · rule-based demo`
      );
      setText("");
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-[24px] border border-ink/15 bg-white">
      <div className="border-b border-line-soft px-5 py-4">
        <h3 className="text-[15px] font-semibold tracking-tight">Capture a borrower statement</h3>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
          The original words are stored verbatim with language and source. Sentiment is a small, explainable signal — it never triggers collection action on its own.
        </p>
      </div>
      <div className="space-y-3 p-5">
        {error ? (
          <div className="flex items-start gap-2 rounded-xl border border-coral/40 bg-[#FBEAE4] px-3 py-2 text-[11.5px] text-coral" role="alert">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </div>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Case" required>
            <Select value={caseId} onChange={(e) => setCaseId(e.target.value)}>
              {cases.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.caseCode} · {option.borrower}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Language" required hint="Used for speech recognition and stored with the statement.">
            <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="hi-IN">Hindi</option>
              <option value="mr-IN">Marathi</option>
              <option value="en-IN">English</option>
              <option value="ta-IN">Tamil</option>
              <option value="te-IN">Telugu</option>
              <option value="bn-IN">Bengali</option>
            </Select>
          </Field>
        </div>
        <Field label="Statement" required>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="Type the borrower's words exactly, or dictate them." />
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant={recording ? "danger" : "outline"} size="sm" onClick={recording ? stopRecording : startRecording}>
            {recording ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            {recording ? "Stop dictation" : "Dictate statement"}
          </Button>
          {!supported ? <span className="text-[9.5px] text-muted">Dictation needs Chrome/Edge with microphone permission.</span> : null}
          {recording ? (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-coral">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-coral" /> Listening · {language}
            </span>
          ) : null}
          <Button size="sm" className="ml-auto" onClick={save} loading={loading}>
            {!loading ? <Save className="h-3.5 w-3.5" /> : null} Save statement
          </Button>
        </div>
        <p className="flex items-start gap-1.5 rounded-xl bg-mist px-3 py-2 text-[9.5px] leading-relaxed text-muted">
          <Sparkles className="mt-0.5 h-3 w-3 shrink-0" />
          Browser dictation audio is not uploaded in this demo; only the editable transcript is stored. Production deployments should preserve authorised audio in encrypted object storage.
        </p>
      </div>
    </div>
  );
}
