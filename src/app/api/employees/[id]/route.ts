import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  canEditEmployeeSection,
  hasPermission,
} from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import {
  employeeCreateSchema,
  employeeSelfUpdateSchema,
} from "@/lib/validations/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();

  if (isDemoMode()) {
    const store = getDemoStore();
    const idx = store.employees.findIndex((e) => e.id === id);

    if (idx === -1) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    const existing = store.employees[idx];

    if (body.action === "deactivate" || body.action === "reactivate") {
      if (!hasPermission(session, "employees.deactivate")) {
        return NextResponse.json(
          { error: "Forbidden: missing employees.deactivate permission" },
          { status: 403 }
        );
      }
      if (session.employee_id === id && body.action === "deactivate") {
        return NextResponse.json(
          { error: "You cannot deactivate your own account." },
          { status: 400 }
        );
      }

      const nextStatus =
        body.action === "deactivate" ? "terminated" : "active";
      store.employees[idx] = {
        ...existing,
        employment_status: nextStatus,
        updated_at: new Date().toISOString(),
      };

      appendDemoAuditLog({
        actor_membership_id: session.membership_id,
        actor_name: session.full_name,
        action:
          body.action === "deactivate"
            ? "employee.deactivated"
            : "employee.reactivated",
        entity_type: "employee",
        entity_id: id,
        summary: `${
          body.action === "deactivate" ? "Deactivated" : "Reactivated"
        } ${existing.full_name} (${existing.employee_code})`,
      });

      return NextResponse.json({ employee: store.employees[idx] });
    }

    const isAdminUpdate = canEditEmployeeSection(session, id, "administrative");
    const isSelfUpdate = canEditEmployeeSection(session, id, "personal");

    if (!isAdminUpdate && !isSelfUpdate) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (isAdminUpdate && body.mode === "administrative") {
      const parsed = employeeCreateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Validation failed" },
          { status: 400 }
        );
      }
      const d = parsed.data;
      const skillsArray = (d.skills ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const nextRoleId =
        session.employee_id === id ? existing.role_id : d.role_id;

      store.employees[idx] = {
        ...existing,
        employee_code: d.employee_code.toUpperCase(),
        full_name: d.full_name,
        work_email: d.work_email.toLowerCase(),
        phone: d.phone || null,
        designation: d.designation,
        department_id: d.department_id || null,
        reporting_manager_id: d.reporting_manager_id || null,
        joining_date: d.joining_date,
        employment_type: d.employment_type,
        employment_status: d.employment_status,
        role_id: nextRoleId,
        skills: skillsArray,
        bio: d.bio || null,
        updated_at: new Date().toISOString(),
      };

      appendDemoAuditLog({
        actor_membership_id: session.membership_id,
        actor_name: session.full_name,
        action: "employee.updated",
        entity_type: "employee",
        entity_id: id,
        summary: `Updated employment record for ${store.employees[idx].full_name}`,
      });

      return NextResponse.json({ employee: store.employees[idx] });
    }

    const parsedSelf = employeeSelfUpdateSchema.safeParse(body);
    if (!parsedSelf.success) {
      return NextResponse.json(
        { error: parsedSelf.error.issues[0]?.message ?? "Validation failed" },
        { status: 400 }
      );
    }

    const skillsArray = (parsedSelf.data.skills ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    store.employees[idx] = {
      ...existing,
      phone: parsedSelf.data.phone || null,
      skills: skillsArray,
      bio: parsedSelf.data.bio || null,
      updated_at: new Date().toISOString(),
    };

    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: "profile.updated",
      entity_type: "employee",
      entity_id: id,
      summary: `${existing.full_name} updated personal profile information`,
    });

    return NextResponse.json({ employee: store.employees[idx] });
  }

  // Live Supabase mode
  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();

  const { data: existing } = await supabase
    .from("employees")
    .select("*")
    .eq("id", id)
    .eq("organization_id", session.organization_id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  if (body.action === "deactivate" || body.action === "reactivate") {
    if (!hasPermission(session, "employees.deactivate")) {
      return NextResponse.json(
        { error: "Forbidden: missing employees.deactivate permission" },
        { status: 403 }
      );
    }
    if (session.employee_id === id && body.action === "deactivate") {
      return NextResponse.json(
        { error: "You cannot deactivate your own account." },
        { status: 400 }
      );
    }

    const nextStatus = body.action === "deactivate" ? "terminated" : "active";
    const { data: updated, error } = await admin
      .from("employees")
      .update({ employment_status: nextStatus })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (existing.membership_id) {
      await admin
        .from("organization_memberships")
        .update({
          status: body.action === "deactivate" ? "inactive" : "active",
          deactivated_at:
            body.action === "deactivate" ? new Date().toISOString() : null,
        })
        .eq("id", existing.membership_id);
    }

    await recordAuditLog(session, {
      action:
        body.action === "deactivate"
          ? "employee.deactivated"
          : "employee.reactivated",
      entity_type: "employee",
      entity_id: id,
      summary: `${
        body.action === "deactivate" ? "Deactivated" : "Reactivated"
      } ${existing.full_name} (${existing.employee_code})`,
    });

    return NextResponse.json({ employee: updated });
  }

  const isAdminUpdate = canEditEmployeeSection(session, id, "administrative");
  const isSelfUpdate = canEditEmployeeSection(session, id, "personal");

  if (!isAdminUpdate && !isSelfUpdate) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (isAdminUpdate && body.mode === "administrative") {
    const parsed = employeeCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Validation failed" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const skillsArray = (d.skills ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const { data: updated, error } = await admin
      .from("employees")
      .update({
        employee_code: d.employee_code.toUpperCase(),
        full_name: d.full_name,
        work_email: d.work_email.toLowerCase(),
        phone: d.phone || null,
        designation: d.designation,
        department_id: d.department_id || null,
        reporting_manager_id: d.reporting_manager_id || null,
        joining_date: d.joining_date,
        employment_type: d.employment_type,
        employment_status: d.employment_status,
        skills: skillsArray,
        bio: d.bio || null,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (existing.membership_id && session.employee_id !== id) {
      await admin
        .from("membership_roles")
        .delete()
        .eq("membership_id", existing.membership_id);
      await admin.from("membership_roles").insert({
        membership_id: existing.membership_id,
        role_id: d.role_id,
        assigned_by: session.membership_id,
      });
    }

    await recordAuditLog(session, {
      action: "employee.updated",
      entity_type: "employee",
      entity_id: id,
      summary: `Updated employment record for ${updated.full_name}`,
    });

    return NextResponse.json({ employee: { ...updated, role_id: d.role_id } });
  }

  const parsedSelf = employeeSelfUpdateSchema.safeParse(body);
  if (!parsedSelf.success) {
    return NextResponse.json(
      { error: parsedSelf.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 }
    );
  }

  const skillsArray = (parsedSelf.data.skills ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const { data: updated, error } = await supabase
    .from("employees")
    .update({
      phone: parsedSelf.data.phone || null,
      skills: skillsArray,
      bio: parsedSelf.data.bio || null,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordAuditLog(session, {
    action: "profile.updated",
    entity_type: "employee",
    entity_id: id,
    summary: `${existing.full_name} updated personal profile information`,
  });

  return NextResponse.json({ employee: updated });
}
