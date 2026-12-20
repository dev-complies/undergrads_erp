-- UnderGrads OS — Self-Signup Approval & Lockscreen Push Subscriptions

-- 1. Allow 'pending' and 'rejected' on organization_memberships.status
ALTER TABLE public.organization_memberships
  DROP CONSTRAINT IF EXISTS organization_memberships_status_check;

ALTER TABLE public.organization_memberships
  ADD CONSTRAINT organization_memberships_status_check
  CHECK (status IN ('active', 'pending', 'inactive', 'suspended', 'rejected'));

-- 2. Allow 'pending_approval' on employees.employment_status
ALTER TABLE public.employees
  DROP CONSTRAINT IF EXISTS employees_employment_status_check;

ALTER TABLE public.employees
  ADD CONSTRAINT employees_employment_status_check
  CHECK (employment_status IN ('active', 'pending_approval', 'on_leave', 'inactive', 'terminated'));

-- 3. Web Push Subscriptions for Phone Lockscreen & Desktop Alerts
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  membership_id UUID NOT NULL REFERENCES public.organization_memberships(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, endpoint)
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_membership
  ON public.push_subscriptions (membership_id);

DROP TRIGGER IF EXISTS trg_push_subscriptions_updated_at ON public.push_subscriptions;
CREATE TRIGGER trg_push_subscriptions_updated_at
  BEFORE UPDATE ON public.push_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can manage own push subscriptions"
  ON public.push_subscriptions FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Enable realtime on notifications too for instant lockscreen alerts
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION
  WHEN OTHERS THEN NULL;
END $$;
