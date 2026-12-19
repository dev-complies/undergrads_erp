import { requirePermission } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { RolesClient } from "@/components/roles/roles-client";

export default async function RolesPage() {
  const session = await requirePermission("roles.manage");
  const store = await getWorkspaceData(session);

  return (
    <RolesClient
      initialRoles={store.roles}
      currentRoleId={session.role.id}
      isSuperAdmin={session.role.slug === "super_admin"}
    />
  );
}
