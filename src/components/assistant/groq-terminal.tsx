"use client";

import { useEffect, useRef, useState } from "react";
import { CornerDownLeft, Terminal as TerminalIcon, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Role = "user" | "assistant";

interface Message {
  id: string;
  role: Role;
  content: string;
}

const QUICK_PROMPTS = [
  "What should I work first?",
  "How is the risk score built?",
  "How do payment links work?",
];

function errorText(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "error" in payload) {
    const value = (payload as { error?: unknown }).error;
    if (typeof value === "string" && value.trim()) return value;
  }
  return fallback;
}

export function GroqTerminal() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, busy, error, open]);

  async function ask(raw: string) {
    const text = raw.trim();
    if (!text || busy) return;

    const userMessage: Message = { id: crypto.randomUUID(), role: "user", content: text };
    const assistantId = crypto.randomUUID();
    const history = [...messages, userMessage].slice(-12).map(({ role, content }) => ({ role, content }));

    setMessages((current) => [
      ...current,
      userMessage,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setInput("");
    setError(null);
    setBusy(true);

    try {
      const response = await fetch("/api/groq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        setMessages((current) => current.filter((message) => message.id !== assistantId));
        setError(errorText(payload, "The desk is unreachable right now. Try again."));
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response stream");

      const decoder = new TextDecoder();
      let full = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        full += decoder.decode(value, { stream: true });
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId ? { ...message, content: full } : message
          )
        );
      }
      full += decoder.decode();

      if (!full.trim()) {
        setMessages((current) => current.filter((message) => message.id !== assistantId));
        setError("The desk went quiet. Try asking again.");
      }
    } catch {
      setMessages((current) => current.filter((message) => message.id !== assistantId));
      setError("The desk lost the connection. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function clear() {
    setMessages([]);
    setError(null);
    setInput("");
    inputRef.current?.focus();
  }

  const lastAssistant = [...messages].reverse().find((message) => message.role === "assistant");

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group fixed bottom-4 left-4 z-[92] inline-flex items-center gap-2 rounded-lg border border-ink bg-ink px-3 py-2.5 text-white shadow-[0_10px_30px_-12px_rgba(25,26,35,0.7)] transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-10px_rgba(25,26,35,0.8)] sm:bottom-5 sm:left-5"
          aria-label="Open the RecoverIQ desk terminal"
        >
          <TerminalIcon className="h-3.5 w-3.5 text-lime" />
          <span className="font-mono text-[10.5px] tracking-[0.01em]">
            <span className="mr-1 text-lime">›</span> ask the desk
          </span>
          <span className="relative ml-0.5 flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-lime" />
          </span>
        </button>
      ) : (
        <section
          aria-label="RecoverIQ desk terminal"
          className="fixed bottom-4 left-4 z-[95] flex w-[calc(100vw-2rem)] max-w-[382px] flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0b0c11] text-white shadow-[0_24px_70px_-18px_rgba(5,6,10,0.9)] sm:bottom-5 sm:left-5"
        >
          <header className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex items-center gap-1" aria-hidden>
                <span className="h-2 w-2 rounded-full bg-coral/80" />
                <span className="h-2 w-2 rounded-full bg-amber/80" />
                <span className="h-2 w-2 rounded-full bg-sage/80" />
              </span>
              <span className="truncate font-mono text-[9px] uppercase tracking-[0.12em] text-white/45">
                recoveriq://desk
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <span className="mr-1 inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.08em] text-lime/80">
                <span className="h-1 w-1 rounded-full bg-lime" /> online
              </span>
              <button
                type="button"
                onClick={clear}
                aria-label="Clear conversation"
                className="rounded p-1 text-white/35 transition-colors hover:bg-white/10 hover:text-white/80"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close terminal"
                className="rounded p-1 text-white/35 transition-colors hover:bg-white/10 hover:text-white/80"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </header>

          <div
            ref={scrollRef}
            className="h-[min(420px,55vh)] space-y-3 overflow-y-auto scrollbar-thin px-3 py-3 font-mono text-[11px] leading-relaxed"
          >
            <div className="space-y-2">
              <p className="text-white/40">
                <span className="mr-1.5 text-lime">›</span>
                hey, it's the desk. ask me about cases, risk, payments or the demo.
              </p>
              {messages.length === 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void ask(prompt)}
                      className="rounded border border-white/10 bg-white/[0.03] px-2 py-1 text-left text-[8.5px] text-white/40 transition-colors hover:border-lime/40 hover:text-lime"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {messages.map((message) =>
              message.role === "user" ? (
                <p key={message.id} className="break-words text-white/85">
                  <span className="mr-1.5 text-lime">$</span>
                  {message.content}
                </p>
              ) : (
                <p key={message.id} className="whitespace-pre-wrap break-words text-white/65">
                  <span className="mr-1.5 text-white/25">›</span>
                  {message.content}
                  {message.id === lastAssistant?.id && busy ? (
                    <span className="ml-0.5 inline-block animate-pulse text-lime">▍</span>
                  ) : null}
                </p>
              )
            )}

            {error ? (
              <p className="rounded border border-coral/25 bg-coral/10 px-2.5 py-1.5 text-[10px] leading-relaxed text-[#FF9C87]">
                <span className="mr-1.5">!</span>
                {error}
              </p>
            ) : null}

            <p className="sr-only" aria-live="polite">
              {busy ? "Desk is typing" : messages.length ? "Desk replied" : "Desk is online"}
            </p>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void ask(input);
            }}
            className="flex items-center gap-2 border-t border-white/10 px-3 py-2"
          >
            <span className="font-mono text-[12px] text-lime" aria-hidden>
              ›
            </span>
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              disabled={busy}
              autoComplete="off"
              spellCheck={false}
              maxLength={2000}
              placeholder={busy ? "desk is typing…" : "ask about cases, risk or payments…"}
              aria-label="Message the RecoverIQ desk"
              className="min-w-0 flex-1 bg-transparent font-mono text-[11px] text-white outline-none placeholder:text-white/25 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send message"
              className={cn(
                "rounded border border-white/10 p-1 text-white/35 transition-colors",
                input.trim() && !busy
                  ? "hover:border-lime/50 hover:bg-lime/10 hover:text-lime"
                  : "opacity-40"
              )}
            >
              <CornerDownLeft className="h-3.5 w-3.5" />
            </button>
          </form>

          <div className="flex items-center justify-between border-t border-white/5 px-3 py-1.5 font-mono text-[7.5px] uppercase tracking-[0.08em] text-white/20">
            <span>demo desk · no private account access</span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1 w-1 rounded-full bg-lime/70" /> streaming
            </span>
          </div>
        </section>
      )}
    </>
  );
}
