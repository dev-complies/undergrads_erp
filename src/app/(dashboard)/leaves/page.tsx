import { requireSession } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { hasPermission } from "@/lib/rbac/permissions";
import { LeavesClient } from "@/components/leaves/leaves-client";

export default async function LeavesPage() {
  const session = await requireSession();
  const store = await getWorkspaceData(session);

  return (
    <LeavesClient
      initialLeaves={store.leaveRequests}
      employees={store.employees}
      currentEmployeeId={session.employee_id}
      isAdmin={hasPermission(session, "dashboard.admin")}
    />
  );
}
