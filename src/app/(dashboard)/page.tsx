import { requireSession } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { hasPermission } from "@/lib/rbac/permissions";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { EmployeeDashboard } from "@/components/dashboard/employee-dashboard";

export default async function OverviewPage() {
  const session = await requireSession();
  const store = await getWorkspaceData(session);

  if (hasPermission(session, "dashboard.admin")) {
    return (
      <AdminDashboard
        session={session}
        employees={store.employees}
        departments={store.departments}
        invitations={store.invitations}
        announcements={store.announcements}
        auditLogs={store.auditLogs}
        settings={store.settings}
      />
    );
  }

  const currentEmployee =
    store.employees.find((e) => e.id === session.employee_id) ?? null;
  const department = currentEmployee?.department_id
    ? store.departments.find((d) => d.id === currentEmployee.department_id) ?? null
    : null;
  const manager = currentEmployee?.reporting_manager_id
    ? store.employees.find((e) => e.id === currentEmployee.reporting_manager_id) ??
      null
    : null;
  const notifications = store.notifications.filter(
    (n) => n.recipient_membership_id === session.membership_id
  );

  return (
    <EmployeeDashboard
      session={session}
      employee={currentEmployee}
      department={department}
      manager={manager}
      announcements={store.announcements}
      notifications={notifications}
      settings={store.settings}
    />
  );
}
