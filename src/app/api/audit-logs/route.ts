import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { getWorkspaceData } from "@/lib/data/workspace";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "audit_logs.read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const store = await getWorkspaceData(session);
  return NextResponse.json({ auditLogs: store.auditLogs });
}
