import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { approvalSchema } from "@/lib/validations/schemas";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "employees.update")) {
    return NextResponse.json(
      { error: "Only Admin can approve or reject signup requests" },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = approvalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid approval request" },
      { status: 400 }
    );
  }

  const { employee_id, action } = parsed.data;

  if (isDemoMode()) {
    const store = getDemoStore();
    const emp = store.employees.find((e) => e.id === employee_id);
    if (!emp) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }
    emp.employment_status = action === "approve" ? "active" : "terminated";
    emp.updated_at = new Date().toISOString();
    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: action === "approve" ? "employee.approved" : "employee.rejected",
      entity_type: "employee",
      entity_id: emp.id,
      summary: `${action === "approve" ? "Approved" : "Rejected"} signup request for ${emp.full_name}`,
    });
    return NextResponse.json({ employee: emp });
  }

  const admin = createSupabaseAdminClient();
  const { data: emp } = await admin
    .from("employees")
    .select("*")
    .eq("id", employee_id)
    .eq("organization_id", session.organization_id)
    .single();

  if (!emp) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  const nextEmpStatus = action === "approve" ? "active" : "terminated";
  const nextMemStatus = action === "approve" ? "active" : "rejected";

  const { data: updatedEmp, error: empErr } = await admin
    .from("employees")
    .update({ employment_status: nextEmpStatus })
    .eq("id", employee_id)
    .select("*")
    .single();

  if (empErr || !updatedEmp) {
    return NextResponse.json(
      { error: empErr?.message ?? "Unable to update employee status" },
      { status: 400 }
    );
  }

  if (emp.membership_id) {
    await admin
      .from("organization_memberships")
      .update({ status: nextMemStatus })
      .eq("id", emp.membership_id);

    if (action === "approve") {
      await admin.from("notifications").insert({
        organization_id: session.organization_id,
        recipient_membership_id: emp.membership_id,
        title: "Workspace Access Approved",
        body: `Welcome to UnderGrads OS! Your Associate account has been approved by ${session.full_name}.`,
        category: "employee",
        action_url: "/",
      });
    }
  }

  await recordAuditLog(session, {
    action: action === "approve" ? "employee.approved" : "employee.rejected",
    entity_type: "employee",
    entity_id: emp.id,
    summary: `${action === "approve" ? "Approved" : "Rejected"} signup request for ${emp.full_name} (${emp.work_email})`,
  });

  return NextResponse.json({ employee: updatedEmp });
}
