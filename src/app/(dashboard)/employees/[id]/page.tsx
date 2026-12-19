import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/demo/store";
import { EmployeeProfileClient } from "@/components/employees/employee-profile-client";

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePermission("employees.read");
  const { id } = await params;
  const store = getDemoStore();

  const employee = store.employees.find((e) => e.id === id);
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
      isOwnProfile={session.employee_id === employee.id}
      timezone={store.settings.timezone}
    />
  );
}
