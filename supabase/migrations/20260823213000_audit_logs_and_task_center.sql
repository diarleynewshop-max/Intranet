/*
  # Auditoria e central de tarefas

  Cria a base para rastrear acoes administrativas e reunir pendencias do
  colaborador em um painel unico. A central de tarefas fica em realtime.
*/

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  actor_user_id uuid,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  summary text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_employee_id, created_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.audit_logs FROM anon;
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;

DROP POLICY IF EXISTS "audit_logs_select_managers" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_logs_insert_authenticated" ON public.audit_logs;

CREATE POLICY "audit_logs_select_managers" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.app_has_min_role('gerente'));

CREATE POLICY "audit_logs_insert_authenticated" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_employee_id = public.app_current_employee_id()
    OR public.app_is_admin()
  );

CREATE TABLE IF NOT EXISTS public.task_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'general' CHECK (
    type IN (
      'general',
      'payment_approval',
      'payment_execution',
      'event_rsvp',
      'form_signature',
      'training',
      'account_approval',
      'it_ticket'
    )
  ),
  title text NOT NULL,
  subtitle text,
  target_view text NOT NULL DEFAULT 'dashboard',
  target_id text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'dismissed')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  due_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_task_items_employee_status ON public.task_items(employee_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_task_items_due_at ON public.task_items(due_at) WHERE due_at IS NOT NULL;

ALTER TABLE public.task_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_items REPLICA IDENTITY FULL;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.task_items;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.set_task_items_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_task_items_updated_at ON public.task_items;
CREATE TRIGGER trg_task_items_updated_at
  BEFORE UPDATE ON public.task_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_task_items_updated_at();

REVOKE ALL ON public.task_items FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_items TO authenticated;

DROP POLICY IF EXISTS "task_items_select_own_or_managers" ON public.task_items;
DROP POLICY IF EXISTS "task_items_insert_authenticated" ON public.task_items;
DROP POLICY IF EXISTS "task_items_update_own_or_managers" ON public.task_items;
DROP POLICY IF EXISTS "task_items_delete_admin" ON public.task_items;

CREATE POLICY "task_items_select_own_or_managers" ON public.task_items
  FOR SELECT TO authenticated
  USING (employee_id = public.app_current_employee_id() OR public.app_has_min_role('gerente'));

CREATE POLICY "task_items_insert_authenticated" ON public.task_items
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "task_items_update_own_or_managers" ON public.task_items
  FOR UPDATE TO authenticated
  USING (employee_id = public.app_current_employee_id() OR public.app_has_min_role('gerente'))
  WITH CHECK (employee_id = public.app_current_employee_id() OR public.app_has_min_role('gerente'));

CREATE POLICY "task_items_delete_admin" ON public.task_items
  FOR DELETE TO authenticated
  USING (public.app_is_admin());
