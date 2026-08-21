/*
  # Isolamento do CPF (LGPD)

  `employees` precisa ser legível por todo colaborador autenticado — é o
  diretório interno que alimenta chat, organograma e aniversários. RLS é
  row-level, não column-level: enquanto o CPF morar nessa tabela, ele vaza
  junto com o nome.

  Por isso o CPF sai de `employees` e passa a viver em `employee_confidential`,
  uma tabela com política própria: cada um vê o próprio, e o DP/RH
  (supervisor+, mesmo nível de manage_dp/manage_payslips) vê todos.

  Razão social (`legal_company_name`) permanece em `employees`: é dado da
  empresa, não documento pessoal.

  Observação: `dp_payslips.employee_cpf` e `employee_dependents.cpf` continuam
  onde estão — as duas tabelas já são restritas a dono + RH.
*/

CREATE TABLE IF NOT EXISTS employee_confidential (
  employee_id uuid PRIMARY KEY REFERENCES employees(id) ON DELETE CASCADE,
  cpf text,
  updated_at timestamptz DEFAULT now(),
  updated_by uuid REFERENCES employees(id) ON DELETE SET NULL
);

-- Move os CPFs já cadastrados antes de derrubar a coluna.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'employees' AND column_name = 'cpf'
  ) THEN
    INSERT INTO employee_confidential (employee_id, cpf)
    SELECT id, cpf FROM employees WHERE cpf IS NOT NULL
    ON CONFLICT (employee_id) DO NOTHING;
  END IF;
END $$;

/*
  O trigger de proteção citava NEW.cpf; recriado sem essa linha, senão o
  DROP COLUMN abaixo deixa a função quebrada em tempo de execução.
*/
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

  NEW.role       := OLD.role;
  NEW.user_id    := OLD.user_id;
  NEW.company_id := OLD.company_id;
  NEW.email      := OLD.email;
  RETURN NEW;
END $$;

ALTER TABLE employees DROP COLUMN IF EXISTS cpf;

-- --- Acesso -----------------------------------------------------------------
ALTER TABLE employee_confidential ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON employee_confidential FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON employee_confidential TO authenticated;

-- O colaborador vê o próprio documento; DP/RH vê todos.
CREATE POLICY "employee_confidential_select" ON employee_confidential
  FOR SELECT TO authenticated
  USING (app_is_self(employee_id) OR app_has_min_role('supervisor'));

-- Cadastrar/alterar CPF é exclusivo do DP/RH.
CREATE POLICY "employee_confidential_insert" ON employee_confidential
  FOR INSERT TO authenticated WITH CHECK (app_has_min_role('supervisor'));
CREATE POLICY "employee_confidential_update" ON employee_confidential
  FOR UPDATE TO authenticated
  USING (app_has_min_role('supervisor')) WITH CHECK (app_has_min_role('supervisor'));
CREATE POLICY "employee_confidential_delete" ON employee_confidential
  FOR DELETE TO authenticated USING (app_is_admin());

CREATE INDEX IF NOT EXISTS idx_employee_confidential_cpf
  ON employee_confidential (cpf);
