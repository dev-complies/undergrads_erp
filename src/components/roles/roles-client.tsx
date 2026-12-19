"use client";

import * as React from "react";
import { Lock, Shield } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { PERMISSION_CATALOG } from "@/lib/rbac/permissions";
import type { PermissionCode, Role } from "@/types/database";

interface RolesClientProps {
  initialRoles: Role[];
  currentRoleId: string;
  isSuperAdmin: boolean;
}

export function RolesClient({
  initialRoles,
  currentRoleId,
  isSuperAdmin,
}: RolesClientProps) {
  const [roles, setRoles] = React.useState<Role[]>(initialRoles);
  const [selectedRoleId, setSelectedRoleId] = React.useState<string>(
    initialRoles[0]?.id ?? ""
  );
  const [saving, setSaving] = React.useState(false);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];

  const isRoleLocked =
    !selectedRole ||
    selectedRole.slug === "super_admin" ||
    (selectedRole.id === currentRoleId && !isSuperAdmin);

  async function togglePermission(code: PermissionCode) {
    if (!selectedRole || isRoleLocked || saving) return;

    const exists = selectedRole.permissions.includes(code);
    const nextPermissions = exists
      ? selectedRole.permissions.filter((p) => p !== code)
      : [...selectedRole.permissions, code];

    setSaving(true);
    try {
      const res = await fetch("/api/roles", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roleId: selectedRole.id,
          permissions: nextPermissions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to update permissions");
        return;
      }
      setRoles((prev) =>
        prev.map((r) => (r.id === data.role.id ? data.role : r))
      );
      toast.success(`Updated ${selectedRole.name} permissions`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Roles & Permissions"
        description="Extensible role-based access control matrix enforced at API and database RLS layers"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Role List */}
        <div className="lg:col-span-4 space-y-2">
          {roles.map((role) => {
            const active = role.id === selectedRole?.id;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedRoleId(role.id)}
                className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                  active
                    ? "border-primary bg-surface shadow-2xs"
                    : "border-border bg-surface/60 hover:bg-surface"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-foreground flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-primary" />
                    {role.name}
                  </span>
                  <Badge variant="outline">
                    {role.permissions.length}{" "}
                    {role.permissions.length === 1 ? "perm" : "perms"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                  {role.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Permission Matrix */}
        <div className="lg:col-span-8">
          {selectedRole && (
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>{selectedRole.name} Permissions</CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">
                    {selectedRole.slug === "super_admin"
                      ? "Super Admin retains full system access and cannot be restricted."
                      : "Toggle module permissions for this role."}
                  </p>
                </div>
                {isRoleLocked && (
                  <Badge variant="gold" className="gap-1">
                    <Lock className="h-3 w-3" />
                    Protected
                  </Badge>
                )}
              </CardHeader>
              <div className="divide-y divide-border">
                {PERMISSION_CATALOG.map((perm) => {
                  const enabled =
                    selectedRole.slug === "super_admin" ||
                    selectedRole.permissions.includes(perm.code);

                  return (
                    <div
                      key={perm.code}
                      className="flex items-center justify-between gap-4 px-4 py-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-medium text-foreground">
                            {perm.name}
                          </span>
                          <span className="font-mono text-[10px] text-subtle-foreground">
                            {perm.code}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {perm.description}
                        </p>
                      </div>
                      <Switch
                        checked={enabled}
                        disabled={isRoleLocked || saving}
                        onCheckedChange={() => togglePermission(perm.code)}
                        aria-label={`Toggle ${perm.name}`}
                      />
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
