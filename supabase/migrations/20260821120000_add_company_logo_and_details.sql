/*
# Adicionar Suporte a Logotipo e Dados Corporativos em Empresas (Lojas)

## Visão Geral
Adiciona suporte a `logo_url`, `legal_name`, `cnpj`, `phone` e `email` na tabela `companies`.
*/

DO $$ BEGIN
  ALTER TABLE companies ADD COLUMN IF NOT EXISTS logo_url text;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE companies ADD COLUMN IF NOT EXISTS legal_name text;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE companies ADD COLUMN IF NOT EXISTS cnpj text;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE companies ADD COLUMN IF NOT EXISTS phone text;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE companies ADD COLUMN IF NOT EXISTS email text;
EXCEPTION WHEN OTHERS THEN NULL; END $$;
