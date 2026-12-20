"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  LayoutGrid,
  List,
  Mail,
  MoreHorizontal,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmployeeFormDialog } from "@/components/employees/employee-form-dialog";
import { InviteEmployeeDialog } from "@/components/employees/invite-employee-dialog";
import { PendingApprovalsCard } from "@/components/employees/pending-approvals-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getInitials } from "@/lib/utils";
import { formatInCompanyTimezone } from "@/lib/date";
import type {
  Department,
  Employee,
  EmployeeInvitation,
  PermissionCode,
  Role,
} from "@/types/database";

interface EmployeeDirectoryClientProps {
  initialEmployees: Employee[];
  initialInvitations: EmployeeInvitation[];
  departments: Department[];
  roles: Role[];
  permissions: PermissionCode[];
  isSuperAdmin: boolean;
  actorRolePriority: number;
  currentEmployeeId: string | null;
  timezone: string;
}

const PAGE_SIZE = 8;

const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  intern: "Intern",
  freelancer: "Freelancer",
  contract: "Contract",
};

export function EmployeeDirectoryClient({
  initialEmployees,
  initialInvitations,
  departments,
  roles,
  permissions,
  isSuperAdmin,
  actorRolePriority,
  currentEmployeeId,
  timezone,
}: EmployeeDirectoryClientProps) {
  const searchParams = useSearchParams();
  const [employees, setEmployees] = React.useState<Employee[]>(initialEmployees);
  const [invitations, setInvitations] =
    React.useState<EmployeeInvitation[]>(initialInvitations);

  const [viewMode, setViewMode] = React.useState<"table" | "card">("table");
  const [search, setSearch] = React.useState("");
  const [deptFilter, setDeptFilter] = React.useState("all");
  const [designationFilter, setDesignationFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [roleFilter, setRoleFilter] = React.useState("all");
  const [sortBy, setSortBy] = React.useState<"name" | "code" | "joining_date">(
    "code"
  );
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc");
  const [page, setPage] = React.useState(1);

  const initialAction = searchParams.get("action");
  const can = (perm: PermissionCode) =>
    isSuperAdmin || permissions.includes(perm);

  const [formOpen, setFormOpen] = React.useState(
    initialAction === "create" && can("employees.create")
  );
  const [editingEmployee, setEditingEmployee] = React.useState<Employee | null>(
    null
  );
  const [inviteOpen, setInviteOpen] = React.useState(
    initialAction === "invite" && can("employees.invite")
  );
  const [confirmTarget, setConfirmTarget] = React.useState<{
    employee: Employee;
    action: "deactivate" | "reactivate";
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = React.useState(false);

  const designations = React.useMemo(
    () =>
      Array.from(new Set(employees.map((e) => e.designation))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [employees]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees
      .filter((emp) => {
        if (q) {
          const match =
            emp.full_name.toLowerCase().includes(q) ||
            emp.work_email.toLowerCase().includes(q) ||
            emp.employee_code.toLowerCase().includes(q) ||
            emp.designation.toLowerCase().includes(q) ||
            emp.skills.some((s) => s.toLowerCase().includes(q));
          if (!match) return false;
        }
        if (deptFilter !== "all" && emp.department_id !== deptFilter) {
          return false;
        }
        if (
          designationFilter !== "all" &&
          emp.designation !== designationFilter
        ) {
          return false;
        }
        if (statusFilter !== "all" && emp.employment_status !== statusFilter) {
          return false;
        }
        if (roleFilter !== "all" && emp.role_id !== roleFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === "name") cmp = a.full_name.localeCompare(b.full_name);
        else if (sortBy === "code")
          cmp = a.employee_code.localeCompare(b.employee_code);
        else cmp = a.joining_date.localeCompare(b.joining_date);
        return sortDir === "asc" ? cmp : -cmp;
      });
  }, [
    employees,
    search,
    deptFilter,
    designationFilter,
    statusFilter,
    roleFilter,
    sortBy,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const nextEmployeeCode = `UG-${String(employees.length + 1).padStart(3, "0")}`;

  function toggleSort(field: "name" | "code" | "joining_date") {
    if (sortBy === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDir("asc");
    }
  }

  async function handleStatusAction() {
    if (!confirmTarget) return;
    setConfirmLoading(true);
    try {
      const res = await fetch(`/api/employees/${confirmTarget.employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: confirmTarget.action }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Action failed");
        return;
      }
      setEmployees((prev) =>
        prev.map((e) => (e.id === data.employee.id ? data.employee : e))
      );
      toast.success(
        confirmTarget.action === "deactivate"
          ? `${confirmTarget.employee.full_name} deactivated`
          : `${confirmTarget.employee.full_name} reactivated`
      );
      setConfirmTarget(null);
    } finally {
      setConfirmLoading(false);
    }
  }

  async function handleRevokeInvite(inv: EmployeeInvitation) {
    const res = await fetch(`/api/invitations?id=${inv.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("Unable to revoke invitation");
      return;
    }
    setInvitations((prev) =>
      prev.map((i) => (i.id === inv.id ? { ...i, status: "revoked" } : i))
    );
    toast.success(`Revoked invitation for ${inv.full_name}`);
  }

  function copyInviteLink(token: string) {
    const url = `${window.location.origin}/invite/${token}`;
    navigator.clipboard.writeText(url);
    toast.success("Invitation link copied to clipboard");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Employee Directory"
        description={`${employees.length} team members across ${departments.filter((d) => d.status === "active").length} active departments`}
        actions={
          <>
            {can("employees.invite") && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setInviteOpen(true)}
              >
                <Mail className="h-3.5 w-3.5" />
                Invite
              </Button>
            )}
            {can("employees.create") && (
              <Button
                size="sm"
                onClick={() => {
                  setEditingEmployee(null);
                  setFormOpen(true);
                }}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add Employee
              </Button>
            )}
          </>
        }
      />

      {can("employees.update") && (
        <PendingApprovalsCard
          employees={employees}
          onResolved={(empId, action) => {
            setEmployees((prev) =>
              prev.map((e) =>
                e.id === empId
                  ? {
                      ...e,
                      employment_status:
                        action === "approve" ? "active" : "terminated",
                    }
                  : e
              )
            );
          }}
        />
      )}

      <Tabs defaultValue="directory">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabsList className="w-auto border-b-0">
            <TabsTrigger value="directory">
              Team Directory ({employees.length})
            </TabsTrigger>
            {can("employees.invite") && (
              <TabsTrigger value="invitations">
                Invitations (
                {invitations.filter((i) => i.status === "pending").length})
              </TabsTrigger>
            )}
          </TabsList>

          {/* View Toggle */}
          <div className="flex items-center gap-1 self-end sm:self-auto rounded-md border border-border bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === "table"
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode("card")}
              aria-label="Card view"
              className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === "card"
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
          </div>
        </div>

        <TabsContent value="directory" className="space-y-4">
          {/* Filter Toolbar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search name, ID, skill..."
              className="lg:col-span-2"
            />
            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={designationFilter}
              onValueChange={setDesignationFilter}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Designations" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Designations</SelectItem>
                {designations.map((des) => (
                  <SelectItem key={des} value={des}>
                    {des}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="on_leave">On Leave</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="terminated">Deactivated</SelectItem>
              </SelectContent>
            </Select>

            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Directory Results */}
          {paginated.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No matching employees"
              description="Try adjusting your search query or clearing one of the active filters."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setDeptFilter("all");
                    setDesignationFilter("all");
                    setStatusFilter("all");
                    setRoleFilter("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : viewMode === "table" ? (
            <div className="overflow-x-auto rounded-lg border border-border bg-surface">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("code")}
                        className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                      >
                        ID
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("name")}
                        className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                      >
                        Employee
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5 hidden md:table-cell">
                      Department
                    </th>
                    <th className="px-4 py-2.5 hidden lg:table-cell">Role</th>
                    <th className="px-4 py-2.5 hidden sm:table-cell">
                      <button
                        type="button"
                        onClick={() => toggleSort("joining_date")}
                        className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                      >
                        Joined
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-[13px]">
                  {paginated.map((emp) => {
                    const dept = departments.find(
                      (d) => d.id === emp.department_id
                    );
                    const role = roles.find((r) => r.id === emp.role_id);
                    return (
                      <tr
                        key={emp.id}
                        className="hover:bg-muted/40 transition-colors"
                      >
                        <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground whitespace-nowrap">
                          {emp.employee_code}
                        </td>
                        <td className="px-4 py-2.5">
                          <Link
                            href={`/employees/${emp.id}`}
                            className="flex items-center gap-2.5 group"
                          >
                            <Avatar className="h-7 w-7 shrink-0">
                              <AvatarFallback>
                                {getInitials(emp.full_name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="font-medium text-foreground group-hover:text-primary transition-colors truncate">
                                {emp.full_name}
                              </p>
                              <p className="text-xs text-muted-foreground truncate">
                                {emp.designation}
                              </p>
                            </div>
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 hidden md:table-cell text-xs text-muted-foreground">
                          {dept?.name ?? "—"}
                        </td>
                        <td className="px-4 py-2.5 hidden lg:table-cell">
                          <Badge variant="outline">{role?.name ?? "—"}</Badge>
                        </td>
                        <td className="px-4 py-2.5 hidden sm:table-cell text-xs text-muted-foreground whitespace-nowrap">
                          {formatInCompanyTimezone(emp.joining_date, {
                            timezone,
                          })}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <StatusBadge status={emp.employment_status} />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Actions for ${emp.full_name}`}
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <Link href={`/employees/${emp.id}`}>
                                  View Profile
                                </Link>
                              </DropdownMenuItem>
                              {can("employees.update") && (
                                <DropdownMenuItem
                                  onClick={() => {
                                    setEditingEmployee(emp);
                                    setFormOpen(true);
                                  }}
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  Edit Details
                                </DropdownMenuItem>
                              )}
                              {can("employees.deactivate") &&
                                emp.id !== currentEmployeeId && (
                                  <>
                                    <DropdownMenuSeparator />
                                    {emp.employment_status === "terminated" ? (
                                      <DropdownMenuItem
                                        onClick={() =>
                                          setConfirmTarget({
                                            employee: emp,
                                            action: "reactivate",
                                          })
                                        }
                                      >
                                        <UserCheck className="h-3.5 w-3.5 text-success" />
                                        Reactivate
                                      </DropdownMenuItem>
                                    ) : (
                                      <DropdownMenuItem
                                        onClick={() =>
                                          setConfirmTarget({
                                            employee: emp,
                                            action: "deactivate",
                                          })
                                        }
                                        className="text-danger focus:text-danger"
                                      >
                                        <UserMinus className="h-3.5 w-3.5" />
                                        Deactivate
                                      </DropdownMenuItem>
                                    )}
                                  </>
                                )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {paginated.map((emp) => {
                const dept = departments.find(
                  (d) => d.id === emp.department_id
                );
                const role = roles.find((r) => r.id === emp.role_id);
                return (
                  <Link
                    key={emp.id}
                    href={`/employees/${emp.id}`}
                    className="group rounded-lg border border-border bg-surface p-4 space-y-3 hover:border-border-strong transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar className="h-9 w-9">
                          <AvatarFallback>
                            {getInitials(emp.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-foreground group-hover:text-primary transition-colors">
                            {emp.full_name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {emp.designation}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={emp.employment_status} />
                    </div>
                    <div className="flex items-center justify-between border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                      <span className="truncate">{dept?.name ?? "—"}</span>
                      <span className="font-mono text-subtle-foreground">
                        {emp.employee_code}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge variant="outline">{role?.name ?? "—"}</Badge>
                      <Badge variant="default">
                        {EMPLOYMENT_TYPE_LABELS[emp.employment_type] ??
                          emp.employment_type}
                      </Badge>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {filtered.length > PAGE_SIZE && (
            <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
              <span>
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filtered.length)} of{" "}
                {filtered.length}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        {can("employees.invite") && (
          <TabsContent value="invitations">
            {invitations.length === 0 ? (
              <EmptyState
                icon={Mail}
                title="No invitations sent"
                description="Invite new employees via email to start their onboarding."
                action={
                  <Button size="sm" onClick={() => setInviteOpen(true)}>
                    <Mail className="h-3.5 w-3.5" />
                    Send Invitation
                  </Button>
                }
              />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border bg-surface">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-2.5">Candidate</th>
                      <th className="px-4 py-2.5">Department</th>
                      <th className="px-4 py-2.5">Role</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-[13px]">
                    {invitations.map((inv) => {
                      const dept = departments.find(
                        (d) => d.id === inv.department_id
                      );
                      const role = roles.find((r) => r.id === inv.role_id);
                      return (
                        <tr key={inv.id}>
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-foreground">
                              {inv.full_name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {inv.email} · {inv.designation}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-muted-foreground">
                            {dept?.name ?? "—"}
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge variant="outline">{role?.name ?? "—"}</Badge>
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge status={inv.status} />
                          </td>
                          <td className="px-4 py-2.5 text-right space-x-1">
                            {inv.status === "pending" && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => copyInviteLink(inv.token)}
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy Link
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-danger hover:text-danger"
                                  onClick={() => handleRevokeInvite(inv)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Revoke
                                </Button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>
        )}
      </Tabs>

      <EmployeeFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        employee={editingEmployee}
        departments={departments}
        roles={roles}
        isSuperAdmin={isSuperAdmin}
        actorRolePriority={actorRolePriority}
        managers={employees}
        nextEmployeeCode={nextEmployeeCode}
        onSaved={(saved, isEdit) => {
          if (isEdit) {
            setEmployees((prev) =>
              prev.map((e) => (e.id === saved.id ? saved : e))
            );
          } else {
            setEmployees((prev) => [saved, ...prev]);
          }
        }}
      />

      <InviteEmployeeDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        departments={departments}
        roles={roles}
        onInvited={(inv) => setInvitations((prev) => [inv, ...prev])}
      />

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onOpenChange={(open) => !open && setConfirmTarget(null)}
        title={
          confirmTarget?.action === "deactivate"
            ? `Deactivate ${confirmTarget.employee.full_name}?`
            : `Reactivate ${confirmTarget?.employee.full_name}?`
        }
        description={
          confirmTarget?.action === "deactivate"
            ? "This will revoke their workspace access and mark their employment status as deactivated. Historical records remain preserved."
            : "This will restore workspace access and mark their employment status as active."
        }
        confirmLabel={
          confirmTarget?.action === "deactivate" ? "Deactivate" : "Reactivate"
        }
        destructive={confirmTarget?.action === "deactivate"}
        loading={confirmLoading}
        onConfirm={handleStatusAction}
      />
    </div>
  );
}
