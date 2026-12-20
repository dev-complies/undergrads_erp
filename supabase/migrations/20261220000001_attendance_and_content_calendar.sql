-- UnderGrads OS — Attendance & Social Media Content Calendar
-- Adds employee attendance tracking (punch in/out + hours) and client social media content calendars.

-- 1. Attendance Records
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  check_in_at TIMESTAMPTZ,
  check_out_at TIMESTAMPTZ,
  total_hours NUMERIC(5,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'checked_in'
    CHECK (status IN ('present', 'half_day', 'absent', 'holiday', 'checked_in')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_org_date
  ON public.attendance_records (organization_id, attendance_date DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_emp_date
  ON public.attendance_records (employee_id, attendance_date DESC);

DROP TRIGGER IF EXISTS trg_attendance_records_updated_at ON public.attendance_records;
CREATE TRIGGER trg_attendance_records_updated_at
  BEFORE UPDATE ON public.attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can view org attendance" ON public.attendance_records;
CREATE POLICY "Members can view org attendance"
  ON public.attendance_records FOR SELECT
  USING (
    public.has_permission(organization_id, 'dashboard.admin')
    OR EXISTS (
      SELECT 1
      FROM public.employees e
      JOIN public.organization_memberships m ON m.id = e.membership_id
      WHERE e.id = attendance_records.employee_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  );

DROP POLICY IF EXISTS "Members can insert own attendance" ON public.attendance_records;
CREATE POLICY "Members can insert own attendance"
  ON public.attendance_records FOR INSERT
  WITH CHECK (
    public.is_org_member(organization_id)
    AND (
      public.has_permission(organization_id, 'dashboard.admin')
      OR EXISTS (
        SELECT 1
        FROM public.employees e
        JOIN public.organization_memberships m ON m.id = e.membership_id
        WHERE e.id = attendance_records.employee_id
          AND m.user_id = auth.uid()
          AND m.status = 'active'
      )
    )
  );

DROP POLICY IF EXISTS "Members can update own attendance" ON public.attendance_records;
CREATE POLICY "Members can update own attendance"
  ON public.attendance_records FOR UPDATE
  USING (
    public.is_org_member(organization_id)
    AND (
      public.has_permission(organization_id, 'dashboard.admin')
      OR EXISTS (
        SELECT 1
        FROM public.employees e
        JOIN public.organization_memberships m ON m.id = e.membership_id
        WHERE e.id = attendance_records.employee_id
          AND m.user_id = auth.uid()
          AND m.status = 'active'
      )
    )
  );

-- 2. Agency Clients (for Social Media Content Calendars)
CREATE TABLE IF NOT EXISTS public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  industry TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_clients_org
  ON public.clients (organization_id, name);

DROP TRIGGER IF EXISTS trg_clients_updated_at ON public.clients;
CREATE TRIGGER trg_clients_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can view org clients" ON public.clients;
CREATE POLICY "Members can view org clients"
  ON public.clients FOR SELECT
  USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS "Admins can manage org clients" ON public.clients;
CREATE POLICY "Admins can manage org clients"
  ON public.clients FOR ALL
  USING (public.has_permission(organization_id, 'dashboard.admin'))
  WITH CHECK (public.has_permission(organization_id, 'dashboard.admin'));

-- 3. Social Media Content Calendar Items
CREATE TABLE IF NOT EXISTS public.content_calendar_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  post_date DATE NOT NULL,
  topic TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'Static post'
    CHECK (content_type IN ('Static post', 'Carousel', 'Reel', 'Animation', 'Story')),
  por_name TEXT NOT NULL DEFAULT 'Unassigned',
  por_employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  description TEXT NOT NULL DEFAULT '',
  publish_date DATE,
  status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (status IN ('Pending', 'In Progress', 'Approved', 'Posted')),
  approved_by TEXT,
  reference_url TEXT,
  posted_by TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_calendar_org_client_date
  ON public.content_calendar_items (organization_id, client_id, post_date ASC, sort_order ASC);

DROP TRIGGER IF EXISTS trg_content_calendar_items_updated_at ON public.content_calendar_items;
CREATE TRIGGER trg_content_calendar_items_updated_at
  BEFORE UPDATE ON public.content_calendar_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.content_calendar_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can view org content calendar" ON public.content_calendar_items;
CREATE POLICY "Members can view org content calendar"
  ON public.content_calendar_items FOR SELECT
  USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS "Members can insert org content calendar" ON public.content_calendar_items;
CREATE POLICY "Members can insert org content calendar"
  ON public.content_calendar_items FOR INSERT
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS "Members can update org content calendar" ON public.content_calendar_items;
CREATE POLICY "Members can update org content calendar"
  ON public.content_calendar_items FOR UPDATE
  USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS "Admins can delete org content calendar" ON public.content_calendar_items;
CREATE POLICY "Admins can delete org content calendar"
  ON public.content_calendar_items FOR DELETE
  USING (public.has_permission(organization_id, 'dashboard.admin'));

-- 4. Seed initial agency clients & sample calendar rows for existing organizations
DO $$
DECLARE
  v_org_id UUID;
  v_moon_id UUID;
  v_tender_id UUID;
  v_ug_id UUID;
BEGIN
  SELECT id INTO v_org_id FROM public.organizations LIMIT 1;
  IF v_org_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.clients (organization_id, name, slug, industry)
  VALUES
    (v_org_id, 'MOON', 'moon', 'Eyewear & Lifestyle'),
    (v_org_id, 'Tender Bites', 'tender-bites', 'Food & Beverage'),
    (v_org_id, 'UnderGrads', 'undergrads', 'Agency Brand')
  ON CONFLICT (organization_id, slug) DO NOTHING;

  SELECT id INTO v_moon_id FROM public.clients WHERE organization_id = v_org_id AND slug = 'moon';
  SELECT id INTO v_tender_id FROM public.clients WHERE organization_id = v_org_id AND slug = 'tender-bites';
  SELECT id INTO v_ug_id FROM public.clients WHERE organization_id = v_org_id AND slug = 'undergrads';

  IF v_moon_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.content_calendar_items WHERE client_id = v_moon_id
  ) THEN
    INSERT INTO public.content_calendar_items (
      organization_id, client_id, post_date, topic, content_type, por_name, description, status, approved_by, posted_by, sort_order
    ) VALUES
      (v_org_id, v_moon_id, '2026-12-01', 'Winter Looks, Better Frames', 'Carousel', 'Siddharth', 'Showcase 4-5 eyewear styles that complement winter outfits with styling combinations.', 'Posted', 'Aarav Mehta', 'Siddharth', 1),
      (v_org_id, v_moon_id, '2026-12-05', 'Frame Collection Transition Reel', 'Reel', 'Siddharth', 'Fast transitions between 6-8 frames using hand movement, close-ups and clean beat cuts.', 'Posted', 'Aarav Mehta', 'Siddharth', 2),
      (v_org_id, v_moon_id, '2026-12-10', '5 Signs You Might Need Glasses', 'Static post', 'Aarav', 'Highlight common signs such as blurry vision, frequent headaches, eye strain, and night glare.', 'Approved', 'Aarav Mehta', NULL, 3),
      (v_org_id, v_moon_id, '2026-12-15', 'Ray-Ban Meta Wayfarer (Gen 2)', 'Carousel', 'Siddharth', 'Premium product carousel showcasing smart AI features, camera, and audio.', 'In Progress', NULL, NULL, 4),
      (v_org_id, v_moon_id, '2026-12-21', 'Contact Lenses vs Eyeglasses', 'Static post', 'Siddharth', 'Compare convenience, maintenance, lifestyle suitability and care requirements.', 'Pending', NULL, NULL, 5),
      (v_org_id, v_moon_id, '2026-12-25', 'Festive Holiday Post', 'Static post', 'Aarav', 'Christmas creative with warm winter eyewear aesthetic.', 'Pending', NULL, NULL, 6);
  END IF;

  IF v_tender_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.content_calendar_items WHERE client_id = v_tender_id
  ) THEN
    INSERT INTO public.content_calendar_items (
      organization_id, client_id, post_date, topic, content_type, por_name, description, status, sort_order
    ) VALUES
      (v_org_id, v_tender_id, '2026-12-18', 'Weekend Crunch Platter', 'Reel', 'Siddharth', 'POV crispy platter ASMR + quick kitchen BTS cut.', 'Approved', 1),
      (v_org_id, v_tender_id, '2026-12-24', 'Christmas Eve Combo Offer', 'Static post', 'Aarav', 'Festive red-and-gold menu highlight with store pickup CTA.', 'Pending', 2);
  END IF;

  IF v_ug_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.content_calendar_items WHERE client_id = v_ug_id
  ) THEN
    INSERT INTO public.content_calendar_items (
      organization_id, client_id, post_date, topic, content_type, por_name, description, status, sort_order
    ) VALUES
      (v_org_id, v_ug_id, '2026-12-20', 'Behind the Scenes: Studio Shoot', 'Carousel', 'Siddharth', '5-frame agency workflow breakdown from brief to final delivery.', 'In Progress', 1);
  END IF;
END $$;
