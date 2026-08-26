/*
  Migration: Notificações Automáticas para Gerentes em Retiradas Inter-lojas (Daily Asset Checkouts)
*/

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
  v_owner_company_id uuid;
  v_owner_company_name text;
  v_recipient_company_name text;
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

  v_owner_company_id := COALESCE(v_asset.company_id, v_asset.current_company_id, v_recipient.company_id);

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
    v_owner_company_id,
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

  -- Disparar Notificação para Gerentes / Supervisores se for saída Inter-lojas
  IF v_owner_company_id IS NOT NULL AND v_recipient.company_id IS NOT NULL AND v_owner_company_id <> v_recipient.company_id THEN
    SELECT name INTO v_owner_company_name FROM public.companies WHERE id = v_owner_company_id;
    SELECT name INTO v_recipient_company_name FROM public.companies WHERE id = v_recipient.company_id;

    INSERT INTO public.notifications (employee_id, type, title, subtitle, target_view, read, metadata)
    SELECT
      e.id,
      'general',
      '🚨 Alerta: Retirada de Equipamento Inter-lojas',
      format('O ativo %s (%s) da unidade %s foi retirado por %s da unidade %s.',
        v_asset.asset_tag,
        v_asset.name,
        COALESCE(v_owner_company_name, 'sua loja'),
        v_recipient.name,
        COALESCE(v_recipient_company_name, 'outra filial')),
      'it_support',
      false,
      jsonb_build_object(
        'asset_id', v_asset.id,
        'checkout_id', v_checkout.id,
        'asset_tag', v_asset.asset_tag,
        'asset_name', v_asset.name,
        'recipient_id', v_recipient.id,
        'recipient_name', v_recipient.name,
        'owner_company_id', v_owner_company_id,
        'recipient_company_id', v_recipient.company_id
      )
    FROM public.employees e
    WHERE (e.company_id = v_owner_company_id AND e.role IN ('gerente', 'supervisor', 'admin'))
       OR e.role = 'admin';
  END IF;

  RETURN v_checkout;
END;
$$;
