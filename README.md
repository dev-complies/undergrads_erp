# UnderGrads OS — Internal Agency ERP

**UnderGrads OS** is the internal operating system for **UnderGrads Media** (`https://undergradsmedia.com`), built as a modular monolith with Next.js App Router, TypeScript (strict mode), Tailwind CSS, Radix UI primitives, and PostgreSQL / Supabase.

## Phase 1 Implemented Features

- **Authentication & Access Security**: Split-screen login, invite-based onboarding (`/invite/[token]`), forgot/reset password, logout, Next.js `proxy.ts` route protection, and deactivated account blocking. Public self-registration is disabled.
- **Role-Based Access Control (RBAC)**: Five initial roles (`Super Admin`, `Admin / HR`, `Manager / Team Lead`, `Employee`, `Intern`), permission matrix UI, server-side authorization checks, PostgreSQL Row Level Security (RLS) policies, and anti-self-elevation guards.
- **Admin & Employee Dashboards**: Role-aware `/` overview with asymmetric editorial grid (active employees, departments, pending invitations, department distribution, recent joins, announcements, and activity log) and a focused personal workspace for non-admin team members.
- **Employee Management**: Table & Card views, search, multi-filter (department, designation, status, role), sorting, pagination, add/edit/deactivate/reactivate employee, and invitation management.
- **Individual Employee Profiles**: Dedicated `/employees/[id]` and `/profile` pages with field-level authorization separating personal bio/phone/skills from administrative employment fields.
- **Department Management**: Editable departments with codes, descriptions, lead assignment, and archive/restore.
- **Company Settings**: Organization profile, `Asia/Kolkata` default timezone with UTC storage, date/time formats, theme defaults, and notification preferences.
- **Notifications, Announcements & Audit Logs**: Inbox, company announcements, and immutable audit log viewer.
- **Command Palette (`Cmd/Ctrl + K`) & Theme Switcher**: Keyboard-first navigation and light/dark/system modes.

## Running Locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Local Demo Mode vs. Connected Supabase Mode

When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are not configured, UnderGrads OS runs in **Local Demo Mode** using fictional demo seed data (`src/lib/demo/seed-data.ts`).

Demo credentials (password: `UnderGrads@2026`):
- Super Admin: `aarav@undergradsmedia.com`
- Admin / HR: `priya@undergradsmedia.com`
- Manager: `rohan@undergradsmedia.com`
- Employee: `siddharth@undergradsmedia.com`
- Intern: `devika@undergradsmedia.com`

To connect Supabase:
1. Create a Supabase project and run migrations in `supabase/migrations/` (`20261212000001_phase1_foundation.sql` and `20261212000002_phase1_rls_and_functions.sql`), followed by `supabase/seed.sql`.
2. Populate `.env.local` with your project URL, anon key, and server-only `SUPABASE_SERVICE_ROLE_KEY`, and set `NEXT_PUBLIC_DEMO_MODE="false"`.

## Scripts

- `npm run dev` — Start development server
- `npm run build` — Production build
- `npm run lint` — ESLint check
- `npm run typecheck` — TypeScript strict check (`tsc --noEmit`)
- `npm test` — Run Vitest unit & RBAC tests

## Documentation

- [Product Vision](docs/PRODUCT_VISION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Permissions](docs/PERMISSIONS.md)
- [Roadmap](docs/ROADMAP.md)
- [Development Progress](docs/DEVELOPMENT_PROGRESS.md)
