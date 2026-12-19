import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  Building2,
  Calendar,
  Megaphone,
  Pin,
  Settings,
  User,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/shared/status-badge";
import { getInitials } from "@/lib/utils";
import { formatInCompanyTimezone, formatRelativeTime } from "@/lib/date";
import type {
  Announcement,
  Department,
  Employee,
  NotificationItem,
  OrganizationSettings,
  SessionContext,
} from "@/types/database";

interface EmployeeDashboardProps {
  session: SessionContext;
  employee: Employee | null;
  department: Department | null;
  manager: Employee | null;
  announcements: Announcement[];
  notifications: NotificationItem[];
  settings: OrganizationSettings;
}

export function EmployeeDashboard({
  session,
  employee,
  department,
  manager,
  announcements,
  notifications,
  settings,
}: EmployeeDashboardProps) {
  const firstName = session.full_name.split(" ")[0];
  const unreadCount = notifications.filter((n) => !n.read_at).length;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs text-subtle-foreground">
            <span>UnderGrads OS</span>
            <span>›</span>
            <span className="text-foreground font-medium">Workspace</span>
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            Good day, {firstName}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <Button asChild variant="secondary" className="rounded-full h-9 px-4">
            <Link href="/employees">
              <Users className="h-3.5 w-3.5" />
              Team Directory
            </Link>
          </Button>
          <Button
            asChild
            className="rounded-full h-9 px-4 bg-primary hover:bg-primary-hover text-primary-foreground"
          >
            <Link href="/profile">
              <Settings className="h-3.5 w-3.5" />
              Profile Settings
            </Link>
          </Button>
        </div>
      </div>

      {/* Top 3-Card Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          className="rounded-2xl p-5 text-white shadow-sm flex flex-col justify-between min-h-[128px]"
          style={{
            background: "var(--hero-card-bg)",
          }}
        >
          <div className="flex items-center justify-between text-xs text-white/75">
            <span className="flex items-center gap-1.5">
              <User
                className="h-3.5 w-3.5"
                style={{ color: "var(--hero-card-accent)" }}
              />
              Employee ID
            </span>
            <span
              className="font-mono text-[11px]"
              style={{ color: "var(--hero-card-accent)" }}
            >
              {session.role.name}
            </span>
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="font-mono text-2xl font-semibold tracking-tight">
              {employee?.employee_code ?? "—"}
            </div>
            <p className="text-xs text-white/75 truncate">
              {employee?.designation ?? session.role.name}
            </p>
          </div>
        </div>

        <div
          className="rounded-2xl p-5 flex flex-col justify-between min-h-[128px]"
          style={{
            backgroundColor: "var(--soft-card-bg)",
            color: "var(--soft-card-fg)",
          }}
        >
          <div
            className="flex items-center justify-between text-xs"
            style={{ color: "var(--soft-card-muted)" }}
          >
            <span className="flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5" />
              Department
            </span>
            <Link href="/departments" className="hover:underline font-medium">
              View
            </Link>
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="font-display text-xl font-semibold tracking-tight truncate">
              {department?.name ?? "Unassigned"}
            </div>
            <p className="text-xs" style={{ color: "var(--soft-card-muted)" }}>
              Joined{" "}
              {employee
                ? formatInCompanyTimezone(employee.joining_date, {
                    timezone: settings.timezone,
                  })
                : "—"}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5 flex flex-col justify-between min-h-[128px]">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5" />
              Unread Notifications
            </span>
            <Link href="/notifications" className="text-primary hover:underline">
              Inbox
            </Link>
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="font-display text-2xl font-semibold tracking-tight text-foreground">
              {unreadCount}
            </div>
            <p className="text-xs text-muted-foreground">
              {announcements.length} active company announcements
            </p>
          </div>
        </div>
      </div>

      {/* 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Profile & Reporting */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-border bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-foreground">
                Profile & Reporting
              </h2>
              {employee && <StatusBadge status={employee.employment_status} />}
            </div>

            <div className="flex items-center gap-3.5">
              <Avatar className="h-12 w-12">
                <AvatarFallback className="bg-[#E6F4FA] text-[#001F2E] font-semibold">
                  {getInitials(session.full_name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">
                  {session.full_name}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {session.email}
                </p>
              </div>
            </div>

            <div className="border-t border-border pt-3.5 space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                Reporting Manager
              </p>
              {manager ? (
                <Link
                  href={`/employees/${manager.id}`}
                  className="flex items-center justify-between rounded-xl border border-border bg-background/60 p-3 hover:bg-muted/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-[#E6F4FA] text-[#001F2E] text-xs font-semibold">
                        {getInitials(manager.full_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {manager.full_name}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {manager.designation}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                </Link>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Direct executive reporting
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-dashed border-border bg-surface/60 p-4 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-foreground">
                Daily Operations Workspace
              </p>
              <p className="text-[11px] text-muted-foreground">
                Attendance check-in, daily task checklists, and EOD submissions arrive in Phase 2.
              </p>
            </div>
            <Calendar className="h-4 w-4 text-subtle-foreground shrink-0" />
          </div>
        </div>

        {/* Right: Announcements & Notifications */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-border bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-[14px] font-semibold text-foreground">
                  Company Announcements
                </h2>
              </div>
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                {announcements.length} active
              </span>
            </div>

            <div className="space-y-3">
              {announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="rounded-xl border border-border bg-background/60 p-3.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {ann.is_pinned && (
                        <Pin className="h-3 w-3 shrink-0 text-primary" />
                      )}
                      <h3 className="text-[13px] font-semibold text-foreground">
                        {ann.title}
                      </h3>
                    </div>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium capitalize text-muted-foreground shrink-0">
                      {ann.category}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {ann.content}
                  </p>
                  <p className="text-[10px] text-subtle-foreground">
                    Posted by {ann.created_by_name ?? "Admin"} ·{" "}
                    {formatRelativeTime(ann.published_at)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-foreground">
                Recent Notifications
              </h2>
              <Link
                href="/notifications"
                className="text-xs font-medium text-primary hover:underline"
              >
                View all
              </Link>
            </div>
            <div className="divide-y divide-border">
              {notifications.length === 0 ? (
                <p className="py-5 text-center text-xs text-muted-foreground">
                  No new notifications.
                </p>
              ) : (
                notifications.slice(0, 4).map((notif) => (
                  <Link
                    key={notif.id}
                    href={notif.action_url || "/notifications"}
                    className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1 hover:bg-muted/40 rounded-lg px-2 -mx-2 transition-colors"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-semibold text-foreground">
                        {notif.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {notif.body}
                      </p>
                    </div>
                    <span className="text-[10px] text-subtle-foreground shrink-0">
                      {formatRelativeTime(notif.created_at)}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
