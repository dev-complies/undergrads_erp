import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { createLeaveSchema } from "@/lib/validations/schemas";
import type { LeaveRequest } from "@/types/database";

function computeDaysCount(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  const diff = Math.round(
    (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
  );
  return Math.max(1, diff + 1);
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.employee_id) {
    return NextResponse.json(
      { error: "Employee profile required to apply for leave" },
      { status: 400 }
    );
  }

  const body = await request.json();
  const parsed = createLeaveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid leave application" },
      { status: 400 }
    );
  }

  const { leave_type, start_date, end_date, reason } = parsed.data;
  const days_count = computeDaysCount(start_date, end_date);

  if (isDemoMode()) {
    const store = getDemoStore();
    const now = new Date().toISOString();
    const leave: LeaveRequest = {
      id: `lv-${Date.now()}`,
      organization_id: session.organization_id,
      employee_id: session.employee_id,
      leave_type,
      start_date,
      end_date,
      days_count,
      reason,
      status: "Pending",
      reviewed_by: null,
      reviewed_at: null,
      review_note: null,
      created_at: now,
      updated_at: now,
    };
    store.leaveRequests.unshift(leave);
    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: "leave.submitted",
      entity_type: "leave_request",
      entity_id: leave.id,
      summary: `${session.full_name} applied for ${leave_type} (${days_count}d)`,
    });
    return NextResponse.json({ leave }, { status: 201 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: leave, error } = await supabase
    .from("leave_requests")
    .insert({
      organization_id: session.organization_id,
      employee_id: session.employee_id,
      leave_type,
      start_date,
      end_date,
      days_count,
      reason,
      status: "Pending",
    })
    .select("*")
    .single();

  if (error || !leave) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to submit leave application" },
      { status: 400 }
    );
  }

  // Notify Admins
  const admin = createSupabaseAdminClient();
  const { data: adminRole } = await admin
    .from("roles")
    .select("id")
    .eq("organization_id", session.organization_id)
    .eq("slug", "super_admin")
    .maybeSingle();

  if (adminRole) {
    const { data: adminMembers } = await admin
      .from("membership_roles")
      .select("membership_id")
      .eq("role_id", adminRole.id);

    if (adminMembers && adminMembers.length > 0) {
      await admin.from("notifications").insert(
        adminMembers.map((m) => ({
          organization_id: session.organization_id,
          recipient_membership_id: m.membership_id,
          title: "New Leave Request",
          body: `${session.full_name} requested ${leave_type} (${days_count} day${days_count > 1 ? "s" : ""}, ${start_date} to ${end_date}).`,
          category: "employee",
          action_url: "/leaves",
        }))
      );
    }
  }

  await recordAuditLog(session, {
    action: "leave.submitted",
    entity_type: "leave_request",
    entity_id: leave.id,
    summary: `${session.full_name} applied for ${leave_type} (${start_date} to ${end_date})`,
  });

  return NextResponse.json({ leave }, { status: 201 });
}
