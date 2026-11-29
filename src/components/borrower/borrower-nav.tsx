"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  FileText,
  LayoutDashboard,
  ReceiptText,
  UserRound,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/borrower", label: "Overview", icon: LayoutDashboard },
  { href: "/borrower/loan", label: "Loan", icon: Wallet },
  { href: "/borrower/repayments", label: "Repayments", icon: CalendarClock },
  { href: "/borrower/payments", label: "Payments", icon: ReceiptText },
  { href: "/borrower/requests", label: "Requests", icon: FileText },
  { href: "/borrower/profile", label: "Profile", icon: UserRound },
] as const;

export function BorrowerNav() {
  const pathname = usePathname();

  return (
    <div className="sticky top-16 z-20 border-b border-ink/10 bg-white/85 backdrop-blur-md">
      <nav
        aria-label="Borrower portal"
        className="scrollbar-none mx-auto flex w-full max-w-[1180px] gap-1 overflow-x-auto px-4 py-2 lg:px-6"
      >
        {LINKS.map((link) => {
          const active =
            link.href === "/borrower" ? pathname === "/borrower" : pathname.startsWith(link.href);
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors",
                active ? "bg-ink text-white" : "text-muted hover:bg-mist hover:text-ink"
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", active ? "text-lime" : "text-ink/40")} />
              {link.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
