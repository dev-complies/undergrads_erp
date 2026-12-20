"use client";

import * as React from "react";
import { hasPermission } from "@/lib/rbac/permissions";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { EmployeeDashboard } from "@/components/dashboard/employee-dashboard";
import { EmployeeDirectoryClient } from "@/components/employees/employee-directory-client";
import { EmployeeProfileClient } from "@/components/employees/employee-profile-client";
import { RolesClient } from "@/components/roles/roles-client";
import { NotificationsClient } from "@/components/notifications/notifications-client";
import { AuditLogsClient } from "@/components/audit/audit-logs-client";
import { SettingsClient } from "@/components/settings/settings-client";
import { AttendanceClient } from "@/components/attendance/attendance-client";
import { ContentCalendarClient } from "@/components/calendar/content-calendar-client";
import { MessengerClient } from "@/components/messenger/messenger-client";
import { LeavesClient } from "@/components/leaves/leaves-client";
import type { WorkspaceSnapshot } from "@/lib/data/workspace";
import type { SessionContext } from "@/types/database";

export const GALLERY_ROUTES = [
  "/",
  "/attendance",
  "/leaves",
  "/content-calendar",
  "/messenger",
  "/employees",
  "/roles",
  "/notifications",
  "/activity-log",
  "/settings",
  "/profile",
] as const;

export function isGalleryRoute(pathname: string): boolean {
  return (GALLERY_ROUTES as readonly string[]).includes(pathname);
}

interface GalleryViewportProps {
  pathname: string;
  direction: "next" | "prev" | "none";
  session: SessionContext;
  workspace: WorkspaceSnapshot;
}

export function GalleryViewport({
  pathname,
  direction,
  session,
  workspace,
}: GalleryViewportProps) {
  const animClass =
    direction === "next"
      ? "animate-gallery-next"
      : direction === "prev"
      ? "animate-gallery-prev"
      : "animate-page-enter";

  let content: React.ReactNode = null;

  if (pathname === "/") {
    if (hasPermission(session, "dashboard.admin")) {
      content = (
        <AdminDashboard
          session={session}
          employees={workspace.employees}
          departments={workspace.departments}
          invitations={workspace.invitations}
          announcements={workspace.announcements}
          auditLogs={workspace.auditLogs}
          settings={workspace.settings}
        />
      );
    } else {
      const currentEmployee =
        workspace.employees.find((e) => e.id === session.employee_id) ?? null;
      const department = currentEmployee?.department_id
        ? workspace.departments.find((d) => d.id === currentEmployee.department_id) ??
          null
        : null;
      const manager = currentEmployee?.reporting_manager_id
        ? workspace.employees.find(
            (e) => e.id === currentEmployee.reporting_manager_id
          ) ?? null
        : null;
      const notifications = workspace.notifications.filter(
        (n) => n.recipient_membership_id === session.membership_id
      );

      content = (
        <EmployeeDashboard
          session={session}
          employee={currentEmployee}
          department={department}
          manager={manager}
          announcements={workspace.announcements}
          notifications={notifications}
          settings={workspace.settings}
        />
      );
    }
  } else if (pathname === "/attendance") {
    const isAdmin = hasPermission(session, "dashboard.admin");
    const superAdminRoleIds = new Set(
      workspace.roles.filter((r) => r.slug === "super_admin").map((r) => r.id)
    );
    const visibleEmployees = isAdmin
      ? workspace.employees.filter((e) => !superAdminRoleIds.has(e.role_id))
      : workspace.employees;

    content = (
      <AttendanceClient
        initialRecords={workspace.attendanceRecords}
        employees={visibleEmployees}
        currentEmployeeId={session.employee_id}
        canViewAll={isAdmin}
        timezone={workspace.settings.timezone}
      />
    );
  } else if (pathname === "/leaves") {
    content = (
      <LeavesClient
        initialLeaves={workspace.leaveRequests}
        employees={workspace.employees}
        currentEmployeeId={session.employee_id}
        isAdmin={hasPermission(session, "dashboard.admin")}
      />
    );
  } else if (pathname === "/content-calendar") {
    const isAdmin = hasPermission(session, "dashboard.admin");
    content = (
      <ContentCalendarClient
        initialClients={workspace.clients}
        initialItems={workspace.contentCalendarItems}
        employees={workspace.employees}
        canManageClients={isAdmin}
        canDeleteRows={isAdmin}
        currentUserName={session.full_name}
      />
    );
  } else if (pathname === "/messenger") {
    content = (
      <MessengerClient
        initialMessages={workspace.directMessages}
        employees={workspace.employees}
        currentEmployeeId={session.employee_id}
        currentUserName={session.full_name}
        currentRoleName={session.role.name}
        timezone={workspace.settings.timezone}
      />
    );
  } else if (pathname === "/employees" && hasPermission(session, "employees.read")) {
    content = (
      <React.Suspense
        fallback={
          <div className="text-xs text-muted-foreground">Loading directory...</div>
        }
      >
        <EmployeeDirectoryClient
          initialEmployees={workspace.employees}
          initialInvitations={
            hasPermission(session, "employees.invite") ? workspace.invitations : []
          }
          departments={workspace.departments}
          roles={workspace.roles}
          permissions={session.permissions}
          isSuperAdmin={session.role.slug === "super_admin"}
          actorRolePriority={session.role.priority}
          currentEmployeeId={session.employee_id}
          timezone={workspace.settings.timezone}
        />
      </React.Suspense>
    );
  } else if (pathname === "/roles" && hasPermission(session, "roles.manage")) {
    content = (
      <RolesClient
        initialRoles={workspace.roles}
        currentRoleId={session.role.id}
        isSuperAdmin={session.role.slug === "super_admin"}
      />
    );
  } else if (pathname === "/notifications") {
    content = (
      <NotificationsClient
        initialNotifications={workspace.notifications}
        initialAnnouncements={workspace.announcements}
        canManageAnnouncements={hasPermission(session, "announcements.manage")}
      />
    );
  } else if (
    pathname === "/activity-log" &&
    hasPermission(session, "audit_logs.read")
  ) {
    content = (
      <AuditLogsClient
        logs={workspace.auditLogs}
        timezone={workspace.settings.timezone}
        timeFormat={workspace.settings.time_format}
      />
    );
  } else if (pathname === "/settings" && hasPermission(session, "settings.manage")) {
    content = (
      <SettingsClient
        initialOrganization={workspace.organization}
        initialSettings={workspace.settings}
      />
    );
  } else if (pathname === "/profile") {
    const employee = workspace.employees.find(
      (e) => e.id === session.employee_id
    );
    if (employee) {
      content = (
        <EmployeeProfileClient
          initialEmployee={employee}
          departments={workspace.departments}
          roles={workspace.roles}
          allEmployees={workspace.employees}
          permissions={session.permissions}
          isSuperAdmin={session.role.slug === "super_admin"}
          isOwnProfile={true}
          timezone={workspace.settings.timezone}
        />
      );
    }
  }

  return (
    <div key={pathname} className={animClass}>
      {content}
    </div>
  );
}
