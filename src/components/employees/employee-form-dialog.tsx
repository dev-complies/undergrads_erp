"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { employeeCreateSchema } from "@/lib/validations/schemas";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import type { Department, Employee, Role } from "@/types/database";

type EmployeeFormValues = z.infer<typeof employeeCreateSchema>;

interface EmployeeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee?: Employee | null;
  departments: Department[];
  roles: Role[];
  isSuperAdmin?: boolean;
  actorRolePriority?: number;
  managers: Employee[];
  nextEmployeeCode: string;
  onSaved: (employee: Employee, isEdit: boolean) => void;
}

export function EmployeeFormDialog({
  open,
  onOpenChange,
  employee,
  departments,
  roles,
  isSuperAdmin = true,
  actorRolePriority = 10,
  managers,
  nextEmployeeCode,
  onSaved,
}: EmployeeFormDialogProps) {
  const isEdit = Boolean(employee);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [generatedCreds, setGeneratedCreds] = React.useState<{
    email: string;
    password: string;
    name: string;
  } | null>(null);
  const [copied, setCopied] = React.useState(false);

  const assignableRoles = React.useMemo(
    () =>
      isSuperAdmin
        ? roles
        : roles.filter((r) => r.priority > actorRolePriority),
    [roles, isSuperAdmin, actorRolePriority]
  );

  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeCreateSchema),
    defaultValues: {
      employee_code: employee?.employee_code ?? nextEmployeeCode,
      full_name: employee?.full_name ?? "",
      work_email: employee?.work_email ?? "",
      phone: employee?.phone ?? "",
      designation: employee?.designation ?? "",
      department_id: employee?.department_id ?? departments[0]?.id ?? "",
      reporting_manager_id: employee?.reporting_manager_id ?? "",
      joining_date:
        employee?.joining_date ?? new Date().toISOString().slice(0, 10),
      employment_type: employee?.employment_type ?? "full_time",
      employment_status: employee?.employment_status ?? "active",
      role_id: employee?.role_id ?? roles.find((r) => r.slug === "associate")?.id ?? roles[0]?.id ?? "",
      skills: employee?.skills.join(", ") ?? "",
      bio: employee?.bio ?? "",
    },
  });

  React.useEffect(() => {
    if (open) {
      setServerError(null);
      setGeneratedCreds(null);
      setCopied(false);
      form.reset({
        employee_code: employee?.employee_code ?? nextEmployeeCode,
        full_name: employee?.full_name ?? "",
        work_email: employee?.work_email ?? "",
        phone: employee?.phone ?? "",
        designation: employee?.designation ?? "",
        department_id: employee?.department_id ?? departments[0]?.id ?? "",
        reporting_manager_id: employee?.reporting_manager_id ?? "",
        joining_date:
          employee?.joining_date ?? new Date().toISOString().slice(0, 10),
        employment_type: employee?.employment_type ?? "full_time",
        employment_status: employee?.employment_status ?? "active",
        role_id:
          employee?.role_id ??
          assignableRoles.find((r) => r.slug === "associate")?.id ??
          assignableRoles[0]?.id ??
          "",
        skills: employee?.skills.join(", ") ?? "",
        bio: employee?.bio ?? "",
      });
    }
  }, [open, employee, nextEmployeeCode, departments, assignableRoles, form]);

  async function onSubmit(values: EmployeeFormValues) {
    setServerError(null);
    try {
      const url = isEdit
        ? `/api/employees/${employee!.id}`
        : "/api/employees";
      const method = isEdit ? "PATCH" : "POST";
      const payload = isEdit
        ? { ...values, mode: "administrative" }
        : values;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Unable to save employee");
        return;
      }

      onSaved(data.employee, isEdit);
      if (!isEdit && data.generatedCredentials) {
        toast.success("Employee created with login credentials");
        setGeneratedCreds({
          email: data.generatedCredentials.email,
          password: data.generatedCredentials.password,
          name: data.employee.full_name,
        });
        return;
      }

      toast.success("Employee updated");
      onOpenChange(false);
    } catch {
      setServerError("Network error while saving employee");
    }
  }

  function handleCopyCredentials() {
    if (!generatedCreds) return;
    navigator.clipboard.writeText(
      `Email: ${generatedCreds.email}\nPassword: ${generatedCreds.password}`
    );
    setCopied(true);
    toast.success("Login ID and password copied");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? `Edit ${employee?.full_name}` : "Add New Employee"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update employment details, department, and role assignment."
              : "Create a new employee record in the UnderGrads Media directory."}
          </DialogDescription>
        </DialogHeader>

        {serverError && (
          <div className="rounded-md border border-danger/30 bg-danger-subtle px-3 py-2 text-xs text-danger">
            {serverError}
          </div>
        )}

        {generatedCreds ? (
          <div className="space-y-4 py-1">
            <div className="rounded-lg border border-primary/25 bg-primary-subtle/50 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <KeyRound className="h-4 w-4 text-primary" />
                Generated Login Credentials for {generatedCreds.name}
              </div>
              <p className="text-xs text-muted-foreground">
                Share this ID and temporary password securely with the team member. It is shown only once.
              </p>
              <div className="space-y-2 rounded-md border border-border bg-surface p-3 font-mono text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Email ID:</span>
                  <span className="font-medium text-foreground select-all">
                    {generatedCreds.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Password:</span>
                  <span className="font-semibold text-primary select-all">
                    {generatedCreds.password}
                  </span>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={handleCopyCredentials}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied" : "Copy ID & Password"}
              </Button>
              <Button type="button" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </div>
        ) : (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="employee_code">Employee ID</Label>
              <Input
                id="employee_code"
                placeholder="UG-010"
                {...form.register("employee_code")}
              />
              {form.formState.errors.employee_code && (
                <p className="text-[11px] text-danger">
                  {form.formState.errors.employee_code.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="full_name">Full Name</Label>
              <Input
                id="full_name"
                placeholder="e.g. Kabir Malhotra"
                {...form.register("full_name")}
              />
              {form.formState.errors.full_name && (
                <p className="text-[11px] text-danger">
                  {form.formState.errors.full_name.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="work_email">Work Email</Label>
              <Input
                id="work_email"
                type="email"
                placeholder="name@undergradsmedia.com"
                {...form.register("work_email")}
              />
              {form.formState.errors.work_email && (
                <p className="text-[11px] text-danger">
                  {form.formState.errors.work_email.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone (optional)</Label>
              <Input
                id="phone"
                placeholder="+91 98100 00000"
                {...form.register("phone")}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="designation">Designation</Label>
              <Input
                id="designation"
                placeholder="e.g. Brand Designer"
                {...form.register("designation")}
              />
              {form.formState.errors.designation && (
                <p className="text-[11px] text-danger">
                  {form.formState.errors.designation.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Department</Label>
              <Select
                value={form.watch("department_id")}
                onValueChange={(val) => form.setValue("department_id", val)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  {departments
                    .filter((d) => d.status === "active")
                    .map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>
                        {dept.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Employment Type</Label>
              <Select
                value={form.watch("employment_type")}
                onValueChange={(val) =>
                  form.setValue(
                    "employment_type",
                    val as EmployeeFormValues["employment_type"]
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Full-time</SelectItem>
                  <SelectItem value="part_time">Part-time</SelectItem>
                  <SelectItem value="intern">Intern</SelectItem>
                  <SelectItem value="freelancer">Freelancer</SelectItem>
                  <SelectItem value="contract">Contract</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={form.watch("employment_status")}
                onValueChange={(val) =>
                  form.setValue(
                    "employment_status",
                    val as EmployeeFormValues["employment_status"]
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="on_leave">On Leave</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="terminated">Deactivated</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="joining_date">Joining Date</Label>
              <Input
                id="joining_date"
                type="date"
                {...form.register("joining_date")}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Application Role</Label>
              <Select
                value={form.watch("role_id")}
                onValueChange={(val) => form.setValue("role_id", val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {assignableRoles.map((role) => (
                    <SelectItem key={role.id} value={role.id}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Reporting Manager</Label>
              <Select
                value={form.watch("reporting_manager_id") || "none"}
                onValueChange={(val) =>
                  form.setValue(
                    "reporting_manager_id",
                    val === "none" ? "" : val
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No direct manager</SelectItem>
                  {managers
                    .filter((m) => m.id !== employee?.id)
                    .map((mgr) => (
                      <SelectItem key={mgr.id} value={mgr.id}>
                        {mgr.full_name} ({mgr.designation})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="skills">Skills (comma-separated)</Label>
            <Input
              id="skills"
              placeholder="Brand Systems, Figma, Motion Design"
              {...form.register("skills")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bio">Short Professional Bio</Label>
            <Textarea
              id="bio"
              rows={2}
              placeholder="Brief overview of role and expertise..."
              {...form.register("bio")}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting
                ? "Saving..."
                : isEdit
                ? "Save Changes"
                : "Create & Generate ID/Pass"}
            </Button>
          </DialogFooter>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
