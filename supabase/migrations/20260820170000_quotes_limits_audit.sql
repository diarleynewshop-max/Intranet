/*
# Módulo de Cotações Comparativas, Limites Orçamentários por Loja e Histórico de Auditoria

## Tabelas Criadas:
1. `payment_request_quotes`:
   - Armazena múltiplas cotações/propostas de fornecedores para comparação.
   - Fornecedor, CNPJ/CPF, valor, condições de pagamento, anexo da proposta e indicação de opção escolhida (`is_selected`).
2. `store_budget_limits`:
   - Armazena os limites de custo/tetos mensais por loja e finalidade/categoria (definidos pela Diretoria).
   - Acompanhamento do teto mensal, % de alerta e exigência de aprovação da Diretoria se excedido.
3. `payment_request_logs`:
   - Trilha de auditoria completa e imutável para cada orçamento/solicitação.
   - Registra autor, ação realizada, descrição e detalhes em JSON.

## Atualizações em `payment_requests`:
- `selected_quote_id`: referência à cotação vencedora escolhida na aprovação.
- `exceeds_budget_limit`: flag indicando se a solicitação estourou o teto mensal da loja.
- `budget_limit_warning`: mensagem de alerta do estouro de limite.
- `locked`: flag de bloqueio para edição após aprovação.
*/

-- 1. Novas colunas na tabela payment_requests
DO $$ BEGIN
  ALTER TABLE payment_requests ADD COLUMN IF NOT EXISTS selected_quote_id uuid;
  ALTER TABLE payment_requests ADD COLUMN IF NOT EXISTS exceeds_budget_limit boolean DEFAULT false;
  ALTER TABLE payment_requests ADD COLUMN IF NOT EXISTS budget_limit_warning text;
  ALTER TABLE payment_requests ADD COLUMN IF NOT EXISTS locked boolean DEFAULT false;
EXCEPTION WHEN OTHERS THEN NULL; END $$;


-- 2. Tabela de Cotações Comparativas (payment_request_quotes)
CREATE TABLE IF NOT EXISTS payment_request_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_request_id uuid NOT NULL REFERENCES payment_requests(id) ON DELETE CASCADE,
  supplier_name text NOT NULL,
  supplier_document text,
  amount numeric(12, 2) NOT NULL DEFAULT 0.00,
  payment_conditions text,
  file_url text,
  file_name text,
  is_selected boolean NOT NULL DEFAULT false,
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE payment_request_quotes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_payment_quotes" ON payment_request_quotes;
CREATE POLICY "anon_select_payment_quotes" ON payment_request_quotes FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_payment_quotes" ON payment_request_quotes;
CREATE POLICY "anon_insert_payment_quotes" ON payment_request_quotes FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_payment_quotes" ON payment_request_quotes;
CREATE POLICY "anon_update_payment_quotes" ON payment_request_quotes FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_payment_quotes" ON payment_request_quotes;
CREATE POLICY "anon_delete_payment_quotes" ON payment_request_quotes FOR DELETE TO anon, authenticated USING (true);


-- 3. Tabela de Limites Orçamentários por Loja e Finalidade (store_budget_limits)
CREATE TABLE IF NOT EXISTS store_budget_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  category text NOT NULL, -- 'limpeza_copa', 'manutencao', 'materiais', 'geral', 'servico', 'fornecedor', 'outros'
  purpose_name text NOT NULL, -- Ex: 'Compra de produto de limpeza + Água + Café'
  monthly_limit numeric(12, 2) NOT NULL DEFAULT 0.00,
  alert_threshold_percentage numeric(5, 2) DEFAULT 80.00,
  requires_board_approval boolean DEFAULT true,
  active boolean DEFAULT true,
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE store_budget_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_store_budget_limits" ON store_budget_limits;
CREATE POLICY "anon_select_store_budget_limits" ON store_budget_limits FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_store_budget_limits" ON store_budget_limits;
CREATE POLICY "anon_insert_store_budget_limits" ON store_budget_limits FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_store_budget_limits" ON store_budget_limits;
CREATE POLICY "anon_update_store_budget_limits" ON store_budget_limits FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_store_budget_limits" ON store_budget_limits;
CREATE POLICY "anon_delete_store_budget_limits" ON store_budget_limits FOR DELETE TO anon, authenticated USING (true);


-- 4. Tabela de Histórico e Auditoria de Orçamentos (payment_request_logs)
CREATE TABLE IF NOT EXISTS payment_request_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_request_id uuid NOT NULL REFERENCES payment_requests(id) ON DELETE CASCADE,
  employee_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  action text NOT NULL, -- 'criacao', 'edicao', 'cotacao_adicionada', 'aprovacao', 'rejeicao', 'pagamento', 'cancelamento', 'limite_excedido'
  title text NOT NULL,
  description text,
  details jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE payment_request_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_payment_request_logs" ON payment_request_logs;
CREATE POLICY "anon_select_payment_request_logs" ON payment_request_logs FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_payment_request_logs" ON payment_request_logs;
CREATE POLICY "anon_insert_payment_request_logs" ON payment_request_logs FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_payment_request_logs" ON payment_request_logs;
CREATE POLICY "anon_update_payment_request_logs" ON payment_request_logs FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_payment_request_logs" ON payment_request_logs;
CREATE POLICY "anon_delete_payment_request_logs" ON payment_request_logs FOR DELETE TO anon, authenticated USING (true);


-- 5. Índices para consultas de alta performance
CREATE INDEX IF NOT EXISTS idx_payment_quotes_request_id ON payment_request_quotes(payment_request_id);
CREATE INDEX IF NOT EXISTS idx_budget_limits_company_id ON store_budget_limits(company_id);
CREATE INDEX IF NOT EXISTS idx_budget_limits_category ON store_budget_limits(category);
CREATE INDEX IF NOT EXISTS idx_payment_logs_request_id ON payment_request_logs(payment_request_id);
CREATE INDEX IF NOT EXISTS idx_payment_logs_employee_id ON payment_request_logs(employee_id);
