"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { getInitials } from "@/lib/utils";
import { formatRelativeTime } from "@/lib/date";
import type { NotificationItem, SessionContext } from "@/types/database";
import { toast } from "sonner";

interface TopbarProps {
  session: SessionContext;
  notifications: NotificationItem[];
  onOpenCommand: () => void;
  onOpenMobileSidebar: () => void;
}

const ROUTE_LABELS: Record<string, string> = {
  "": "Overview",
  profile: "My Profile",
  employees: "Employee Directory",
  departments: "Departments",
  roles: "Roles & Permissions",
  notifications: "Notifications",
  "activity-log": "Activity Log",
  settings: "Company Settings",
  support: "Help & Support",
};

export function Topbar({
  session,
  notifications,
  onOpenCommand,
  onOpenMobileSidebar,
}: TopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const unreadCount = notifications.filter((n) => !n.read_at).length;

  const segments = pathname.split("/").filter(Boolean);
  const breadcrumbs =
    segments.length === 0
      ? [{ label: "Overview", href: "/" }]
      : segments.map((seg, idx) => {
          const href = `/${segments.slice(0, idx + 1).join("/")}`;
          return {
            label: ROUTE_LABELS[seg] ?? (seg.startsWith("emp-") ? "Profile" : seg),
            href,
          };
        });

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Signed out");
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-xs">
      {/* Left: Mobile Menu + Breadcrumbs */}
      <div className="flex items-center gap-2.5 min-w-0">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onOpenMobileSidebar}
          className="lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </Button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
          <span className="hidden sm:inline text-subtle-foreground">
            UnderGrads OS
          </span>
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.href}>
              <ChevronRight className="hidden sm:inline h-3 w-3 text-subtle-foreground shrink-0" />
              {idx === breadcrumbs.length - 1 ? (
                <span className="truncate font-medium text-foreground">
                  {crumb.label}
                </span>
              ) : (
                <Link
                  href={crumb.href}
                  className="truncate text-muted-foreground hover:text-foreground transition-colors"
                >
                  {crumb.label}
                </Link>
              )}
            </React.Fragment>
          ))}
        </nav>
      </div>

      {/* Right: Search / Cmd+K, Notifications, Account */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenCommand}
          className="flex h-7 items-center gap-2 rounded-md border border-border bg-surface px-2.5 text-xs text-muted-foreground hover:border-border-strong hover:text-foreground transition-colors cursor-pointer"
        >
          <Search className="h-3 w-3" />
          <span className="hidden sm:inline">Search</span>
          <kbd className="hidden sm:inline-block rounded border border-border bg-muted px-1 font-mono text-[10px]">
            ⌘K
          </kbd>
        </button>

        {/* Notification Center */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="relative"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80">
            <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
              <span className="text-xs font-semibold">Notifications</span>
              <Link
                href="/notifications"
                className="text-[11px] text-primary hover:underline"
              >
                View all
              </Link>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-border">
              {notifications.length === 0 ? (
                <p className="px-3.5 py-6 text-center text-xs text-muted-foreground">
                  You&apos;re all caught up.
                </p>
              ) : (
                notifications.slice(0, 5).map((item) => (
                  <Link
                    key={item.id}
                    href={item.action_url || "/notifications"}
                    className="block px-3.5 py-2.5 hover:bg-muted/60 transition-colors"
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

        {/* User Account Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2 rounded-md p-0.5 hover:bg-muted transition-colors cursor-pointer"
              aria-label="User account menu"
            >
              <Avatar className="h-7 w-7">
                <AvatarFallback>{getInitials(session.full_name)}</AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-0.5">
                <p className="text-xs font-medium text-foreground">
                  {session.full_name}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {session.email}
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
            {(session.role.slug === "super_admin" ||
              session.permissions.includes("settings.manage")) && (
              <DropdownMenuItem asChild>
                <Link href="/settings">
                  <Settings className="h-3.5 w-3.5" />
                  Company Settings
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleLogout}
              className="text-danger focus:text-danger"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
