"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, CornerDownLeft, Loader2, Search, X, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { can, type Role } from "@/lib/constants";
import { APP_NAV } from "@/components/app/nav-items";
import { cn, formatINR } from "@/lib/utils";

export type CommandGroup = "Actions" | "Cases" | "Agents" | "Modules" | "On this page";

export interface Command {
  id: string;
  group: CommandGroup;
  label: string;
  hint?: string;
  href?: string;
  run?: () => void | Promise<void>;
  keywords?: string;
  icon?: LucideIcon;
  meta?: string;
}

export interface CommandModule {
  href: string;
  label: string;
  hint: string;
  icon: LucideIcon;
}

interface CaseHit {
  id: string;
  code: string;
  borrower: string;
  city: string;
  dpd: number;
  outstanding: number;
  risk: number;
}

interface AgentHit {
  id: string;
  name: string;
  branch: string;
  workload: number;
}

/* A module-level cache: reopening the palette should not refetch the book. */
const cache: { cases: CaseHit[] | null; agents: AgentHit[] | null; at: number } = {
  cases: null,
  agents: null,
  at: 0,
};
const CACHE_MS = 60_000;

interface MenuApi {
  open: boolean;
  openMenu: () => void;
  closeMenu: () => void;
  register: (id: string, getter: (() => Command[]) | null) => void;
  getContextual: () => Command[];
}

const MenuContext = createContext<MenuApi | null>(null);

export function useCommandMenu() {
  const ctx = useContext(MenuContext);
  if (!ctx) throw new Error("useCommandMenu must be used inside CommandMenuProvider");
  return ctx;
}

/** Let a page contribute commands that only make sense while it is mounted. */
export function useRegisterCommands(commands: Command[]) {
  const { register } = useCommandMenu();
  const latest = useRef(commands);
  latest.current = commands;
  const id = useRef(`page-${Math.random().toString(36).slice(2)}`);

  useEffect(() => {
    const key = id.current;
    register(key, () => latest.current);
    return () => register(key, null);
  }, [register]);
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable;
}

