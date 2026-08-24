/*
  Auditoria avancada:
  - diferencas seguras antes/depois para alteracoes rastreadas;
  - login recusado sem senha ou e-mail em texto;
  - notificacao imediata aos administradores para eventos criticos.
*/

CREATE OR REPLACE FUNCTION public.audit_safe_changed_fields(old_row jsonb, new_row jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(jsonb_object_agg(next.key, jsonb_build_object('before', old_row -> next.key, 'after', next.value)), '{}'::jsonb)
  FROM jsonb_each(new_row) AS next(key, value)
  WHERE old_row -> next.key IS DISTINCT FROM next.value
    AND next.key <> ALL (ARRAY[
      'cpf', 'password', 'password_hash', 'access_token', 'refresh_token',
      'approval_signature', 'payment_proof_auth', 'pix_key', 'barcode',
      'bank_info', 'content', 'description', 'notes', 'medical_data',
      'file_url', 'invoice_url', 'receipt_url'
    ]);
$$;

CREATE OR REPLACE FUNCTION public.audit_tracked_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  actor_id uuid;
  row_data jsonb;
  entity_id text;
  title_text text;
  changed_fields jsonb := '{}'::jsonb;
BEGIN
  actor_id := public.app_current_employee_id();
  row_data := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  entity_id := COALESCE(row_data->>'id', row_data->>'ticket_number', row_data->>'title');
  title_text := COALESCE(row_data->>'title', row_data->>'name', row_data->>'file_name', row_data->>'service_name', entity_id, TG_TABLE_NAME);

  IF TG_OP = 'UPDATE' THEN
    changed_fields := public.audit_safe_changed_fields(to_jsonb(OLD), to_jsonb(NEW));
  END IF;

  INSERT INTO public.audit_logs (
    actor_employee_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    summary,
    metadata
  ) VALUES (
    actor_id,
    auth.uid(),
    lower(TG_TABLE_NAME || '.' || TG_OP),
    TG_TABLE_NAME,
    entity_id,
    TG_OP || ' em ' || TG_TABLE_NAME || ': ' || title_text,
    jsonb_build_object(
      'source', 'db_trigger',
      'operation', TG_OP,
      'table', TG_TABLE_NAME,
      'old_status', CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD)->>'status' ELSE NULL END,
      'new_status', CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW)->>'status' ELSE NULL END,
      'changed_fields', changed_fields
    )
  );

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

CREATE OR REPLACE FUNCTION public.audit_login_failure(attempted_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  clean_email text := lower(trim(COALESCE(attempted_email, '')));
  email_hash text;
BEGIN
  IF position('@' in clean_email) < 2 OR position('.' in split_part(clean_email, '@', 2)) < 2 THEN
    RETURN;
  END IF;

  -- So registra contas existentes; evita transformar a auditoria em cadastro de e-mails externos.
  IF NOT EXISTS (SELECT 1 FROM public.employees WHERE lower(email) = clean_email) THEN
    RETURN;
  END IF;

  email_hash := encode(digest(clean_email, 'sha256'), 'hex');
  IF EXISTS (
    SELECT 1 FROM public.audit_logs
    WHERE action = 'auth.login_failed'
      AND metadata ->> 'email_hash' = email_hash
      AND created_at >= now() - interval '5 minutes'
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.audit_logs (action, entity_type, summary, metadata)
  VALUES (
    'auth.login_failed',
    'seguranca',
    'Tentativa de login recusada para uma conta cadastrada',
    jsonb_build_object('email_hash', email_hash, 'source', 'login_form')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.audit_login_failure(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.audit_login_failure(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_admins_of_critical_audit_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  is_critical boolean := false;
  alert_title text;
BEGIN
  is_critical := NEW.action IN (
    'financeiro.pagamento',
    'financeiro.aprovacao',
    'financeiro.cancelamento',
    'financeiro.limite_excedido',
    'role_access.updated',
    'auth.access_denied',
    'auth.login_failed'
  )
  OR NEW.action LIKE '%.delete'
  OR (
    NEW.entity_type = 'payment_requests'
    AND (NEW.metadata -> 'changed_fields') ? 'total_amount'
  );

  IF NOT is_critical THEN
    RETURN NEW;
  END IF;

  alert_title := CASE
    WHEN NEW.action = 'financeiro.pagamento' THEN 'Pagamento registrado'
    WHEN NEW.action = 'financeiro.aprovacao' THEN 'Orcamento aprovado'
    WHEN NEW.action = 'financeiro.cancelamento' THEN 'Orcamento cancelado'
    WHEN NEW.action = 'role_access.updated' THEN 'Permissao alterada'
    WHEN NEW.action IN ('auth.access_denied', 'auth.login_failed') THEN 'Alerta de seguranca'
    WHEN NEW.action LIKE '%.delete' THEN 'Registro excluido'
    ELSE 'Valor de pagamento alterado'
  END;

  INSERT INTO public.notifications (employee_id, type, title, subtitle, target_view, read, metadata)
  SELECT
    employee.id,
    'general',
    alert_title,
    NEW.summary,
    'employees',
    false,
    jsonb_build_object(
      'audit_log_id', NEW.id,
      'audit_action', NEW.action,
      'entity_type', NEW.entity_type,
      'entity_id', NEW.entity_id,
      'critical', true
    )
  FROM public.employees employee
  WHERE employee.role = 'admin'
    AND COALESCE(employee.account_status, 'aprovado') = 'aprovado';

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_critical_alerts ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_critical_alerts
  AFTER INSERT ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.notify_admins_of_critical_audit_event();

CREATE INDEX IF NOT EXISTS idx_audit_logs_critical_changes
  ON public.audit_logs (created_at DESC)
  WHERE action IN ('financeiro.pagamento', 'financeiro.aprovacao', 'financeiro.cancelamento', 'role_access.updated', 'auth.access_denied', 'auth.login_failed');
