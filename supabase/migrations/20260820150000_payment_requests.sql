/*
# Módulo de Pagamentos e Orçamentos com Quebra por Loja, Assinatura Digital e Comprovantes

## Tabelas Criadas:
1. `payment_requests`:
   - Armazena as solicitações de orçamento e pagamentos
   - Contém dados do pagamento, anexos (orçamento/nota e comprovante), aprovador, pagador, assinatura digital e status.
2. `payment_request_splits`:
   - Armazena a quebra/rateio do valor por loja (centro de custo / empresas).
3. `payment_request_stakeholders`:
   - Armazena as pessoas envolvidas/marcadas na solicitação para receberem notificações e acompanharem.
4. `payment_request_comments`:
   - Linha do tempo e mensagens internas de cada orçamento/solicitação.
5. Atualização na tabela `notifications` para aceitar `type = 'payment'`.
*/

-- 1. Create payment_requests table
CREATE TABLE IF NOT EXISTS payment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'fornecedor',
  total_amount numeric(12, 2) NOT NULL DEFAULT 0.00,
  due_date date NOT NULL,
  payment_method text NOT NULL DEFAULT 'pix',
  pix_key text,
  pix_key_type text,
  barcode text,
  bank_info text,
  invoice_url text,
  invoice_file_name text,
  receipt_url text,
  receipt_file_name text,
  status text NOT NULL DEFAULT 'pendente_aprovacao' CHECK (status IN ('rascunho', 'pendente_aprovacao', 'aprovado', 'pago', 'rejeitado', 'cancelado')),
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  approver_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  payer_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  approved_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  approved_at timestamptz,
  approval_signature text,
  approval_notes text,
  rejection_reason text,
  paid_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  paid_at timestamptz,
  payment_notes text,
  payment_proof_auth text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE payment_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_payment_requests" ON payment_requests;
CREATE POLICY "anon_select_payment_requests" ON payment_requests FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_payment_requests" ON payment_requests;
CREATE POLICY "anon_insert_payment_requests" ON payment_requests FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_payment_requests" ON payment_requests;
CREATE POLICY "anon_update_payment_requests" ON payment_requests FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_payment_requests" ON payment_requests;
CREATE POLICY "anon_delete_payment_requests" ON payment_requests FOR DELETE TO anon, authenticated USING (true);


-- 2. Create payment_request_splits table (Quebra por Loja)
CREATE TABLE IF NOT EXISTS payment_request_splits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_request_id uuid NOT NULL REFERENCES payment_requests(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  amount numeric(12, 2) NOT NULL DEFAULT 0.00,
  percentage numeric(5, 2) DEFAULT 0.00,
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE payment_request_splits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_payment_splits" ON payment_request_splits;
CREATE POLICY "anon_select_payment_splits" ON payment_request_splits FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_payment_splits" ON payment_request_splits;
CREATE POLICY "anon_insert_payment_splits" ON payment_request_splits FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_payment_splits" ON payment_request_splits;
CREATE POLICY "anon_update_payment_splits" ON payment_request_splits FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_payment_splits" ON payment_request_splits;
CREATE POLICY "anon_delete_payment_splits" ON payment_request_splits FOR DELETE TO anon, authenticated USING (true);


-- 3. Create payment_request_stakeholders table (Pessoas Envolvidas)
CREATE TABLE IF NOT EXISTS payment_request_stakeholders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_request_id uuid NOT NULL REFERENCES payment_requests(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  role_in_payment text NOT NULL DEFAULT 'stakeholder',
  created_at timestamptz DEFAULT now(),
  UNIQUE (payment_request_id, employee_id)
);

ALTER TABLE payment_request_stakeholders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_payment_stakeholders" ON payment_request_stakeholders;
CREATE POLICY "anon_select_payment_stakeholders" ON payment_request_stakeholders FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_payment_stakeholders" ON payment_request_stakeholders;
CREATE POLICY "anon_insert_payment_stakeholders" ON payment_request_stakeholders FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_payment_stakeholders" ON payment_request_stakeholders;
CREATE POLICY "anon_delete_payment_stakeholders" ON payment_request_stakeholders FOR DELETE TO anon, authenticated USING (true);


-- 4. Create payment_request_comments table (Mensagens / Histórico)
CREATE TABLE IF NOT EXISTS payment_request_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_request_id uuid NOT NULL REFERENCES payment_requests(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE payment_request_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_payment_comments" ON payment_request_comments;
CREATE POLICY "anon_select_payment_comments" ON payment_request_comments FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_payment_comments" ON payment_request_comments;
CREATE POLICY "anon_insert_payment_comments" ON payment_request_comments FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_payment_comments" ON payment_request_comments;
CREATE POLICY "anon_delete_payment_comments" ON payment_request_comments FOR DELETE TO anon, authenticated USING (true);


-- 5. Update notifications check constraint to include 'payment'
DO $$ BEGIN
  ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
  ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
    CHECK (type IN ('event', 'announcement', 'chat', 'general', 'payment'));
EXCEPTION WHEN OTHERS THEN NULL; END $$;


-- 6. Indexes for high performance querying
CREATE INDEX IF NOT EXISTS idx_payment_requests_status ON payment_requests(status);
CREATE INDEX IF NOT EXISTS idx_payment_requests_created_by ON payment_requests(created_by);
CREATE INDEX IF NOT EXISTS idx_payment_requests_approver_id ON payment_requests(approver_id);
CREATE INDEX IF NOT EXISTS idx_payment_requests_payer_id ON payment_requests(payer_id);
CREATE INDEX IF NOT EXISTS idx_payment_requests_due_date ON payment_requests(due_date);
CREATE INDEX IF NOT EXISTS idx_payment_splits_request_id ON payment_request_splits(payment_request_id);
CREATE INDEX IF NOT EXISTS idx_payment_splits_company_id ON payment_request_splits(company_id);
CREATE INDEX IF NOT EXISTS idx_payment_stakeholders_request_id ON payment_request_stakeholders(payment_request_id);
CREATE INDEX IF NOT EXISTS idx_payment_stakeholders_employee_id ON payment_request_stakeholders(employee_id);
CREATE INDEX IF NOT EXISTS idx_payment_comments_request_id ON payment_request_comments(payment_request_id);
