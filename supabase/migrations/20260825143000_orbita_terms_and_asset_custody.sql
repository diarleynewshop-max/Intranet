/* Termos obrigatorios do Orbita e cadeia de custodia patrimonial. */

CREATE TABLE IF NOT EXISTS public.policy_documents (
  key text PRIMARY KEY CHECK (key IN ('terms_of_use', 'security_policy', 'privacy_policy')),
  title text NOT NULL,
  version text NOT NULL,
  content text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  published_at timestamptz NOT NULL DEFAULT now(),
  published_by uuid REFERENCES public.employees(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.policy_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_key text NOT NULL REFERENCES public.policy_documents(key) ON DELETE RESTRICT,
  policy_version text NOT NULL,
  policy_content text NOT NULL,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  acceptance_text text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  client_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (policy_key, policy_version, employee_id),
  CHECK (acceptance_text = 'Li e concordo com esta versao da politica.')
);

INSERT INTO public.policy_documents (key, title, version, content)
VALUES
  ('terms_of_use', 'Termos de Uso do Orbita', '2026.08.25', 'O Orbita e ambiente corporativo para atividades de trabalho. O usuario deve usar credenciais proprias, manter sigilo, registrar informacoes verdadeiras, respeitar colegas e usar os recursos apenas para fins autorizados. Sao proibidos compartilhamento de senha, fraude, assedio, divulgacao nao autorizada de informacao empresarial, instalacao ou uso nao autorizado de software e qualquer ato ilicito. O descumprimento sera apurado e podera gerar medidas cabiveis, observada a lei, a proporcionalidade e a convencao coletiva aplicavel.'),
  ('security_policy', 'Politica de Seguranca e Uso de TI', '2026.08.25', 'Contas, ativos, arquivos e sistemas corporativos devem ser usados com cuidado e somente para finalidade autorizada. Comunique imediatamente perda, furto, dano, acesso indevido ou suspeita de incidente. Nao empreste ativos, credenciais ou acessos sem autorizacao. Registros de uso poderao ser tratados para seguranca, continuidade e auditoria, de forma proporcional e transparente.'),
  ('privacy_policy', 'Politica de Privacidade e LGPD', '2026.08.25', 'O Orbita trata dados necessarios a comunicacao, gestao de pessoas, seguranca e cumprimento de obrigacoes legais. O tratamento observa finalidade, necessidade, seguranca e transparencia. O titular pode solicitar informacoes e exercer seus direitos pelo canal de privacidade informado pela empresa. Dados e evidencias de termos patrimoniais sao restritos a pessoas autorizadas.')
ON CONFLICT (key) DO UPDATE SET title = EXCLUDED.title, version = EXCLUDED.version, content = EXCLUDED.content, active = true;

ALTER TABLE public.it_assets DROP CONSTRAINT IF EXISTS it_assets_type_check;
ALTER TABLE public.it_assets ADD CONSTRAINT it_assets_type_check CHECK (type IN ('notebook', 'desktop', 'monitor', 'celular', 'chip', 'impressora', 'rede', 'ferramenta', 'chave', 'outro'));
ALTER TABLE public.it_assets ADD COLUMN IF NOT EXISTS imei text;
ALTER TABLE public.it_assets ADD COLUMN IF NOT EXISTS asset_metadata jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.dp_epi_assignments ADD COLUMN IF NOT EXISTS acceptance_text text;
ALTER TABLE public.dp_epi_assignments ADD COLUMN IF NOT EXISTS accepted_at timestamptz;

CREATE TABLE IF NOT EXISTS public.it_asset_custody_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.it_assets(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('entrega', 'devolucao')),
  status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho', 'assinado', 'devolvido', 'cancelado')),
  recipient_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  recipient_name text NOT NULL,
  recipient_cpf text NOT NULL CHECK (recipient_cpf ~ '^[0-9]{11}$'),
  issuer_employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  parent_term_id uuid REFERENCES public.it_asset_custody_terms(id) ON DELETE RESTRICT,
  asset_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  accessories jsonb NOT NULL DEFAULT '[]'::jsonb,
  condition_notes text,
  declaration_confirmed boolean NOT NULL DEFAULT false,
  signature_path text,
  signed_at timestamptz,
  pdf_path text,
  pdf_hash text,
  template_version text NOT NULL DEFAULT '2026.08.25',
  created_at timestamptz NOT NULL DEFAULT now(),
  finalized_at timestamptz,
  CHECK (status NOT IN ('assinado', 'devolvido') OR (signed_at IS NOT NULL AND signature_path IS NOT NULL AND pdf_path IS NOT NULL AND pdf_hash IS NOT NULL))
);

