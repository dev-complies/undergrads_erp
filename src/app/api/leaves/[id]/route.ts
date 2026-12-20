import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { reviewLeaveSchema } from "@/lib/validations/schemas";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const parsed = reviewLeaveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid leave action" },
      { status: 400 }
    );
  }

  const { action, review_note } = parsed.data;
  const isAdmin = hasPermission(session, "dashboard.admin");

  if ((action === "approve" || action === "reject") && !isAdmin) {
    return NextResponse.json(
      { error: "Only Admin can approve or reject leave requests" },
      { status: 403 }
    );
  }

  const nextStatus =
    action === "approve"
      ? "Approved"
      : action === "reject"
      ? "Rejected"
      : "Cancelled";

  if (isDemoMode()) {
    const store = getDemoStore();
    const leave = store.leaveRequests.find((l) => l.id === id);
    if (!leave) {
      return NextResponse.json(
        { error: "Leave request not found" },
        { status: 404 }
      );
    }
    if (action === "cancel" && leave.employee_id !== session.employee_id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    leave.status = nextStatus;
    leave.reviewed_by = action === "cancel" ? null : session.full_name;
    leave.reviewed_at = action === "cancel" ? null : new Date().toISOString();
    leave.review_note = review_note || null;
    leave.updated_at = new Date().toISOString();

    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: `leave.${action}`,
      entity_type: "leave_request",
      entity_id: leave.id,
      summary: `${session.full_name} marked leave request ${nextStatus}`,
    });
    return NextResponse.json({ leave });
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase
    .from("leave_requests")
    .select("*")
    .eq("id", id)
    .eq("organization_id", session.organization_id)
    .single();

  if (!existing) {
    return NextResponse.json(
      { error: "Leave request not found" },
      { status: 404 }
    );
  }

  if (action === "cancel" && existing.employee_id !== session.employee_id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: updated, error } = await supabase
    .from("leave_requests")
    .update({
      status: nextStatus,
      reviewed_by: action === "cancel" ? null : session.full_name,
      reviewed_at: action === "cancel" ? null : new Date().toISOString(),
      review_note: review_note || null,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to update leave request" },
      { status: 400 }
    );
  }

  if (action === "approve" || action === "reject") {
    const admin = createSupabaseAdminClient();
    const { data: emp } = await admin
      .from("employees")
      .select("membership_id")
      .eq("id", existing.employee_id)
      .maybeSingle();

    if (emp?.membership_id) {
      await admin.from("notifications").insert({
        organization_id: session.organization_id,
        recipient_membership_id: emp.membership_id,
        title: `Leave Request ${nextStatus}`,
        body: `Your ${existing.leave_type} (${existing.start_date} to ${existing.end_date}) was ${nextStatus.toLowerCase()} by ${session.full_name}.`,
        category: "employee",
        action_url: "/leaves",
      });
    }
  }

  await recordAuditLog(session, {
    action: `leave.${action}`,
    entity_type: "leave_request",
    entity_id: id,
    summary: `${session.full_name} marked leave request ${nextStatus}`,
  });

  return NextResponse.json({ leave: updated });
}
