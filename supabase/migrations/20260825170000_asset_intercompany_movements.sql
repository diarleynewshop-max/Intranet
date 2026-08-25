/* Movimentacao patrimonial entre empresas: emprestimo, transferencia e perda. */

ALTER TABLE public.it_assets
  ADD COLUMN IF NOT EXISTS current_company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL;

UPDATE public.it_assets
   SET current_company_id = company_id
 WHERE current_company_id IS NULL
   AND company_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.it_asset_company_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.it_assets(id) ON DELETE RESTRICT,
  movement_type text NOT NULL CHECK (movement_type IN ('emprestimo', 'transferencia', 'perda')),
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aprovado', 'recusado', 'devolvido')),
  owner_company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
  destination_company_id uuid REFERENCES public.companies(id) ON DELETE RESTRICT,
  requested_by uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  requested_at timestamptz NOT NULL DEFAULT now(),
  expected_return_date date,
  request_notes text,
  police_report_number text,
  decided_by uuid REFERENCES public.employees(id) ON DELETE RESTRICT,
  decided_at timestamptz,
  decision_notes text,
  returned_by uuid REFERENCES public.employees(id) ON DELETE RESTRICT,
  returned_at timestamptz,
  CHECK ((movement_type = 'emprestimo' AND destination_company_id IS NOT NULL AND expected_return_date IS NOT NULL)
      OR (movement_type = 'transferencia' AND destination_company_id IS NOT NULL)
      OR (movement_type = 'perda' AND destination_company_id IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_it_asset_company_movements_pending
  ON public.it_asset_company_movements(owner_company_id, status, requested_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_it_asset_one_open_company_movement
  ON public.it_asset_company_movements(asset_id)
  WHERE status = 'pendente' OR (movement_type = 'emprestimo' AND status = 'aprovado');

CREATE OR REPLACE FUNCTION public.apply_asset_company_movement(p_movement_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE movement public.it_asset_company_movements;
BEGIN
  SELECT * INTO movement FROM public.it_asset_company_movements WHERE id = p_movement_id FOR UPDATE;
  IF movement.id IS NULL OR movement.status <> 'aprovado' THEN
    RAISE EXCEPTION 'Movimentacao indisponivel para aplicacao';
  END IF;

  IF movement.movement_type = 'emprestimo' THEN
    UPDATE public.it_assets SET current_company_id = movement.destination_company_id, updated_at = now() WHERE id = movement.asset_id;
  ELSIF movement.movement_type = 'transferencia' THEN
    UPDATE public.it_assets SET company_id = movement.destination_company_id, current_company_id = movement.destination_company_id, updated_at = now() WHERE id = movement.asset_id;
  ELSE
    UPDATE public.it_assets SET status = 'descartado', updated_at = now() WHERE id = movement.asset_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.request_asset_company_movement(
  p_asset_id uuid,
  p_movement_type text,
  p_destination_company_id uuid DEFAULT NULL,
  p_expected_return_date date DEFAULT NULL,
  p_request_notes text DEFAULT NULL,
  p_police_report_number text DEFAULT NULL
)
RETURNS public.it_asset_company_movements LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor public.employees;
DECLARE asset_row public.it_assets;
DECLARE movement public.it_asset_company_movements;
DECLARE auto_approve boolean;
BEGIN
  SELECT * INTO actor FROM public.employees WHERE id = public.app_current_employee_id();
  IF actor.id IS NULL OR actor.role NOT IN ('admin', 'gerente') THEN
    RAISE EXCEPTION 'Somente gerente da loja ou administrador pode solicitar movimentacao patrimonial';
  END IF;
  SELECT * INTO asset_row FROM public.it_assets WHERE id = p_asset_id FOR UPDATE;
  IF asset_row.id IS NULL OR asset_row.company_id IS NULL THEN
    RAISE EXCEPTION 'O ativo precisa ter uma empresa proprietaria definida';
  END IF;
  IF asset_row.status <> 'disponivel' THEN
    RAISE EXCEPTION 'Somente ativo disponivel pode ser movimentado entre empresas';
  END IF;
  IF EXISTS (SELECT 1 FROM public.it_asset_custody_terms WHERE asset_id = p_asset_id AND kind = 'entrega' AND status = 'assinado') THEN
    RAISE EXCEPTION 'Registre primeiro a devolucao do colaborador antes de movimentar o ativo entre empresas';
  END IF;
  IF p_movement_type NOT IN ('emprestimo', 'transferencia', 'perda') THEN
    RAISE EXCEPTION 'Tipo de movimentacao invalido';
  END IF;
  IF p_movement_type = 'emprestimo' AND (p_expected_return_date IS NULL OR p_expected_return_date < current_date) THEN
    RAISE EXCEPTION 'Informe uma data futura para devolucao do emprestimo';
  END IF;
  IF p_movement_type = 'perda' AND (actor.role <> 'admin' AND actor.company_id IS DISTINCT FROM asset_row.company_id) THEN
    RAISE EXCEPTION 'Somente o gestor da empresa proprietaria pode declarar perda';
  END IF;
  IF p_movement_type <> 'perda' AND (p_destination_company_id IS NULL OR p_destination_company_id = asset_row.company_id) THEN
    RAISE EXCEPTION 'Selecione uma empresa de destino diferente da proprietaria';
  END IF;
  IF actor.role <> 'admin' AND asset_row.company_id <> actor.company_id AND p_destination_company_id <> actor.company_id THEN
    RAISE EXCEPTION 'A solicitacao deve ser para a sua propria empresa';
  END IF;

  auto_approve := actor.role = 'admin' OR actor.company_id = asset_row.company_id;
  INSERT INTO public.it_asset_company_movements (
    asset_id, movement_type, status, owner_company_id, destination_company_id, requested_by,
    expected_return_date, request_notes, police_report_number, decided_by, decided_at
  ) VALUES (
    p_asset_id, p_movement_type, CASE WHEN auto_approve THEN 'aprovado' ELSE 'pendente' END,
    asset_row.company_id, CASE WHEN p_movement_type = 'perda' THEN NULL ELSE p_destination_company_id END, actor.id,
    p_expected_return_date, nullif(trim(p_request_notes), ''), nullif(trim(p_police_report_number), ''),
    CASE WHEN auto_approve THEN actor.id ELSE NULL END, CASE WHEN auto_approve THEN now() ELSE NULL END
  ) RETURNING * INTO movement;

  IF auto_approve THEN
    PERFORM public.apply_asset_company_movement(movement.id);
  ELSE
    INSERT INTO public.notifications (employee_id, type, title, subtitle, target_view, read, metadata)
    SELECT e.id, 'general', 'Solicitacao de movimentacao patrimonial',
      format('%s solicitou %s do ativo %s.', actor.name, p_movement_type, asset_row.asset_tag), 'asset_terms', false,
      jsonb_build_object('asset_movement_id', movement.id)
    FROM public.employees e
    WHERE e.company_id = asset_row.company_id AND e.role IN ('gerente', 'admin');
  END IF;
  RETURN movement;
END;
$$;

CREATE OR REPLACE FUNCTION public.decide_asset_company_movement(p_movement_id uuid, p_approved boolean, p_decision_notes text DEFAULT NULL)
RETURNS public.it_asset_company_movements LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor public.employees;
DECLARE movement public.it_asset_company_movements;
BEGIN
  SELECT * INTO actor FROM public.employees WHERE id = public.app_current_employee_id();
  SELECT * INTO movement FROM public.it_asset_company_movements WHERE id = p_movement_id FOR UPDATE;
  IF movement.id IS NULL OR movement.status <> 'pendente' THEN RAISE EXCEPTION 'Solicitacao nao esta pendente'; END IF;
  IF actor.role <> 'admin' AND NOT (actor.role = 'gerente' AND actor.company_id = movement.owner_company_id) THEN
    RAISE EXCEPTION 'Somente o gestor da empresa proprietaria pode decidir esta solicitacao';
  END IF;
  UPDATE public.it_asset_company_movements SET status = CASE WHEN p_approved THEN 'aprovado' ELSE 'recusado' END,
    decided_by = actor.id, decided_at = now(), decision_notes = nullif(trim(p_decision_notes), '')
    WHERE id = movement.id RETURNING * INTO movement;
  IF p_approved THEN PERFORM public.apply_asset_company_movement(movement.id); END IF;
  INSERT INTO public.notifications (employee_id, type, title, subtitle, target_view, read, metadata)
  VALUES (movement.requested_by, 'general', CASE WHEN p_approved THEN 'Movimentacao aprovada' ELSE 'Movimentacao recusada' END,
    format('O pedido do ativo foi %s.', CASE WHEN p_approved THEN 'aprovado' ELSE 'recusado' END), 'asset_terms', false,
    jsonb_build_object('asset_movement_id', movement.id));
  RETURN movement;
END;
$$;

CREATE OR REPLACE FUNCTION public.return_asset_company_loan(p_movement_id uuid)
RETURNS public.it_asset_company_movements LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor public.employees;
DECLARE movement public.it_asset_company_movements;
BEGIN
  SELECT * INTO actor FROM public.employees WHERE id = public.app_current_employee_id();
  SELECT * INTO movement FROM public.it_asset_company_movements WHERE id = p_movement_id FOR UPDATE;
  IF movement.id IS NULL OR movement.movement_type <> 'emprestimo' OR movement.status <> 'aprovado' THEN RAISE EXCEPTION 'Emprestimo indisponivel para devolucao'; END IF;
  IF actor.role <> 'admin' AND NOT (actor.role = 'gerente' AND actor.company_id IN (movement.owner_company_id, movement.destination_company_id)) THEN
    RAISE EXCEPTION 'Somente gestor das empresas envolvidas pode registrar a devolucao';
  END IF;
  IF EXISTS (SELECT 1 FROM public.it_asset_custody_terms WHERE asset_id = movement.asset_id AND kind = 'entrega' AND status = 'assinado') THEN
    RAISE EXCEPTION 'Registre primeiro a devolucao do colaborador';
  END IF;
  UPDATE public.it_asset_company_movements SET status = 'devolvido', returned_by = actor.id, returned_at = now() WHERE id = movement.id RETURNING * INTO movement;
  UPDATE public.it_assets SET current_company_id = movement.owner_company_id, updated_at = now() WHERE id = movement.asset_id;
  RETURN movement;
END;
$$;

ALTER TABLE public.it_asset_company_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "asset_company_movements_read" ON public.it_asset_company_movements FOR SELECT TO authenticated USING (public.app_has_min_role('supervisor'));

GRANT EXECUTE ON FUNCTION public.request_asset_company_movement(uuid, text, uuid, date, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decide_asset_company_movement(uuid, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.return_asset_company_loan(uuid) TO authenticated;

DO $$ BEGIN
  IF to_regprocedure('public.audit_tracked_changes()') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_audit_it_asset_company_movements ON public.it_asset_company_movements';
    EXECUTE 'CREATE TRIGGER trg_audit_it_asset_company_movements AFTER INSERT OR UPDATE OR DELETE ON public.it_asset_company_movements FOR EACH ROW EXECUTE FUNCTION public.audit_tracked_changes()';
  END IF;
END $$;
