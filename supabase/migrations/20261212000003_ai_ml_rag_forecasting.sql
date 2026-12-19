-- UnderGrads OS — AI/ML Extension Schema
-- 1. pgvector knowledge embeddings for RAG AI Assistant
-- 2. Historical workload snapshots for Time-Series Regression Forecasting

CREATE EXTENSION IF NOT EXISTS "vector";

CREATE TABLE IF NOT EXISTS public.erp_knowledge_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  required_permission TEXT, -- RBAC scope enforced during vector retrieval
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  embedding vector(768),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_knowledge_org_entity
  ON public.erp_knowledge_embeddings(organization_id, entity_type);

CREATE TABLE IF NOT EXISTS public.workload_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  snapshot_date DATE NOT NULL,
  logged_hours NUMERIC(5,2) NOT NULL CHECK (logged_hours >= 0),
  capacity_hours NUMERIC(5,2) NOT NULL DEFAULT 8.0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (employee_id, snapshot_date)
);

ALTER TABLE public.erp_knowledge_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workload_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view authorized knowledge embeddings"
  ON public.erp_knowledge_embeddings FOR SELECT
  USING (
    public.is_org_member(organization_id)
    AND (
      required_permission IS NULL
      OR public.has_permission(organization_id, required_permission)
    )
  );

CREATE POLICY "Authorized members can view workload snapshots"
  ON public.workload_snapshots FOR SELECT
  USING (public.has_permission(organization_id, 'employees.read'));
