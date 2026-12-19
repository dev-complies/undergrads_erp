-- UnderGrads OS — Local Development Demo Seed Data
-- NOTE: Fictional demo data for local development only.

INSERT INTO public.permissions (code, module, name, description) VALUES
  ('dashboard.admin', 'dashboard', 'View Admin Dashboard', 'Access organization-wide admin metrics and activity'),
  ('employees.read', 'employees', 'View Employee Directory', 'View employee profiles and directory'),
  ('employees.create', 'employees', 'Create Employees', 'Add new employees directly'),
  ('employees.update', 'employees', 'Edit Employees', 'Modify employee employment details'),
  ('employees.deactivate', 'employees', 'Deactivate Employees', 'Deactivate or reactivate employee accounts'),
  ('employees.invite', 'employees', 'Invite Employees', 'Send and revoke employee invitations'),
  ('departments.manage', 'departments', 'Manage Departments', 'Create, edit, and archive departments'),
  ('roles.manage', 'roles', 'Manage Roles & Permissions', 'Configure roles, permissions, and user role assignments'),
  ('settings.manage', 'settings', 'Manage Company Settings', 'Update organization profile, timezone, and preferences'),
  ('announcements.manage', 'announcements', 'Manage Announcements', 'Publish and pin company-wide announcements'),
  ('audit_logs.read', 'audit_logs', 'View Audit Logs', 'Inspect administrative and security activity logs')
ON CONFLICT (code) DO NOTHING;

-- Demo Organization: UnderGrads Media
INSERT INTO public.organizations (id, name, slug, email, website_url, office_city, office_country)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'UnderGrads Media',
  'undergrads-media',
  'hello@undergradsmedia.com',
  'https://undergradsmedia.com',
  'New Delhi',
  'India'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.organization_settings (organization_id, timezone, date_format, time_format, default_theme)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'Asia/Kolkata',
  'dd MMM yyyy',
  '12h',
  'system'
) ON CONFLICT (organization_id) DO NOTHING;

-- Default System Roles (Super Admin & Associate)
INSERT INTO public.roles (id, organization_id, slug, name, description, is_system, priority) VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111111', 'super_admin', 'Super Admin', 'Complete system access, user management, and company settings.', true, 10),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111111', 'associate', 'Associate', 'Access personal dashboard, directory, and permitted profile fields.', true, 40)
ON CONFLICT (organization_id, slug) DO NOTHING;

-- Map all permissions to Super Admin, and employees.read to Associate
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '22222222-2222-4222-8222-222222222201', id FROM public.permissions
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT '22222222-2222-4222-8222-222222222202', id FROM public.permissions WHERE code = 'employees.read'
ON CONFLICT DO NOTHING;

-- Default Departments
INSERT INTO public.departments (organization_id, name, code, description) VALUES
  ('11111111-1111-4111-8111-111111111111', 'Management', 'MGT', 'Executive leadership and agency strategy'),
  ('11111111-1111-4111-8111-111111111111', 'Graphic Design', 'DSN', 'Brand identity, UI/UX, and visual communication'),
  ('11111111-1111-4111-8111-111111111111', 'Social Media & Marketing', 'SMM', 'Always-on brand growth, content calendars, and campaigns'),
  ('11111111-1111-4111-8111-111111111111', 'Video Production', 'VID', 'Commercial shoots, documentaries, reels, and post-production'),
  ('11111111-1111-4111-8111-111111111111', 'Web Development', 'WEB', 'Web platforms, mobile apps, and custom digital products'),
  ('11111111-1111-4111-8111-111111111111', 'Sales & Business Development', 'SLS', 'Client partnerships, proposals, and agency growth'),
  ('11111111-1111-4111-8111-111111111111', 'Human Resources', 'HR', 'Talent acquisition, onboarding, and people operations'),
  ('11111111-1111-4111-8111-111111111111', 'Operations', 'OPS', 'Internal workflows, delivery coordination, and administration')
ON CONFLICT (organization_id, name) DO NOTHING;
