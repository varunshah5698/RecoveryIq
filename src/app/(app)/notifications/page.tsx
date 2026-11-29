import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/app/page-header";
import { NotificationsList } from "@/components/app/notifications-list";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requireUser("/notifications");
  const items = await db.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 60,
  });

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Notifications"
        description="Assignments, payments, broken promises, compliance alerts and portfolio signals for your role."
      />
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
  );
}