export function CommandMenuProvider({ role, children }: { role: Role; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const modules = useMemo<CommandModule[]>(
    () =>
      APP_NAV.flatMap((group) =>
        group.items
          .filter((item) => !item.permission || can(role, item.permission))
          .map((item) => ({
            href: item.href,
            label: item.label,
            hint: group.section,
            icon: item.icon,
          }))
      ),
    [role]
  );
  const writers = useRef(new Map<string, () => Command[]>());
  const pathname = usePathname();

  const register = useCallback((id: string, getter: (() => Command[]) | null) => {
    if (getter) writers.current.set(id, getter);
    else writers.current.delete(id);
  }, []);

  const getContextual = useCallback(
    () => Array.from(writers.current.values()).flatMap((getter) => getter()),
    []
  );

  const openMenu = useCallback(() => setOpen(true), []);
  const closeMenu = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
        return;
      }
      if (event.key === "/" && !meta && !event.altKey && !event.defaultPrevented && !isTyping(event.target)) {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const api = useMemo<MenuApi>(
    () => ({ open, openMenu, closeMenu, register, getContextual }),
    [open, openMenu, closeMenu, register, getContextual]
  );

  return (
    <MenuContext.Provider value={api}>
      {children}
      {open ? <CommandMenuDialog role={role} modules={modules} onClose={closeMenu} /> : null}
    </MenuContext.Provider>
  );
}

function mapCases(rows: unknown): CaseHit[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((raw) => {
    const row = raw as {
      id: string;
      caseCode?: string;
      currentOutstanding?: number;
      riskScore?: number;
      borrower?: { name?: string; city?: string } | null;
      loanAccount?: { dpd?: number } | null;
    };
    return {
      id: row.id,
      code: row.caseCode ?? "",
      borrower: row.borrower?.name ?? "",
      city: row.borrower?.city ?? "",
      dpd: row.loanAccount?.dpd ?? 0,
      outstanding: row.currentOutstanding ?? 0,
      risk: row.riskScore ?? 0,
    };
  });
}

function CommandMenuDialog({
  role,
  modules,
  onClose,
}: {
  role: Role;
  modules: CommandModule[];
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const { getContextual } = useCommandMenu();

  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [cases, setCases] = useState<CaseHit[]>(cache.cases ?? []);
  const [agents, setAgents] = useState<AgentHit[]>(cache.agents ?? []);
  const [remoteCases, setRemoteCases] = useState<CaseHit[]>([]);
  const [loading, setLoading] = useState(!cache.cases);
  const [busyId, setBusyId] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  /* Focus in, focus back, and keep the page behind still. */
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  /* The book and the floor: fetched once per minute, whoever opens first. */
  useEffect(() => {
    if (cache.cases && Date.now() - cache.at < CACHE_MS) {
      setCases(cache.cases);
      setAgents(cache.agents ?? []);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let live = true;

    async function load() {
      try {
        const [caseResponse, agentResponse] = await Promise.all([
          fetch("/api/cases?pageSize=100&sort=recent&status=ALL", { signal: controller.signal }),
          fetch("/api/agents", { signal: controller.signal }),
        ]);
        if (live && caseResponse.ok) {
          const payload = await caseResponse.json();
          const rows = mapCases(payload?.data?.rows);
          cache.cases = rows;
          setCases(rows);
        }
        if (live && agentResponse.ok) {
          const payload = await agentResponse.json();
          const rows = ((payload?.data?.agents ?? []) as Array<{
            id: string;
            name: string;
            branchName?: string;
            workload?: number;
          }>).map((agent) => ({
            id: agent.id,
            name: agent.name,
            branch: agent.branchName ?? "",
            workload: agent.workload ?? 0,
          }));
          cache.agents = rows;
          setAgents(rows);
        }
        cache.at = Date.now();
      } catch {
        /* aborted or offline: the static commands still work */
      } finally {
        if (live) setLoading(false);
      }
    }

    load();
    return () => {
      live = false;
      controller.abort();
    };
  }, []);

  /* Anything the current page contributes. */
  const contextual = getContextual();

  const needle = query.trim().toLowerCase();

  const items = useMemo(() => {
    const node: Command[] = [];

    const actions = buildActions(role, { router, toast });
    node.push(...actions.filter((item) => match(item, needle)));

    if (can(role, "cases.view")) {
      const pool = [...cases, ...remoteCases.filter((hit) => !cases.some((c) => c.id === hit.id))];
      const searched = needle
        ? pool.filter((hit) =>
            `${hit.code} ${hit.borrower} ${hit.city}`.toLowerCase().includes(needle)
          )
        : [...pool].sort((a, b) => b.risk - a.risk);
      node.push(
        ...searched.slice(0, 8).map((hit) => ({
          id: `case-${hit.id}`,
          group: "Cases" as const,
          label: `${hit.code} · ${hit.borrower}`,
          hint: `${hit.city} · ${hit.dpd} DPD · ${formatINR(hit.outstanding, { compact: true })}`,
          meta: `risk ${hit.risk}`,
          href: `/portfolio/${hit.id}`,
          keywords: hit.borrower,
        }))
      );
    }

    const searchedAgents = needle
      ? agents.filter((agent) => `${agent.name} ${agent.branch}`.toLowerCase().includes(needle))
      : agents;
    node.push(
      ...searchedAgents.slice(0, 4).map((agent) => ({
        id: `agent-${agent.id}`,
        group: "Agents" as const,
        label: agent.name,
        hint: `${agent.branch} · ${agent.workload} open cases`,
        href: `/field/agents/${agent.id}`,
        keywords: agent.branch,
      }))
    );

    node.push(
      ...modules
        .filter((module) => match({ label: module.label, hint: module.hint, keywords: module.href }, needle))
        .map((module) => ({
          id: `module-${module.href}`,
          group: "Modules" as const,
          label: module.label,
          hint: module.hint,
          href: module.href,
          icon: module.icon,
          keywords: module.href,
        }))
    );

    node.push(...contextual.filter((item) => match(item, needle)));

    return node;
  }, [role, router, toast, cases, remoteCases, agents, modules, contextual, needle]);

  const groups = useMemo(() => {
    const order: CommandGroup[] = ["Actions", "Cases", "Agents", "Modules", "On this page"];
    return order
      .map((group) => ({ group, rows: items.filter((item) => item.group === group) }))
      .filter((entry) => entry.rows.length > 0);
  }, [items]);

  /* Server-side search for cases the cached page of 100 missed. */
  useEffect(() => {
    if (needle.length < 2) {
      setRemoteCases([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/cases?q=${encodeURIComponent(query.trim())}&pageSize=8&status=ALL`,
          { signal: controller.signal }
        );
        if (!response.ok) return;
        const payload = await response.json();
        setRemoteCases(mapCases(payload?.data?.rows));
      } catch {
        /* ignore: the local matches are still shown */
      }
    }, 220);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [needle, query]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  useEffect(() => {
    document.getElementById(`command-option-${cursor}`)?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onEscape, true);
    return () => window.removeEventListener("keydown", onEscape, true);
  }, [onClose]);

  async function activate(item: Command) {
    if (item.href) {
      onClose();
      router.push(item.href);
      return;
    }
    if (!item.run) return;
    setBusyId(item.id);
    try {
      await item.run();
      onClose();
    } catch {
      toast.error("That action failed", "Nothing was changed. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((value) => (items.length ? (value + 1) % items.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((value) => (items.length ? (value - 1 + items.length) % items.length : 0));
    } else if (event.key === "Home") {
      event.preventDefault();
      setCursor(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setCursor(Math.max(0, items.length - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = items[cursor];
      if (item) activate(item);
    } else if (event.key === "Tab") {
      /* One input, one list: keep focus on the field. */
      event.preventDefault();
    }
  }

  let index = -1;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-start justify-center bg-ink/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Search and commands"
    >
      <button
        className="absolute inset-0 -z-10 cursor-default"
        onClick={onClose}
        aria-label="Close search"
        tabIndex={-1}
      />
      <div className="mt-[8vh] w-full max-w-[640px] overflow-hidden rounded-[22px] border border-ink/15 bg-white shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-ink/10 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls="command-results"
            aria-autocomplete="list"
            aria-activedescendant={items.length ? `command-option-${cursor}` : undefined}
            placeholder="Search a case, an agent, a module or an action…"
            className="h-6 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-muted/60"
            aria-label="Search cases, agents, modules and actions"
            spellCheck={false}
          />
          {loading ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted/60" /> : null}
          <button
            onClick={onClose}
            className="rounded-full border border-ink/10 p-1 text-muted hover:text-ink"
            aria-label="Close search"
          >
            <X className="h-3 w-3" />
          </button>
        </div>

        <div id="command-results" role="listbox" className="max-h-[56vh] overflow-y-auto scrollbar-thin p-2">
          {items.length === 0 ? (
            <div className="px-3 py-10 text-center">
              <p className="text-[12.5px] font-medium">Nothing matches "{query.trim()}".</p>
              <p className="mt-1 text-[11px] text-muted">
                Try a case code, a borrower name, a module, or "automate".
              </p>
            </div>
          ) : (
            groups.map((entry) => (
              <div key={entry.group} className="mb-1.5">
                <p className="px-2 py-1 font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted">
                  {entry.group}
                </p>
                {entry.rows.map((item) => {
                  index += 1;
                  const position = index;
                  const active = position === cursor;
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.id}
                      id={`command-option-${position}`}
                      role="option"
                      aria-selected={active}
                      onMouseMove={() => setCursor(position)}
                      onClick={() => activate(item)}
                      className={cn(
                        "group flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5",
                        active ? "bg-ink text-white" : "hover:bg-mist"
                      )}
                    >
                      {item.group === "Cases" ? (
                        <Avatar name={item.label.split(" · ")[1] ?? item.label} size={24} />
                      ) : item.group === "Agents" ? (
                        <Avatar name={item.label} size={24} />
                      ) : Icon ? (
                        <span
                          className={cn(
                            "grid h-6 w-6 shrink-0 place-items-center rounded-full border",
                            active ? "border-white/20 text-lime" : "border-ink/12 text-ink/60"
                          )}
                        >
                          <Icon className="h-3 w-3" />
                        </span>
                      ) : (
                        <span
                          className={cn(
                            "grid h-6 w-6 shrink-0 place-items-center rounded-full border",
                            active ? "border-white/20" : "border-ink/12"
                          )}
                        >
                          <CornerDownLeft className="h-3 w-3" />
                        </span>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className={cn("truncate text-[12px] font-medium", active && "text-white")}>
                          {item.label}
                        </p>
                        {item.hint ? (
                          <p
                            className={cn(
                              "truncate font-mono text-[9px]",
                              active ? "text-white/55" : "text-muted"
                            )}
                          >
                            {item.hint}
                          </p>
                        ) : null}
                      </div>

                      {item.meta ? (
                        <span
                          className={cn(
                            "shrink-0 font-mono text-[9px] tabular-nums",
                            active ? "text-white/55" : "text-muted/80"
                          )}
                        >
                          {item.meta}
                        </span>
                      ) : null}
                      {busyId === item.id ? (
                        <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                      ) : (
                        <ArrowRight
                          className={cn("h-3 w-3 shrink-0", active ? "text-lime" : "text-muted/40")}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-ink/10 bg-mist/50 px-4 py-2 font-mono text-[8.5px] uppercase tracking-[0.06em] text-muted">
          <span className="flex items-center gap-2">
            <CornerDownLeft className="h-3 w-3" /> open
            <span className="text-line-soft">·</span>
            ↑↓ move
            <span className="text-line-soft">·</span>
            ⌘K or esc close
          </span>
          <span aria-live="polite">
            {loading ? "loading the book" : `${items.length} results`}
          </span>
        </div>
      </div>
    </div>
  );
}

function match(item: { label: string; hint?: string; keywords?: string }, needle: string) {
  if (!needle) return true;
  return `${item.label} ${item.hint ?? ""} ${item.keywords ?? ""}`.toLowerCase().includes(needle);
}

function buildActions(
  role: Role,
  deps: { router: ReturnType<typeof useRouter>; toast: ReturnType<typeof useToast> }
): Command[] {
  const { router, toast } = deps;
  const actions: Command[] = [];

  if (can(role, "automation.run")) {
    actions.push({
      id: "action-automation",
      group: "Actions",
      label: "Run the recovery automation",
      hint: "Flag broken promises, queue follow-ups and reminders",
      keywords: "automate batch job cron",
      run: async () => {
        const response = await fetch("/api/automation/run", { method: "POST" });
        const payload = await response.json();
        if (!response.ok) {
          toast.error("Automation failed", payload.error ?? "Please try again.");
          return;
        }
        const result = payload.data;
        toast.success(
          "Automation complete",
          `${result.brokenPromises} promises · ${result.followUps} follow-ups · ${result.reminders} reminders`
        );
        router.refresh();
      },
    });
  }

  actions.push(
    {
      id: "action-read",
      group: "Actions",
      label: "Mark all notifications read",
      hint: "Clears the unread badge",
      keywords: "notifications inbox",
      run: async () => {
        await fetch("/api/notifications/read-all", { method: "POST" });
        toast.success("Notifications marked as read");
        router.refresh();
      },
    },
    {
      id: "action-copy",
      group: "Actions",
      label: "Copy a link to this page",
      hint: "Paste it to a colleague",
      keywords: "share clipboard url",
      run: async () => {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("Link copied");
      },
    },
    {
      id: "action-print",
      group: "Actions",
      label: "Print this page",
      hint: "Browser print dialog",
      keywords: "print pdf",
      run: () => {
        /* Let the overlay unmount before the print snapshot is taken. */
        window.setTimeout(() => window.print(), 80);
      },
    },
    {
      id: "action-logout",
      group: "Actions",
      label: "Sign out",
      hint: "End this session",
      keywords: "log out exit",
      run: async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.replace("/login");
        router.refresh();
      },
    }
  );

  return actions;
}
