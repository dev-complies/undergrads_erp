-- UnderGrads OS — Internal Team Messenger
-- Adds 1-to-1 colleague direct messaging with RLS and realtime support.

CREATE TABLE IF NOT EXISTS public.direct_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  sender_employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  recipient_employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(trim(body)) > 0),
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_direct_messages_pair
  ON public.direct_messages (organization_id, sender_employee_id, recipient_employee_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_direct_messages_recipient_unread
  ON public.direct_messages (recipient_employee_id, read_at)
  WHERE read_at IS NULL;

ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can view own direct messages" ON public.direct_messages;
CREATE POLICY "Members can view own direct messages"
  ON public.direct_messages FOR SELECT
  USING (
    public.is_org_member(organization_id)
    AND EXISTS (
      SELECT 1
      FROM public.employees e
      JOIN public.organization_memberships m ON m.id = e.membership_id
      WHERE m.user_id = auth.uid()
        AND m.status = 'active'
        AND (
          e.id = direct_messages.sender_employee_id
          OR e.id = direct_messages.recipient_employee_id
        )
    )
  );

DROP POLICY IF EXISTS "Members can send direct messages" ON public.direct_messages;
CREATE POLICY "Members can send direct messages"
  ON public.direct_messages FOR INSERT
  WITH CHECK (
    public.is_org_member(organization_id)
    AND EXISTS (
      SELECT 1
      FROM public.employees e
      JOIN public.organization_memberships m ON m.id = e.membership_id
      WHERE m.user_id = auth.uid()
        AND m.status = 'active'
        AND e.id = direct_messages.sender_employee_id
    )
  );

DROP POLICY IF EXISTS "Recipients can mark messages read" ON public.direct_messages;
CREATE POLICY "Recipients can mark messages read"
  ON public.direct_messages FOR UPDATE
  USING (
    public.is_org_member(organization_id)
    AND EXISTS (
      SELECT 1
      FROM public.employees e
      JOIN public.organization_memberships m ON m.id = e.membership_id
      WHERE m.user_id = auth.uid()
        AND m.status = 'active'
        AND e.id = direct_messages.recipient_employee_id
    )
  );

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;
EXCEPTION
  WHEN OTHERS THEN NULL;
END $$;
