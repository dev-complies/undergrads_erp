import type { Permission, PermissionCode, Role, SessionContext } from "@/types/database";

export const PERMISSION_CATALOG: Permission[] = [
  {
    code: "dashboard.admin",
    module: "Dashboard",
    name: "View Admin Dashboard",
    description: "Access organization-wide admin metrics, workforce distribution, and activity",
  },
  {
    code: "employees.read",
    module: "Employees",
    name: "View Employee Directory",
    description: "Browse employee directory and view authorized employee profiles",
  },
  {
    code: "employees.create",
    module: "Employees",
    name: "Create Employees",
    description: "Add new employee records directly into the workspace",
  },
  {
    code: "employees.update",
    module: "Employees",
    name: "Edit Employees",
    description: "Update employee designation, department, manager, and employment details",
  },
  {
    code: "employees.deactivate",
    module: "Employees",
    name: "Deactivate Employees",
    description: "Deactivate or reactivate employee accounts and workspace access",
  },
  {
    code: "employees.invite",
    module: "Employees",
    name: "Invite Employees",
    description: "Send, resend, and revoke employee onboarding invitations",
  },
  {
    code: "departments.manage",
    module: "Departments",
    name: "Manage Departments",
    description: "Create, edit, assign leads, and archive company departments",
  },
  {
    code: "roles.manage",
    module: "Access Control",
    name: "Manage Roles & Permissions",
    description: "Configure role permission matrices and assign roles to members",
  },
  {
    code: "settings.manage",
    module: "Administration",
    name: "Manage Company Settings",
    description: "Update organization identity, timezone, date/time format, and preferences",
  },
  {
    code: "announcements.manage",
    module: "Communication",
    name: "Manage Announcements",
    description: "Publish, pin, and remove company-wide announcements",
  },
  {
    code: "audit_logs.read",
    module: "Security",
    name: "View Audit Logs",
    description: "Inspect administrative and security activity logs",
  },
];

export function hasPermission(
  session: Pick<SessionContext, "permissions" | "role"> | null | undefined,
  permission: PermissionCode
): boolean {
  if (!session) return false;
  if (session.role.slug === "super_admin") return true;
  return session.permissions.includes(permission);
}

export function hasAnyPermission(
  session: Pick<SessionContext, "permissions" | "role"> | null | undefined,
  permissions: PermissionCode[]
): boolean {
  return permissions.some((perm) => hasPermission(session, perm));
}

/**
 * Prevents privilege escalation:
 * - A user can never change their own role.
 * - Non-Super-Admins cannot modify a Super Admin role or assign a role with higher privilege (lower priority number).
 */
export function canAssignRole(
  actor: Pick<SessionContext, "membership_id" | "role" | "permissions">,
  targetMembershipId: string,
  targetRole: Role
): { allowed: boolean; reason?: string } {
  if (!hasPermission(actor, "roles.manage")) {
    return { allowed: false, reason: "Missing roles.manage permission." };
  }
  if (actor.membership_id === targetMembershipId) {
    return { allowed: false, reason: "Users cannot modify or elevate their own role." };
  }
  if (actor.role.slug !== "super_admin" && targetRole.priority <= actor.role.priority) {
    return {
      allowed: false,
      reason: "Cannot assign a role with equal or higher privilege than your own.",
    };
  }
  return { allowed: true };
}

/**
 * Field-level authorization for Employee Profile editing.
 * Employees can edit their own personal/bio fields (phone, bio, skills),
 * while administrative employment fields require `employees.update`.
 */
export function canEditEmployeeSection(
  actor: SessionContext | null | undefined,
  targetEmployeeId: string,
  section: "personal" | "administrative"
): boolean {
  if (!actor) return false;
  if (section === "administrative") {
    return hasPermission(actor, "employees.update");
  }
  return (
    actor.employee_id === targetEmployeeId ||
    hasPermission(actor, "employees.update")
  );
}
