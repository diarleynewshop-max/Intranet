/*
  # Auditoria automatica dos modulos principais

  Complementa a auditoria manual gravando insert/update/delete em tabelas
  operacionais importantes. Nao inclui employees/account_requests/role_access
  porque esses fluxos ja gravam auditoria detalhada pelo app.
*/

CREATE OR REPLACE FUNCTION public.audit_tracked_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor_id uuid;
  row_data jsonb;
  entity_id text;
  title_text text;
BEGIN
  actor_id := public.app_current_employee_id();
  row_data := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  entity_id := COALESCE(row_data->>'id', row_data->>'ticket_number', row_data->>'title');
  title_text := COALESCE(row_data->>'title', row_data->>'name', row_data->>'file_name', row_data->>'service_name', entity_id, TG_TABLE_NAME);

  INSERT INTO public.audit_logs (
    actor_employee_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    summary,
    metadata
  )
  VALUES (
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
      'new_status', CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW)->>'status' ELSE NULL END
    )
  );

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

DO $$
DECLARE
  target_table text;
  tracked_tables text[] := ARRAY[
    'payment_requests',
    'announcements',
    'campaign_banners',
    'events',
    'forms',
    'companies',
    'it_tickets',
    'it_assets',
    'benefit_requests',
    'benefit_reimbursements',
    'company_benefits',
    'dp_vacation_requests',
    'medical_certificates',
    'time_adjustments',
    'dp_payslips',
    'dp_epi_assignments',
    'job_postings',
    'job_applications',
    'offboarding_requests',
    'rh_pdi_goals',
    'rh_training_enrollments',
    'rh_trainings',
    'executive_minutes',
    'risk_matrix_items',
    'non_conformities',
    'audit_checklists'
  ];
BEGIN
  FOREACH target_table IN ARRAY tracked_tables LOOP
    IF to_regclass('public.' || target_table) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_%I ON public.%I', target_table, target_table);
      EXECUTE format(
        'CREATE TRIGGER trg_audit_%I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_tracked_changes()',
        target_table,
        target_table
      );
    END IF;
  END LOOP;
END $$;
