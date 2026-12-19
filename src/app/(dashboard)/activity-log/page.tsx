import { requirePermission } from "@/lib/auth/session";
import { getWorkspaceData } from "@/lib/data/workspace";
import { AuditLogsClient } from "@/components/audit/audit-logs-client";

export default async function ActivityLogPage() {
  const session = await requirePermission("audit_logs.read");
  const store = await getWorkspaceData(session);

  return (
    <AuditLogsClient
      logs={store.auditLogs}
      timezone={store.settings.timezone}
      timeFormat={store.settings.time_format}
    />
  );
}
