import { requireSession } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { hasPermission } from "@/lib/rbac/permissions";
import { NotificationsClient } from "@/components/notifications/notifications-client";

export default async function NotificationsPage() {
  const session = await requireSession();
  const store = await getWorkspaceData(session);

  const myNotifications = store.notifications;

  return (
    <NotificationsClient
      initialNotifications={myNotifications}
      initialAnnouncements={store.announcements}
      canManageAnnouncements={hasPermission(session, "announcements.manage")}
    />
  );
}
