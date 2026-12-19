import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  canEditEmployeeSection,
  hasPermission,
} from "@/lib/rbac/permissions";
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
  const store = getDemoStore();
  const idx = store.employees.findIndex((e) => e.id === id);

  if (idx === -1) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  const existing = store.employees[idx];
  const body = await request.json();

  // Deactivation / Reactivation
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

  // Administrative full update vs Personal self-service update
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

    // Prevent self-role elevation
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

  // Personal / self-service update (restricted to phone, skills, bio)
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
