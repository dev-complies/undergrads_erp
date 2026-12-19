import { requirePermission } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/demo/store";
import { SettingsClient } from "@/components/settings/settings-client";

export default async function SettingsPage() {
  await requirePermission("settings.manage");
  const store = getDemoStore();

  return (
    <SettingsClient
      initialOrganization={store.organization}
      initialSettings={store.settings}
    />
  );
}
