# Architecture — UnderGrads OS

## Modular Monolith Structure

UnderGrads OS uses a **modular monolith** built on Next.js 16 (App Router) with strict TypeScript:

```
src/
├── app/
│   ├── (auth)/              # Public auth routes (login, forgot-password, reset-password, invite/[token])
│   ├── (dashboard)/         # Protected ERP routes wrapped in AppShell
│   ├── api/                 # Server-side route handlers with Zod validation & RBAC
│   └── unauthorized/        # Access denied page
├── components/
│   ├── ui/                  # Base Radix + Tailwind UI primitives
│   ├── shared/              # Reusable operational components (PageHeader, StatusBadge, ConfirmDialog, etc.)
│   ├── layout/              # AppShell, Sidebar, Topbar, CommandPalette
│   ├── auth/                # LoginForm
│   ├── dashboard/           # AdminDashboard, EmployeeDashboard
│   ├── employees/           # EmployeeDirectoryClient, EmployeeProfileClient, dialogs
│   ├── departments/         # DepartmentsClient
│   ├── roles/               # RolesClient
│   ├── settings/            # SettingsClient
│   ├── notifications/       # NotificationsClient
│   └── audit/               # AuditLogsClient
├── lib/
│   ├── auth/                # Session resolution & requireSession / requirePermission
│   ├── rbac/                # Permission catalog, hasPermission, canAssignRole, canEditEmployeeSection
│   ├── validations/         # Zod schemas shared across forms and API routes
│   ├── supabase/            # Browser & Server Supabase clients + config detection
│   ├── demo/                # Local Demo Mode seed data & in-memory store
│   ├── date.ts              # UTC storage -> company timezone (Asia/Kolkata) formatting
│   └── utils.ts             # Class merging & formatting helpers
├── types/                   # Domain & database TypeScript interfaces
└── proxy.ts                 # Next.js 16 request proxy for session refresh & route protection
```

## Key Architectural Decisions

- **Next.js 16 `proxy.ts`**: Replaces deprecated `middleware.ts` for route protection and Supabase session cookie refresh.
- **Defense-in-Depth Authorization**: Permissions are checked in UI navigation, Server Components (`requirePermission`), API routes, and PostgreSQL Row Level Security (`has_permission()`).
- **Future-Ready Schema**: Phase 1 tables establish `organization_id` isolation and `membership_id` identity so Phases 2–6 can attach foreign keys cleanly without rewriting Phase 1.
