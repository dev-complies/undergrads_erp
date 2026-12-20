-- UnderGrads OS — Leave Application & Approval System

CREATE TABLE IF NOT EXISTS public.leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL CHECK (
    leave_type IN ('Annual Leave', 'Casual Leave', 'Sick Leave', 'Maternity Leave', 'Unpaid Leave')
  ),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  days_count INTEGER NOT NULL DEFAULT 1 CHECK (days_count >= 1),
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 3),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'Approved', 'Rejected', 'Cancelled')
  ),
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leave_requests_org_status
  ON public.leave_requests (organization_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_leave_requests_emp
  ON public.leave_requests (employee_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_leave_requests_updated_at ON public.leave_requests;
CREATE TRIGGER trg_leave_requests_updated_at
  BEFORE UPDATE ON public.leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can view leave requests" ON public.leave_requests;
CREATE POLICY "Members can view leave requests"
  ON public.leave_requests FOR SELECT
  USING (
    public.has_permission(organization_id, 'dashboard.admin')
    OR EXISTS (
      SELECT 1
      FROM public.employees e
      JOIN public.organization_memberships m ON m.id = e.membership_id
      WHERE e.id = leave_requests.employee_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  );

DROP POLICY IF EXISTS "Associates can submit own leave requests" ON public.leave_requests;
CREATE POLICY "Associates can submit own leave requests"
  ON public.leave_requests FOR INSERT
  WITH CHECK (
    public.is_org_member(organization_id)
    AND EXISTS (
      SELECT 1
      FROM public.employees e
      JOIN public.organization_memberships m ON m.id = e.membership_id
      WHERE e.id = leave_requests.employee_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  );

DROP POLICY IF EXISTS "Admins or owners can update leave requests" ON public.leave_requests;
CREATE POLICY "Admins or owners can update leave requests"
  ON public.leave_requests FOR UPDATE
  USING (
    public.has_permission(organization_id, 'dashboard.admin')
    OR EXISTS (
      SELECT 1
      FROM public.employees e
      JOIN public.organization_memberships m ON m.id = e.membership_id
      WHERE e.id = leave_requests.employee_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  );
