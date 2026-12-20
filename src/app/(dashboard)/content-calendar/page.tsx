import { requireSession } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { hasPermission } from "@/lib/rbac/permissions";
import { ContentCalendarClient } from "@/components/calendar/content-calendar-client";

export default async function ContentCalendarPage() {
  const session = await requireSession();
  const store = await getWorkspaceData(session);
  const isAdmin = hasPermission(session, "dashboard.admin");

  return (
    <ContentCalendarClient
      initialClients={store.clients}
      initialItems={store.contentCalendarItems}
      employees={store.employees}
      canManageClients={isAdmin}
      canDeleteRows={isAdmin}
      currentUserName={session.full_name}
    />
  );
}
