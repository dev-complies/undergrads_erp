import { requireSession } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { hasPermission } from "@/lib/rbac/permissions";
import { AttendanceClient } from "@/components/attendance/attendance-client";

export default async function AttendancePage() {
  const session = await requireSession();
  const store = await getWorkspaceData(session);
  const isAdmin = hasPermission(session, "dashboard.admin");
  const superAdminRoleIds = new Set(
    store.roles.filter((r) => r.slug === "super_admin").map((r) => r.id)
  );
  const visibleEmployees = isAdmin
    ? store.employees.filter((e) => !superAdminRoleIds.has(e.role_id))
    : store.employees;

  return (
    <AttendanceClient
      initialRecords={store.attendanceRecords}
      employees={visibleEmployees}
      currentEmployeeId={session.employee_id}
      canViewAll={isAdmin}
      timezone={store.settings.timezone}
    />
  );
}
