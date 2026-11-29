"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { EmptyState } from "@/components/ui/empty";
import { cn, timeAgo } from "@/lib/utils";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  kind: string;
  read: boolean;
  href: string | null;
  createdAt: string;
}

export function NotificationsList({ items }: { items: NotificationItem[] }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function markAll() {
    setLoading(true);
    await fetch("/api/notifications/read-all", { method: "POST" });
    toast.success("All notifications marked as read");
    router.refresh();
    setLoading(false);
  }

  async function markOne(id: string) {
    await fetch(`/api/notifications/${id}/read`, { method: "POST" });
    router.refresh();
  }

  return (
    <div className="rounded-[24px] border border-ink/15 bg-white">
      <div className="flex items-center justify-between border-b border-line-soft px-5 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold">Notifications</h2>
          <p className="text-[10.5px] text-muted">{items.filter((i) => !i.read).length} unread · {items.length} total</p>
        </div>
        <Button variant="outline" size="sm" onClick={markAll} loading={loading}>
          <CheckCheck className="h-3.5 w-3.5" /> Mark all read
        </Button>
      </div>
      {items.length === 0 ? (
        <EmptyState title="No notifications" body="Operational alerts and assignments will appear here." icon={<Bell className="h-5 w-5" />} />
      ) : (
        <div>
          {items.map((item) => (
            <div key={item.id} className={cn("flex items-start gap-3 border-b border-line-soft/70 px-5 py-3 last:border-0", !item.read && "bg-lime/10")}>
              <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", item.read ? "bg-line-soft" : "bg-lime-deep")} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[12px] font-semibold">{item.title}</p>
                  <span className="rounded-full bg-mist px-2 py-0.5 text-[8.5px] uppercase tracking-wider text-muted">{item.kind}</span>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{item.body}</p>
                <p className="mt-1 text-[9px] text-muted/70">{timeAgo(item.createdAt)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {item.href ? (
                  <Link href={item.href} className="rounded-full border border-ink/10 px-2.5 py-1 text-[10px] font-medium hover:bg-mist">
                    Open
                  </Link>
                ) : null}
                {!item.read ? (
                  <button onClick={() => markOne(item.id)} className="rounded-full border border-ink/10 px-2.5 py-1 text-[10px] hover:bg-mist">
                    Mark read
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
