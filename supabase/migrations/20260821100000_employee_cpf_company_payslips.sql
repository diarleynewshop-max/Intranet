-- ====================================================================
-- EXPANSÃO: CADASTRO COM CPF + RAZÃO SOCIAL E GESTÃO DE HOLERITES
-- ====================================================================

-- 1. Adicionar campos de CPF e Razão Social na tabela employees
ALTER TABLE employees ADD COLUMN IF NOT EXISTS cpf text;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS legal_company_name text;

-- 2. Adicionar campos na tabela companies (Razão Social e CNPJ)
ALTER TABLE companies ADD COLUMN IF NOT EXISTS legal_name text;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS cnpj text;

-- 3. Adicionar campos complementares na tabela dp_payslips
ALTER TABLE dp_payslips ADD COLUMN IF NOT EXISTS gross_amount numeric(12,2);
ALTER TABLE dp_payslips ADD COLUMN IF NOT EXISTS deductions_amount numeric(12,2);
ALTER TABLE dp_payslips ADD COLUMN IF NOT EXISTS employee_cpf text;
ALTER TABLE dp_payslips ADD COLUMN IF NOT EXISTS company_legal_name text;

-- Índices para buscas rápidas
CREATE INDEX IF NOT EXISTS idx_employees_cpf ON employees(cpf);
CREATE INDEX IF NOT EXISTS idx_dp_payslips_employee ON dp_payslips(employee_id);
CREATE INDEX IF NOT EXISTS idx_dp_payslips_ref_month ON dp_payslips(reference_month);
