/*
  Migration: Controle Diário de Ativos Compartilhados (Retirada & Devolução)
  e Distinção entre Ativos Fixos (Termo Formal) e Compartilhados (Pool Operacional).
*/

-- 1. Extensões na tabela it_assets
ALTER TABLE public.it_assets
  ADD COLUMN IF NOT EXISTS allocation_type text NOT NULL DEFAULT 'fixo' CHECK (allocation_type IN ('fixo', 'compartilhado')),
  ADD COLUMN IF NOT EXISTS last_used_by uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_used_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_checkin_condition text,
  ADD COLUMN IF NOT EXISTS current_operator_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS current_checked_out_at timestamptz;

-- 2. Tabela de logs/custódia diária rápida
CREATE TABLE IF NOT EXISTS public.it_asset_daily_checkouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.it_assets(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  checked_out_by uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  checked_out_at timestamptz NOT NULL DEFAULT now(),
  expected_return_at timestamptz,
  checkout_notes text,
  checked_in_by uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  checked_in_at timestamptz,
  checkin_condition text NOT NULL DEFAULT 'perfeito' CHECK (checkin_condition IN ('perfeito', 'avaria', 'bateria_fraca', 'sujo', 'outro')),
  checkin_notes text,
  status text NOT NULL DEFAULT 'em_uso' CHECK (status IN ('em_uso', 'devolvido', 'atrasado', 'perdido')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Índices para alta performance em buscas operacionais
CREATE UNIQUE INDEX IF NOT EXISTS idx_it_asset_one_open_daily_checkout
  ON public.it_asset_daily_checkouts(asset_id)
  WHERE status = 'em_uso';

CREATE INDEX IF NOT EXISTS idx_daily_checkouts_asset_status
  ON public.it_asset_daily_checkouts(asset_id, status, checked_out_at DESC);

CREATE INDEX IF NOT EXISTS idx_daily_checkouts_employee
  ON public.it_asset_daily_checkouts(employee_id, checked_out_at DESC);

CREATE INDEX IF NOT EXISTS idx_daily_checkouts_company_date
  ON public.it_asset_daily_checkouts(company_id, checked_out_at DESC);

-- 3. Função para Registrar Retirada Diária (Check-out)
CREATE OR REPLACE FUNCTION public.checkout_daily_asset(
  p_asset_id uuid,
  p_employee_id uuid,
  p_checkout_notes text DEFAULT NULL,
  p_expected_return_at timestamptz DEFAULT NULL
)
RETURNS public.it_asset_daily_checkouts LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_actor public.employees;
  v_asset public.it_assets;
  v_recipient public.employees;
  v_checkout public.it_asset_daily_checkouts;
BEGIN
  SELECT * INTO v_actor FROM public.employees WHERE id = public.app_current_employee_id();
  IF v_actor.id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado.';
  END IF;

  SELECT * INTO v_recipient FROM public.employees WHERE id = p_employee_id;
  IF v_recipient.id IS NULL THEN
    RAISE EXCEPTION 'Colaborador recebedor não encontrado.';
  END IF;

  SELECT * INTO v_asset FROM public.it_assets WHERE id = p_asset_id FOR UPDATE;
  IF v_asset.id IS NULL THEN
    RAISE EXCEPTION 'Equipamento não encontrado.';
  END IF;

  IF v_asset.status <> 'disponivel' THEN
    RAISE EXCEPTION 'O equipamento "%" não está disponível no momento (Status atual: %).', v_asset.name, v_asset.status;
  END IF;

  IF EXISTS (SELECT 1 FROM public.it_asset_daily_checkouts WHERE asset_id = v_asset.id AND status = 'em_uso') THEN
    RAISE EXCEPTION 'O equipamento "%" já possui uma retirada ativa em aberto.', v_asset.name;
  END IF;

  INSERT INTO public.it_asset_daily_checkouts (
    asset_id,
    company_id,
    employee_id,
    checked_out_by,
    checked_out_at,
    expected_return_at,
    checkout_notes,
    status
  ) VALUES (
    v_asset.id,
    COALESCE(v_asset.current_company_id, v_asset.company_id, v_recipient.company_id),
    v_recipient.id,
    v_actor.id,
    now(),
    p_expected_return_at,
    NULLIF(trim(p_checkout_notes), ''),
    'em_uso'
  ) RETURNING * INTO v_checkout;

  UPDATE public.it_assets
     SET status = 'em_uso',
         current_operator_id = v_recipient.id,
         current_checked_out_at = now(),
         last_used_by = v_recipient.id,
         last_used_at = now(),
         updated_at = now()
   WHERE id = v_asset.id;

  RETURN v_checkout;
END;
$$;

-- 4. Função para Registrar Devolução Diária (Check-in)
CREATE OR REPLACE FUNCTION public.checkin_daily_asset(
  p_checkout_id uuid,
  p_condition text DEFAULT 'perfeito',
  p_checkin_notes text DEFAULT NULL
)
RETURNS public.it_asset_daily_checkouts LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_actor public.employees;
  v_checkout public.it_asset_daily_checkouts;
  v_asset public.it_assets;
  v_next_asset_status text;
BEGIN
  SELECT * INTO v_actor FROM public.employees WHERE id = public.app_current_employee_id();
  IF v_actor.id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado.';
  END IF;

  SELECT * INTO v_checkout FROM public.it_asset_daily_checkouts WHERE id = p_checkout_id FOR UPDATE;
  IF v_checkout.id IS NULL OR v_checkout.status <> 'em_uso' THEN
    RAISE EXCEPTION 'Registro de retirada não encontrado ou já finalizado.';
  END IF;

  SELECT * INTO v_asset FROM public.it_assets WHERE id = v_checkout.asset_id FOR UPDATE;
  IF v_asset.id IS NULL THEN
    RAISE EXCEPTION 'Equipamento vinculado não encontrado.';
  END IF;

  v_next_asset_status := CASE
    WHEN p_condition = 'avaria' THEN 'manutencao'
    ELSE 'disponivel'
  END;

  UPDATE public.it_asset_daily_checkouts
     SET status = 'devolvido',
         checked_in_at = now(),
         checked_in_by = v_actor.id,
         checkin_condition = COALESCE(p_condition, 'perfeito'),
         checkin_notes = NULLIF(trim(p_checkin_notes), '')
   WHERE id = v_checkout.id
   RETURNING * INTO v_checkout;

  UPDATE public.it_assets
     SET status = v_next_asset_status,
         current_operator_id = NULL,
         current_checked_out_at = NULL,
         last_used_by = v_checkout.employee_id,
         last_used_at = now(),
         last_checkin_condition = COALESCE(p_condition, 'perfeito'),
         updated_at = now()
   WHERE id = v_asset.id;

  RETURN v_checkout;
END;
$$;

-- 5. Função para Retirada em Lote (ex: pegar celular + coletor + notebook juntos)
CREATE OR REPLACE FUNCTION public.batch_checkout_daily_assets(
  p_asset_ids uuid[],
  p_employee_id uuid,
  p_checkout_notes text DEFAULT NULL,
  p_expected_return_at timestamptz DEFAULT NULL
)
RETURNS SETOF public.it_asset_daily_checkouts LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_asset_id uuid;
  v_res public.it_asset_daily_checkouts;
BEGIN
  IF array_length(p_asset_ids, 1) IS NULL OR array_length(p_asset_ids, 1) = 0 THEN
    RAISE EXCEPTION 'Nenhum equipamento informado para retirada.';
  END IF;

  FOREACH v_asset_id IN ARRAY p_asset_ids LOOP
    SELECT * INTO v_res FROM public.checkout_daily_asset(v_asset_id, p_employee_id, p_checkout_notes, p_expected_return_at);
    RETURN NEXT v_res;
  END LOOP;
END;
$$;

-- 6. Função para Devolução em Lote (ex: fechar turno e devolver todos os itens de uma vez)
CREATE OR REPLACE FUNCTION public.batch_checkin_daily_assets(
  p_checkout_ids uuid[],
  p_condition text DEFAULT 'perfeito',
  p_checkin_notes text DEFAULT NULL
)
RETURNS SETOF public.it_asset_daily_checkouts LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_checkout_id uuid;
  v_res public.it_asset_daily_checkouts;
BEGIN
  IF array_length(p_checkout_ids, 1) IS NULL OR array_length(p_checkout_ids, 1) = 0 THEN
    RAISE EXCEPTION 'Nenhum registro informado para devolução.';
  END IF;

  FOREACH v_checkout_id IN ARRAY p_checkout_ids LOOP
    SELECT * INTO v_res FROM public.checkin_daily_asset(v_checkout_id, p_condition, p_checkin_notes);
    RETURN NEXT v_res;
  END LOOP;
END;
$$;

-- 7. Permissões e RLS
ALTER TABLE public.it_asset_daily_checkouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "daily_checkouts_read" ON public.it_asset_daily_checkouts;
CREATE POLICY "daily_checkouts_read" ON public.it_asset_daily_checkouts
  FOR SELECT TO authenticated
  USING (
    public.app_has_min_role('supervisor')
    OR employee_id = public.app_current_employee_id()
    OR checked_out_by = public.app_current_employee_id()
    OR checked_in_by = public.app_current_employee_id()
  );

DROP POLICY IF EXISTS "daily_checkouts_write" ON public.it_asset_daily_checkouts;
CREATE POLICY "daily_checkouts_write" ON public.it_asset_daily_checkouts
  FOR ALL TO authenticated
  USING (public.app_has_min_role('supervisor'))
  WITH CHECK (public.app_has_min_role('supervisor'));

GRANT EXECUTE ON FUNCTION public.checkout_daily_asset(uuid, uuid, text, timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.checkin_daily_asset(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.batch_checkout_daily_assets(uuid[], uuid, text, timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.batch_checkin_daily_assets(uuid[], text, text) TO authenticated;

-- 8. Gatilho de auditoria se aplicável
DO $$ BEGIN
  IF to_regprocedure('public.audit_tracked_changes()') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_audit_it_asset_daily_checkouts ON public.it_asset_daily_checkouts';
    EXECUTE 'CREATE TRIGGER trg_audit_it_asset_daily_checkouts AFTER INSERT OR UPDATE OR DELETE ON public.it_asset_daily_checkouts FOR EACH ROW EXECUTE FUNCTION public.audit_tracked_changes()';
  END IF;
END $$;
