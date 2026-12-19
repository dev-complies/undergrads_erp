"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Activity,
  Bell,
  Building2,
  ChevronsLeft,
  ChevronsRight,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Shield,
  Sun,
  User,
  Users,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import { BrandMark } from "@/components/shared/brand-mark";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { PermissionCode, SessionContext } from "@/types/database";
import { toast } from "sonner";

interface SidebarProps {
  session: SessionContext;
  collapsed: boolean;
  onToggleCollapse: () => void;
  unreadCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: PermissionCode;
  badge?: number;
}

export function Sidebar({
  session,
  collapsed,
  onToggleCollapse,
  unreadCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const can = (perm?: PermissionCode) => {
    if (!perm) return true;
    if (session.role.slug === "super_admin") return true;
    return session.permissions.includes(perm);
  };

  const groups: { title: string; items: NavItem[] }[] = [
    {
      title: "Workspace",
      items: [
        { label: "Overview", href: "/", icon: LayoutDashboard },
        { label: "My Profile", href: "/profile", icon: User },
      ],
    },
    {
      title: "People",
      items: [
        {
          label: "Employee Directory",
          href: "/employees",
          icon: Users,
          permission: "employees.read",
        },
        { label: "Departments", href: "/departments", icon: Building2 },
        {
          label: "Roles & Permissions",
          href: "/roles",
          icon: Shield,
          permission: "roles.manage",
        },
      ],
    },
    {
      title: "Administration",
      items: [
        {
          label: "Notifications",
          href: "/notifications",
          icon: Bell,
          badge: unreadCount > 0 ? unreadCount : undefined,
        },
        {
          label: "Activity Log",
          href: "/activity-log",
          icon: Activity,
          permission: "audit_logs.read",
        },
        {
          label: "Company Settings",
          href: "/settings",
          icon: Settings,
          permission: "settings.manage",
        },
      ],
    },
  ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Signed out");
    router.push("/login");
    router.refresh();
  }

  const cycleTheme = () => {
    if (theme === "light") setTheme("dark");
    else if (theme === "dark") setTheme("system");
    else setTheme("light");
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const content = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground border-r border-border select-none">
      {/* Top Brand Header */}
      <div
        className={cn(
          "flex h-12 items-center border-b border-border px-3",
          collapsed ? "justify-center" : "justify-between"
        )}
      >
        <Link href="/" onClick={onCloseMobile}>
          <BrandMark collapsed={collapsed} />
        </Link>
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="hidden lg:flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <ChevronsLeft className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="hidden lg:flex justify-center pt-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <ChevronsRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-5" aria-label="Main navigation">
        {groups.map((group) => {
          const visibleItems = group.items.filter((item) => can(item.permission));
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.title} className="space-y-1">
              {!collapsed && (
                <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-subtle-foreground">
                  {group.title}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onCloseMobile}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-surface text-foreground border border-border shadow-2xs"
                          : "text-muted-foreground hover:bg-muted/70 hover:text-foreground border border-transparent",
                        collapsed && "justify-center px-2"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-3.5 w-3.5 shrink-0",
                          active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                        )}
                      />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.badge !== undefined && (
                            <span className="rounded-full bg-primary-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom Section */}
      <div className="border-t border-border p-2 space-y-0.5">
        <Link
          href="/support"
          onClick={onCloseMobile}
          title={collapsed ? "Help & Support" : undefined}
          className={cn(
            "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors",
            collapsed && "justify-center px-2"
          )}
        >
          <HelpCircle className="h-3.5 w-3.5 shrink-0" />
          {!collapsed && <span>Help & Support</span>}
        </Link>

        <button
          type="button"
          onClick={cycleTheme}
          title={collapsed ? "Switch theme" : undefined}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground transition-colors cursor-pointer",
            collapsed && "justify-center px-2"
          )}
        >
          {mounted && theme === "dark" ? (
            <Moon className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Sun className="h-3.5 w-3.5 shrink-0" />
          )}
          {!collapsed && (
            <span className="flex-1 text-left">
              Theme: {mounted ? (theme === "system" ? "System" : theme === "dark" ? "Dark" : "Light") : "System"}
            </span>
          )}
        </button>

        {/* User Account */}
        <div
          className={cn(
            "mt-1.5 flex items-center gap-2 rounded-md border border-border bg-surface p-1.5",
            collapsed && "justify-center"
          )}
        >
          <Link
            href="/profile"
            onClick={onCloseMobile}
            className="flex items-center gap-2 min-w-0 flex-1"
          >
            <Avatar className="h-7 w-7 shrink-0">
              <AvatarFallback>{getInitials(session.full_name)}</AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-foreground">
                  {session.full_name}
                </p>
                <p className="truncate text-[10px] text-muted-foreground">
                  {session.role.name}
                </p>
              </div>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-danger transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 transition-[width] duration-150",
          collapsed ? "w-14" : "w-56"
        )}
      >
        {content}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
