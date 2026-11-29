"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Banknote,
  Bell,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquareText,
  Menu,
  Radar,
  ScanEye,
  Search,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/avatar";
import { ROLE_LABELS, ROLE_SCOPE_LABELS, can, type Role } from "@/lib/constants";
import type { SessionUser } from "@/lib/auth";
import { cn, timeAgo } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import {
  CommandMenuProvider,
  useCommandMenu,
  type CommandModule,
} from "@/components/app/command-menu";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  kind: string;
  read: boolean;
  href: string | null;
  createdAt: string;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: Parameters<typeof can>[1];
  badge?: string;
}

const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [
      { href: "/dashboard", label: "Command centre", icon: LayoutDashboard },
      { href: "/portfolio", label: "Portfolio & cases", icon: FolderKanban },
      { href: "/risk", label: "Risk intelligence", icon: Radar },
    ],
  },
  {
    section: "Operations",
    items: [
      { href: "/field", label: "Field operations", icon: MapPin },
      { href: "/agent", label: "Agent workspace", icon: Smartphone },
      { href: "/digital", label: "Digital recovery", icon: MessageSquareText, permission: "digital.view" },
      { href: "/payments", label: "Payments & PTP", icon: Wallet },
      { href: "/applications", label: "Loan requests", icon: Banknote, permission: "applications.view" },
    ],
  },
  {
    section: "Intelligence & governance",
    items: [
      { href: "/sentiment", label: "Borrower sentiment", icon: ScanEye },
      { href: "/compliance", label: "Compliance & audit", icon: ShieldCheck, permission: "compliance.view" },
    ],
  },
];

const CRUMB_LABELS: Record<string, string> = {
  dashboard: "Command centre",
  portfolio: "Portfolio & cases",
  risk: "Risk intelligence",
  field: "Field operations",
  agent: "Agent workspace",
  digital: "Digital recovery",
  payments: "Payments & PTP",
  applications: "Loan requests",
  sentiment: "Borrower sentiment",
  compliance: "Compliance & audit",
  notifications: "Notifications",
  agents: "Agents",
};

export function AppShell({
  user,
  notifications,
  unread,
  children,
}: {
  user: SessionUser;
  notifications: NotificationItem[];
  unread: number;
  children: React.ReactNode;
}) {
  const role = user.role as Role;
  const modules: CommandModule[] = NAV.flatMap((group) =>
    group.items
      .filter((item) => !item.permission || can(role, item.permission))
      .map((item) => ({
        href: item.href,
        label: item.label,
        hint: group.section,
        icon: item.icon,
      }))
  );

  return (
    <CommandMenuProvider role={role} modules={modules}>
      <Shell user={user} notifications={notifications} unread={unread}>
        {children}
      </Shell>
    </CommandMenuProvider>
  );
}

