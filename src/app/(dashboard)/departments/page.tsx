import { requireSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/demo/store";
import { hasPermission } from "@/lib/rbac/permissions";
import { DepartmentsClient } from "@/components/departments/departments-client";

export default async function DepartmentsPage() {
  const session = await requireSession();
  const store = getDemoStore();

  return (
    <DepartmentsClient
      initialDepartments={store.departments}
      employees={store.employees}
      canManage={hasPermission(session, "departments.manage")}
    />
  );
}
