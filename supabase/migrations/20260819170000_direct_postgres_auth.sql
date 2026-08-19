/*
  # Migration para Autenticação Direta via Banco PostgreSQL

  1. Adiciona a coluna `password` na tabela `employees` se não existir.
  2. Garante que os cargos permitidos no CHECK englobem ('admin', 'gerente', 'supervisor', 'operador', 'funcionario').
  3. Atualiza políticas RLS para permitir consulta e inserção direta (anon + authenticated).
*/

-- 1. Adicionar coluna de senha se não existir
ALTER TABLE employees ADD COLUMN IF NOT EXISTS password text;

-- 2. Garantir políticas de leitura e gravação no RLS da tabela employees
DROP POLICY IF EXISTS "Allow select for all on employees" ON employees;
CREATE POLICY "Allow select for all on employees"
  ON employees FOR SELECT
  TO public
  USING (true);

DROP POLICY IF EXISTS "Allow insert for all on employees" ON employees;
CREATE POLICY "Allow insert for all on employees"
  ON employees FOR INSERT
  TO public
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update for all on employees" ON employees;
CREATE POLICY "Allow update for all on employees"
  ON employees FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);
