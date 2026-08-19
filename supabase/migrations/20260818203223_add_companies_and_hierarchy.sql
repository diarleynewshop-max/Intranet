/*
# Adicionar estrutura de Empresas (Lojas) com Hierarquia

## Visão Geral
Cria a tabela `companies` para representar lojas/filiais da empresa.
Adiciona `company_id` na tabela `employees` para vincular cada funcionário a uma loja.
Expande os níveis de hierarquia para suportar: admin (global), gerente, supervisor, operador.

## Mudanças

### Nova tabela: companies
- id (uuid, pk)
- name (text, not null) - Nome da loja (ex: "Loja 1")
- code (text, unique) - Código da loja (ex: "LOJA-001")
- address (text) - Endereço opcional
- created_at (timestamp)

### Modificação: employees
- Adiciona coluna `company_id` (uuid, FK para companies, nullable)
- Adiciona coluna `position` (text) - Cargo específico (ex: "Gerente Loja 1")
- Expande o CHECK de `role` para incluir 'supervisor' e 'operador'
- O role 'funcionario' continua válido para compatibilidade

### Security
- RLS habilitado em companies (anon + authenticated, single-tenant)
- Políticas CRUD abertas para companies
*/

-- Companies table
CREATE TABLE IF NOT EXISTS companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text UNIQUE,
  address text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_companies" ON companies;
CREATE POLICY "anon_select_companies" ON companies FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_companies" ON companies;
CREATE POLICY "anon_insert_companies" ON companies FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_companies" ON companies;
CREATE POLICY "anon_update_companies" ON companies FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_companies" ON companies;
CREATE POLICY "anon_delete_companies" ON companies FOR DELETE TO anon, authenticated USING (true);

-- Add company_id to employees
DO $$ BEGIN
  ALTER TABLE employees ADD COLUMN IF NOT EXISTS company_id uuid REFERENCES companies(id) ON DELETE SET NULL;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- Add position column
DO $$ BEGIN
  ALTER TABLE employees ADD COLUMN IF NOT EXISTS position text;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- Expand role CHECK constraint to include supervisor and operador
DO $$ BEGIN
  ALTER TABLE employees DROP CONSTRAINT IF EXISTS employees_role_check;
  ALTER TABLE employees ADD CONSTRAINT employees_role_check
    CHECK (role IN ('admin', 'gerente', 'supervisor', 'operador', 'funcionario'));
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- Index
CREATE INDEX IF NOT EXISTS idx_employees_company_id ON employees (company_id);

-- Seed: create a default company and link existing admin
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM companies LIMIT 1) THEN
    INSERT INTO companies (name, code, address)
    VALUES ('Matriz', 'MATRIZ-001', 'Sede');
  END IF;
END $$;

-- Link existing employees without company to the first company
UPDATE employees SET company_id = (SELECT id FROM companies LIMIT 1) WHERE company_id IS NULL;