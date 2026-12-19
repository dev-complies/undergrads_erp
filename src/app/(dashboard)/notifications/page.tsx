import { requireSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/demo/store";
import { hasPermission } from "@/lib/rbac/permissions";
import { NotificationsClient } from "@/components/notifications/notifications-client";

export default async function NotificationsPage() {
  const session = await requireSession();
  const store = getDemoStore();

  const myNotifications = store.notifications.filter(
    (n) => n.recipient_membership_id === session.membership_id
  );

  return (
    <NotificationsClient
      initialNotifications={myNotifications}
      initialAnnouncements={store.announcements}
      canManageAnnouncements={hasPermission(session, "announcements.manage")}
    />
  );
}
