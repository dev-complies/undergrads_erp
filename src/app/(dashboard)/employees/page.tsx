import { Suspense } from "react";
import { requirePermission } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { hasPermission } from "@/lib/rbac/permissions";
import { EmployeeDirectoryClient } from "@/components/employees/employee-directory-client";

export default async function EmployeesPage() {
  const session = await requirePermission("employees.read");
  const store = await getWorkspaceData(session);

  return (
    <Suspense fallback={<div className="text-xs text-muted-foreground">Loading directory...</div>}>
      <EmployeeDirectoryClient
        initialEmployees={store.employees}
        initialInvitations={
          hasPermission(session, "employees.invite") ? store.invitations : []
        }
        departments={store.departments}
        roles={store.roles}
        permissions={session.permissions}
        isSuperAdmin={session.role.slug === "super_admin"}
        actorRolePriority={session.role.priority}
        currentEmployeeId={session.employee_id}
        timezone={store.settings.timezone}
      />
    </Suspense>
  );
}
