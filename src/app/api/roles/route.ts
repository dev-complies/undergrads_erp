import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/data/workspace";
import { appendDemoAuditLog, getDemoStore } from "@/lib/demo/store";
import type { PermissionCode } from "@/types/database";

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasPermission(session, "roles.manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { roleId, permissions } = body as {
    roleId?: string;
    permissions?: PermissionCode[];
  };

  if (!roleId || !Array.isArray(permissions)) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    const role = store.roles.find((r) => r.id === roleId);
    if (!role) {
      return NextResponse.json({ error: "Role not found" }, { status: 404 });
    }
    if (role.slug === "super_admin") {
      return NextResponse.json(
        { error: "Super Admin permissions cannot be restricted." },
        { status: 400 }
      );
    }
    if (session.role.id === roleId && session.role.slug !== "super_admin") {
      return NextResponse.json(
        { error: "You cannot modify permissions for your own role." },
        { status: 403 }
      );
    }

    role.permissions = permissions;
    role.updated_at = new Date().toISOString();

    appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      action: "role.permissions_updated",
      entity_type: "role",
      entity_id: role.id,
      summary: `Updated permissions for ${role.name} (${permissions.length} active)`,
    });

    return NextResponse.json({ role });
  }

  const supabase = await createSupabaseServerClient();
  const { data: role } = await supabase
    .from("roles")
    .select("*")
    .eq("id", roleId)
    .eq("organization_id", session.organization_id)
    .maybeSingle();

  if (!role) {
    return NextResponse.json({ error: "Role not found" }, { status: 404 });
  }
  if (role.slug === "super_admin") {
    return NextResponse.json(
      { error: "Super Admin permissions cannot be restricted." },
      { status: 400 }
    );
  }

  const { data: permRows } = await supabase
    .from("permissions")
    .select("id, code")
    .in("code", permissions.length > 0 ? permissions : ["__none__"]);

  await supabase.from("role_permissions").delete().eq("role_id", roleId);
  if (permRows && permRows.length > 0) {
    await supabase.from("role_permissions").insert(
      permRows.map((p) => ({
        role_id: roleId,
        permission_id: p.id,
      }))
    );
  }

  await recordAuditLog(session, {
    action: "role.permissions_updated",
    entity_type: "role",
    entity_id: roleId,
    summary: `Updated permissions for ${role.name} (${permissions.length} active)`,
  });

  return NextResponse.json({ role: { ...role, permissions } });
}
