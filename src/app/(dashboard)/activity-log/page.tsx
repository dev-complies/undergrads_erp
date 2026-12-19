import { requirePermission } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/demo/store";
import { AuditLogsClient } from "@/components/audit/audit-logs-client";

export default async function ActivityLogPage() {
  await requirePermission("audit_logs.read");
  const store = getDemoStore();

  return (
    <AuditLogsClient
      logs={store.auditLogs}
      timezone={store.settings.timezone}
      timeFormat={store.settings.time_format}
    />
  );
}
