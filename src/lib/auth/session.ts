import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDemoStore } from "@/lib/demo/store";
import { hasPermission } from "@/lib/rbac/permissions";
import type { PermissionCode, SessionContext } from "@/types/database";

export const DEMO_SESSION_COOKIE = "ug_demo_user";

export const getSession = cache(async (): Promise<SessionContext | null> => {
  if (isDemoMode()) {
    const cookieStore = await cookies();
    const demoUserId = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
    if (!demoUserId) return null;

    const store = getDemoStore();
    const employee = store.employees.find(
      (e) => e.id === demoUserId || e.work_email === demoUserId
    );
    if (!employee || employee.employment_status === "terminated") {
      return null;
    }

    const role =
      store.roles.find((r) => r.id === employee.role_id) ?? store.roles[3];

    return {
      user_id: employee.id,
      membership_id: employee.membership_id ?? employee.id,
      organization_id: store.organization.id,
      email: employee.work_email,
      full_name: employee.full_name,
      avatar_url: employee.avatar_url,
      employee_id: employee.id,
      role,
      permissions: role.permissions,
      is_demo: true,
    };
  }

  // Production Supabase Auth path
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) return null;

    const { data: membership } = await supabase
      .from("organization_memberships")
      .select("id, organization_id, status")
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();

    if (!membership) return null;

    const [{ data: employee }, { data: memberRoles }] = await Promise.all([
      supabase
        .from("employees")
        .select("id, full_name, work_email, avatar_url")
        .eq("membership_id", membership.id)
        .maybeSingle(),
      supabase
        .from("membership_roles")
        .select("role:roles(*, role_permissions(permission:permissions(code)))")
        .eq("membership_id", membership.id),
    ]);

    const rawRole = (memberRoles?.[0] as unknown as {
      role?: {
        id: string;
        organization_id: string;
        slug: string;
        name: string;
        description: string | null;
        is_system: boolean;
        priority: number;
        created_at: string;
        updated_at: string;
        role_permissions?: Array<{ permission?: { code: PermissionCode } }>;
      };
    })?.role;

    if (!rawRole) return null;

    const permissions: PermissionCode[] =
      rawRole.role_permissions
        ?.map((rp) => rp.permission?.code)
        .filter((c): c is PermissionCode => Boolean(c)) ?? [];

    return {
      user_id: user.id,
      membership_id: membership.id,
      organization_id: membership.organization_id,
      email: employee?.work_email ?? user.email ?? "",
      full_name: employee?.full_name ?? user.user_metadata?.full_name ?? "Team Member",
      avatar_url: employee?.avatar_url ?? null,
      employee_id: employee?.id ?? null,
      role: {
        id: rawRole.id,
        organization_id: rawRole.organization_id,
        slug: rawRole.slug,
        name: rawRole.name,
        description: rawRole.description,
        is_system: rawRole.is_system,
        priority: rawRole.priority,
        permissions,
        created_at: rawRole.created_at,
        updated_at: rawRole.updated_at,
      },
      permissions,
      is_demo: false,
    };
  } catch {
    return null;
  }
});

export async function requireSession(): Promise<SessionContext> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requirePermission(
  permission: PermissionCode
): Promise<SessionContext> {
  const session = await requireSession();
  if (!hasPermission(session, permission)) {
    redirect("/unauthorized");
  }
  return session;
}
