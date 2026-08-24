/*
  Documentos e formularios: acesso privado, destinatarios, assinaturas e respostas.
  Arquivos novos usam o bucket privado `private-documents`. Registros antigos sao
  preservados no bucket anterior e podem ser migrados pela tela administrativa.
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'private-documents',
  'private-documents',
  false,
  26214400,
  ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/msword',
    'application/vnd.ms-excel'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

ALTER TABLE public.forms
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'document',
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Geral',
  ADD COLUMN IF NOT EXISTS department text,
  ADD COLUMN IF NOT EXISTS company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ativo',
  ADD COLUMN IF NOT EXISTS storage_bucket text NOT NULL DEFAULT 'forms',
  ADD COLUMN IF NOT EXISTS storage_path text,
  ADD COLUMN IF NOT EXISTS file_type text,
  ADD COLUMN IF NOT EXISTS file_size bigint,
  ADD COLUMN IF NOT EXISTS file_hash text,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS requires_signature boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS form_schema jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

ALTER TABLE public.forms
  ALTER COLUMN file_url DROP NOT NULL,
  ALTER COLUMN file_name DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'forms_kind_check' AND conrelid = 'public.forms'::regclass
  ) THEN
    ALTER TABLE public.forms
      ADD CONSTRAINT forms_kind_check CHECK (kind IN ('document', 'formulario'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'forms_status_check' AND conrelid = 'public.forms'::regclass
  ) THEN
    ALTER TABLE public.forms
      ADD CONSTRAINT forms_status_check CHECK (status IN ('ativo', 'arquivado', 'cancelado'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'forms_visibility_check' AND conrelid = 'public.forms'::regclass
  ) THEN
    ALTER TABLE public.forms
      ADD CONSTRAINT forms_visibility_check CHECK (visibility IN ('todos', 'diretoria', 'restrito'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.form_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES public.forms(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  required boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'pendente',
  due_at timestamptz,
  signed_at timestamptz,
  responded_at timestamptz,
  declined_at timestamptz,
  decline_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (form_id, employee_id),
  CHECK (status IN ('pendente', 'assinado', 'respondido', 'recusado', 'vencido'))
);

CREATE TABLE IF NOT EXISTS public.form_signatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES public.forms(id) ON DELETE RESTRICT,
  recipient_id uuid NOT NULL REFERENCES public.form_recipients(id) ON DELETE RESTRICT,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  signed_file_path text NOT NULL,
  document_hash text NOT NULL,
  document_version integer NOT NULL,
  signature_kind text NOT NULL DEFAULT 'desenhada',
  acceptance_text text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  client_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (recipient_id),
  CHECK (signature_kind IN ('salva', 'desenhada'))
);

CREATE TABLE IF NOT EXISTS public.form_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES public.forms(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  values jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (form_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_forms_workflow_listing
  ON public.forms (status, kind, category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_form_recipients_employee_status
  ON public.form_recipients (employee_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_form_signatures_form ON public.form_signatures (form_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_form_responses_form ON public.form_responses (form_id, submitted_at DESC);

CREATE OR REPLACE FUNCTION public.app_can_access_form(p_form_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.forms f
     WHERE f.id = p_form_id
       AND public.app_current_employee_id() IS NOT NULL
       AND (
         public.app_has_min_role('supervisor')
         OR f.created_by = public.app_current_employee_id()
         OR f.visibility = 'todos'
         OR (f.visibility = 'diretoria' AND public.app_has_min_role('gerente'))
         OR EXISTS (
           SELECT 1
             FROM public.form_recipients fr
            WHERE fr.form_id = f.id
              AND fr.employee_id = public.app_current_employee_id()
         )
       )
  );
$$;

CREATE OR REPLACE FUNCTION public.app_can_sign_form(p_form_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.forms f
      JOIN public.form_recipients fr ON fr.form_id = f.id
     WHERE f.id = p_form_id
       AND f.kind = 'document'
       AND f.requires_signature = true
       AND f.status = 'ativo'
       AND fr.employee_id = public.app_current_employee_id()
       AND fr.status = 'pendente'
  );
$$;

CREATE OR REPLACE FUNCTION public.prevent_signed_form_content_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (OLD.file_hash IS DISTINCT FROM NEW.file_hash OR OLD.storage_path IS DISTINCT FROM NEW.storage_path)
     AND EXISTS (SELECT 1 FROM public.form_signatures WHERE form_id = OLD.id) THEN
    RAISE EXCEPTION 'Documento ja assinado nao pode ter o arquivo alterado';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_form_signature()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  current_hash text;
  current_version integer;
  recipient_employee uuid;
  recipient_status text;
BEGIN
  SELECT file_hash, version INTO current_hash, current_version
    FROM public.forms WHERE id = NEW.form_id FOR UPDATE;
  SELECT employee_id, status INTO recipient_employee, recipient_status
    FROM public.form_recipients WHERE id = NEW.recipient_id AND form_id = NEW.form_id FOR UPDATE;

  IF recipient_employee IS NULL OR recipient_employee <> NEW.employee_id OR recipient_status <> 'pendente' THEN
    RAISE EXCEPTION 'Destinatario invalido ou assinatura ja concluida';
  END IF;
  IF current_hash IS NULL OR current_hash <> NEW.document_hash OR current_version <> NEW.document_version THEN
    RAISE EXCEPTION 'A versao do documento nao confere com a versao apresentada para assinatura';
  END IF;
  IF NEW.acceptance_text <> 'Li o documento e concordo em assinar esta versao.' THEN
    RAISE EXCEPTION 'Aceite explicito obrigatorio';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_form_signature()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.form_recipients
     SET status = 'assinado', signed_at = NEW.accepted_at
   WHERE id = NEW.recipient_id;

  UPDATE public.forms
     SET signed_by = NEW.employee_id,
         signed_at = NEW.accepted_at,
         signed_file_url = NEW.signed_file_path
   WHERE id = NEW.form_id;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_form_response()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.form_recipients
     SET status = 'respondido', responded_at = NEW.submitted_at
   WHERE form_id = NEW.form_id
     AND employee_id = NEW.employee_id
     AND status = 'pendente';
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.decline_form_recipient(p_form_id uuid, p_reason text)
RETURNS public.form_recipients
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  updated_row public.form_recipients;
BEGIN
  IF NULLIF(trim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'Informe o motivo da recusa';
  END IF;

  UPDATE public.form_recipients
     SET status = 'recusado',
         declined_at = now(),
         decline_reason = trim(p_reason)
   WHERE form_id = p_form_id
     AND employee_id = public.app_current_employee_id()
     AND status = 'pendente'
   RETURNING * INTO updated_row;

  IF updated_row.id IS NULL THEN
    RAISE EXCEPTION 'Nenhuma pendencia de assinatura disponivel para recusa';
  END IF;
  RETURN updated_row;
END;
$$;

DROP TRIGGER IF EXISTS trg_forms_lock_signed_content ON public.forms;
CREATE TRIGGER trg_forms_lock_signed_content
  BEFORE UPDATE ON public.forms
  FOR EACH ROW EXECUTE FUNCTION public.prevent_signed_form_content_change();

DROP TRIGGER IF EXISTS trg_validate_form_signature ON public.form_signatures;
CREATE TRIGGER trg_validate_form_signature
  BEFORE INSERT ON public.form_signatures
  FOR EACH ROW EXECUTE FUNCTION public.validate_form_signature();

DROP TRIGGER IF EXISTS trg_finalize_form_signature ON public.form_signatures;
CREATE TRIGGER trg_finalize_form_signature
  AFTER INSERT ON public.form_signatures
  FOR EACH ROW EXECUTE FUNCTION public.finalize_form_signature();

DROP TRIGGER IF EXISTS trg_finalize_form_response ON public.form_responses;
CREATE TRIGGER trg_finalize_form_response
  AFTER INSERT ON public.form_responses
  FOR EACH ROW EXECUTE FUNCTION public.finalize_form_response();

ALTER TABLE public.form_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_signatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_responses ENABLE ROW LEVEL SECURITY;

-- A migracao antiga criou politicas abertas. Todas sao removidas para este modulo.
DROP POLICY IF EXISTS "anon_select_forms" ON public.forms;
DROP POLICY IF EXISTS "anon_insert_forms" ON public.forms;
DROP POLICY IF EXISTS "anon_update_forms" ON public.forms;
DROP POLICY IF EXISTS "anon_delete_forms" ON public.forms;
DROP POLICY IF EXISTS "forms_select" ON public.forms;
DROP POLICY IF EXISTS "forms_insert" ON public.forms;
DROP POLICY IF EXISTS "forms_update" ON public.forms;
DROP POLICY IF EXISTS "forms_delete" ON public.forms;
DROP POLICY IF EXISTS "forms_select_all" ON public.forms;
DROP POLICY IF EXISTS "forms_insert_role" ON public.forms;
DROP POLICY IF EXISTS "forms_update_role" ON public.forms;
DROP POLICY IF EXISTS "forms_delete_role" ON public.forms;

CREATE POLICY "forms_select" ON public.forms
  FOR SELECT TO authenticated USING (public.app_can_access_form(id));
CREATE POLICY "forms_insert" ON public.forms
  FOR INSERT TO authenticated
  WITH CHECK (public.app_has_min_role('supervisor') AND created_by = public.app_current_employee_id());
CREATE POLICY "forms_update" ON public.forms
  FOR UPDATE TO authenticated
  USING (public.app_has_min_role('supervisor'))
  WITH CHECK (public.app_has_min_role('supervisor'));

DROP POLICY IF EXISTS "form_recipients_select" ON public.form_recipients;
DROP POLICY IF EXISTS "form_recipients_insert" ON public.form_recipients;
DROP POLICY IF EXISTS "form_recipients_update" ON public.form_recipients;
DROP POLICY IF EXISTS "form_recipients_delete" ON public.form_recipients;
CREATE POLICY "form_recipients_select" ON public.form_recipients
  FOR SELECT TO authenticated
  USING (employee_id = public.app_current_employee_id() OR public.app_has_min_role('supervisor'));
CREATE POLICY "form_recipients_insert" ON public.form_recipients
  FOR INSERT TO authenticated WITH CHECK (public.app_has_min_role('supervisor'));
CREATE POLICY "form_recipients_update" ON public.form_recipients
  FOR UPDATE TO authenticated
  USING (public.app_has_min_role('supervisor')) WITH CHECK (public.app_has_min_role('supervisor'));

DROP POLICY IF EXISTS "form_signatures_select" ON public.form_signatures;
DROP POLICY IF EXISTS "form_signatures_insert" ON public.form_signatures;
DROP POLICY IF EXISTS "form_signatures_update" ON public.form_signatures;
DROP POLICY IF EXISTS "form_signatures_delete" ON public.form_signatures;
CREATE POLICY "form_signatures_select" ON public.form_signatures
  FOR SELECT TO authenticated
  USING (employee_id = public.app_current_employee_id() OR public.app_has_min_role('supervisor'));
CREATE POLICY "form_signatures_insert" ON public.form_signatures
  FOR INSERT TO authenticated
  WITH CHECK (
    employee_id = public.app_current_employee_id()
    AND public.app_can_sign_form(form_id)
  );

DROP POLICY IF EXISTS "form_responses_select" ON public.form_responses;
DROP POLICY IF EXISTS "form_responses_insert" ON public.form_responses;
DROP POLICY IF EXISTS "form_responses_update" ON public.form_responses;
DROP POLICY IF EXISTS "form_responses_delete" ON public.form_responses;
CREATE POLICY "form_responses_select" ON public.form_responses
  FOR SELECT TO authenticated
  USING (employee_id = public.app_current_employee_id() OR public.app_has_min_role('supervisor'));
CREATE POLICY "form_responses_insert" ON public.form_responses
  FOR INSERT TO authenticated
  WITH CHECK (
    employee_id = public.app_current_employee_id()
    AND EXISTS (
      SELECT 1 FROM public.form_recipients fr
      WHERE fr.form_id = form_id
        AND fr.employee_id = public.app_current_employee_id()
        AND fr.status = 'pendente'
    )
  );

-- Bucket privado: caminho padrao documents/<form-id>/original|signed/<arquivo>.
DROP POLICY IF EXISTS "private_documents_read" ON storage.objects;
DROP POLICY IF EXISTS "private_documents_upload" ON storage.objects;
DROP POLICY IF EXISTS "private_documents_delete" ON storage.objects;

CREATE POLICY "private_documents_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'private-documents'
    AND array_length(storage.foldername(name), 1) >= 2
    AND public.app_can_access_form((storage.foldername(name))[2]::uuid)
  );

CREATE POLICY "private_documents_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'private-documents'
    AND array_length(storage.foldername(name), 1) >= 3
    AND (
      (
        (storage.foldername(name))[3] = 'original'
        AND public.app_has_min_role('supervisor')
      )
      OR (
        (storage.foldername(name))[3] = 'signed'
        AND public.app_can_sign_form((storage.foldername(name))[2]::uuid)
      )
    )
  );

CREATE POLICY "private_documents_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'private-documents'
    AND array_length(storage.foldername(name), 1) >= 2
    AND public.app_has_min_role('supervisor')
  );

-- Auditoria complementar do fluxo de documentos.
DO $$
DECLARE target_table text;
BEGIN
  FOREACH target_table IN ARRAY ARRAY['form_recipients', 'form_signatures', 'form_responses'] LOOP
    IF to_regclass('public.' || target_table) IS NOT NULL AND to_regprocedure('public.audit_tracked_changes()') IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_%I ON public.%I', target_table, target_table);
      EXECUTE format(
        'CREATE TRIGGER trg_audit_%I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.audit_tracked_changes()',
        target_table, target_table
      );
    END IF;
  END LOOP;
END $$;
