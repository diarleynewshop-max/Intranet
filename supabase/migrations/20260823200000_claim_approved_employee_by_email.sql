/*
  # Link automatico de Auth Google com colaborador aprovado

  Caso o auth.user ja exista antes da aprovacao manual, o trigger
  handle_new_auth_user nao roda de novo. Esta RPC permite que o usuario
  autenticado vincule apenas um employee aprovado com o mesmo e-mail do JWT.
*/

CREATE OR REPLACE FUNCTION public.protect_employee_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  jwt_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
BEGIN
  IF public.app_is_admin() THEN
    RETURN NEW;
  END IF;

  IF NOT (
    OLD.user_id IS NULL
    AND NEW.user_id = auth.uid()
    AND OLD.account_status = 'aprovado'
    AND lower(OLD.email) = jwt_email
  ) THEN
    NEW.user_id := OLD.user_id;
  END IF;

  NEW.role                := OLD.role;
  NEW.company_id          := OLD.company_id;
  NEW.email               := OLD.email;
  NEW.account_status      := OLD.account_status;
  NEW.signup_company_name := OLD.signup_company_name;
  NEW.signup_company_cnpj := OLD.signup_company_cnpj;
  NEW.approved_by         := OLD.approved_by;
  NEW.approved_at         := OLD.approved_at;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.claim_approved_employee_by_email()
RETURNS public.employees
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  clean_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  claimed public.employees;
BEGIN
  IF auth.uid() IS NULL OR clean_email = '' THEN
    RETURN NULL;
  END IF;

  UPDATE public.employees
     SET user_id = auth.uid()
   WHERE lower(email) = clean_email
     AND account_status = 'aprovado'
     AND (user_id IS NULL OR user_id = auth.uid())
   RETURNING * INTO claimed;

  RETURN claimed;
END $$;

REVOKE ALL ON FUNCTION public.claim_approved_employee_by_email() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_approved_employee_by_email() TO authenticated;
