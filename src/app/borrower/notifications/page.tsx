import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { NotificationsList } from "@/components/app/notifications-list";

export const metadata: Metadata = { title: "Notifications" };

export default async function BorrowerNotificationsPage() {
  const user = await requireUser("/borrower/notifications");
  if (user.role !== "BORROWER") redirect("/dashboard");

  const items = await db.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 60,
  });

  return (
    <div className="mx-auto w-full max-w-[860px] px-4 py-8 lg:px-6">
      <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">Your account</p>
      <h1 className="mt-1 text-[clamp(1.8rem,3vw,2.3rem)] font-medium leading-[1.03]">Notifications</h1>
      <p className="mt-1.5 text-[12px] text-muted">Approval decisions and repayment updates appear here.</p>
      <div className="mt-5">
        <NotificationsList
          items={items.map((item) => ({
            id: item.id,
            title: item.title,
            body: item.body,
            kind: item.kind,
            read: item.read,
            href: item.href,
            createdAt: item.createdAt.toISOString(),
          }))}
        />
      </div>
    </div>
  );
}
