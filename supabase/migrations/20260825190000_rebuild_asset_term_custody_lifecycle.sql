/*
  Reconstrucao do fluxo patrimonial.
  Documento assinado e imutavel; o estado operacional fica no ciclo de custodia.
*/

ALTER TABLE public.it_assets DROP CONSTRAINT IF EXISTS it_assets_type_check;
ALTER TABLE public.it_assets
  ADD CONSTRAINT it_assets_type_check
  CHECK (type IN ('notebook', 'desktop', 'monitor', 'celular', 'chip', 'impressora', 'rede', 'ferramenta', 'chave', 'outro'));

ALTER TABLE public.it_assets
  ADD COLUMN IF NOT EXISTS imei text,
  ADD COLUMN IF NOT EXISTS asset_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS current_company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL;

UPDATE public.it_assets
   SET current_company_id = company_id
 WHERE current_company_id IS NULL
   AND company_id IS NOT NULL;

ALTER TABLE public.it_asset_custody_terms
  ADD COLUMN IF NOT EXISTS custody_cycle_id uuid,
  ADD COLUMN IF NOT EXISTS recipient_company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS owner_company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS current_company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.it_asset_custody_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.it_assets(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho', 'em_posse', 'devolvido', 'cancelado')),
  recipient_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  recipient_name text NOT NULL,
  recipient_cpf text NOT NULL CHECK (recipient_cpf ~ '^[0-9]{11}$'),
  recipient_company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  owner_company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  current_company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  issuer_employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  delivery_term_id uuid UNIQUE REFERENCES public.it_asset_custody_terms(id) ON DELETE RESTRICT,
  return_term_id uuid UNIQUE REFERENCES public.it_asset_custody_terms(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  returned_at timestamptz,
  cancelled_at timestamptz
);

ALTER TABLE public.it_asset_custody_terms
  DROP CONSTRAINT IF EXISTS it_asset_custody_terms_custody_cycle_id_fkey;
ALTER TABLE public.it_asset_custody_terms
  ADD CONSTRAINT it_asset_custody_terms_custody_cycle_id_fkey
  FOREIGN KEY (custody_cycle_id) REFERENCES public.it_asset_custody_cycles(id) ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS public.it_asset_custody_parties (
  custody_cycle_id uuid NOT NULL REFERENCES public.it_asset_custody_cycles(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  party_role text NOT NULL CHECK (party_role IN ('emissor', 'recebedor', 'gerente_recebedor', 'conferente')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (custody_cycle_id, employee_id, party_role)
);

CREATE UNIQUE INDEX IF NOT EXISTS it_asset_one_open_custody_cycle
  ON public.it_asset_custody_cycles(asset_id)
  WHERE status IN ('rascunho', 'em_posse');
CREATE INDEX IF NOT EXISTS idx_it_asset_custody_parties_employee
  ON public.it_asset_custody_parties(employee_id, custody_cycle_id);

/* Migra entregas assinadas antigas para o novo estado operacional sem editar PDFs. */
INSERT INTO public.it_asset_custody_cycles (
  asset_id, status, recipient_employee_id, recipient_name, recipient_cpf, recipient_company_id,
  owner_company_id, current_company_id, issuer_employee_id, delivery_term_id, return_term_id,
  created_at, delivered_at, returned_at
)
SELECT d.asset_id,
  CASE WHEN r.id IS NULL THEN 'em_posse' ELSE 'devolvido' END,
  d.recipient_employee_id, d.recipient_name, d.recipient_cpf, recipient.company_id,
  asset.company_id, COALESCE(asset.current_company_id, asset.company_id), d.issuer_employee_id,
  d.id, r.id, d.created_at, d.finalized_at, r.finalized_at
FROM public.it_asset_custody_terms d
LEFT JOIN public.it_asset_custody_terms r ON r.parent_term_id = d.id AND r.kind = 'devolucao' AND r.status = 'devolvido'
LEFT JOIN public.employees recipient ON recipient.id = d.recipient_employee_id
LEFT JOIN public.it_assets asset ON asset.id = d.asset_id
WHERE d.kind = 'entrega' AND d.status = 'assinado'
ON CONFLICT (delivery_term_id) DO NOTHING;

UPDATE public.it_asset_custody_terms term
   SET custody_cycle_id = cycle.id,
       recipient_company_id = cycle.recipient_company_id,
       owner_company_id = cycle.owner_company_id,
       current_company_id = cycle.current_company_id
  FROM public.it_asset_custody_cycles cycle
 WHERE term.id = cycle.delivery_term_id
    OR term.id = cycle.return_term_id;

INSERT INTO public.it_asset_custody_parties (custody_cycle_id, employee_id, party_role)
SELECT cycle.id, cycle.issuer_employee_id, 'emissor'
FROM public.it_asset_custody_cycles cycle
ON CONFLICT DO NOTHING;
INSERT INTO public.it_asset_custody_parties (custody_cycle_id, employee_id, party_role)
SELECT cycle.id, cycle.recipient_employee_id, 'recebedor'
FROM public.it_asset_custody_cycles cycle
WHERE cycle.recipient_employee_id IS NOT NULL
ON CONFLICT DO NOTHING;
INSERT INTO public.it_asset_custody_parties (custody_cycle_id, employee_id, party_role)
SELECT cycle.id, manager.id, 'gerente_recebedor'
FROM public.it_asset_custody_cycles cycle
JOIN public.employees manager ON manager.company_id = cycle.recipient_company_id AND manager.role = 'gerente'
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.app_can_view_asset_custody_cycle(p_cycle_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT public.app_current_role() = 'admin'
      OR EXISTS (
        SELECT 1 FROM public.it_asset_custody_parties party
         WHERE party.custody_cycle_id = p_cycle_id
           AND party.employee_id = public.app_current_employee_id()
      );
$$;

CREATE OR REPLACE FUNCTION public.app_can_view_asset_term(p_term_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.it_asset_custody_terms term
     WHERE term.id = p_term_id
       AND (
         (term.custody_cycle_id IS NOT NULL AND public.app_can_view_asset_custody_cycle(term.custody_cycle_id))
         OR term.issuer_employee_id = public.app_current_employee_id()
         OR term.recipient_employee_id = public.app_current_employee_id()
         OR public.app_current_role() = 'admin'
       )
  );
$$;

CREATE OR REPLACE FUNCTION public.app_can_write_asset_term_storage(p_term_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT public.app_has_min_role('supervisor')
     AND EXISTS (
       SELECT 1 FROM public.it_asset_custody_terms term
        WHERE term.id = p_term_id
          AND term.status = 'rascunho'
          AND term.issuer_employee_id = public.app_current_employee_id()
     );
$$;

CREATE OR REPLACE FUNCTION public.notify_asset_term_parties(p_term_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE term_row public.it_asset_custody_terms;
DECLARE status_text text;
BEGIN
  SELECT * INTO term_row FROM public.it_asset_custody_terms WHERE id = p_term_id;
  IF term_row.id IS NULL THEN RETURN; END IF;
  status_text := CASE WHEN term_row.kind = 'devolucao' THEN 'devolvido' ELSE 'assinado e entregue' END;
  INSERT INTO public.notifications (employee_id, type, title, subtitle, target_view, read, metadata)
  SELECT DISTINCT party.employee_id, 'general', 'Atualizacao de termo patrimonial',
    format('O termo do ativo %s foi %s.', term_row.asset_snapshot->>'asset_tag', status_text),
    'asset_terms', false,
    jsonb_build_object('term_id', term_row.id, 'custody_cycle_id', term_row.custody_cycle_id, 'status', status_text)
  FROM public.it_asset_custody_parties party
  WHERE party.custody_cycle_id = term_row.custody_cycle_id
    AND party.employee_id <> public.app_current_employee_id();
END;
$$;

CREATE OR REPLACE FUNCTION public.add_asset_custody_parties(
  p_cycle_id uuid,
  p_issuer_id uuid,
  p_recipient_id uuid,
  p_recipient_company_id uuid,
  p_owner_company_id uuid
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE manager_company_id uuid := COALESCE(p_recipient_company_id, p_owner_company_id);
BEGIN
  INSERT INTO public.it_asset_custody_parties (custody_cycle_id, employee_id, party_role)
  VALUES (p_cycle_id, p_issuer_id, 'emissor') ON CONFLICT DO NOTHING;
  IF p_recipient_id IS NOT NULL THEN
    INSERT INTO public.it_asset_custody_parties (custody_cycle_id, employee_id, party_role)
    VALUES (p_cycle_id, p_recipient_id, 'recebedor') ON CONFLICT DO NOTHING;
  END IF;
  IF manager_company_id IS NOT NULL THEN
    INSERT INTO public.it_asset_custody_parties (custody_cycle_id, employee_id, party_role)
    SELECT p_cycle_id, manager.id, 'gerente_recebedor'
      FROM public.employees manager
     WHERE manager.company_id = manager_company_id AND manager.role = 'gerente'
    ON CONFLICT DO NOTHING;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.asset_custody_expected_evidence(p_type text)
RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE p_type
    WHEN 'notebook' THEN ARRAY['aberto', 'tampa_superior', 'parte_inferior', 'ligado']
    WHEN 'celular' THEN ARRAY['frente', 'traseira', 'ligado']
    WHEN 'monitor' THEN ARRAY['identificacao', 'ligado']
    WHEN 'desktop' THEN ARRAY['identificacao', 'ligado']
    WHEN 'impressora' THEN ARRAY['identificacao', 'ligado']
    WHEN 'rede' THEN ARRAY['identificacao']
    WHEN 'ferramenta' THEN ARRAY['identificacao']
    ELSE ARRAY[]::text[] END;
$$;

CREATE OR REPLACE FUNCTION public.validate_asset_custody_snapshot(p_asset public.it_assets, p_snapshot jsonb)
RETURNS void LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE serial_not_applicable boolean := COALESCE((p_snapshot->>'serial_not_applicable')::boolean, false);
BEGIN
  IF p_asset.type IN ('notebook', 'celular')
     AND (COALESCE(NULLIF(trim(p_snapshot->>'brand_model'), ''), '') = '' OR COALESCE(NULLIF(trim(p_snapshot->>'serial_number'), ''), '') = '') THEN
    RAISE EXCEPTION 'Modelo e numero de serie sao obrigatorios para este ativo';
  END IF;
  IF p_asset.type = 'celular' AND COALESCE(NULLIF(trim(p_snapshot->>'imei'), ''), '') = '' THEN
    RAISE EXCEPTION 'IMEI e obrigatorio para celular';
  END IF;
  IF p_asset.type = 'chip' AND (
      COALESCE(NULLIF(trim(p_snapshot->>'serial_number'), ''), '') = ''
      OR COALESCE(NULLIF(trim(p_snapshot->'asset_metadata'->>'carrier'), ''), '') = ''
      OR COALESCE(NULLIF(trim(p_snapshot->'asset_metadata'->>'line_number'), ''), '') = ''
  ) THEN
    RAISE EXCEPTION 'ICCID, operadora e numero da linha sao obrigatorios para chip';
  END IF;
  IF p_asset.type = 'chave' AND (
      COALESCE(NULLIF(trim(p_snapshot->'asset_metadata'->>'key_code'), ''), '') = ''
      OR COALESCE((p_snapshot->'asset_metadata'->>'key_quantity')::integer, 0) < 1
  ) THEN
    RAISE EXCEPTION 'Codigo/descricao e quantidade sao obrigatorios para chave';
  END IF;
  IF p_asset.type IN ('monitor', 'desktop', 'impressora', 'rede', 'ferramenta')
     AND COALESCE(NULLIF(trim(p_snapshot->>'brand_model'), ''), '') = '' THEN
    RAISE EXCEPTION 'Modelo e obrigatorio para este ativo';
  END IF;
  IF p_asset.type IN ('monitor', 'desktop', 'impressora', 'rede', 'ferramenta')
     AND COALESCE(NULLIF(trim(p_snapshot->>'serial_number'), ''), '') = '' AND NOT serial_not_applicable THEN
    RAISE EXCEPTION 'Informe o numero de serie ou marque que o ativo nao possui serie';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.start_asset_custody_term(
  p_asset_id uuid,
  p_kind text,
  p_custody_cycle_id uuid DEFAULT NULL,
  p_recipient_employee_id uuid DEFAULT NULL,
  p_recipient_name text DEFAULT NULL,
  p_recipient_cpf text DEFAULT NULL,
  p_asset_details jsonb DEFAULT '{}'::jsonb,
  p_accessories jsonb DEFAULT '[]'::jsonb,
  p_condition_notes text DEFAULT NULL,
  p_declaration_confirmed boolean DEFAULT false
)
RETURNS public.it_asset_custody_terms LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor public.employees;
DECLARE asset_row public.it_assets;
DECLARE recipient public.employees;
DECLARE cycle public.it_asset_custody_cycles;
DECLARE term_row public.it_asset_custody_terms;
DECLARE snapshot jsonb;
DECLARE recipient_name_value text;
DECLARE recipient_cpf_value text;
DECLARE recipient_company_value uuid;
DECLARE owner_company_value uuid;
DECLARE current_company_value uuid;
BEGIN
  SELECT * INTO actor FROM public.employees WHERE id = public.app_current_employee_id();
  IF actor.id IS NULL OR NOT public.app_has_min_role('supervisor') THEN
    RAISE EXCEPTION 'Somente TI, supervisor, gerente ou administrador pode gerar termo';
  END IF;
  IF p_kind NOT IN ('entrega', 'devolucao') THEN RAISE EXCEPTION 'Tipo de termo invalido'; END IF;
  SELECT * INTO asset_row FROM public.it_assets WHERE id = p_asset_id FOR UPDATE;
  IF asset_row.id IS NULL THEN RAISE EXCEPTION 'Ativo nao encontrado'; END IF;

  IF p_kind = 'entrega' THEN
    IF asset_row.status <> 'disponivel' THEN RAISE EXCEPTION 'O ativo precisa estar disponivel para nova entrega'; END IF;
    IF actor.role <> 'admin' AND COALESCE(asset_row.current_company_id, asset_row.company_id) IS DISTINCT FROM actor.company_id THEN
      RAISE EXCEPTION 'Voce nao pode entregar ativo que nao esta na sua empresa';
    END IF;
    IF p_recipient_employee_id IS NOT NULL THEN
      SELECT * INTO recipient FROM public.employees WHERE id = p_recipient_employee_id;
      IF recipient.id IS NULL THEN RAISE EXCEPTION 'Recebedor nao encontrado'; END IF;
      recipient_name_value := recipient.name;
      recipient_company_value := recipient.company_id;
    ELSE
      recipient_name_value := NULLIF(trim(p_recipient_name), '');
      recipient_company_value := COALESCE(asset_row.current_company_id, asset_row.company_id);
    END IF;
    recipient_cpf_value := regexp_replace(COALESCE(p_recipient_cpf, ''), '[^0-9]', '', 'g');
    IF recipient_name_value IS NULL OR recipient_cpf_value !~ '^[0-9]{11}$' THEN
      RAISE EXCEPTION 'Nome e CPF valido do recebedor sao obrigatorios';
    END IF;
    owner_company_value := asset_row.company_id;
    current_company_value := COALESCE(asset_row.current_company_id, asset_row.company_id);
    snapshot := jsonb_build_object(
      'id', asset_row.id, 'asset_tag', asset_row.asset_tag, 'name', asset_row.name, 'type', asset_row.type,
      'brand_model', COALESCE(NULLIF(trim(p_asset_details->>'brand_model'), ''), asset_row.brand_model),
      'serial_number', COALESCE(NULLIF(trim(p_asset_details->>'serial_number'), ''), asset_row.serial_number),
      'imei', COALESCE(NULLIF(trim(p_asset_details->>'imei'), ''), asset_row.imei),
      'serial_not_applicable', COALESCE((p_asset_details->>'serial_not_applicable')::boolean, false),
      'asset_metadata', COALESCE(asset_row.asset_metadata, '{}'::jsonb) || COALESCE(p_asset_details->'asset_metadata', '{}'::jsonb),
      'owner_company_id', owner_company_value, 'current_company_id', current_company_value
    );
    PERFORM public.validate_asset_custody_snapshot(asset_row, snapshot);
    INSERT INTO public.it_asset_custody_cycles (
      asset_id, status, recipient_employee_id, recipient_name, recipient_cpf, recipient_company_id,
      owner_company_id, current_company_id, issuer_employee_id
    ) VALUES (
      asset_row.id, 'rascunho', p_recipient_employee_id, recipient_name_value, recipient_cpf_value, recipient_company_value,
      owner_company_value, current_company_value, actor.id
    ) RETURNING * INTO cycle;
    INSERT INTO public.it_asset_custody_terms (
      asset_id, custody_cycle_id, kind, status, recipient_employee_id, recipient_name, recipient_cpf,
      recipient_company_id, owner_company_id, current_company_id, issuer_employee_id, asset_snapshot,
      accessories, condition_notes, declaration_confirmed
    ) VALUES (
      asset_row.id, cycle.id, 'entrega', 'rascunho', p_recipient_employee_id, recipient_name_value, recipient_cpf_value,
      recipient_company_value, owner_company_value, current_company_value, actor.id, snapshot,
      COALESCE(p_accessories, '[]'::jsonb), NULLIF(trim(p_condition_notes), ''), p_declaration_confirmed
    ) RETURNING * INTO term_row;
    UPDATE public.it_asset_custody_cycles SET delivery_term_id = term_row.id WHERE id = cycle.id;
    PERFORM public.add_asset_custody_parties(cycle.id, actor.id, p_recipient_employee_id, recipient_company_value, owner_company_value);
  ELSE
    SELECT * INTO cycle FROM public.it_asset_custody_cycles WHERE id = p_custody_cycle_id FOR UPDATE;
    IF cycle.id IS NULL OR cycle.asset_id <> asset_row.id OR cycle.status <> 'em_posse' THEN
      RAISE EXCEPTION 'Nao existe uma entrega ativa para registrar devolucao';
    END IF;
    IF NOT public.app_can_view_asset_custody_cycle(cycle.id) AND NOT public.app_has_min_role('supervisor') THEN
      RAISE EXCEPTION 'Voce nao possui permissao para registrar esta devolucao';
    END IF;
    IF EXISTS (SELECT 1 FROM public.it_asset_custody_terms WHERE custody_cycle_id = cycle.id AND kind = 'devolucao' AND status <> 'cancelado') THEN
      RAISE EXCEPTION 'Ja existe devolucao em andamento para este termo';
    END IF;
    snapshot := jsonb_build_object(
      'id', asset_row.id, 'asset_tag', asset_row.asset_tag, 'name', asset_row.name, 'type', asset_row.type,
      'brand_model', asset_row.brand_model, 'serial_number', asset_row.serial_number, 'imei', asset_row.imei,
      'asset_metadata', COALESCE(asset_row.asset_metadata, '{}'::jsonb),
      'owner_company_id', cycle.owner_company_id, 'current_company_id', cycle.current_company_id
    );
    INSERT INTO public.it_asset_custody_terms (
      asset_id, custody_cycle_id, kind, status, recipient_employee_id, recipient_name, recipient_cpf,
      recipient_company_id, owner_company_id, current_company_id, issuer_employee_id, parent_term_id,
      asset_snapshot, accessories, condition_notes, declaration_confirmed
    ) VALUES (
      asset_row.id, cycle.id, 'devolucao', 'rascunho', cycle.recipient_employee_id, cycle.recipient_name, cycle.recipient_cpf,
      cycle.recipient_company_id, cycle.owner_company_id, cycle.current_company_id, actor.id, cycle.delivery_term_id,
      snapshot, COALESCE(p_accessories, '[]'::jsonb), NULLIF(trim(p_condition_notes), ''), p_declaration_confirmed
    ) RETURNING * INTO term_row;
    INSERT INTO public.it_asset_custody_parties (custody_cycle_id, employee_id, party_role)
    VALUES (cycle.id, actor.id, 'conferente') ON CONFLICT DO NOTHING;
  END IF;
  RETURN term_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_asset_custody_term(
  p_term_id uuid,
  p_signature_path text,
  p_pdf_path text,
  p_pdf_hash text,
  p_evidences jsonb DEFAULT '[]'::jsonb
)
RETURNS public.it_asset_custody_terms LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, storage, pg_temp AS $$
DECLARE term_row public.it_asset_custody_terms;
DECLARE cycle public.it_asset_custody_cycles;
DECLARE asset_row public.it_assets;
DECLARE expected_labels text[];
DECLARE evidence jsonb;
DECLARE missing_label text;
DECLARE signature_ok boolean;
DECLARE pdf_ok boolean;
BEGIN
  SELECT * INTO term_row FROM public.it_asset_custody_terms WHERE id = p_term_id FOR UPDATE;
  IF term_row.id IS NULL OR term_row.status <> 'rascunho' OR term_row.issuer_employee_id <> public.app_current_employee_id() THEN
    RAISE EXCEPTION 'Termo indisponivel para finalizacao';
  END IF;
  IF NOT term_row.declaration_confirmed OR NULLIF(trim(p_pdf_hash), '') IS NULL THEN
    RAISE EXCEPTION 'Confirmacao presencial e hash do PDF sao obrigatorios';
  END IF;
  IF p_signature_path NOT LIKE term_row.id::text || '/%' OR p_pdf_path NOT LIKE term_row.id::text || '/%' THEN
    RAISE EXCEPTION 'Arquivo fora da pasta do termo';
  END IF;
  SELECT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id = 'private-asset-terms' AND name = p_signature_path) INTO signature_ok;
  SELECT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id = 'private-asset-terms' AND name = p_pdf_path) INTO pdf_ok;
  IF NOT signature_ok OR NOT pdf_ok THEN RAISE EXCEPTION 'Assinatura ou PDF final nao foi encontrado no arquivo privado'; END IF;
  expected_labels := public.asset_custody_expected_evidence(term_row.asset_snapshot->>'type');
  FOR evidence IN SELECT value FROM jsonb_array_elements(COALESCE(p_evidences, '[]'::jsonb)) LOOP
    IF COALESCE(evidence->>'label', '') = '' OR COALESCE(evidence->>'path', '') NOT LIKE term_row.id::text || '/%' THEN
      RAISE EXCEPTION 'Evidencia invalida';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'private-asset-terms' AND name = evidence->>'path') THEN
      RAISE EXCEPTION 'Arquivo de evidencia nao encontrado';
    END IF;
    INSERT INTO public.it_asset_term_evidence (term_id, label, file_path, mime_type)
    VALUES (term_row.id, evidence->>'label', evidence->>'path', COALESCE(evidence->>'mime_type', 'image/jpeg'));
  END LOOP;
  FOREACH missing_label IN ARRAY expected_labels LOOP
    IF NOT EXISTS (SELECT 1 FROM public.it_asset_term_evidence WHERE term_id = term_row.id AND label = missing_label) THEN
      RAISE EXCEPTION 'Foto obrigatoria ausente: %', missing_label;
    END IF;
  END LOOP;
  SELECT * INTO cycle FROM public.it_asset_custody_cycles WHERE id = term_row.custody_cycle_id FOR UPDATE;
  SELECT * INTO asset_row FROM public.it_assets WHERE id = term_row.asset_id FOR UPDATE;
  UPDATE public.it_asset_custody_terms
     SET signature_path = p_signature_path, pdf_path = p_pdf_path, pdf_hash = p_pdf_hash,
         signed_at = now(), finalized_at = now(), status = CASE WHEN kind = 'entrega' THEN 'assinado' ELSE 'devolvido' END
   WHERE id = term_row.id RETURNING * INTO term_row;
  IF term_row.kind = 'entrega' THEN
    UPDATE public.it_asset_custody_cycles SET status = 'em_posse', delivered_at = now() WHERE id = cycle.id;
    UPDATE public.it_assets
       SET brand_model = NULLIF(term_row.asset_snapshot->>'brand_model', ''),
           serial_number = NULLIF(term_row.asset_snapshot->>'serial_number', ''),
           imei = NULLIF(term_row.asset_snapshot->>'imei', ''),
           asset_metadata = COALESCE(term_row.asset_snapshot->'asset_metadata', '{}'::jsonb),
           status = 'em_uso', assigned_to = term_row.recipient_employee_id, updated_at = now()
     WHERE id = asset_row.id;
  ELSE
    UPDATE public.it_asset_custody_cycles SET status = 'devolvido', return_term_id = term_row.id, returned_at = now() WHERE id = cycle.id;
    UPDATE public.it_assets SET status = 'disponivel', assigned_to = NULL, updated_at = now() WHERE id = asset_row.id;
  END IF;
  PERFORM public.notify_asset_term_parties(term_row.id);
  RETURN term_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_asset_custody_draft(p_term_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE term_row public.it_asset_custody_terms;
BEGIN
  SELECT * INTO term_row FROM public.it_asset_custody_terms WHERE id = p_term_id FOR UPDATE;
  IF term_row.id IS NULL OR term_row.status <> 'rascunho' OR term_row.issuer_employee_id <> public.app_current_employee_id() THEN
    RAISE EXCEPTION 'Rascunho indisponivel para cancelamento';
  END IF;
  UPDATE public.it_asset_custody_terms SET status = 'cancelado' WHERE id = term_row.id;
  IF term_row.kind = 'entrega' THEN
    UPDATE public.it_asset_custody_cycles SET status = 'cancelado', cancelled_at = now() WHERE id = term_row.custody_cycle_id;
  END IF;
END;
$$;

ALTER TABLE public.it_asset_custody_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.it_asset_custody_parties ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "asset_custody_cycles_read" ON public.it_asset_custody_cycles;
CREATE POLICY "asset_custody_cycles_read" ON public.it_asset_custody_cycles
  FOR SELECT TO authenticated USING (public.app_can_view_asset_custody_cycle(id));
DROP POLICY IF EXISTS "asset_custody_parties_read" ON public.it_asset_custody_parties;
CREATE POLICY "asset_custody_parties_read" ON public.it_asset_custody_parties
  FOR SELECT TO authenticated USING (public.app_can_view_asset_custody_cycle(custody_cycle_id));

DROP POLICY IF EXISTS "asset_terms_manage" ON public.it_asset_custody_terms;
DROP POLICY IF EXISTS "asset_terms_read" ON public.it_asset_custody_terms;
DROP POLICY IF EXISTS "asset_terms_write" ON public.it_asset_custody_terms;
DROP POLICY IF EXISTS "asset_terms_update" ON public.it_asset_custody_terms;
DROP POLICY IF EXISTS "asset_terms_read_rebuilt" ON public.it_asset_custody_terms;
CREATE POLICY "asset_terms_read_rebuilt" ON public.it_asset_custody_terms
  FOR SELECT TO authenticated USING (public.app_can_view_asset_term(id));

DROP POLICY IF EXISTS "asset_evidence_manage" ON public.it_asset_term_evidence;
DROP POLICY IF EXISTS "asset_evidence_read" ON public.it_asset_term_evidence;
DROP POLICY IF EXISTS "asset_evidence_write" ON public.it_asset_term_evidence;
DROP POLICY IF EXISTS "asset_evidence_read_rebuilt" ON public.it_asset_term_evidence;
CREATE POLICY "asset_evidence_read_rebuilt" ON public.it_asset_term_evidence
  FOR SELECT TO authenticated USING (public.app_can_view_asset_term(term_id));

CREATE OR REPLACE FUNCTION public.app_can_access_asset_term_storage(p_term_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT public.app_can_view_asset_term(p_term_id);
$$;

DROP POLICY IF EXISTS "private_asset_terms_read" ON storage.objects;
DROP POLICY IF EXISTS "private_asset_terms_write" ON storage.objects;
CREATE POLICY "private_asset_terms_read" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'private-asset-terms'
  AND array_length(storage.foldername(name), 1) >= 1
  AND public.app_can_access_asset_term_storage((storage.foldername(name))[1]::uuid)
);
CREATE POLICY "private_asset_terms_write" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'private-asset-terms'
  AND array_length(storage.foldername(name), 1) >= 1
  AND public.app_can_write_asset_term_storage((storage.foldername(name))[1]::uuid)
);

DROP POLICY IF EXISTS "asset_company_movements_read" ON public.it_asset_company_movements;
DROP POLICY IF EXISTS "asset_company_movements_read_scoped" ON public.it_asset_company_movements;
CREATE POLICY "asset_company_movements_read_scoped" ON public.it_asset_company_movements
  FOR SELECT TO authenticated USING (
    public.app_current_role() = 'admin'
    OR requested_by = public.app_current_employee_id()
    OR EXISTS (
      SELECT 1 FROM public.employees actor
       WHERE actor.id = public.app_current_employee_id()
         AND actor.role = 'gerente'
         AND actor.company_id IN (owner_company_id, destination_company_id)
    )
  );

GRANT EXECUTE ON FUNCTION public.start_asset_custody_term(uuid, text, uuid, uuid, text, text, jsonb, jsonb, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_asset_custody_term(uuid, text, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_asset_custody_draft(uuid) TO authenticated;

DO $$ BEGIN
  IF to_regprocedure('public.audit_tracked_changes()') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_audit_it_asset_custody_cycles ON public.it_asset_custody_cycles';
    EXECUTE 'CREATE TRIGGER trg_audit_it_asset_custody_cycles AFTER INSERT OR UPDATE OR DELETE ON public.it_asset_custody_cycles FOR EACH ROW EXECUTE FUNCTION public.audit_tracked_changes()';
    EXECUTE 'DROP TRIGGER IF EXISTS trg_audit_it_asset_custody_parties ON public.it_asset_custody_parties';
    EXECUTE 'CREATE TRIGGER trg_audit_it_asset_custody_parties AFTER INSERT OR UPDATE OR DELETE ON public.it_asset_custody_parties FOR EACH ROW EXECUTE FUNCTION public.audit_tracked_changes()';
  END IF;
END $$;
