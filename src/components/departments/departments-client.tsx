"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Archive, Building2, Edit3, Plus, RotateCcw, Users } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { departmentSchema } from "@/lib/validations/schemas";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Department, Employee } from "@/types/database";

type DepartmentFormValues = z.infer<typeof departmentSchema>;

interface DepartmentsClientProps {
  initialDepartments: Department[];
  employees: Employee[];
  canManage: boolean;
}

export function DepartmentsClient({
  initialDepartments,
  employees,
  canManage,
}: DepartmentsClientProps) {
  const [departments, setDepartments] =
    React.useState<Department[]>(initialDepartments);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Department | null>(null);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    defaultValues: {
      name: "",
      code: "",
      description: "",
      lead_membership_id: "",
    },
  });

  function openCreate() {
    setEditing(null);
    setServerError(null);
    form.reset({
      name: "",
      code: "",
      description: "",
      lead_membership_id: "",
    });
    setDialogOpen(true);
  }

  function openEdit(dept: Department) {
    setEditing(dept);
    setServerError(null);
    form.reset({
      name: dept.name,
      code: dept.code,
      description: dept.description ?? "",
      lead_membership_id: dept.lead_membership_id ?? "",
    });
    setDialogOpen(true);
  }

  async function onSubmit(values: DepartmentFormValues) {
    setServerError(null);
    const url = editing
      ? `/api/departments/${editing.id}`
      : "/api/departments";
    const method = editing ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setServerError(data.error || "Unable to save department");
      return;
    }

    if (editing) {
      setDepartments((prev) =>
        prev.map((d) => (d.id === data.department.id ? data.department : d))
      );
      toast.success(`Updated ${data.department.name}`);
    } else {
      setDepartments((prev) => [...prev, data.department]);
      toast.success(`Created ${data.department.name}`);
    }
    setDialogOpen(false);
  }

  async function toggleArchive(dept: Department) {
    const nextStatus = dept.status === "active" ? "archived" : "active";
    const res = await fetch(`/api/departments/${dept.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Action failed");
      return;
    }
    setDepartments((prev) =>
      prev.map((d) => (d.id === data.department.id ? data.department : d))
    );
    toast.success(
      nextStatus === "archived"
        ? `Archived ${dept.name}`
        : `Restored ${dept.name}`
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Departments"
        description="Editable organizational units and agency creative pods"
        actions={
          canManage ? (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              New Department
            </Button>
          ) : undefined
        }
      />

      {departments.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No departments configured"
          description="Create your first department to organize employees."
          action={
            canManage ? (
              <Button size="sm" onClick={openCreate}>
                Create Department
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((dept) => {
            const memberCount = employees.filter(
              (e) =>
                e.department_id === dept.id &&
                e.employment_status !== "terminated"
            ).length;
            const lead = employees.find(
              (e) => e.membership_id === dept.lead_membership_id
            );

            return (
              <Card key={dept.id} className="flex flex-col justify-between">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                          {dept.code}
                        </span>
                        <h3 className="truncate text-[14px] font-semibold text-foreground">
                          {dept.name}
                        </h3>
                      </div>
                    </div>
                    <StatusBadge status={dept.status} />
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed min-h-[36px]">
                    {dept.description || "No description provided."}
                  </p>

                  <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Users className="h-3.5 w-3.5" />
                      {memberCount} {memberCount === 1 ? "member" : "members"}
                    </span>
                    <span className="text-subtle-foreground truncate max-w-[140px]">
                      Lead: {lead ? lead.full_name : "Unassigned"}
                    </span>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => openEdit(dept)}
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleArchive(dept)}
                        title={
                          dept.status === "active"
                            ? "Archive department"
                            : "Restore department"
                        }
                      >
                        {dept.status === "active" ? (
                          <Archive className="h-3.5 w-3.5" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit ${editing.name}` : "Create Department"}
            </DialogTitle>
            <DialogDescription>
              Configure department details and assign an optional team lead.
            </DialogDescription>
          </DialogHeader>

          {serverError && (
            <div className="rounded-md border border-danger/30 bg-danger-subtle px-3 py-2 text-xs text-danger">
              {serverError}
            </div>
          )}

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3.5">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="dept_name">Department Name</Label>
                <Input
                  id="dept_name"
                  placeholder="e.g. Brand Strategy"
                  {...form.register("name")}
                />
                {form.formState.errors.name && (
                  <p className="text-[11px] text-danger">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dept_code">Code</Label>
                <Input
                  id="dept_code"
                  placeholder="STR"
                  {...form.register("code")}
                />
                {form.formState.errors.code && (
                  <p className="text-[11px] text-danger">
                    {form.formState.errors.code.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Department Lead</Label>
              <Select
                value={form.watch("lead_membership_id") || "none"}
                onValueChange={(val) =>
                  form.setValue("lead_membership_id", val === "none" ? "" : val)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {employees
                    .filter((e) => e.employment_status === "active" && e.membership_id)
                    .map((emp) => (
                      <SelectItem
                        key={emp.id}
                        value={emp.membership_id as string}
                      >
                        {emp.full_name} ({emp.designation})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dept_desc">Description</Label>
              <Textarea
                id="dept_desc"
                rows={3}
                placeholder="Responsibilities and scope of this department..."
                {...form.register("description")}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting
                  ? "Saving..."
                  : editing
                  ? "Save Department"
                  : "Create Department"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
