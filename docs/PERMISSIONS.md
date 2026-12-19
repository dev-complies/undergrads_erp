# Permissions & RBAC — UnderGrads OS

## Positions / Roles

| Role | Priority | Scope |
|---|---|---|
| `super_admin` | 10 | Full system access (Admin / Super Admin); cannot be restricted or modified |
| `associate` | 40 | Personal dashboard, directory read, AI assistant, and own personal profile fields |

## Permission Catalog (`src/lib/rbac/permissions.ts`)

- `dashboard.admin` — View organization-wide Admin Dashboard
- `employees.read` — View Employee Directory & profiles
- `employees.create` — Create new employee records
- `employees.update` — Edit administrative employment fields
- `employees.deactivate` — Deactivate or reactivate employee accounts
- `employees.invite` — Send and revoke employee invitations
- `departments.manage` — Create, edit, and archive departments
- `roles.manage` — Configure role permission matrices
- `settings.manage` — Update organization profile and timezone settings
- `announcements.manage` — Publish and pin company announcements
- `audit_logs.read` — View security and administrative audit logs

## Anti-Escalation Rules

1. Users can never modify or elevate their own role (`canAssignRole` + DB trigger `prevent_self_role_escalation`).
2. Non-Super-Admins cannot assign roles with equal or higher privilege than their own.
3. Users cannot deactivate their own account.
