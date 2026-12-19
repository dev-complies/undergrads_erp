import { requirePermission } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/demo/store";
import { RolesClient } from "@/components/roles/roles-client";

export default async function RolesPage() {
  const session = await requirePermission("roles.manage");
  const store = getDemoStore();

  return (
    <RolesClient
      initialRoles={store.roles}
      currentRoleId={session.role.id}
      isSuperAdmin={session.role.slug === "super_admin"}
    />
  );
}
