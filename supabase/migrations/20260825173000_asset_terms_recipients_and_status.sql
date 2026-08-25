/* Visibilidade do termo para emissor, recebedor e gerente da empresa do recebedor. */

CREATE OR REPLACE FUNCTION public.app_can_view_asset_term(p_term_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.it_asset_custody_terms t
 LEFT JOIN public.employees recipient ON recipient.id = t.recipient_employee_id
 LEFT JOIN public.employees actor ON actor.id = public.app_current_employee_id()
     WHERE t.id = p_term_id
       AND (
         t.issuer_employee_id = public.app_current_employee_id()
         OR t.recipient_employee_id = public.app_current_employee_id()
         OR public.app_current_role() = 'admin'
         OR (actor.role = 'gerente' AND recipient.company_id IS NOT NULL AND actor.company_id = recipient.company_id)
       )
  );
$$;

DROP POLICY IF EXISTS "asset_terms_manage" ON public.it_asset_custody_terms;
DROP POLICY IF EXISTS "asset_terms_read" ON public.it_asset_custody_terms;
DROP POLICY IF EXISTS "asset_terms_write" ON public.it_asset_custody_terms;
CREATE POLICY "asset_terms_read" ON public.it_asset_custody_terms
  FOR SELECT TO authenticated USING (public.app_can_view_asset_term(id));
CREATE POLICY "asset_terms_write" ON public.it_asset_custody_terms
  FOR INSERT TO authenticated WITH CHECK (public.app_has_min_role('supervisor'));
CREATE POLICY "asset_terms_update" ON public.it_asset_custody_terms
  FOR UPDATE TO authenticated USING (public.app_has_min_role('supervisor')) WITH CHECK (public.app_has_min_role('supervisor'));

DROP POLICY IF EXISTS "asset_evidence_manage" ON public.it_asset_term_evidence;
DROP POLICY IF EXISTS "asset_evidence_read" ON public.it_asset_term_evidence;
DROP POLICY IF EXISTS "asset_evidence_write" ON public.it_asset_term_evidence;
CREATE POLICY "asset_evidence_read" ON public.it_asset_term_evidence
  FOR SELECT TO authenticated USING (public.app_can_view_asset_term(term_id));
CREATE POLICY "asset_evidence_write" ON public.it_asset_term_evidence
  FOR INSERT TO authenticated WITH CHECK (public.app_has_min_role('supervisor'));

CREATE OR REPLACE FUNCTION public.app_can_access_asset_term_storage(p_term_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT public.app_can_view_asset_term(p_term_id);
$$;

CREATE OR REPLACE FUNCTION public.notify_asset_term_parties(p_term_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE term_row public.it_asset_custody_terms;
DECLARE delivery_term public.it_asset_custody_terms;
DECLARE status_text text;
BEGIN
  SELECT * INTO term_row FROM public.it_asset_custody_terms WHERE id = p_term_id;
  IF term_row.id IS NULL THEN RETURN; END IF;
  SELECT * INTO delivery_term FROM public.it_asset_custody_terms
   WHERE id = CASE WHEN term_row.kind = 'devolucao' THEN term_row.parent_term_id ELSE term_row.id END;
  status_text := CASE WHEN term_row.kind = 'devolucao' THEN 'devolvido' ELSE 'assinado' END;

  INSERT INTO public.notifications (employee_id, type, title, subtitle, target_view, read, metadata)
  SELECT DISTINCT target_id, 'general', 'Atualização de termo patrimonial',
    format('O termo do ativo foi %s.', status_text), 'asset_terms', false,
    jsonb_build_object('term_id', term_row.id, 'delivery_term_id', delivery_term.id, 'status', status_text)
  FROM (
    SELECT term_row.issuer_employee_id AS target_id
    UNION ALL SELECT term_row.recipient_employee_id
    UNION ALL SELECT delivery_term.issuer_employee_id
    UNION ALL SELECT delivery_term.recipient_employee_id
    UNION ALL
    SELECT manager.id
      FROM public.employees manager
      JOIN public.employees recipient ON recipient.id = delivery_term.recipient_employee_id
     WHERE manager.role = 'gerente' AND manager.company_id = recipient.company_id
  ) targets
  WHERE target_id IS NOT NULL;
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
  PERFORM public.notify_asset_term_parties(term_row.id);
  RETURN term_row;
END;
$$;

DROP POLICY IF EXISTS "private_asset_terms_read" ON storage.objects;
CREATE POLICY "private_asset_terms_read" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'private-asset-terms' AND array_length(storage.foldername(name), 1) >= 1 AND public.app_can_access_asset_term_storage((storage.foldername(name))[1]::uuid)
);
