import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getWorkspaceData, recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import { departmentSchema } from "@/lib/validations/schemas";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const data = await getWorkspaceData(session);
  return NextResponse.json({ departments: data.departments });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "departments.manage")) {
    return NextResponse.json(
      { error: "Forbidden: missing departments.manage permission" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = departmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Validation failed" },
        { status: 400 }
      );
    }

    if (isDemoMode()) {
      const store = getDemoStore();
      if (
        store.departments.some(
          (d) =>
            d.name.toLowerCase() === parsed.data.name.toLowerCase() ||
            d.code.toLowerCase() === parsed.data.code.toLowerCase()
        )
      ) {
        return NextResponse.json(
          { error: "A department with this name or code already exists." },
          { status: 409 }
        );
      }

      const dept = {
        id: `dept-${Date.now()}`,
        organization_id: store.organization.id,
        name: parsed.data.name,
        code: parsed.data.code,
        description: parsed.data.description || null,
        lead_membership_id: parsed.data.lead_membership_id || null,
        status: "active" as const,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      store.departments.push(dept);

      appendDemoAuditLog({
        actor_membership_id: session.membership_id,
        actor_name: session.full_name,
        action: "department.created",
        entity_type: "department",
        entity_id: dept.id,
        summary: `Created department ${dept.name} (${dept.code})`,
      });

      return NextResponse.json({ department: dept }, { status: 201 });
    }

    const supabase = await createSupabaseServerClient();
    const { data: dept, error } = await supabase
      .from("departments")
      .insert({
        organization_id: session.organization_id,
        name: parsed.data.name,
        code: parsed.data.code,
        description: parsed.data.description || null,
        lead_membership_id: parsed.data.lead_membership_id || null,
        status: "active",
      })
      .select("*")
      .single();

    if (error || !dept) {
      return NextResponse.json(
        { error: error?.message ?? "Unable to create department" },
        { status: 409 }
      );
    }

    await recordAuditLog(session, {
      action: "department.created",
      entity_type: "department",
      entity_id: dept.id,
      summary: `Created department ${dept.name} (${dept.code})`,
    });

    return NextResponse.json({ department: dept }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unable to create department" },
      { status: 500 }
    );
  }
}
