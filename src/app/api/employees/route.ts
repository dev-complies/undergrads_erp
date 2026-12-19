import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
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
  const store = getDemoStore();
  return NextResponse.json({
    employees: store.employees,
    departments: store.departments,
    roles: store.roles,
    invitations: hasPermission(session, "employees.invite") ? store.invitations : [],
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

    const store = getDemoStore();
    const data = parsed.data;

    const targetRole = store.roles.find((r) => r.id === data.role_id);
    if (!targetRole) {
      return NextResponse.json(
        { error: "Selected application role does not exist" },
        { status: 400 }
      );
    }

    // Prevent non-Super-Admins (e.g. Managers) from creating higher/equal privilege accounts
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
        (e) => e.employee_code.toLowerCase() === data.employee_code.toLowerCase()
      )
    ) {
      return NextResponse.json(
        { error: "Employee ID already exists" },
        { status: 409 }
      );
    }
    if (
      store.employees.some(
        (e) => e.work_email.toLowerCase() === data.work_email.toLowerCase()
      )
    ) {
      return NextResponse.json(
        { error: "Work email already exists" },
        { status: 409 }
      );
    }

    const skillsArray = (data.skills ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const newEmployee = {
      id: `emp-${Date.now()}`,
      organization_id: store.organization.id,
      membership_id: `mem-${Date.now()}`,
      employee_code: data.employee_code.toUpperCase(),
      full_name: data.full_name,
      work_email: data.work_email.toLowerCase(),
      phone: data.phone || null,
      avatar_url: null,
      designation: data.designation,
      department_id: data.department_id || null,
      reporting_manager_id: data.reporting_manager_id || null,
      joining_date: data.joining_date,
      employment_type: data.employment_type,
      employment_status: data.employment_status,
      role_id: data.role_id,
      skills: skillsArray,
      bio: data.bio || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const tempPassword = generateTempPassword();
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
  } catch {
    return NextResponse.json(
      { error: "Unable to create employee" },
      { status: 500 }
    );
  }
}
