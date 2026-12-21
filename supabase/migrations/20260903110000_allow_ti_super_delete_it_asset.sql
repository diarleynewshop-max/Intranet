  -- Migration: 20260903110000_allow_ti_super_delete_it_asset.sql
  -- Permite exclusão de ativos/dispositivos de TI exclusivamente para equipe de TI ou Super Admin (admin)

  CREATE OR REPLACE FUNCTION public.delete_it_asset(p_asset_id uuid)
  RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  DECLARE
    v_actor public.employees;
    v_asset public.it_assets;
    v_active_cycle public.it_asset_custody_cycles;
    v_is_ti boolean;
    v_is_super boolean;
  BEGIN
    -- 1. Obter colaborador autenticado
    SELECT * INTO v_actor FROM public.employees WHERE id = public.app_current_employee_id();
    IF v_actor.id IS NULL THEN
      RAISE EXCEPTION 'Colaborador não identificado ou não autenticado.';
    END IF;

    -- 2. Verificar se é Super Administrador (admin) ou membro da equipe de TI
    v_is_super := (v_actor.role = 'admin') OR public.app_is_admin();
    v_is_ti := (COALESCE(v_actor.department, '') ~* '\m(ti|tecnologia|informática|informatica|suporte)\M')
              OR (COALESCE(v_actor.position, '') ~* '\m(ti|tecnologia|informática|informatica|suporte)\M');

    IF NOT (v_is_super OR v_is_ti) THEN
      RAISE EXCEPTION 'Apenas colaboradores da equipe de TI ou Administradores têm permissão para excluir dispositivos.';
    END IF;

    -- 3. Localizar o ativo
    SELECT * INTO v_asset FROM public.it_assets WHERE id = p_asset_id FOR UPDATE;
    IF v_asset.id IS NULL THEN
      RAISE EXCEPTION 'Dispositivo não encontrado no inventário de TI.';
    END IF;

    -- 4. Impedir exclusão se houver ciclo de custódia ativo (equipamento em posse)
    SELECT * INTO v_active_cycle FROM public.it_asset_custody_cycles
    WHERE asset_id = p_asset_id AND status = 'em_posse'
    LIMIT 1;

    IF v_active_cycle.id IS NOT NULL THEN
      RAISE EXCEPTION 'Não é possível excluir o dispositivo "%": ele está em posse de % com termo ativo. Registre a devolução antes de excluí-lo.',
        v_asset.name, v_active_cycle.recipient_name;
    END IF;

    -- 5. Limpeza de registros dependentes (cascata segura para itens de teste/histórico encerrado)
    -- Movimentações entre filiais
    DELETE FROM public.it_asset_company_movements WHERE asset_id = p_asset_id;

    -- Desabilitar temporariamente o trigger que impede alteração em termos assinados/devolvidos
    -- Seguro: a RPC já validou permissão (TI/Admin) e que não há posse ativa
    ALTER TABLE public.it_asset_custody_terms DISABLE TRIGGER trg_lock_finalized_asset_term;

    -- Evidências fotográficas de termos passados
    DELETE FROM public.it_asset_term_evidence
    WHERE term_id IN (SELECT id FROM public.it_asset_custody_terms WHERE asset_id = p_asset_id);

    -- Desconectar chaves estrangeiras mútuas entre ciclos e termos
    UPDATE public.it_asset_custody_cycles
      SET delivery_term_id = NULL, return_term_id = NULL
    WHERE asset_id = p_asset_id;

    UPDATE public.it_asset_custody_terms
      SET custody_cycle_id = NULL, parent_term_id = NULL
    WHERE asset_id = p_asset_id;

    -- Excluir parties vinculadas aos ciclos de custódia
    DELETE FROM public.it_asset_custody_parties
    WHERE custody_cycle_id IN (SELECT id FROM public.it_asset_custody_cycles WHERE asset_id = p_asset_id);

    -- Excluir termos e ciclos
    DELETE FROM public.it_asset_custody_terms WHERE asset_id = p_asset_id;
    DELETE FROM public.it_asset_custody_cycles WHERE asset_id = p_asset_id;

    -- Reabilitar o trigger de proteção de termos
    ALTER TABLE public.it_asset_custody_terms ENABLE TRIGGER trg_lock_finalized_asset_term;


    -- 6. Excluir o ativo definitivamente
    DELETE FROM public.it_assets WHERE id = p_asset_id;

    RETURN jsonb_build_object(
      'success', true,
      'deleted_asset_id', p_asset_id,
      'asset_tag', v_asset.asset_tag,
      'name', v_asset.name
    );
  END;
  $$;

  GRANT EXECUTE ON FUNCTION public.delete_it_asset(uuid) TO authenticated;
