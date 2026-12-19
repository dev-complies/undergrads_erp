import { requireSession } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { AppShell } from "@/components/layout/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  const store = await getWorkspaceData(session);

  const notifications = store.notifications;

  const employees = store.employees.map((e) => ({
    id: e.id,
    full_name: e.full_name,
    designation: e.designation,
    employee_code: e.employee_code,
  }));

  const departments = store.departments
    .filter((d) => d.status === "active")
    .map((d) => ({ id: d.id, name: d.name, code: d.code }));

  return (
    <AppShell
      session={session}
      workspace={store}
      notifications={notifications}
      employees={employees}
      departments={departments}
    >
      {children}
    </AppShell>
  );
}
