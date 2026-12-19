"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import { inviteEmployeeSchema } from "@/lib/validations/schemas";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Department, EmployeeInvitation, Role } from "@/types/database";

type InviteValues = z.infer<typeof inviteEmployeeSchema>;

interface InviteEmployeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  departments: Department[];
  roles: Role[];
  onInvited: (invitation: EmployeeInvitation) => void;
}

export function InviteEmployeeDialog({
  open,
  onOpenChange,
  departments,
  roles,
  onInvited,
}: InviteEmployeeDialogProps) {
  const [serverError, setServerError] = React.useState<string | null>(null);

  const form = useForm<InviteValues>({
    resolver: zodResolver(inviteEmployeeSchema),
    defaultValues: {
      full_name: "",
      email: "",
      designation: "",
      department_id: departments[0]?.id ?? "",
      role_id: roles.find((r) => r.slug === "associate")?.id ?? roles[0]?.id ?? "",
      employment_type: "full_time",
    },
  });

  React.useEffect(() => {
    if (open) {
      setServerError(null);
      form.reset({
        full_name: "",
        email: "",
        designation: "",
        department_id: departments[0]?.id ?? "",
        role_id: roles.find((r) => r.slug === "associate")?.id ?? roles[0]?.id ?? "",
        employment_type: "full_time",
      });
    }
  }, [open, departments, roles, form]);

  async function onSubmit(values: InviteValues) {
    setServerError(null);
    try {
      const res = await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Unable to send invitation");
        return;
      }
      toast.success(`Invitation created for ${values.full_name}`);
      onInvited(data.invitation);
      onOpenChange(false);
    } catch {
      setServerError("Network error while sending invitation");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Invite Team Member</DialogTitle>
          <DialogDescription>
            Generate an onboarding invitation link for a new UnderGrads Media member.
          </DialogDescription>
        </DialogHeader>

        {serverError && (
          <div className="rounded-md border border-danger/30 bg-danger-subtle px-3 py-2 text-xs text-danger">
            {serverError}
          </div>
        )}

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="invite_full_name">Full Name</Label>
            <Input
              id="invite_full_name"
              placeholder="e.g. Tanya Sengupta"
              {...form.register("full_name")}
            />
            {form.formState.errors.full_name && (
              <p className="text-[11px] text-danger">
                {form.formState.errors.full_name.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite_email">Work Email</Label>
            <Input
              id="invite_email"
              type="email"
              placeholder="name@undergradsmedia.com"
              {...form.register("email")}
            />
            {form.formState.errors.email && (
              <p className="text-[11px] text-danger">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite_designation">Designation</Label>
            <Input
              id="invite_designation"
              placeholder="e.g. Motion Designer"
              {...form.register("designation")}
            />
            {form.formState.errors.designation && (
              <p className="text-[11px] text-danger">
                {form.formState.errors.designation.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Department</Label>
              <Select
                value={form.watch("department_id")}
                onValueChange={(val) => form.setValue("department_id", val)}
              >
                <SelectTrigger>
                  <SelectValue />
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
                  {roles.map((role) => (
                    <SelectItem key={role.id} value={role.id}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Employment Type</Label>
            <Select
              value={form.watch("employment_type")}
              onValueChange={(val) =>
                form.setValue(
                  "employment_type",
                  val as InviteValues["employment_type"]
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

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Sending..." : "Send Invitation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
