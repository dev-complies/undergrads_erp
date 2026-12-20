import { requireSession } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { MessengerClient } from "@/components/messenger/messenger-client";

export default async function MessengerPage() {
  const session = await requireSession();
  const store = await getWorkspaceData(session);

  return (
    <MessengerClient
      initialMessages={store.directMessages}
      employees={store.employees}
      currentEmployeeId={session.employee_id}
      currentUserName={session.full_name}
      currentRoleName={session.role.name}
      timezone={store.settings.timezone}
    />
  );
}
