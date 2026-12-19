import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Building2,
  Mail,
  Megaphone,
  Pin,
  Settings,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/shared/status-badge";
import { getInitials } from "@/lib/utils";
import { formatInCompanyTimezone, formatRelativeTime } from "@/lib/date";
import type {
  Announcement,
  AuditLog,
  Department,
  Employee,
  EmployeeInvitation,
  OrganizationSettings,
  SessionContext,
} from "@/types/database";

interface AdminDashboardProps {
  session: SessionContext;
  employees: Employee[];
  departments: Department[];
  invitations: EmployeeInvitation[];
  announcements: Announcement[];
  auditLogs: AuditLog[];
  settings: OrganizationSettings;
}

const SEGMENT_COLORS = [
  "#007EA7",
  "#001F2E",
  "#00A8E8",
  "#3399B8",
  "#64748B",
  "#94A3B8",
  "#CBD5E1",
  "#E2E8F0",
];

export function AdminDashboard({
  session,
  employees,
  departments,
  invitations,
  announcements,
  auditLogs,
  settings,
}: AdminDashboardProps) {
  const activeEmployees = employees.filter(
    (e) => e.employment_status === "active"
  );
  const activeDepartments = departments.filter((d) => d.status === "active");
  const pendingInvitations = invitations.filter((i) => i.status === "pending");

  const recentJoins = [...employees]
    .sort(
      (a, b) =>
        new Date(b.joining_date).getTime() - new Date(a.joining_date).getTime()
    )
    .slice(0, 5);

  const deptDistribution = activeDepartments
    .map((dept, index) => {
      const count = employees.filter(
        (e) => e.department_id === dept.id && e.employment_status !== "terminated"
      ).length;
      const pct =
        employees.length > 0 ? Math.round((count / employees.length) * 100) : 0;
      return {
        dept,
        count,
        pct,
        color: SEGMENT_COLORS[index % SEGMENT_COLORS.length],
      };
    })
    .sort((a, b) => b.count - a.count);

  const pinnedFirstAnnouncements = [...announcements].sort(
    (a, b) => Number(b.is_pinned) - Number(a.is_pinned)
  );

  return (
    <div className="space-y-6">
      {/* Top Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs text-subtle-foreground">
            <span>UnderGrads OS</span>
            <span>›</span>
            <span className="text-foreground font-medium">Overview</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
              Agency Overview
            </h1>
            <div className="hidden md:inline-flex items-center gap-1 rounded-full border border-border bg-surface p-1 text-xs">
              <Link
                href="/"
                className="rounded-full bg-muted px-3 py-1 font-medium text-foreground"
              >
                Overview
              </Link>
              <Link
                href="/employees"
                className="rounded-full px-3 py-1 text-muted-foreground hover:text-foreground"
              >
                Directory
              </Link>
              <Link
                href="/departments"
                className="rounded-full px-3 py-1 text-muted-foreground hover:text-foreground"
              >
                Departments
              </Link>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs">
            <span className="h-2 w-2 rounded-full bg-success" />
            <span className="font-medium text-foreground">
              {settings.timezone}
            </span>
            <span className="text-subtle-foreground">· {session.role.name}</span>
          </div>

          <Button
            asChild
            variant="secondary"
            className="rounded-full h-9 px-4"
          >
            <Link href="/employees?action=invite">
              <Mail className="h-3.5 w-3.5" />
              Invite Member
            </Link>
          </Button>
          <Button
            asChild
            className="rounded-full h-9 px-4 bg-primary hover:bg-primary-hover text-primary-foreground"
          >
            <Link href="/employees?action=create">
              <UserPlus className="h-3.5 w-3.5" />
              Add Employee
            </Link>
          </Button>
        </div>
      </div>

      {/* 4-Card Asymmetric Hero Metric Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Featured Dark Hero Card */}
        <div
          className="rounded-2xl p-5 text-white shadow-sm flex flex-col justify-between min-h-[132px]"
          style={{
            background: "var(--hero-card-bg)",
          }}
        >
          <div className="flex items-center justify-between text-xs text-white/75">
            <span className="flex items-center gap-1.5">
              <Users
                className="h-3.5 w-3.5"
                style={{ color: "var(--hero-card-accent)" }}
              />
              Active employees
            </span>
            <Link
              href="/employees"
              className="text-white/60 hover:text-white"
              aria-label="Open directory"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            <div className="font-display text-3xl font-semibold tracking-tight">
              {activeEmployees.length}
            </div>
            <span className="inline-flex items-center rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-medium text-white/90">
              {employees.length} total members
            </span>
          </div>
        </div>

        {/* Card 2: Soft Role-Tinted Highlight Card */}
        <div
          className="rounded-2xl p-5 flex flex-col justify-between min-h-[132px]"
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
              Departments
            </span>
            <Link href="/departments" className="hover:underline font-medium">
              Manage
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            <div className="font-display text-3xl font-semibold tracking-tight">
              {activeDepartments.length}
            </div>
            <span
              className="inline-flex items-center rounded-full bg-black/8 dark:bg-white/12 px-2.5 py-0.5 text-[11px] font-medium"
              style={{ color: "var(--soft-card-muted)" }}
            >
              {activeDepartments.length} active pods
            </span>
          </div>
        </div>

        {/* Card 3: Crisp White Card — Pending Invitations */}
        <div className="rounded-2xl border border-border bg-surface p-5 flex flex-col justify-between min-h-[132px]">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" />
              Pending invitations
            </span>
            <Link
              href="/employees"
              className="text-muted-foreground hover:text-foreground"
            >
              View
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            <div className="font-display text-3xl font-semibold tracking-tight text-foreground">
              {pendingInvitations.length}
            </div>
            <span className="inline-flex items-center rounded-full bg-warning-subtle px-2.5 py-0.5 text-[11px] font-medium text-warning">
              {pendingInvitations.length > 0
                ? `${pendingInvitations.length} awaiting onboarding`
                : "All invites accepted"}
            </span>
          </div>
        </div>

        {/* Card 4: Crisp White Card — Audit Activity */}
        <div className="rounded-2xl border border-border bg-surface p-5 flex flex-col justify-between min-h-[132px]">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5" />
              Recent audit events
            </span>
            <Link
              href="/activity-log"
              className="text-muted-foreground hover:text-foreground"
            >
              Logs
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            <div className="font-display text-3xl font-semibold tracking-tight text-foreground">
              {auditLogs.length}
            </div>
            <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              Timezone: {settings.timezone}
            </span>
          </div>
        </div>
      </div>

      {/* 2-Column Editorial Data Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Where the team sits (Stacked Bar) + Announcements */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-2xl border border-border bg-surface p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-[14px] font-semibold text-foreground">
                  Where the team sits
                </h2>
              </div>
              <span className="text-xs text-subtle-foreground">
                {employees.length} team members
              </span>
            </div>

            {/* Horizontal Multi-Segment Proportional Bar */}
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-muted gap-0.5 p-0.5">
              {deptDistribution
                .filter((d) => d.count > 0)
                .map(({ dept, pct, color }) => (
                  <div
                    key={dept.id}
                    title={`${dept.name}: ${pct}%`}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-all"
                    style={{
                      width: `${Math.max(pct, 6)}%`,
                      backgroundColor: color,
                    }}
                  />
                ))}
            </div>

            {/* 2-Column Legend */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 pt-1">
              {deptDistribution.map(({ dept, count, pct, color }) => (
                <div
                  key={dept.id}
                  className="flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="truncate font-medium text-foreground">
                      {dept.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                    <span className="font-semibold text-foreground">
                      {count}
                    </span>
                    <span className="w-8 text-right text-subtle-foreground">
                      {pct}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Company Announcements */}
          <div className="rounded-2xl border border-border bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-[14px] font-semibold text-foreground">
                  Company Announcements
                </h2>
              </div>
              <Link
                href="/notifications"
                className="text-xs font-medium text-primary hover:underline"
              >
                Manage
              </Link>
            </div>

            <div className="space-y-3">
              {pinnedFirstAnnouncements.slice(0, 3).map((ann) => (
                <div
                  key={ann.id}
                  className="rounded-xl border border-border bg-background/60 p-3.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {ann.is_pinned && (
                        <Pin className="h-3 w-3 shrink-0 text-primary" />
                      )}
                      <h3 className="truncate text-xs font-semibold text-foreground">
                        {ann.title}
                      </h3>
                    </div>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium capitalize text-muted-foreground shrink-0">
                      {ann.category}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                    {ann.content}
                  </p>
                  <p className="text-[10px] text-subtle-foreground">
                    {ann.created_by_name ?? "Admin"} ·{" "}
                    {formatRelativeTime(ann.published_at)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Recently Joined + Recent Activity */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-2xl border border-border bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-[14px] font-semibold text-foreground">
                  Recently Joined
                </h2>
              </div>
              <Link
                href="/employees"
                className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-border transition-colors"
              >
                {employees.length} members
              </Link>
            </div>

            <div className="divide-y divide-border">
              {recentJoins.map((emp) => {
                const dept = departments.find((d) => d.id === emp.department_id);
                return (
                  <div
                    key={emp.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar className="h-9 w-9 shrink-0">
                        <AvatarFallback className="bg-[#E6F4FA] text-[#001F2E] font-semibold text-xs">
                          {getInitials(emp.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-foreground">
                          {emp.full_name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {emp.designation}
                          {dept ? ` · ${dept.name}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="hidden sm:inline text-xs text-subtle-foreground">
                        {formatInCompanyTimezone(emp.joining_date, {
                          timezone: settings.timezone,
                        })}
                      </span>
                      <StatusBadge status={emp.employment_status} />
                      <Link
                        href={`/employees/${emp.id}`}
                        className="rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted transition-colors"
                      >
                        Profile
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-[14px] font-semibold text-foreground">
                  Recent Company Activity
                </h2>
              </div>
              <Link
                href="/activity-log"
                className="text-xs font-medium text-primary hover:underline"
              >
                Full log
              </Link>
            </div>
            <div className="divide-y divide-border">
              {auditLogs.slice(0, 4).map((log) => (
                <div key={log.id} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                  <p className="text-xs font-medium text-foreground">
                    {log.summary}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-subtle-foreground">
                    <span>{log.actor_name}</span>
                    <span>{formatRelativeTime(log.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
