import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getWorkspaceData, recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { employeeCreateSchema } from "@/lib/validations/schemas";

function generateTempPassword(): string {
  const partA = crypto.randomBytes(3).toString("hex").toUpperCase();
  const partB = crypto.randomBytes(3).toString("hex");
  return `UG-${partA}-${partB}`;
}

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "employees.read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const data = await getWorkspaceData(session);
  return NextResponse.json({
    employees: data.employees,
    departments: data.departments,
    roles: data.roles,
    invitations: data.invitations,
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "employees.create")) {
    return NextResponse.json(
      { error: "Forbidden: missing employees.create permission" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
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
    const tempPassword = generateTempPassword();

    if (isDemoMode()) {
      const store = getDemoStore();
      const targetRole = store.roles.find((r) => r.id === d.role_id);
      if (!targetRole) {
        return NextResponse.json(
          { error: "Selected application role does not exist" },
          { status: 400 }
        );
      }

      if (
        session.role.slug !== "super_admin" &&
        targetRole.priority <= session.role.priority
      ) {
        return NextResponse.json(
          {
            error:
              "Forbidden: you cannot assign a role with equal or higher privilege than your own.",
          },
          { status: 403 }
        );
      }

      if (
        store.employees.some(
          (e) => e.employee_code.toLowerCase() === d.employee_code.toLowerCase()
        )
      ) {
        return NextResponse.json(
          { error: "Employee ID already exists" },
          { status: 409 }
        );
      }
      if (
        store.employees.some(
          (e) => e.work_email.toLowerCase() === d.work_email.toLowerCase()
        )
      ) {
        return NextResponse.json(
          { error: "Work email already exists" },
          { status: 409 }
        );
      }

      const newEmployee = {
        id: `emp-${Date.now()}`,
        organization_id: store.organization.id,
        membership_id: `mem-${Date.now()}`,
        employee_code: d.employee_code.toUpperCase(),
        full_name: d.full_name,
        work_email: d.work_email.toLowerCase(),
        phone: d.phone || null,
        avatar_url: null,
        designation: d.designation,
        department_id: d.department_id || null,
        reporting_manager_id: d.reporting_manager_id || null,
        joining_date: d.joining_date,
        employment_type: d.employment_type,
        employment_status: d.employment_status,
        role_id: d.role_id,
        skills: skillsArray,
        bio: d.bio || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      store.credentials[newEmployee.work_email] = tempPassword;
      store.employees.unshift(newEmployee);

      appendDemoAuditLog({
        actor_membership_id: session.membership_id,
        actor_name: session.full_name,
        action: "employee.created",
        entity_type: "employee",
        entity_id: newEmployee.id,
        summary: `Created employee ${newEmployee.full_name} (${newEmployee.employee_code}) with generated login credentials`,
        metadata: {
          designation: newEmployee.designation,
          employment_type: newEmployee.employment_type,
          role: targetRole.name,
        },
      });

      return NextResponse.json(
        {
          employee: newEmployee,
          generatedCredentials: {
            email: newEmployee.work_email,
            password: tempPassword,
          },
        },
        { status: 201 }
      );
    }

    // Live Supabase PostgreSQL + Auth creation
    const supabase = await createSupabaseServerClient();
    const admin = createSupabaseAdminClient();
    const orgId = session.organization_id;

    const { data: targetRole } = await supabase
      .from("roles")
      .select("id, name, slug, priority")
      .eq("id", d.role_id)
      .eq("organization_id", orgId)
      .maybeSingle();

    if (!targetRole) {
      return NextResponse.json(
        { error: "Selected application role does not exist" },
        { status: 400 }
      );
    }

    if (
      session.role.slug !== "super_admin" &&
      targetRole.priority <= session.role.priority
    ) {
      return NextResponse.json(
        {
          error:
            "Forbidden: you cannot assign a role with equal or higher privilege than your own.",
        },
        { status: 403 }
      );
    }

    const emailLower = d.work_email.toLowerCase();
    const { data: authRes, error: authErr } = await admin.auth.admin.createUser({
      email: emailLower,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { full_name: d.full_name },
    });

    if (authErr || !authRes.user) {
      return NextResponse.json(
        { error: authErr?.message ?? "Unable to create auth account" },
        { status: 409 }
      );
    }

    const userId = authRes.user.id;

    await admin.from("profiles").insert({
      id: userId,
      email: emailLower,
      full_name: d.full_name,
      phone: d.phone || null,
    });

    const { data: membership, error: memErr } = await admin
      .from("organization_memberships")
      .insert({
        organization_id: orgId,
        user_id: userId,
        status: d.employment_status === "terminated" ? "inactive" : "active",
      })
      .select("id")
      .single();

    if (memErr || !membership) {
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json(
        { error: memErr?.message ?? "Unable to create membership" },
        { status: 500 }
      );
    }

    await admin.from("membership_roles").insert({
      membership_id: membership.id,
      role_id: d.role_id,
      assigned_by: session.membership_id,
    });

    const { data: createdEmp, error: empErr } = await admin
      .from("employees")
      .insert({
        organization_id: orgId,
        membership_id: membership.id,
        employee_code: d.employee_code.toUpperCase(),
        full_name: d.full_name,
        work_email: emailLower,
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
      .select("*")
      .single();

    if (empErr || !createdEmp) {
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json(
        { error: empErr?.message ?? "Unable to create employee record" },
        { status: 409 }
      );
    }

    await recordAuditLog(session, {
      action: "employee.created",
      entity_type: "employee",
      entity_id: createdEmp.id,
      summary: `Created employee ${createdEmp.full_name} (${createdEmp.employee_code}) with generated login credentials`,
      metadata: {
        designation: createdEmp.designation,
        employment_type: createdEmp.employment_type,
        role: targetRole.name,
      },
    });

    return NextResponse.json(
      {
        employee: { ...createdEmp, role_id: d.role_id },
        generatedCredentials: {
          email: emailLower,
          password: tempPassword,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to create employee" },
      { status: 500 }
    );
  }
}