function Shell({
  user,
  notifications,
  unread,
  children,
}: {
  user: SessionUser;
  notifications: NotificationItem[];
  unread: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { openMenu } = useCommandMenu();
  const router = useRouter();
  const toast = useToast();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCollapsed(localStorage.getItem("riq.sidebar") === "1");
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setUserOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) setNotifOpen(false);
      if (userRef.current && !userRef.current.contains(event.target as Node)) setUserOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function toggleCollapse() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem("riq.sidebar", next ? "1" : "0");
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  async function markAllRead() {
    await fetch("/api/notifications/read-all", { method: "POST" });
    toast.success("Notifications marked as read");
    router.refresh();
  }

  const segments = pathname.split("/").filter(Boolean);
  const crumbs = segments.map((segment, index) => {
    const href = `/${segments.slice(0, index + 1).join("/")}`;
    const parent = segments[index - 1];
    const label =
      CRUMB_LABELS[segment] ??
      (parent === "agents" ? "Agent profile" : parent === "portfolio" ? "Case detail" : segment);
    return { href, label };
  });

  const navContent = (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-[60px] items-center border-b border-ink/10 px-4", collapsed ? "justify-center" : "justify-between")}>
        {collapsed ? <LogoMark size={30} /> : <Logo compact />}
        <button
          onClick={toggleCollapse}
          className={cn("hidden rounded-full border border-ink/15 p-1.5 text-muted hover:bg-mist hover:text-ink lg:block", collapsed && "hidden")}
          aria-label="Collapse sidebar"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-4" aria-label="Application navigation">
        {NAV.map((group) => {
          const items = group.items.filter((item) => !item.permission || can(user.role, item.permission));
          if (!items.length) return null;
          return (
            <div key={group.section} className="mb-5">
              {!collapsed ? (
                <p className="mb-1.5 px-2.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
                  {group.section}
                </p>
              ) : (
                <div className="mx-auto mb-2 h-px w-6 bg-line-soft" />
              )}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                          active
                            ? "bg-lime text-ink shadow-[inset_0_0_0_1px_rgba(25,26,35,0.08)]"
                            : "text-ink/70 hover:bg-mist hover:text-ink",
                          collapsed && "justify-center px-2"
                        )}
                        aria-current={active ? "page" : undefined}
                      >
                        <Icon className={cn("h-4 w-4 shrink-0", active ? "text-ink" : "text-ink/55 group-hover:text-ink")} />
                        {!collapsed ? <span className="truncate">{item.label}</span> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-ink/10 p-3">
        {!collapsed ? (
          <div className="rounded-2xl border border-ink/10 bg-mist/70 p-3">
            <div className="flex items-center gap-2">
              <Avatar name={user.name} size={28} />
              <div className="min-w-0">
                <p className="truncate text-[11.5px] font-semibold">{user.name}</p>
                <p className="truncate text-[9.5px] text-muted">{ROLE_LABELS[user.role as Role]}</p>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-1">
              <span className="min-w-0 truncate rounded-full bg-white px-2 py-0.5 text-[9px] font-medium text-muted">
                {ROLE_SCOPE_LABELS[user.role as Role]}
              </span>
              <button
                onClick={logout}
                className="shrink-0 rounded-full p-1 text-muted hover:bg-white hover:text-ink"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <button onClick={logout} className="mx-auto flex rounded-full p-2 text-muted hover:bg-mist hover:text-ink" aria-label="Sign out">
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-mist">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden border-r border-ink/10 bg-white transition-[width] duration-200 lg:block",
          collapsed ? "w-[72px]" : "w-[248px]"
        )}
      >
        {navContent}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />
          <aside className="relative h-full w-[270px] border-r border-ink/10 bg-white">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 z-10 rounded-full border border-ink/15 p-1.5"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {navContent}
          </aside>
        </div>
      ) : null}

      <div className={cn("transition-[padding] duration-200", collapsed ? "lg:pl-[72px]" : "lg:pl-[248px]")}>
        <header className="sticky top-0 z-30 border-b border-ink/10 bg-white/90 backdrop-blur-md">
          <div className="flex h-[60px] items-center gap-3 px-4 lg:px-6">
            <button onClick={() => setMobileOpen(true)} className="rounded-full border border-ink/15 p-2 lg:hidden" aria-label="Open navigation">
              <Menu className="h-4 w-4" />
            </button>
            {collapsed ? (
              <button onClick={toggleCollapse} className="hidden rounded-full border border-ink/15 p-2 lg:block" aria-label="Expand sidebar">
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : null}

            <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[11.5px] text-muted sm:flex">
              <Link href="/dashboard" className="hover:text-ink">RecoverIQ</Link>
              {crumbs.map((crumb, index) => (
                <span key={crumb.href} className="flex min-w-0 items-center gap-1.5">
                  <span className="text-line-soft">/</span>
                  {index === crumbs.length - 1 ? (
                    <span className="truncate font-medium text-ink">{crumb.label}</span>
                  ) : (
                    <Link href={crumb.href} className="truncate hover:text-ink">{crumb.label}</Link>
                  )}
                </span>
              ))}
            </nav>

            <button
              type="button"
              onClick={openMenu}
              className="relative ml-auto hidden h-9 w-full max-w-[300px] items-center gap-2 rounded-full border border-ink/12 bg-mist/70 pl-9 pr-2 text-left text-[11.5px] text-muted transition-colors hover:border-ink/30 hover:bg-white sm:flex"
              aria-label="Search cases, agents, modules and actions"
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
              <span className="truncate">Search cases, agents, actions…</span>
              <kbd className="ml-auto shrink-0 rounded border border-ink/12 bg-white px-1.5 py-0.5 font-mono text-[9px] text-muted">
                ⌘K
              </kbd>
            </button>

            <div className="ml-auto flex items-center gap-1.5 sm:ml-2">
              <button
                type="button"
                onClick={openMenu}
                className="rounded-full border border-ink/12 p-2 hover:bg-mist sm:hidden"
                aria-label="Search"
              >
                <Search className="h-4 w-4" />
              </button>
              <div className="hidden items-center gap-1.5 rounded-full border border-ink/10 px-2.5 py-1 md:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-deep" />
                <span className="text-[10px] font-medium text-muted">{ROLE_LABELS[user.role as Role]}</span>
              </div>

              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative rounded-full border border-ink/12 p-2 hover:bg-mist"
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                >
                  <Bell className="h-4 w-4" />
                  {unread > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[9px] font-bold text-white">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  ) : null}
                </button>
                {notifOpen ? (
                  <div className="absolute right-0 top-11 w-[320px] overflow-hidden rounded-2xl border border-ink/15 bg-white shadow-xl">
                    <div className="flex items-center justify-between border-b border-line-soft px-4 py-3">
                      <p className="text-[12px] font-semibold">Notifications</p>
                      <button onClick={markAllRead} className="text-[10.5px] font-medium text-muted hover:text-ink">
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-[320px] overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-8 text-center text-[11.5px] text-muted">No notifications yet.</p>
                      ) : (
                        notifications.map((n) => (
                          <Link
                            key={n.id}
                            href={n.href ?? "/notifications"}
                            className={cn(
                              "block border-b border-line-soft/70 px-4 py-2.5 last:border-0 hover:bg-mist/60",
                              !n.read && "bg-lime/10"
                            )}
                          >
                            <div className="flex items-start gap-2">
                              <span className={cn("mt-1 h-1.5 w-1.5 shrink-0 rounded-full", n.read ? "bg-line-soft" : "bg-lime-deep")} />
                              <div>
                                <p className="text-[11.5px] font-semibold leading-snug">{n.title}</p>
                                <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-muted">{n.body}</p>
                                <p className="mt-1 text-[9px] text-muted/70">{timeAgo(n.createdAt)}</p>
                              </div>
                            </div>
                          </Link>
                        ))
                      )}
                    </div>
                    <Link href="/notifications" className="block border-t border-line-soft px-4 py-2.5 text-center text-[10.5px] font-medium hover:bg-mist">
                      View all notifications
                    </Link>
                  </div>
                ) : null}
              </div>

              <div className="relative" ref={userRef}>
                <button
                  onClick={() => setUserOpen((v) => !v)}
                  className="flex items-center gap-1.5 rounded-full border border-ink/12 py-1 pl-1 pr-2 hover:bg-mist"
                  aria-label="Account menu"
                  aria-expanded={userOpen}
                >
                  <Avatar name={user.name} size={28} />
                  <ChevronsUpDown className="h-3 w-3 text-muted" />
                </button>
                {userOpen ? (
                  <div className="absolute right-0 top-11 w-[240px] rounded-2xl border border-ink/15 bg-white p-3 shadow-xl">
                    <p className="text-[12.5px] font-semibold">{user.name}</p>
                    <p className="text-[10.5px] text-muted">{user.email}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <span className="rounded-full bg-mist px-2 py-0.5 text-[9.5px]">{ROLE_LABELS[user.role as Role]}</span>
                      {user.branchName ? (
                        <span className="rounded-full bg-mist px-2 py-0.5 text-[9.5px]">{user.branchName}</span>
                      ) : null}
                    </div>
                    <div className="mt-3 border-t border-line-soft pt-2">
                      <Link href="/notifications" className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11.5px] hover:bg-mist">
                        <ClipboardList className="h-3.5 w-3.5" /> Notifications
                      </Link>
                      <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] hover:bg-mist">
                        <LogOut className="h-3.5 w-3.5" /> Sign out
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-[1500px] px-4 py-5 lg:px-6 lg:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
