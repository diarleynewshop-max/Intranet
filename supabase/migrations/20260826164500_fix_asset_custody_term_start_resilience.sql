-- Migration: 20260826164500_fix_asset_custody_term_start_resilience.sql
-- Resiliência para inicialização de termos de custódia e reconciliação de status de ativos

-- 1. Reconciliar ativos que constem 'em_uso' sem ciclo de custódia ativo real
UPDATE public.it_assets a
SET status = 'disponivel'
WHERE a.status = 'em_uso'
  AND NOT EXISTS (
    SELECT 1 FROM public.it_asset_custody_cycles c
    WHERE c.asset_id = a.id AND c.status = 'em_posse'
  );

-- 2. Atualizar função start_asset_custody_term para auto-reconciliar e permitir entrega quando não há ciclo ativo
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
    -- Verificar se já existe posse ativa para este ativo
    IF EXISTS (
      SELECT 1 FROM public.it_asset_custody_cycles
      WHERE asset_id = asset_row.id AND status = 'em_posse'
    ) THEN
      RAISE EXCEPTION 'O ativo ja possui um termo de entrega ativo e precisa ser devolvido antes de nova entrega';
    END IF;

    -- Se o status do ativo não estiver 'disponivel', mas não há ciclo em posse, reconciliar status
    IF asset_row.status <> 'disponivel' THEN
      UPDATE public.it_assets SET status = 'disponivel' WHERE id = asset_row.id;
      asset_row.status := 'disponivel';
    END IF;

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

GRANT EXECUTE ON FUNCTION public.start_asset_custody_term(uuid, text, uuid, uuid, text, text, jsonb, jsonb, text, boolean) TO authenticated;
