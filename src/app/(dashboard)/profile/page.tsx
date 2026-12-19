import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { EmployeeProfileClient } from "@/components/employees/employee-profile-client";

export default async function MyProfilePage() {
  const session = await requireSession();
  const store = await getWorkspaceData(session);

  const employee = store.employees.find((e) => e.id === session.employee_id);
  if (!employee) {
    notFound();
  }

  return (
    <EmployeeProfileClient
      initialEmployee={employee}
      departments={store.departments}
      roles={store.roles}
      allEmployees={store.employees}
      permissions={session.permissions}
      isSuperAdmin={session.role.slug === "super_admin"}
      isOwnProfile={true}
      timezone={store.settings.timezone}
    />
  );
}
