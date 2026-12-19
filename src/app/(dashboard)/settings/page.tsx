import { requirePermission } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { SettingsClient } from "@/components/settings/settings-client";

export default async function SettingsPage() {
  const session = await requirePermission("settings.manage");
  const store = await getWorkspaceData(session);

  return (
    <SettingsClient
      initialOrganization={store.organization}
      initialSettings={store.settings}
    />
  );
}
