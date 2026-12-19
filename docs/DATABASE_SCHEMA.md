# Database Schema — Phase 1

All migrations live in `supabase/migrations/` and target PostgreSQL via Supabase.

## Tables

| Table | Purpose | Key Constraints |
|---|---|---|
| `organizations` | Agency tenant root | Unique `slug`, `status` check |
| `organization_settings` | Timezone (`Asia/Kolkata`), date/time format, notification prefs | Unique `organization_id` |
| `profiles` | Mirror of `auth.users` identity | PK references `auth.users(id)` |
| `organization_memberships` | Links user to organization | Unique `(organization_id, user_id)` |
| `departments` | Editable agency departments | Unique `(organization_id, name)` & `(organization_id, code)` |
| `roles` | System & custom roles per org | Unique `(organization_id, slug)` |
| `permissions` | Global granular permission catalog | Unique `code` |
| `role_permissions` | Role-to-permission mapping | Composite PK `(role_id, permission_id)` |
| `membership_roles` | Member-to-role assignment | Trigger `prevent_self_role_escalation` |
| `employees` | Employee directory & profile records | Unique `(organization_id, employee_code)` & `work_email` |
| `employee_invitations` | Pending/accepted/revoked onboarding invites | Unique `token_hash` |
| `announcements` | Company-wide pinned/categorized announcements | Scoped by `organization_id` |
| `notifications` | User-targeted operational alerts | Indexed by `(recipient_membership_id, read_at)` |
| `audit_logs` | Immutable administrative & security event trail | Indexed by `(organization_id, created_at DESC)` |

## Security & Isolation

- **Row Level Security (RLS)** is enabled on every table (`20261212000002_phase1_rls_and_functions.sql`).
- `is_org_member(org_id)` and `has_permission(org_id, permission_code)` are `SECURITY DEFINER` SQL helpers.
- `prevent_self_role_escalation()` trigger blocks any user from inserting or updating their own `membership_roles` row.
