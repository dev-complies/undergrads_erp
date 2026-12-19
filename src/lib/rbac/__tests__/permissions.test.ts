import { describe, expect, it } from "vitest";
import {
  canAssignRole,
  canEditEmployeeSection,
  hasAnyPermission,
  hasPermission,
} from "@/lib/rbac/permissions";
import { DEMO_ROLES } from "@/lib/demo/seed-data";
import type { SessionContext } from "@/types/database";

const superAdminRole = DEMO_ROLES.find((r) => r.slug === "super_admin")!;
const associateRole = DEMO_ROLES.find((r) => r.slug === "associate")!;

function makeSession(overrides: Partial<SessionContext>): SessionContext {
  return {
    user_id: "u-1",
    membership_id: "mem-1",
    organization_id: "org-1",
    email: "user@undergradsmedia.com",
    full_name: "Test User",
    avatar_url: null,
    employee_id: "emp-1",
    role: associateRole,
    permissions: associateRole.permissions,
    is_demo: true,
    ...overrides,
  };
}

describe("RBAC permissions engine", () => {
  it("grants Super Admin all permissions implicitly", () => {
    const session = makeSession({ role: superAdminRole, permissions: [] });
    expect(hasPermission(session, "settings.manage")).toBe(true);
    expect(hasPermission(session, "roles.manage")).toBe(true);
    expect(hasPermission(session, "audit_logs.read")).toBe(true);
  });

  it("enforces granular permissions for Associate role", () => {
    const session = makeSession({
      role: associateRole,
      permissions: associateRole.permissions,
    });
    expect(hasPermission(session, "employees.read")).toBe(true);
    expect(hasPermission(session, "employees.create")).toBe(false);
    expect(hasPermission(session, "settings.manage")).toBe(false);
    expect(hasAnyPermission(session, ["settings.manage", "employees.read"])).toBe(true);
  });

  it("prevents users from elevating or modifying their own role", () => {
    const superSession = makeSession({
      membership_id: "mem-1",
      role: superAdminRole,
      permissions: superAdminRole.permissions,
    });
    const result = canAssignRole(superSession, "mem-1", superAdminRole);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("own role");
  });

  it("prevents Associates from assigning roles", () => {
    const assocSession = makeSession({
      membership_id: "mem-6",
      role: associateRole,
      permissions: associateRole.permissions,
    });
    expect(canAssignRole(assocSession, "mem-3", superAdminRole).allowed).toBe(false);
    expect(canAssignRole(assocSession, "mem-3", associateRole).allowed).toBe(false);
  });

  it("separates personal vs administrative profile editing", () => {
    const assocSession = makeSession({
      employee_id: "emp-6",
      role: associateRole,
      permissions: associateRole.permissions,
    });
    expect(canEditEmployeeSection(assocSession, "emp-6", "personal")).toBe(true);
    expect(canEditEmployeeSection(assocSession, "emp-6", "administrative")).toBe(false);
    expect(canEditEmployeeSection(assocSession, "emp-2", "personal")).toBe(false);
  });
});
