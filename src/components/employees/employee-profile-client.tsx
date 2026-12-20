"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Calendar,
  Edit3,
  Eye,
  EyeOff,
  Info,
  Lock,
  Mail,
  Phone,
  Save,
  Shield,
  User,
  UserCheck,
  UserMinus,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmployeeFormDialog } from "@/components/employees/employee-form-dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { getInitials } from "@/lib/utils";
import { formatInCompanyTimezone } from "@/lib/date";
import type {
  Department,
  Employee,
  PermissionCode,
  Role,
} from "@/types/database";

interface EmployeeProfileClientProps {
  initialEmployee: Employee;
  departments: Department[];
  roles: Role[];
  allEmployees: Employee[];
  permissions: PermissionCode[];
  isSuperAdmin: boolean;
  isOwnProfile: boolean;
  timezone: string;
}

const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  intern: "Intern",
  freelancer: "Freelancer",
  contract: "Contract",
};

export function EmployeeProfileClient({
  initialEmployee,
  departments,
  roles,
  allEmployees,
  permissions,
  isSuperAdmin,
  isOwnProfile,
  timezone,
}: EmployeeProfileClientProps) {
  const [employee, setEmployee] = React.useState<Employee>(initialEmployee);
  const [editOpen, setEditOpen] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [savingPersonal, setSavingPersonal] = React.useState(false);

  const [phone, setPhone] = React.useState(employee.phone ?? "");
  const [skills, setSkills] = React.useState(employee.skills.join(", "));
  const [bio, setBio] = React.useState(employee.bio ?? "");

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showCurrentPw, setShowCurrentPw] = React.useState(false);
  const [showNewPw, setShowNewPw] = React.useState(false);
  const [savingAll, setSavingAll] = React.useState(false);

  const can = (perm: PermissionCode) =>
    isSuperAdmin || permissions.includes(perm);

  const canEditPersonal = isOwnProfile || can("employees.update");
  const canEditAdmin = can("employees.update");
  const canDeactivate = can("employees.deactivate") && !isOwnProfile;

  const department = departments.find((d) => d.id === employee.department_id);
  const role = roles.find((r) => r.id === employee.role_id);
  const manager = allEmployees.find(
    (e) => e.id === employee.reporting_manager_id
  );
  const directReports = allEmployees.filter(
    (e) => e.reporting_manager_id === employee.id
  );

  async function handleSavePersonal(e: React.FormEvent) {
    e.preventDefault();
    setSavingPersonal(true);
    try {
      const res = await fetch(`/api/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "personal",
          phone,
          skills,
          bio,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to update profile");
        return;
      }
      setEmployee(data.employee);
      toast.success("Personal information updated");
    } finally {
      setSavingPersonal(false);
    }
  }

  async function handleSaveMyProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingAll(true);
    try {
      const profileRes = await fetch(`/api/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "personal",
          phone,
          skills,
          bio,
        }),
      });
      const profileData = await profileRes.json();
      if (!profileRes.ok) {
        toast.error(profileData.error || "Unable to update profile");
        return;
      }
      setEmployee(profileData.employee);

      if (currentPassword || newPassword || confirmPassword) {
        const pwRes = await fetch("/api/auth/change-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentPassword,
            newPassword,
            confirmPassword,
          }),
        });
        const pwData = await pwRes.json();
        if (!pwRes.ok) {
          toast.error(pwData.error || "Unable to update password");
          return;
        }
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        toast.success("Profile and password updated");
        return;
      }

      toast.success("Profile updated");
    } finally {
      setSavingAll(false);
    }
  }

  async function handleToggleStatus() {
    const action =
      employee.employment_status === "terminated" ? "reactivate" : "deactivate";
    const res = await fetch(`/api/employees/${employee.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Action failed");
      return;
    }
    setEmployee(data.employee);
    setConfirmOpen(false);
    toast.success(
      action === "deactivate"
        ? `${employee.full_name} deactivated`
        : `${employee.full_name} reactivated`
    );
  }

  return (
    <div className="space-y-5">
      {!isOwnProfile && (
        <div>
          <Link
            href="/employees"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Employee Directory
          </Link>
        </div>
      )}

      {/* Profile Header with Banner */}
      <div className="rounded-2xl border border-border bg-surface overflow-hidden">
        <div
          className="h-28 sm:h-32 px-5 pt-4 flex items-start justify-end"
          style={{ background: "var(--hero-card-bg)" }}
        >
          <span className="inline-flex items-center rounded-full border border-white/20 bg-black/25 px-3 py-1 font-mono text-[11px] font-medium text-white backdrop-blur-sm">
            ID: {employee.employee_code}
          </span>
        </div>

        <div className="px-5 pb-5 -mt-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-end gap-4 min-w-0">
            <Avatar className="h-20 w-20 rounded-2xl border-4 border-surface shadow-md shrink-0">
              <AvatarFallback className="rounded-2xl bg-primary text-primary-foreground text-xl font-semibold">
                {getInitials(employee.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 space-y-1.5 pt-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-display text-xl font-semibold tracking-tight text-foreground">
                  {employee.full_name}
                </h1>
                <StatusBadge status={employee.employment_status} />
              </div>
              <div className="flex items-center gap-2 flex-wrap text-xs">
                {role && (
                  <Badge variant="outline" className="gap-1">
                    <Shield className="h-3 w-3 text-primary" />
                    {role.name}
                  </Badge>
                )}
                <Badge variant="outline">{employee.designation}</Badge>
                {department && (
                  <Badge variant="outline">{department.name}</Badge>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canEditAdmin && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setEditOpen(true)}
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Employment
              </Button>
            )}
            {canDeactivate && (
              <Button
                variant={
                  employee.employment_status === "terminated"
                    ? "secondary"
                    : "destructive"
                }
                size="sm"
                onClick={() => setConfirmOpen(true)}
              >
                {employee.employment_status === "terminated" ? (
                  <>
                    <UserCheck className="h-3.5 w-3.5" />
                    Reactivate
                  </>
                ) : (
                  <>
                    <UserMinus className="h-3.5 w-3.5" />
                    Deactivate
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>

      {isOwnProfile && (
        <form onSubmit={(e) => void handleSaveMyProfile(e)} className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Personal Information */}
            <Card className="rounded-2xl">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary">
                    <User className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <CardTitle>Personal Information</CardTitle>
                    <p className="text-[11px] text-muted-foreground">
                      Update your contact details, skills, and bio
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Full Name</Label>
                  <Input value={employee.full_name} disabled />
                </div>
                <div className="space-y-1.5">
                  <Label>Email Address</Label>
                  <Input value={employee.work_email} disabled />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="my-phone">Phone Number</Label>
                    <Input
                      id="my-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Joined</Label>
                    <Input
                      value={formatInCompanyTimezone(employee.joining_date, {
                        timezone,
                      })}
                      disabled
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="my-skills">Skills</Label>
                  <Input
                    id="my-skills"
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    placeholder="Video Editing, Reels, Branding"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="my-bio">Short Bio</Label>
                  <Textarea
                    id="my-bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell your team what you work on..."
                  />
                </div>
              </CardContent>
            </Card>

            {/* Security & Authentication */}
            <Card className="rounded-2xl">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-subtle text-primary">
                    <Lock className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <CardTitle>Security &amp; Authentication</CardTitle>
                    <p className="text-[11px] text-muted-foreground">
                      Change your login password and manage access security
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl border border-primary/25 bg-primary-subtle/60 p-3 flex items-start gap-2.5 text-xs text-foreground">
                  <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong>Password Change Optional:</strong> Leave all password fields blank if you only want to update your profile details.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cur-pw">Current Password</Label>
                  <div className="relative">
                    <Input
                      id="cur-pw"
                      type={showCurrentPw ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter existing password"
                      className="pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                      aria-label="Toggle current password"
                    >
                      {showCurrentPw ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="new-pw">New Password</Label>
                  <div className="relative">
                    <Input
                      id="new-pw"
                      type={showNewPw ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                      aria-label="Toggle new password"
                    >
                      {showNewPw ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirm-pw">Confirm New Password</Label>
                  <Input
                    id="confirm-pw"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-border bg-surface px-5 py-3.5">
            <p className="text-[11px] text-muted-foreground">
              Profile updates and password changes are logged securely.
            </p>
            <Button type="submit" disabled={savingAll} className="rounded-full px-5">
              <Save className="h-3.5 w-3.5" />
              {savingAll ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      )}

      {/* Profile Sections (Directory Detail View) */}
      {!isOwnProfile && (
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="personal">Personal Information</TabsTrigger>
          <TabsTrigger value="professional">Professional Information</TabsTrigger>
          <TabsTrigger value="account">Account Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>About</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-[13px] text-muted-foreground leading-relaxed">
                  {employee.bio || "No professional biography added yet."}
                </p>
                <div className="space-y-2 border-t border-border pt-3.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                    Skills & Capabilities
                  </p>
                  {employee.skills.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No skills listed yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {employee.skills.map((skill) => (
                        <Badge key={skill} variant="default">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {directReports.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Direct Reports ({directReports.length})</CardTitle>
                </CardHeader>
                <div className="divide-y divide-border">
                  {directReports.map((rep) => (
                    <Link
                      key={rep.id}
                      href={`/employees/${rep.id}`}
                      className="flex items-center justify-between px-4 py-2.5 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar className="h-7 w-7">
                          <AvatarFallback>
                            {getInitials(rep.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-xs font-medium text-foreground">
                            {rep.full_name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {rep.designation}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={rep.employment_status} />
                    </Link>
                  ))}
                </div>
              </Card>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>Workspace Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-muted-foreground">Department</span>
                  <span className="font-medium text-foreground">
                    {department?.name ?? "Unassigned"}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-muted-foreground">Employment Type</span>
                  <span className="font-medium text-foreground">
                    {EMPLOYMENT_TYPE_LABELS[employee.employment_type] ??
                      employee.employment_type}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-muted-foreground">Application Role</span>
                  <span className="font-medium text-foreground">
                    {role?.name ?? "—"}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">Reporting Manager</span>
                  {manager ? (
                    <Link
                      href={`/employees/${manager.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {manager.full_name}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">Executive / None</span>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="personal">
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                {canEditPersonal
                  ? "Update your contact number, skills, and short biography."
                  : "Read-only personal contact details."}
              </p>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSavePersonal} className="space-y-4 max-w-xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Full Name</Label>
                    <Input value={employee.full_name} disabled />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="personal_phone">Phone Number</Label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle-foreground" />
                      <Input
                        id="personal_phone"
                        className="pl-8"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        disabled={!canEditPersonal}
                        placeholder="+91 98100 00000"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="personal_skills">
                    Skills (comma-separated)
                  </Label>
                  <Input
                    id="personal_skills"
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    disabled={!canEditPersonal}
                    placeholder="Brand Systems, Copywriting, Next.js"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="personal_bio">Short Professional Bio</Label>
                  <Textarea
                    id="personal_bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    disabled={!canEditPersonal}
                    placeholder="Tell the team about your focus areas..."
                  />
                </div>

                {canEditPersonal && (
                  <Button type="submit" disabled={savingPersonal}>
                    {savingPersonal ? "Saving..." : "Save Personal Info"}
                  </Button>
                )}
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="professional">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Professional Information</CardTitle>
                <p className="text-xs text-muted-foreground mt-1">
                  Administrative employment fields are restricted to Admins.
                </p>
              </div>
              {canEditAdmin && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditOpen(true)}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Fields
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div className="rounded-md border border-border p-3">
                  <dt className="text-subtle-foreground">Employee ID</dt>
                  <dd className="mt-1 font-mono font-medium text-foreground">
                    {employee.employee_code}
                  </dd>
                </div>
                <div className="rounded-md border border-border p-3">
                  <dt className="text-subtle-foreground">Designation</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {employee.designation}
                  </dd>
                </div>
                <div className="rounded-md border border-border p-3">
                  <dt className="text-subtle-foreground flex items-center gap-1">
                    <Building2 className="h-3 w-3" /> Department
                  </dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {department?.name ?? "Unassigned"}
                  </dd>
                </div>
                <div className="rounded-md border border-border p-3">
                  <dt className="text-subtle-foreground">Employment Type</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {EMPLOYMENT_TYPE_LABELS[employee.employment_type] ??
                      employee.employment_type}
                  </dd>
                </div>
                <div className="rounded-md border border-border p-3">
                  <dt className="text-subtle-foreground">Joining Date</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {formatInCompanyTimezone(employee.joining_date, {
                      timezone,
                    })}
                  </dd>
                </div>
                <div className="rounded-md border border-border p-3">
                  <dt className="text-subtle-foreground">Reporting Manager</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {manager?.full_name ?? "None"}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account">
          <Card>
            <CardHeader>
              <CardTitle>Account Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="flex items-center justify-between rounded-md border border-border p-3.5">
                <div className="space-y-0.5">
                  <p className="font-medium text-foreground flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-primary" />
                    Application Role: {role?.name ?? "Employee"}
                  </p>
                  <p className="text-muted-foreground">
                    {role?.description ?? "Standard team access"}
                  </p>
                </div>
                <Badge variant="outline">
                  {role?.permissions.length ?? 0}{" "}
                  {(role?.permissions.length ?? 0) === 1
                    ? "permission"
                    : "permissions"}
                </Badge>
              </div>

              <div className="flex items-center justify-between rounded-md border border-border p-3.5">
                <div className="space-y-0.5">
                  <p className="font-medium text-foreground">Work Email</p>
                  <p className="text-muted-foreground">{employee.work_email}</p>
                </div>
                <StatusBadge status={employee.employment_status} />
              </div>

              {isOwnProfile && (
                <div className="flex items-center justify-between rounded-md border border-border p-3.5">
                  <div className="space-y-0.5">
                    <p className="font-medium text-foreground">Password</p>
                    <p className="text-muted-foreground">
                      Update your sign-in password via the secure reset flow.
                    </p>
                  </div>
                  <Button asChild variant="secondary" size="sm">
                    <Link href="/reset-password">Change Password</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      )}

      <EmployeeFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        employee={employee}
        departments={departments}
        roles={roles}
        managers={allEmployees}
        nextEmployeeCode={employee.employee_code}
        onSaved={(saved) => {
          setEmployee(saved);
          setPhone(saved.phone ?? "");
          setSkills(saved.skills.join(", "));
          setBio(saved.bio ?? "");
        }}
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={
          employee.employment_status === "terminated"
            ? `Reactivate ${employee.full_name}?`
            : `Deactivate ${employee.full_name}?`
        }
        description={
          employee.employment_status === "terminated"
            ? "This restores workspace access for this employee."
            : "This revokes workspace access while preserving historical employee records."
        }
        confirmLabel={
          employee.employment_status === "terminated"
            ? "Reactivate"
            : "Deactivate"
        }
        destructive={employee.employment_status !== "terminated"}
        onConfirm={handleToggleStatus}
      />
    </div>
  );
}
