"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  Activity,
  Bell,
  Bot,
  Building2,
  HelpCircle,
  LayoutDashboard,
  Search,
  Settings,
  Shield,
  TrendingUp,
  User,
  Users,
} from "lucide-react";
import type { Department, Employee, PermissionCode } from "@/types/database";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  permissions: PermissionCode[];
  isSuperAdmin: boolean;
  employees: Pick<Employee, "id" | "full_name" | "designation" | "employee_code">[];
  departments: Pick<Department, "id" | "name" | "code">[];
}

export function CommandPalette({
  open,
  onOpenChange,
  permissions,
  isSuperAdmin,
  employees,
  departments,
}: CommandPaletteProps) {
  const router = useRouter();

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, onOpenChange]);

  const can = (perm: PermissionCode) =>
    isSuperAdmin || permissions.includes(perm);

  const navigate = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-[14vh] px-4 backdrop-blur-[1px]"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-lg border border-border bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Command Palette" className="w-full">
          <div className="flex items-center border-b border-border px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
            <Command.Input
              autoFocus
              placeholder="Jump to a page, employee, or department..."
              className="flex h-10 w-full bg-transparent py-2 text-[13px] text-foreground outline-none placeholder:text-subtle-foreground"
            />
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              ESC
            </kbd>
          </div>
          <Command.List className="max-h-80 overflow-y-auto p-1.5">
            <Command.Empty className="py-8 text-center text-xs text-muted-foreground">
              No matching records or pages found.
            </Command.Empty>

            <Command.Group
              heading="Navigation"
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-subtle-foreground"
            >
              <Command.Item
                onSelect={() => navigate("/")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
              >
                <LayoutDashboard className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Overview</span>
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/profile")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
              >
                <User className="h-3.5 w-3.5 text-muted-foreground" />
                <span>My Profile</span>
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/employees")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
              >
                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Employee Directory</span>
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/departments")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
              >
                <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Departments</span>
              </Command.Item>
              {can("employees.read") && (
                <Command.Item
                  onSelect={() => navigate("/forecasting")}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
                >
                  <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>AI Workload Forecasting</span>
                </Command.Item>
              )}
              <Command.Item
                onSelect={() => navigate("/assistant")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
              >
                <Bot className="h-3.5 w-3.5 text-muted-foreground" />
                <span>AI ERP Assistant</span>
              </Command.Item>
              {can("roles.manage") && (
                <Command.Item
                  onSelect={() => navigate("/roles")}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
                >
                  <Shield className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Roles & Permissions</span>
                </Command.Item>
              )}
              <Command.Item
                onSelect={() => navigate("/notifications")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
              >
                <Bell className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Notifications</span>
              </Command.Item>
              {can("audit_logs.read") && (
                <Command.Item
                  onSelect={() => navigate("/activity-log")}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
                >
                  <Activity className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Activity Log</span>
                </Command.Item>
              )}
              {can("settings.manage") && (
                <Command.Item
                  onSelect={() => navigate("/settings")}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
                >
                  <Settings className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Company Settings</span>
                </Command.Item>
              )}
              <Command.Item
                onSelect={() => navigate("/support")}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
              >
                <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Help & Support</span>
              </Command.Item>
            </Command.Group>

            {employees.length > 0 && (
              <Command.Group
                heading="Employees"
                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-subtle-foreground"
              >
                {employees.slice(0, 8).map((emp) => (
                  <Command.Item
                    key={emp.id}
                    value={`${emp.full_name} ${emp.designation} ${emp.employee_code}`}
                    onSelect={() => navigate(`/employees/${emp.id}`)}
                    className="flex cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
                  >
                    <span>{emp.full_name}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {emp.designation} · {emp.employee_code}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {departments.length > 0 && (
              <Command.Group
                heading="Departments"
                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-subtle-foreground"
              >
                {departments.map((dept) => (
                  <Command.Item
                    key={dept.id}
                    value={`${dept.name} ${dept.code}`}
                    onSelect={() => navigate(`/departments`)}
                    className="flex cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-[13px] text-foreground aria-selected:bg-muted"
                  >
                    <span>{dept.name}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {dept.code}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
