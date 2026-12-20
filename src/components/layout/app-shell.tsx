"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Activity,
  Bell,
  CalendarCheck,
  CalendarDays,
  FileCheck2,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Plus,
  Search,
  Settings,
  Shield,
  Sun,
  User,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn, getInitials } from "@/lib/utils";
import { formatRelativeTime } from "@/lib/date";
import { BrandMark } from "@/components/shared/brand-mark";
import { CommandPalette } from "@/components/layout/command-palette";
import { LockscreenAlerts } from "@/components/shared/lockscreen-alerts";
import {
  GalleryViewport,
  isGalleryRoute,
} from "@/components/layout/gallery-viewport";
import type { WorkspaceSnapshot } from "@/lib/data/workspace";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type {
  Department,
  Employee,
  NotificationItem,
  PermissionCode,
  SessionContext,
} from "@/types/database";

interface AppShellProps {
  session: SessionContext;
  workspace: WorkspaceSnapshot;
  notifications: NotificationItem[];
  employees: Pick<Employee, "id" | "full_name" | "designation" | "employee_code">[];
  departments: Pick<Department, "id" | "name" | "code">[];
  children: React.ReactNode;
}

interface NavTab {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: PermissionCode;
  badge?: number;
}

export function AppShell({
  session,
  workspace,
  notifications,
  employees,
  departments,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  useRouter();
  const { theme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [slideDirection, setSlideDirection] = React.useState<
    "next" | "prev" | "none"
  >("none");

  const unreadCount = notifications.filter((n) => !n.read_at).length;
  const unreadMessagesCount = workspace.directMessages.filter(
    (m) =>
      m.recipient_employee_id === session.employee_id && !m.read_at
  ).length;
  const pendingLeavesCount = workspace.leaveRequests.filter(
    (l) => l.status === "Pending"
  ).length;

  const can = (perm?: PermissionCode) => {
    if (!perm) return true;
    if (session.role.slug === "super_admin") return true;
    return session.permissions.includes(perm);
  };

  const navTabs = React.useMemo(() => {
    const canPerm = (perm?: PermissionCode) => {
      if (!perm) return true;
      if (session.role.slug === "super_admin") return true;
      return session.permissions.includes(perm);
    };
    const allNavTabs: NavTab[] = [
      { label: "Dashboard", href: "/", icon: LayoutDashboard },
      { label: "Attendance", href: "/attendance", icon: CalendarCheck },
      {
        label: "Leaves",
        href: "/leaves",
        icon: FileCheck2,
        badge: pendingLeavesCount > 0 ? pendingLeavesCount : undefined,
      },
      { label: "Calendar", href: "/content-calendar", icon: CalendarDays },
      {
        label: "Messages",
        href: "/messenger",
        icon: MessageCircle,
        badge: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
      },
      {
        label: "Employees",
        href: "/employees",
        icon: Users,
        permission: "employees.read",
        badge: employees.length,
      },
      {
        label: "Roles",
        href: "/roles",
        icon: Shield,
        permission: "roles.manage",
      },
      {
        label: "Notifications",
        href: "/notifications",
        icon: Bell,
        badge: unreadCount > 0 ? unreadCount : undefined,
      },
      {
        label: "Activity",
        href: "/activity-log",
        icon: Activity,
        permission: "audit_logs.read",
      },
      {
        label: "Settings",
        href: "/settings",
        icon: Settings,
        permission: "settings.manage",
      },
    ];
    return allNavTabs.filter((t) => canPerm(t.permission));
  }, [
    session.role.slug,
    session.permissions,
    employees.length,
    unreadCount,
    unreadMessagesCount,
    pendingLeavesCount,
  ]);

  const isActive = React.useCallback(
    (href: string) => {
      if (href === "/") return pathname === "/";
      return pathname === href || pathname.startsWith(`${href}/`);
    },
    [pathname]
  );

  const navRef = React.useRef<HTMLElement | null>(null);
  const tabRefs = React.useRef<Record<string, HTMLAnchorElement | null>>({});
  const [pillStyle, setPillStyle] = React.useState<{
    left: number;
    width: number;
    ready: boolean;
  }>({ left: 0, width: 0, ready: false });
  const [isLiquidMoving, setIsLiquidMoving] = React.useState(false);
  const [hoverPill, setHoverPill] = React.useState<{
    left: number;
    width: number;
    visible: boolean;
  }>({ left: 0, width: 0, visible: false });
  const liquidTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const navigateGallery = React.useCallback(
    (href: string) => {
      const prevIdx = navTabs.findIndex((t) => isActive(t.href));
      const nextIdx = navTabs.findIndex((t) => t.href === href);
      setSlideDirection(
        prevIdx !== -1 && nextIdx !== -1 && nextIdx < prevIdx ? "prev" : "next"
      );
      setHoverPill((prev) => ({ ...prev, visible: false }));
      window.history.pushState(null, "", href);
    },
    [navTabs, isActive]
  );

  const handleGalleryNav = React.useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0
      ) {
        return;
      }
      if (pathname === href) {
        e.preventDefault();
        return;
      }
      if (isGalleryRoute(pathname) && isGalleryRoute(href)) {
        e.preventDefault();
        navigateGallery(href);
      }
    },
    [pathname, navigateGallery]
  );

  const handleContainerClickCapture = React.useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0
      ) {
        return;
      }
      if (!isGalleryRoute(pathname)) return;
      const anchor = (e.target as HTMLElement | null)?.closest("a[href]");
      if (!anchor) return;
      const hrefAttr = anchor.getAttribute("href");
      if (!hrefAttr || !hrefAttr.startsWith("/")) return;
      const cleanHref = hrefAttr.split("?")[0].split("#")[0];
      if (!isGalleryRoute(cleanHref)) return;
      if (hrefAttr.includes("?")) return;
      e.preventDefault();
      if (pathname !== cleanHref) {
        navigateGallery(cleanHref);
      }
    },
    [pathname, navigateGallery]
  );

  const updatePill = React.useCallback(() => {
    const activeTab = navTabs.find((t) => isActive(t.href));
    const el = activeTab ? tabRefs.current[activeTab.href] : null;
    if (!el || !navRef.current) return;
    const nextLeft = el.offsetLeft;
    const nextWidth = el.offsetWidth;
    setPillStyle((prev) => {
      if (prev.ready && prev.left === nextLeft && prev.width === nextWidth) {
        return prev;
      }
      if (prev.ready) {
        setIsLiquidMoving(true);
        if (liquidTimerRef.current) clearTimeout(liquidTimerRef.current);
        liquidTimerRef.current = setTimeout(() => {
          setIsLiquidMoving(false);
        }, 320);
      }
      return { left: nextLeft, width: nextWidth, ready: true };
    });
  }, [navTabs, isActive]);

  React.useLayoutEffect(() => {
    updatePill();
  }, [updatePill]);

  React.useEffect(() => {
    window.addEventListener("resize", updatePill);
    return () => {
      window.removeEventListener("resize", updatePill);
      if (liquidTimerRef.current) clearTimeout(liquidTimerRef.current);
    };
  }, [updatePill]);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } finally {
      toast.success("Signed out");
      window.location.assign("/login");
    }
  }

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const roleTheme =
    session.role.slug === "super_admin" || session.role.slug === "admin_hr"
      ? "admin"
      : session.role.slug === "manager"
      ? "manager"
      : "employee";

  return (
    <div
      data-role-theme={roleTheme}
      onClickCapture={handleContainerClickCapture}
      className="min-h-screen flex flex-col bg-[#F5F6F8] dark:bg-[#0B0F14] text-foreground"
    >
      {/* Top Horizontal Navigation Bar */}
      <LockscreenAlerts
        currentEmployeeId={session.employee_id}
        currentMembershipId={session.membership_id}
        employees={employees}
      />
      <header className="sticky top-0 z-30 border-b border-border/70 bg-[#F5F6F8]/90 dark:bg-[#0B0F14]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-foreground cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/">
              <BrandMark />
            </Link>
          </div>

          {/* Center: Liquid Pill Nav */}
          <nav
            ref={navRef}
            aria-label="Primary navigation"
            onMouseLeave={() =>
              setHoverPill((prev) => ({ ...prev, visible: false }))
            }
            className="relative hidden lg:flex items-center gap-1 rounded-full border border-border/80 bg-surface/85 backdrop-blur-md px-1.5 py-1 shadow-[0_4px_20px_-6px_rgba(0,31,46,0.10)]"
          >
            {/* Hover Liquid Glass Droplet */}
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-muted/80 transition-[transform,width,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]",
                hoverPill.visible ? "opacity-100" : "opacity-0"
              )}
              style={{
                transform: `translateX(${hoverPill.left}px)`,
                width: `${hoverPill.width}px`,
              }}
            />

            {/* Active Liquid Morphing Pill */}
            {pillStyle.ready && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full transition-[transform,width] duration-450 ease-[cubic-bezier(0.34,1.45,0.64,1)]"
                style={{
                  transform: `translateX(${pillStyle.left}px) scaleX(${
                    isLiquidMoving ? 1.07 : 1
                  }) scaleY(${isLiquidMoving ? 0.92 : 1})`,
                  width: `${pillStyle.width}px`,
                  background:
                    "linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 52%), var(--nav-pill-bg)",
                  boxShadow:
                    "0 6px 18px -4px var(--nav-pill-shadow), inset 0 1px 0 rgba(255, 255, 255, 0.24)",
                }}
              />
            )}

            {navTabs.map((tab) => {
              const active = isActive(tab.href);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  prefetch={true}
                  onClick={(e) => handleGalleryNav(e, tab.href)}
                  ref={(el) => {
                    tabRefs.current[tab.href] = el;
                  }}
                  onMouseEnter={(e) => {
                    const el = e.currentTarget;
                    setHoverPill({
                      left: el.offsetLeft,
                      width: el.offsetWidth,
                      visible: !active,
                    });
                  }}
                  className={cn(
                    "relative z-10 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors duration-200 whitespace-nowrap",
                    active
                      ? "text-white"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={cn(
                        "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold transition-colors duration-200",
                        active
                          ? "bg-white/20 text-white dark:bg-black/20"
                          : "bg-primary-subtle text-primary"
                      )}
                    >
                      {tab.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Notifications & User Account */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>

            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-surface" />
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-80 rounded-2xl">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <span className="text-xs font-semibold">Notifications</span>
                  <Link
                    href="/notifications"
                    className="text-[11px] font-medium text-primary hover:underline"
                  >
                    View all
                  </Link>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-border">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                      You&apos;re all caught up.
                    </p>
                  ) : (
                    notifications.slice(0, 5).map((item) => (
                      <Link
                        key={item.id}
                        href={item.action_url || "/notifications"}
                        className="block px-4 py-3 hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-medium text-foreground">
                            {item.title}
                          </p>
                          {!item.read_at && (
                            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-2">
                          {item.body}
                        </p>
                        <p className="mt-1 text-[10px] text-subtle-foreground">
                          {formatRelativeTime(item.created_at)}
                        </p>
                      </Link>
                    ))
                  )}
                </div>
              </PopoverContent>
            </Popover>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="User account menu"
                  className="flex items-center gap-2 rounded-full border border-border bg-surface p-0.5 pr-2.5 hover:border-border-strong transition-colors cursor-pointer"
                >
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-[#E6F4FA] text-[#001F2E] font-semibold text-xs">
                      {getInitials(session.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline text-xs font-medium text-foreground max-w-[110px] truncate">
                    {session.full_name.split(" ")[0]}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-0.5">
                    <p className="text-xs font-semibold text-foreground">
                      {session.full_name}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {session.email}
                    </p>
                    <p className="text-[10px] font-medium text-primary pt-0.5">
                      {session.role.name}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile">
                    <User className="h-3.5 w-3.5" />
                    My Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={toggleTheme}>
                  {mounted && theme === "dark" ? (
                    <Sun className="h-3.5 w-3.5" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" />
                  )}
                  Switch to {mounted && theme === "dark" ? "Light" : "Dark"} Mode
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/support">
                    <HelpCircle className="h-3.5 w-3.5" />
                    Help & Support
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={(e) => {
                    e.preventDefault();
                    void handleLogout();
                  }}
                  className="text-danger focus:text-danger"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Floating Left Mini Action Dock (Desktop) */}
      <aside
        aria-label="Quick dock"
        className="hidden xl:flex fixed left-4 top-1/2 -translate-y-1/2 z-20 flex-col items-center gap-1.5 rounded-full border border-white/10 p-1.5 shadow-lg"
        style={{ backgroundColor: "var(--dock-bg)" }}
      >
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          title="Search (⌘K)"
          aria-label="Search (⌘K)"
          className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
        >
          <Search className="h-3.5 w-3.5" />
        </button>

        {can("employees.create") && (
          <Link
            href="/employees?action=create"
            title="Add Employee"
            aria-label="Add Employee"
            className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 hover:bg-white/15 hover:text-white transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
          </Link>
        )}

        <Link
          href="/profile"
          title="My Profile"
          aria-label="My Profile"
          className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 hover:bg-white/15 hover:text-white transition-colors"
        >
          <User className="h-3.5 w-3.5" />
        </Link>

        <button
          type="button"
          onClick={toggleTheme}
          title="Toggle Theme"
          aria-label="Toggle Theme"
          className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
        >
          {mounted && theme === "dark" ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          )}
        </button>

        {can("settings.manage") && (
          <Link
            href="/settings"
            title="Company Settings"
            aria-label="Company Settings"
            className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 hover:bg-white/15 hover:text-white transition-colors"
          >
            <Settings className="h-3.5 w-3.5" />
          </Link>
        )}

        <button
          type="button"
          onClick={() => void handleLogout()}
          title="Sign out"
          aria-label="Sign out"
          className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 hover:bg-red-500/25 hover:text-red-300 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 w-full mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8 xl:pl-16 overflow-x-hidden">
        {isGalleryRoute(pathname) ? (
          <GalleryViewport
            pathname={pathname}
            direction={slideDirection}
            session={session}
            workspace={workspace}
          />
        ) : (
          <div key={pathname} className="animate-page-enter">
            {children}
          </div>
        )}
      </main>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-surface border-r border-border p-4">
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <BrandMark />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1">
              {navTabs.map((tab) => {
                const Icon = tab.icon;
                const active = isActive(tab.href);
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors",
                      active
                        ? "bg-[#001F2E] text-white dark:bg-primary dark:text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {tab.label}
                    </span>
                    {tab.badge !== undefined && (
                      <span className="rounded-full bg-primary-subtle px-2 py-0.5 text-[10px] font-semibold text-primary">
                        {tab.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        permissions={session.permissions}
        isSuperAdmin={session.role.slug === "super_admin"}
        employees={employees}
        departments={departments}
      />
    </div>
  );
}
