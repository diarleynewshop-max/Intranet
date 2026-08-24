/*
  Auditoria administrativa: log imutavel, sem rotina de limpeza, e espelho das
  acoes financeiras detalhadas na trilha geral. A tela administrativa filtra
  os ultimos 30 dias por padrao, mas os registros permanecem preservados.
*/

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Logs de auditoria sao imutaveis e nao podem ser alterados ou excluidos';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

CREATE OR REPLACE FUNCTION public.mirror_payment_request_log_to_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.audit_logs (
    actor_employee_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    summary,
    metadata,
    created_at
  ) VALUES (
    NEW.employee_id,
    NULL,
    'financeiro.' || NEW.action,
    'financeiro',
    NEW.payment_request_id::text,
    COALESCE(NEW.description, NEW.title, 'Atualizou um orçamento'),
    jsonb_build_object(
      'payment_request_id', NEW.payment_request_id,
      'payment_request_log_id', NEW.id,
      'title', NEW.title,
      'details', COALESCE(NEW.details, '{}'::jsonb)
    ),
    NEW.created_at
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payment_request_log_to_audit ON public.payment_request_logs;
CREATE TRIGGER trg_payment_request_log_to_audit
  AFTER INSERT ON public.payment_request_logs
  FOR EACH ROW EXECUTE FUNCTION public.mirror_payment_request_log_to_audit();

-- Inclui as acoes financeiras ja registradas no periodo que a tela usa por padrao.
INSERT INTO public.audit_logs (
  actor_employee_id,
  actor_user_id,
  action,
  entity_type,
  entity_id,
  summary,
  metadata,
  created_at
)
SELECT
  log.employee_id,
  NULL,
  'financeiro.' || log.action,
  'financeiro',
  log.payment_request_id::text,
  COALESCE(log.description, log.title, 'Atualizou um orçamento'),
  jsonb_build_object(
    'payment_request_id', log.payment_request_id,
    'payment_request_log_id', log.id,
    'title', log.title,
    'details', COALESCE(log.details, '{}'::jsonb)
  ),
  log.created_at
FROM public.payment_request_logs log
WHERE log.created_at >= now() - interval '30 days'
  AND NOT EXISTS (
    SELECT 1
    FROM public.audit_logs audit
    WHERE audit.metadata ->> 'payment_request_log_id' = log.id::text
  );

CREATE INDEX IF NOT EXISTS idx_audit_logs_section_created_at
  ON public.audit_logs (entity_type, created_at DESC);