CREATE OR REPLACE FUNCTION public.validate_policy_acceptance()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE current_policy public.policy_documents;
BEGIN
  SELECT * INTO current_policy FROM public.policy_documents WHERE key = NEW.policy_key AND active = true;
  IF current_policy.key IS NULL OR NEW.policy_version <> current_policy.version OR NEW.policy_content <> current_policy.content THEN
    RAISE EXCEPTION 'A politica apresentada nao corresponde a versao vigente';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_policy_acceptance ON public.policy_acceptances;
CREATE TRIGGER trg_validate_policy_acceptance BEFORE INSERT ON public.policy_acceptances FOR EACH ROW EXECUTE FUNCTION public.validate_policy_acceptance();

CREATE UNIQUE INDEX IF NOT EXISTS it_asset_one_active_custody
  ON public.it_asset_custody_terms(asset_id) WHERE kind = 'entrega' AND status = 'assinado';

CREATE TABLE IF NOT EXISTS public.it_asset_term_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  term_id uuid NOT NULL REFERENCES public.it_asset_custody_terms(id) ON DELETE CASCADE,
  label text NOT NULL,
  file_path text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (term_id, label)
);

CREATE OR REPLACE FUNCTION public.lock_finalized_asset_term()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF OLD.status IN ('assinado', 'devolvido') THEN
    RAISE EXCEPTION 'Termo assinado e imutavel';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_asset_term(p_term_id uuid)
RETURNS public.it_asset_custody_terms LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE term_row public.it_asset_custody_terms;
DECLARE expected_labels text[];
DECLARE missing_label text;
BEGIN
  SELECT * INTO term_row FROM public.it_asset_custody_terms WHERE id = p_term_id FOR UPDATE;
  IF term_row.id IS NULL OR term_row.status <> 'rascunho' OR NOT public.app_has_min_role('supervisor') THEN
    RAISE EXCEPTION 'Termo indisponivel para finalizacao';
  END IF;
  IF NOT term_row.declaration_confirmed OR term_row.signature_path IS NULL OR term_row.pdf_path IS NULL OR term_row.pdf_hash IS NULL THEN
    RAISE EXCEPTION 'Assinatura presencial e PDF final sao obrigatorios';
  END IF;
  expected_labels := CASE term_row.asset_snapshot->>'type'
    WHEN 'notebook' THEN ARRAY['aberto', 'tampa_superior', 'parte_inferior', 'ligado']
    WHEN 'celular' THEN ARRAY['frente', 'traseira', 'ligado']
    WHEN 'monitor' THEN ARRAY['frente', 'traseira', 'ligado']
    WHEN 'desktop' THEN ARRAY['frente', 'traseira', 'ligado']
    WHEN 'impressora' THEN ARRAY['frente', 'traseira', 'ligado']
    WHEN 'rede' THEN ARRAY['identificacao', 'serie']
    WHEN 'ferramenta' THEN ARRAY['identificacao', 'serie']
    ELSE ARRAY[]::text[] END;
  FOREACH missing_label IN ARRAY expected_labels LOOP
    IF NOT EXISTS (SELECT 1 FROM public.it_asset_term_evidence WHERE term_id = p_term_id AND label = missing_label) THEN
      RAISE EXCEPTION 'Foto obrigatoria ausente: %', missing_label;
    END IF;
  END LOOP;
  UPDATE public.it_asset_custody_terms
     SET status = CASE WHEN kind = 'devolucao' THEN 'devolvido' ELSE 'assinado' END,
         signed_at = now(), finalized_at = now()
   WHERE id = p_term_id RETURNING * INTO term_row;
  UPDATE public.it_assets SET status = CASE WHEN term_row.kind = 'devolucao' THEN 'disponivel' ELSE 'em_uso' END,
     assigned_to = CASE WHEN term_row.kind = 'entrega' THEN term_row.recipient_employee_id ELSE NULL END,
     updated_at = now() WHERE id = term_row.asset_id;
  RETURN term_row;
