/*
  # Cadastro publico com aprovacao manual

  Visitante nao cria acesso direto no Auth. Ele grava uma solicitacao publica
  em account_requests; o admin aprova na intranet e o colaborador entra como
  funcionario usando o mesmo e-mail pelo Google.
*/

ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS account_status text NOT NULL DEFAULT 'aprovado',
  ADD COLUMN IF NOT EXISTS signup_company_name text,
  ADD COLUMN IF NOT EXISTS signup_company_cnpj text,
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'employees_account_status_check'
       AND conrelid = 'public.employees'::regclass
  ) THEN
    ALTER TABLE employees
      ADD CONSTRAINT employees_account_status_check
      CHECK (account_status IN ('pendente', 'aprovado', 'rejeitado'));
  END IF;
END $$;

UPDATE employees
   SET account_status = 'aprovado'
 WHERE account_status IS NULL;

CREATE INDEX IF NOT EXISTS idx_employees_account_status
  ON employees (account_status);

CREATE TABLE IF NOT EXISTS account_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  company_name text NOT NULL,
  company_cnpj text NOT NULL,
  cpf text NOT NULL,
  birth_date date NOT NULL,
  position text NOT NULL,
  status text NOT NULL DEFAULT 'pendente'
    CHECK (status IN ('pendente', 'aprovado', 'rejeitado')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_notes text,
  created_employee_id uuid REFERENCES employees(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_account_requests_pending_email
  ON account_requests (lower(email))
  WHERE status = 'pendente';

CREATE INDEX IF NOT EXISTS idx_account_requests_status_requested
  ON account_requests (status, requested_at);

ALTER TABLE account_requests ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon;
GRANT INSERT ON account_requests TO anon;
GRANT SELECT, INSERT, UPDATE ON account_requests TO authenticated;

DROP POLICY IF EXISTS "account_requests_insert_public" ON account_requests;
CREATE POLICY "account_requests_insert_public" ON account_requests
  FOR INSERT TO anon
  WITH CHECK (
    status = 'pendente'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND created_employee_id IS NULL
    AND length(regexp_replace(company_cnpj, '\D', '', 'g')) = 14
    AND length(regexp_replace(cpf, '\D', '', 'g')) = 11
  );

DROP POLICY IF EXISTS "account_requests_admin_select" ON account_requests;
CREATE POLICY "account_requests_admin_select" ON account_requests
  FOR SELECT TO authenticated
  USING (app_is_admin());

DROP POLICY IF EXISTS "account_requests_admin_update" ON account_requests;
CREATE POLICY "account_requests_admin_update" ON account_requests
  FOR UPDATE TO authenticated
  USING (app_is_admin())
  WITH CHECK (app_is_admin());

CREATE OR REPLACE FUNCTION public.app_current_employee_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT id FROM public.employees WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.app_current_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT role
    FROM public.employees
   WHERE user_id = auth.uid()
     AND account_status = 'aprovado'
   LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  existing_id uuid;
  clean_email text := lower(trim(NEW.email));
BEGIN
  SELECT id INTO existing_id
    FROM public.employees
   WHERE lower(email) = clean_email
   LIMIT 1;

  IF existing_id IS NOT NULL THEN
    UPDATE public.employees
       SET user_id = NEW.id,
           email = clean_email
     WHERE id = existing_id
       AND user_id IS DISTINCT FROM NEW.id;
  ELSE
    INSERT INTO public.employees (
      user_id,
      email,
      name,
      role,
      department,
      account_status
    )
    VALUES (
      NEW.id,
      clean_email,
      COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''), split_part(clean_email, '@', 1)),
      'funcionario',
      COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'department'), ''), 'Geral'),
      'pendente'
    );
  END IF;

  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.protect_employee_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_admin() THEN
    RETURN NEW;
  END IF;

  NEW.role                := OLD.role;
  NEW.user_id             := OLD.user_id;
  NEW.company_id          := OLD.company_id;
  NEW.email               := OLD.email;
  NEW.account_status      := OLD.account_status;
  NEW.signup_company_name := OLD.signup_company_name;
  NEW.signup_company_cnpj := OLD.signup_company_cnpj;
  NEW.approved_by         := OLD.approved_by;
  NEW.approved_at         := OLD.approved_at;
  RETURN NEW;
END $$;

DROP POLICY IF EXISTS "employees_select" ON employees;
CREATE POLICY "employees_select" ON employees
  FOR SELECT TO authenticated
  USING (
    account_status = 'aprovado'
    OR app_is_self(id)
    OR app_is_admin()
  );
