import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { departmentSchema } from "@/lib/validations/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "departments.manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json();

  if (isDemoMode()) {
    const store = getDemoStore();
    const idx = store.departments.findIndex((d) => d.id === id);
    if (idx === -1) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    if (body.status === "archived" || body.status === "active") {
      store.departments[idx] = {
        ...store.departments[idx],
        status: body.status,
        updated_at: new Date().toISOString(),
      };
      appendDemoAuditLog({
        actor_membership_id: session.membership_id,
        actor_name: session.full_name,
        action: `department.${body.status}`,
        entity_type: "department",
        entity_id: id,
        summary: `${body.status === "archived" ? "Archived" : "Restored"} department ${store.departments[idx].name}`,
      });
      return NextResponse.json({ department: store.departments[idx] });
    }

    const parsed = departmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Validation failed" },
        { status: 400 }
      );
    }

    store.departments[idx] = {
      ...store.departments[idx],
      name: parsed.data.name,
      code: parsed.data.code,
      description: parsed.data.description || null,
      lead_membership_id: parsed.data.lead_membership_id || null,
      updated_at: new Date().toISOString(),
    };

    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: "department.updated",
      entity_type: "department",
      entity_id: id,
      summary: `Updated department ${store.departments[idx].name}`,
    });

    return NextResponse.json({ department: store.departments[idx] });
  }

  const supabase = await createSupabaseServerClient();

  if (body.status === "archived" || body.status === "active") {
    const { data: dept, error } = await supabase
      .from("departments")
      .update({ status: body.status })
      .eq("id", id)
      .eq("organization_id", session.organization_id)
      .select("*")
      .single();

    if (error || !dept) {
      return NextResponse.json(
        { error: error?.message ?? "Department not found" },
        { status: 404 }
      );
    }

    await recordAuditLog(session, {
      action: `department.${body.status}`,
      entity_type: "department",
      entity_id: id,
      summary: `${body.status === "archived" ? "Archived" : "Restored"} department ${dept.name}`,
    });

    return NextResponse.json({ department: dept });
  }

  const parsed = departmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 }
    );
  }

  const { data: dept, error } = await supabase
    .from("departments")
    .update({
      name: parsed.data.name,
      code: parsed.data.code,
      description: parsed.data.description || null,
      lead_membership_id: parsed.data.lead_membership_id || null,
    })
    .eq("id", id)
    .eq("organization_id", session.organization_id)
    .select("*")
    .single();

  if (error || !dept) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to update department" },
      { status: 400 }
    );
  }

  await recordAuditLog(session, {
    action: "department.updated",
    entity_type: "department",
    entity_id: id,
    summary: `Updated department ${dept.name}`,
  });

  return NextResponse.json({ department: dept });
}
