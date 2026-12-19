import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { getDemoStore } from "@/lib/demo/store";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "audit_logs.read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const store = getDemoStore();
  return NextResponse.json({ auditLogs: store.auditLogs });
}
