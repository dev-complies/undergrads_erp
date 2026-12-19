-- UnderGrads OS — Phase 1 Row Level Security & Authorization Functions
-- Enforces organization-level data isolation and permission-based access at the DB layer.

-- Helper: Get active membership IDs for current auth user in an organization
CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_memberships m
    WHERE m.organization_id = target_org_id
      AND m.user_id = auth.uid()
      AND m.status = 'active'
  );
$$;

-- Helper: Check if current auth user has a specific permission in an organization
CREATE OR REPLACE FUNCTION public.has_permission(target_org_id UUID, required_permission TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_memberships m
    JOIN public.membership_roles mr ON mr.membership_id = m.id
    JOIN public.role_permissions rp ON rp.role_id = mr.role_id
    JOIN public.permissions p ON p.id = rp.permission_id
    WHERE m.organization_id = target_org_id
      AND m.user_id = auth.uid()
      AND m.status = 'active'
      AND p.code = required_permission
  );
$$;

-- Helper: Prevent users from elevating their own roles
CREATE OR REPLACE FUNCTION public.prevent_self_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_user_id UUID;
BEGIN
  SELECT user_id INTO target_user_id
  FROM public.organization_memberships
  WHERE id = NEW.membership_id;

  IF target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Users cannot modify or elevate their own role assignments.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_self_role_escalation ON public.membership_roles;
CREATE TRIGGER trg_prevent_self_role_escalation
  BEFORE INSERT OR UPDATE ON public.membership_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_self_role_escalation();

-- Enable RLS on all Phase 1 tables
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Organizations
CREATE POLICY "Members can view their organization"
  ON public.organizations FOR SELECT
  USING (public.is_org_member(id));

CREATE POLICY "Admins with settings.manage can update organization"
  ON public.organizations FOR UPDATE
  USING (public.has_permission(id, 'settings.manage'))
  WITH CHECK (public.has_permission(id, 'settings.manage'));

-- Organization Settings
CREATE POLICY "Members can view organization settings"
  ON public.organization_settings FOR SELECT
  USING (public.is_org_member(organization_id));

CREATE POLICY "Admins with settings.manage can update organization settings"
  ON public.organization_settings FOR UPDATE
  USING (public.has_permission(organization_id, 'settings.manage'))
  WITH CHECK (public.has_permission(organization_id, 'settings.manage'));

-- Profiles
CREATE POLICY "Users can view profiles in their organization"
  ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.organization_memberships m1
      JOIN public.organization_memberships m2 ON m1.organization_id = m2.organization_id
      WHERE m1.user_id = auth.uid()
        AND m2.user_id = profiles.id
        AND m1.status = 'active'
    )
  );

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Organization Memberships
CREATE POLICY "Members can view memberships in their organization"
  ON public.organization_memberships FOR SELECT
  USING (public.is_org_member(organization_id));

CREATE POLICY "Authorized admins can manage memberships"
  ON public.organization_memberships FOR ALL
  USING (public.has_permission(organization_id, 'employees.update'))
  WITH CHECK (public.has_permission(organization_id, 'employees.update'));

-- Departments
CREATE POLICY "Members can view departments"
  ON public.departments FOR SELECT
  USING (public.is_org_member(organization_id));

CREATE POLICY "Authorized admins can manage departments"
  ON public.departments FOR ALL
  USING (public.has_permission(organization_id, 'departments.manage'))
  WITH CHECK (public.has_permission(organization_id, 'departments.manage'));

-- Roles & Permissions
CREATE POLICY "Members can view roles in their organization"
  ON public.roles FOR SELECT
  USING (public.is_org_member(organization_id));

CREATE POLICY "Authorized admins can manage roles"
  ON public.roles FOR ALL
  USING (public.has_permission(organization_id, 'roles.manage'))
  WITH CHECK (public.has_permission(organization_id, 'roles.manage'));

CREATE POLICY "Authenticated users can view permission catalog"
  ON public.permissions FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Members can view role permissions in their organization"
  ON public.role_permissions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.roles r
      WHERE r.id = role_permissions.role_id
        AND public.is_org_member(r.organization_id)
    )
  );

CREATE POLICY "Authorized admins can manage role permissions"
  ON public.role_permissions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.roles r
      WHERE r.id = role_permissions.role_id
        AND public.has_permission(r.organization_id, 'roles.manage')
    )
  );

CREATE POLICY "Members can view membership roles in their organization"
  ON public.membership_roles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.organization_memberships m
      WHERE m.id = membership_roles.membership_id
        AND public.is_org_member(m.organization_id)
    )
  );

CREATE POLICY "Authorized admins can assign roles"
  ON public.membership_roles FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.organization_memberships m
      WHERE m.id = membership_roles.membership_id
        AND public.has_permission(m.organization_id, 'roles.manage')
    )
  );

-- Employees
CREATE POLICY "Members can view employees in their organization"
  ON public.employees FOR SELECT
  USING (public.is_org_member(organization_id));

CREATE POLICY "Authorized admins can create employees"
  ON public.employees FOR INSERT
  WITH CHECK (public.has_permission(organization_id, 'employees.create'));

CREATE POLICY "Authorized admins can update employees"
  ON public.employees FOR UPDATE
  USING (public.has_permission(organization_id, 'employees.update'))
  WITH CHECK (public.has_permission(organization_id, 'employees.update'));

CREATE POLICY "Employees can update their own permitted bio and phone"
  ON public.employees FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.organization_memberships m
      WHERE m.id = employees.membership_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  );

-- Invitations
CREATE POLICY "Authorized admins can view invitations"
  ON public.employee_invitations FOR SELECT
  USING (public.has_permission(organization_id, 'employees.invite'));

CREATE POLICY "Authorized admins can manage invitations"
  ON public.employee_invitations FOR ALL
  USING (public.has_permission(organization_id, 'employees.invite'))
  WITH CHECK (public.has_permission(organization_id, 'employees.invite'));

-- Announcements
CREATE POLICY "Members can view announcements"
  ON public.announcements FOR SELECT
  USING (public.is_org_member(organization_id));

CREATE POLICY "Authorized admins can manage announcements"
  ON public.announcements FOR ALL
  USING (public.has_permission(organization_id, 'announcements.manage'))
  WITH CHECK (public.has_permission(organization_id, 'announcements.manage'));

-- Notifications
CREATE POLICY "Members can view their own notifications"
  ON public.notifications FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.organization_memberships m
      WHERE m.id = notifications.recipient_membership_id
        AND m.user_id = auth.uid()
    )
  );

CREATE POLICY "Members can mark their own notifications as read"
  ON public.notifications FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.organization_memberships m
      WHERE m.id = notifications.recipient_membership_id
        AND m.user_id = auth.uid()
    )
  );

-- Audit Logs (Append-only for authorized actors; no delete/update policies)
CREATE POLICY "Authorized admins can view audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.has_permission(organization_id, 'audit_logs.read'));

CREATE POLICY "Members can insert audit logs for their organization"
  ON public.audit_logs FOR INSERT
  WITH CHECK (public.is_org_member(organization_id));
