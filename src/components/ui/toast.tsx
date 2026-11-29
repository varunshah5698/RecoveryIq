"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastKind = "success" | "error" | "info";
interface Toast {
  id: string;
  title: string;
  body?: string;
  kind: ToastKind;
}

interface ToastContextValue {
  push: (toast: Omit<Toast, "id">) => void;
  success: (title: string, body?: string) => void;
  error: (title: string, body?: string) => void;
  info: (title: string, body?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((toast: Omit<Toast, "id">) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      push,
      success: (title, body) => push({ title, body, kind: "success" }),
      error: (title, body) => push({ title, body, kind: "error" }),
      info: (title, body) => push({ title, body, kind: "info" }),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,380px)] flex-col gap-2 print-hidden">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-2xl border bg-white p-3.5 shadow-lg",
              toast.kind === "error" ? "border-coral/40" : "border-ink/20"
            )}
            role="status"
          >
            <span
              className={cn(
                "mt-0.5 rounded-full p-1",
                toast.kind === "success" && "bg-lime text-ink",
                toast.kind === "error" && "bg-[#FBEAE4] text-coral",
                toast.kind === "info" && "bg-mist text-ink"
              )}
            >
              {toast.kind === "success" ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : toast.kind === "error" ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <Info className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold">{toast.title}</p>
              {toast.body ? <p className="mt-0.5 text-[12px] leading-snug text-muted">{toast.body}</p> : null}
            </div>
            <button
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="rounded-full p-1 text-muted hover:bg-mist hover:text-ink"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