END;
$$;

ALTER TABLE public.policy_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policy_acceptances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.it_asset_custody_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.it_asset_term_evidence ENABLE ROW LEVEL SECURITY;

CREATE POLICY "policy_documents_read" ON public.policy_documents FOR SELECT TO authenticated USING (active OR public.app_has_min_role('supervisor'));
CREATE POLICY "policy_documents_manage" ON public.policy_documents FOR ALL TO authenticated USING (public.app_has_min_role('supervisor')) WITH CHECK (public.app_has_min_role('supervisor'));
CREATE POLICY "policy_acceptances_read" ON public.policy_acceptances FOR SELECT TO authenticated USING (employee_id = public.app_current_employee_id() OR public.app_has_min_role('supervisor'));
CREATE POLICY "policy_acceptances_insert" ON public.policy_acceptances FOR INSERT TO authenticated WITH CHECK (employee_id = public.app_current_employee_id());
CREATE POLICY "asset_terms_manage" ON public.it_asset_custody_terms FOR ALL TO authenticated USING (public.app_has_min_role('supervisor')) WITH CHECK (public.app_has_min_role('supervisor'));
CREATE POLICY "asset_evidence_manage" ON public.it_asset_term_evidence FOR ALL TO authenticated USING (public.app_has_min_role('supervisor')) WITH CHECK (public.app_has_min_role('supervisor'));

DROP TRIGGER IF EXISTS trg_lock_finalized_asset_term ON public.it_asset_custody_terms;
CREATE TRIGGER trg_lock_finalized_asset_term BEFORE UPDATE ON public.it_asset_custody_terms FOR EACH ROW EXECUTE FUNCTION public.lock_finalized_asset_term();

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('private-asset-terms', 'private-asset-terms', false, 10485760, ARRAY['image/jpeg','image/png','image/webp','application/pdf'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE OR REPLACE FUNCTION public.app_can_access_asset_term_storage(p_term_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT public.app_has_min_role('supervisor') AND EXISTS (SELECT 1 FROM public.it_asset_custody_terms WHERE id = p_term_id);
$$;

DROP POLICY IF EXISTS "private_asset_terms_read" ON storage.objects;
DROP POLICY IF EXISTS "private_asset_terms_write" ON storage.objects;
CREATE POLICY "private_asset_terms_read" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'private-asset-terms' AND array_length(storage.foldername(name), 1) >= 1 AND public.app_can_access_asset_term_storage((storage.foldername(name))[1]::uuid)
);
CREATE POLICY "private_asset_terms_write" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'private-asset-terms' AND array_length(storage.foldername(name), 1) >= 1 AND public.app_can_access_asset_term_storage((storage.foldername(name))[1]::uuid)
);

DO $$
BEGIN
  IF to_regprocedure('public.audit_tracked_changes()') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_audit_policy_acceptances ON public.policy_acceptances';
    EXECUTE 'CREATE TRIGGER trg_audit_policy_acceptances AFTER INSERT OR UPDATE OR DELETE ON public.policy_acceptances FOR EACH ROW EXECUTE FUNCTION public.audit_tracked_changes()';
    EXECUTE 'DROP TRIGGER IF EXISTS trg_audit_it_asset_custody_terms ON public.it_asset_custody_terms';
    EXECUTE 'CREATE TRIGGER trg_audit_it_asset_custody_terms AFTER INSERT OR UPDATE OR DELETE ON public.it_asset_custody_terms FOR EACH ROW EXECUTE FUNCTION public.audit_tracked_changes()';
    EXECUTE 'DROP TRIGGER IF EXISTS trg_audit_it_asset_term_evidence ON public.it_asset_term_evidence';
    EXECUTE 'CREATE TRIGGER trg_audit_it_asset_term_evidence AFTER INSERT OR UPDATE OR DELETE ON public.it_asset_term_evidence FOR EACH ROW EXECUTE FUNCTION public.audit_tracked_changes()';
  END IF;
END $$;
