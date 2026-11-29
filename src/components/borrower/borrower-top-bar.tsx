"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, LogOut, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/avatar";

export function BorrowerTopBar({ name, email, unread }: { name: string; email: string; unread: number }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  async function signOut() {
    setLeaving(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-ink/10 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-[64px] w-full max-w-[1180px] items-center gap-2 px-4 sm:gap-3 lg:px-6">
        <Logo href="/borrower" compact />
        <span className="hidden rounded-full border border-ink/15 bg-mist px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted sm:inline-flex">
          Borrower portal
        </span>
        <span className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-sage/30 bg-[#EDF6EF] px-2.5 py-1 text-[9.5px] font-semibold text-sage sm:ml-auto sm:inline-flex">
          <ShieldCheck className="h-3 w-3" /> Borrower
        </span>
        <Link
          href="/borrower/notifications"
          className="relative ml-auto rounded-full border border-ink/12 p-2 text-muted hover:bg-mist hover:text-ink sm:ml-0"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unread > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[9px] font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </Link>
        <div className="flex items-center gap-2 rounded-full border border-ink/12 py-1 pl-1 pr-1.5">
          <Avatar name={name} size={28} />
          <div className="hidden min-w-0 leading-tight sm:block">
            <p className="max-w-[130px] truncate text-[11px] font-semibold">{name}</p>
            <p className="max-w-[130px] truncate text-[9px] text-muted">{email}</p>
          </div>
          <button
            onClick={signOut}
            disabled={leaving}
            className="rounded-full p-1.5 text-muted transition-colors hover:bg-mist hover:text-ink disabled:opacity-50"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
