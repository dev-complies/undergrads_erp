import { cache } from "react";
import { isDemoMode } from "@/lib/supabase/config";
import { getDemoStore, appendDemoAuditLog } from "@/lib/demo/store";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasPermission } from "@/lib/rbac/permissions";
import type {
  Announcement,
  AttendanceRecord,
  AuditLog,
  Client,
  ContentCalendarItem,
  Department,
  DirectMessage,
  Employee,
  EmployeeInvitation,
  LeaveRequest,
  NotificationItem,
  Organization,
  OrganizationSettings,
  PermissionCode,
  Role,
  SessionContext,
} from "@/types/database";

export interface WorkspaceSnapshot {
  organization: Organization;
  settings: OrganizationSettings;
  roles: Role[];
  departments: Department[];
  employees: Employee[];
  invitations: EmployeeInvitation[];
  announcements: Announcement[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  attendanceRecords: AttendanceRecord[];
  clients: Client[];
  contentCalendarItems: ContentCalendarItem[];
  directMessages: DirectMessage[];
  leaveRequests: LeaveRequest[];
}

export const getWorkspaceData = cache(async function getWorkspaceData(
  session: SessionContext
): Promise<WorkspaceSnapshot> {
  if (isDemoMode()) {
    const store = getDemoStore();
    return {
      organization: store.organization,
      settings: store.settings,
      roles: store.roles,
      departments: store.departments,
      employees: store.employees,
      invitations: hasPermission(session, "employees.invite")
        ? store.invitations
        : [],
      announcements: store.announcements,
      notifications: store.notifications.filter(
        (n) => n.recipient_membership_id === session.membership_id
      ),
      auditLogs: hasPermission(session, "audit_logs.read")
        ? store.auditLogs
        : [],
      attendanceRecords: hasPermission(session, "dashboard.admin")
        ? store.attendanceRecords
        : store.attendanceRecords.filter(
            (a) => a.employee_id === session.employee_id
          ),
      clients: store.clients,
      contentCalendarItems: store.contentCalendarItems,
      directMessages: store.directMessages.filter(
        (m) =>
          m.sender_employee_id === session.employee_id ||
          m.recipient_employee_id === session.employee_id
      ),
      leaveRequests: hasPermission(session, "dashboard.admin")
        ? store.leaveRequests
        : store.leaveRequests.filter(
            (l) => l.employee_id === session.employee_id
          ),
    };
  }

  const supabase = await createSupabaseServerClient();
  const orgId = session.organization_id;

  const [
    orgRes,
    settingsRes,
    rolesRes,
    deptsRes,
    empRes,
    memberRolesRes,
    invRes,
    annRes,
    notifRes,
    auditRes,
    attendanceRes,
    clientsRes,
    calendarRes,
    messagesRes,
    leavesRes,
  ] = await Promise.all([
    supabase.from("organizations").select("*").eq("id", orgId).single(),
    supabase
      .from("organization_settings")
      .select("*")
      .eq("organization_id", orgId)
      .single(),
    supabase
      .from("roles")
      .select("*, role_permissions(permission:permissions(code))")
      .eq("organization_id", orgId)
      .order("priority", { ascending: true }),
    supabase
      .from("departments")
      .select("*")
      .eq("organization_id", orgId)
      .order("name", { ascending: true }),
    supabase
      .from("employees")
      .select("*")
      .eq("organization_id", orgId)
      .order("employee_code", { ascending: true }),
    supabase.from("membership_roles").select("membership_id, role_id"),
    hasPermission(session, "employees.invite")
      ? supabase
          .from("employee_invitations")
          .select("*")
          .eq("organization_id", orgId)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase
      .from("announcements")
      .select("*")
      .eq("organization_id", orgId)
      .order("published_at", { ascending: false }),
    supabase
      .from("notifications")
      .select("*")
      .eq("organization_id", orgId)
      .eq("recipient_membership_id", session.membership_id)
      .order("created_at", { ascending: false }),
    hasPermission(session, "audit_logs.read")
      ? supabase
          .from("audit_logs")
          .select("*")
          .eq("organization_id", orgId)
          .order("created_at", { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [] }),
    supabase
      .from("attendance_records")
      .select("*")
      .eq("organization_id", orgId)
      .order("attendance_date", { ascending: false }),
    supabase
      .from("clients")
      .select("*")
      .eq("organization_id", orgId)
      .eq("status", "active")
      .order("name", { ascending: true }),
    supabase
      .from("content_calendar_items")
      .select("*")
      .eq("organization_id", orgId)
      .order("post_date", { ascending: true })
      .order("sort_order", { ascending: true }),
    session.employee_id
      ? supabase
          .from("direct_messages")
          .select("*")
          .eq("organization_id", orgId)
          .or(
            `sender_employee_id.eq.${session.employee_id},recipient_employee_id.eq.${session.employee_id}`
          )
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [] }),
    supabase
      .from("leave_requests")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false }),
  ]);

  const roles: Role[] = (rolesRes.data ?? []).map((r) => ({
    id: r.id,
    organization_id: r.organization_id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    is_system: r.is_system,
    priority: r.priority,
    permissions: (
      (r.role_permissions as Array<{ permission?: { code: PermissionCode } }>) ??
      []
    )
      .map((rp) => rp.permission?.code)
      .filter((c): c is PermissionCode => Boolean(c)),
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));

  const roleByMembership = new Map<string, string>();
  for (const mr of memberRolesRes.data ?? []) {
    roleByMembership.set(mr.membership_id, mr.role_id);
  }
  const defaultRoleId =
    roles.find((r) => r.slug === "associate")?.id ?? roles[0]?.id ?? "";

  const employees: Employee[] = (empRes.data ?? []).map((e) => ({
    id: e.id,
    organization_id: e.organization_id,
    membership_id: e.membership_id,
    employee_code: e.employee_code,
    full_name: e.full_name,
    work_email: e.work_email,
    phone: e.phone,
    avatar_url: e.avatar_url,
    designation: e.designation,
    department_id: e.department_id,
    reporting_manager_id: e.reporting_manager_id,
    joining_date: e.joining_date,
    employment_type: e.employment_type,
    employment_status: e.employment_status,
    role_id:
      (e.membership_id ? roleByMembership.get(e.membership_id) : undefined) ??
      defaultRoleId,
    skills: e.skills ?? [],
    bio: e.bio,
    created_at: e.created_at,
    updated_at: e.updated_at,
  }));

  const empNameByMembership = new Map<string, string>();
  for (const emp of employees) {
    if (emp.membership_id) {
      empNameByMembership.set(emp.membership_id, emp.full_name);
    }
  }

  const announcements: Announcement[] = (annRes.data ?? []).map((a) => ({
    ...a,
    created_by_name: a.created_by
      ? empNameByMembership.get(a.created_by) ?? "Admin"
      : "Admin",
  }));

  const auditLogs: AuditLog[] = (auditRes.data ?? []).map((l) => ({
    ...l,
    actor_name: l.actor_membership_id
      ? empNameByMembership.get(l.actor_membership_id) ?? "System"
      : "System",
  }));

  return {
    organization: orgRes.data as Organization,
    settings: settingsRes.data as OrganizationSettings,
    roles,
    departments: (deptsRes.data ?? []) as Department[],
    employees,
    invitations: ((invRes.data ?? []) as Array<EmployeeInvitation & { token_hash?: string }>).map(
      (i) => ({
        ...i,
        token: i.token_hash ?? i.id,
      })
    ),
    announcements,
    notifications: (notifRes.data ?? []) as NotificationItem[],
    auditLogs,
    attendanceRecords: (attendanceRes.data ?? []).map((r) => ({
      ...(r as AttendanceRecord),
      total_hours: Number(r.total_hours ?? 0),
    })),
    clients: (clientsRes.data ?? []) as Client[],
    contentCalendarItems: (calendarRes.data ?? []) as ContentCalendarItem[],
    directMessages: (messagesRes.data ?? []) as DirectMessage[],
    leaveRequests: (leavesRes.data ?? []) as LeaveRequest[],
  };
});

export async function recordAuditLog(
  session: SessionContext,
  entry: {
    action: string;
    entity_type: string;
    entity_id?: string | null;
    summary: string;
    metadata?: Record<string, string | number | boolean | null>;
  }
) {
  if (isDemoMode()) {
    return appendDemoAuditLog({
      actor_membership_id: session.membership_id,
      actor_name: session.full_name,
      ...entry,
    });
  }

  const supabase = await createSupabaseServerClient();
  await supabase.from("audit_logs").insert({
    organization_id: session.organization_id,
    actor_membership_id: session.membership_id,
    action: entry.action,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id ?? null,
    summary: entry.summary,
    metadata: entry.metadata ?? {},
  });
}
