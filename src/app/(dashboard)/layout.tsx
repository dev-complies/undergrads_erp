import { requireSession } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/demo/store";
import { AppShell } from "@/components/layout/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  const store = getDemoStore();

  const notifications = store.notifications.filter(
    (n) => n.recipient_membership_id === session.membership_id
  );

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
      notifications={notifications}
      employees={employees}
      departments={departments}
    >
      {children}
    </AppShell>
  );
}
