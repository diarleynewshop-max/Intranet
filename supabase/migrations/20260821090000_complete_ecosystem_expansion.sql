-- ==========================================================
-- Migração: Expansão do Ecossistema Interligado Órbita Intranet
-- Módulos: DP Avançado, TI Helpdesk, Benefícios & Reembolsos,
--          RH Treinamentos & Organograma, GRIS Denúncias & POPs,
--          Kudos & Reconhecimento, Diretoria OKRs
-- ==========================================================

-- 1. DP: FÉRIAS (dp_vacation_requests)
CREATE TABLE IF NOT EXISTS dp_vacation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  days_count integer NOT NULL,
  period_type text NOT NULL DEFAULT 'integral' CHECK (period_type IN ('integral', '1_periodo', '2_periodo', '3_periodo')),
  sell_days boolean DEFAULT false, -- abono pecuniário (venda de 10 dias)
  advance_thirteenth boolean DEFAULT false, -- adiantamento do 13º
  reason text,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aprovado_gestor', 'aprovado_dp', 'reprovado')),
  approved_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  feedback text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE dp_vacation_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_dp_vacation_requests" ON dp_vacation_requests;
CREATE POLICY "anon_all_dp_vacation_requests" ON dp_vacation_requests FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 2. DP: HOLERITES DIGITAIS (dp_payslips)
CREATE TABLE IF NOT EXISTS dp_payslips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  reference_month text NOT NULL, -- '2026-08'
  payslip_type text NOT NULL DEFAULT 'mensal' CHECK (payslip_type IN ('mensal', 'adiantamento', 'decimo_terceiro', 'ferias', 'irpf')),
  file_url text NOT NULL,
  file_name text NOT NULL,
  net_amount numeric(12,2),
  read_at timestamptz,
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE dp_payslips ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_dp_payslips" ON dp_payslips;
CREATE POLICY "anon_all_dp_payslips" ON dp_payslips FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 3. DP: EPIs & EQUIPAMENTOS (dp_epi_assignments)
CREATE TABLE IF NOT EXISTS dp_epi_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  item_name text NOT NULL,
  ca_number text, -- Certificado de Aprovação do MTE
  quantity integer NOT NULL DEFAULT 1,
  delivery_date date NOT NULL DEFAULT CURRENT_DATE,
  return_date date,
  status text NOT NULL DEFAULT 'em_uso' CHECK (status IN ('em_uso', 'devolvido', 'danificado', 'descartado')),
  signature_url text,
  signed_at timestamptz,
  notes text,
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE dp_epi_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_dp_epi_assignments" ON dp_epi_assignments;
CREATE POLICY "anon_all_dp_epi_assignments" ON dp_epi_assignments FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 4. TI: CHAMADOS & HELPDESK (it_tickets)
CREATE TABLE IF NOT EXISTS it_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number serial UNIQUE,
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL CHECK (category IN ('hardware', 'software', 'rede', 'email', 'impressora', 'acessos', 'outros')),
  priority text NOT NULL DEFAULT 'media' CHECK (priority IN ('baixa', 'media', 'alta', 'critica')),
  status text NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto', 'em_atendimento', 'aguardando_usuario', 'resolvido', 'cancelado')),
  requester_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  assigned_to uuid REFERENCES employees(id) ON DELETE SET NULL,
  company_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  attachment_url text,
  resolution_notes text,
  rating integer CHECK (rating >= 1 AND rating <= 5),
  rating_feedback text,
  created_at timestamptz DEFAULT now(),
  resolved_at timestamptz,
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE it_tickets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_it_tickets" ON it_tickets;
CREATE POLICY "anon_all_it_tickets" ON it_tickets FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- MENSAGENS DO CHAMADO (it_ticket_messages)
CREATE TABLE IF NOT EXISTS it_ticket_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES it_tickets(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  message text NOT NULL,
  attachment_url text,
  is_internal boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE it_ticket_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_it_ticket_messages" ON it_ticket_messages;
CREATE POLICY "anon_all_it_ticket_messages" ON it_ticket_messages FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 5. TI: ATIVOS & INVENTÁRIO (it_assets)
CREATE TABLE IF NOT EXISTS it_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_tag text NOT NULL UNIQUE, -- Patrimônio ex: PAT-0102
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('notebook', 'desktop', 'monitor', 'celular', 'chip', 'impressora', 'rede', 'outro')),
  brand_model text,
  serial_number text,
  assigned_to uuid REFERENCES employees(id) ON DELETE SET NULL,
  company_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'disponivel' CHECK (status IN ('em_uso', 'disponivel', 'manutencao', 'descartado')),
  purchase_date date,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE it_assets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_it_assets" ON it_assets;
CREATE POLICY "anon_all_it_assets" ON it_assets FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 6. TI: STATUS PAGE DOS SISTEMAS (it_system_status)
CREATE TABLE IF NOT EXISTS it_system_status (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_name text NOT NULL,
  category text NOT NULL DEFAULT 'core' CHECK (category IN ('core', 'lojas', 'comunicacao', 'infra')),
  status text NOT NULL DEFAULT 'operacional' CHECK (status IN ('operacional', 'degradado', 'instabilidade', 'manutencao')),
  uptime_percent numeric(4,1) DEFAULT 99.9,
  incident_message text,
  updated_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE it_system_status ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_it_system_status" ON it_system_status;
CREATE POLICY "anon_all_it_system_status" ON it_system_status FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 7. BENEFÍCIOS: REEMBOLSOS DE DESPESAS (benefit_reimbursements)
CREATE TABLE IF NOT EXISTS benefit_reimbursements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  company_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('combustivel_km', 'alimentacao', 'estacionamento_pedagio', 'hospedagem', 'cursos', 'outros')),
  amount numeric(12,2) NOT NULL,
  km_distance numeric(8,1),
  origin_dest text,
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  receipt_url text,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aprovado_gestor', 'pago', 'rejeitado')),
  approved_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  paid_at timestamptz,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE benefit_reimbursements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_benefit_reimbursements" ON benefit_reimbursements;
CREATE POLICY "anon_all_benefit_reimbursements" ON benefit_reimbursements FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 8. BENEFÍCIOS: CLUBE DE PARCEIROS & CUPONS (benefit_partners)
CREATE TABLE IF NOT EXISTS benefit_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('saude', 'educacao', 'alimentacao', 'lazer', 'servicos')),
  discount_description text NOT NULL,
  coupon_code text,
  website_url text,
  logo_url text,
  rules text,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE benefit_partners ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_benefit_partners" ON benefit_partners;
CREATE POLICY "anon_all_benefit_partners" ON benefit_partners FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 9. RH: TREINAMENTOS & UNIVERSIDADE CORPORATIVA (rh_trainings)
CREATE TABLE IF NOT EXISTS rh_trainings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('onboarding', 'vendas', 'lideranca', 'seguranca', 'sistemas', 'institucional')),
  description text NOT NULL,
  cover_url text,
  video_url text,
  doc_url text,
  duration_minutes integer DEFAULT 15,
  target_role text,
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE rh_trainings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_rh_trainings" ON rh_trainings;
CREATE POLICY "anon_all_rh_trainings" ON rh_trainings FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- INSCRIÇÕES E PROGRESSO EM TREINAMENTOS (rh_training_enrollments)
CREATE TABLE IF NOT EXISTS rh_training_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  training_id uuid NOT NULL REFERENCES rh_trainings(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  progress_percent integer DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
  completed boolean DEFAULT false,
  score integer,
  completed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  UNIQUE(training_id, employee_id)
);
ALTER TABLE rh_training_enrollments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_rh_training_enrollments" ON rh_training_enrollments;
CREATE POLICY "anon_all_rh_training_enrollments" ON rh_training_enrollments FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 10. GRIS: CANAL DE DENÚNCIAS ANÔNIMO (gris_whistleblower_reports)
CREATE TABLE IF NOT EXISTS gris_whistleblower_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocol_code text NOT NULL UNIQUE, -- Ex: DEN-8921-X4
  topic text NOT NULL CHECK (topic IN ('assedio', 'fraude', 'discriminacao', 'seguranca', 'desvio_conduta', 'outro')),
  description text NOT NULL,
  involved_parties text,
  evidence_url text,
  status text NOT NULL DEFAULT 'recebido' CHECK (status IN ('recebido', 'em_analise', 'investigacao', 'concluido')),
  resolution_notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE gris_whistleblower_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_gris_whistleblower_reports" ON gris_whistleblower_reports;
CREATE POLICY "anon_all_gris_whistleblower_reports" ON gris_whistleblower_reports FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS gris_whistleblower_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES gris_whistleblower_reports(id) ON DELETE CASCADE,
  sender_type text NOT NULL CHECK (sender_type IN ('denunciante', 'comite')),
  message text NOT NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE gris_whistleblower_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_gris_whistleblower_messages" ON gris_whistleblower_messages;
CREATE POLICY "anon_all_gris_whistleblower_messages" ON gris_whistleblower_messages FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 11. GRIS: REPOSITÓRIO DE POPs & POLÍTICAS (gris_standard_procedures)
CREATE TABLE IF NOT EXISTS gris_standard_procedures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE, -- POP-OP-001
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('operacoes', 'lojas', 'financeiro', 'rh', 'ti', 'seguranca', 'compliance')),
  version text NOT NULL DEFAULT '1.0',
  document_url text NOT NULL,
  summary text,
  is_mandatory boolean DEFAULT true,
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE gris_standard_procedures ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_gris_standard_procedures" ON gris_standard_procedures;
CREATE POLICY "anon_all_gris_standard_procedures" ON gris_standard_procedures FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- CONFIRMAÇÕES DE LEITURA DE POPs
CREATE TABLE IF NOT EXISTS gris_procedure_acknowledgments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  procedure_id uuid NOT NULL REFERENCES gris_standard_procedures(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  acknowledged_at timestamptz DEFAULT now(),
  signature_url text,
  UNIQUE(procedure_id, employee_id)
);
ALTER TABLE gris_procedure_acknowledgments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_gris_procedure_acknowledgments" ON gris_procedure_acknowledgments;
CREATE POLICY "anon_all_gris_procedure_acknowledgments" ON gris_procedure_acknowledgments FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 12. COMUNICAÇÃO: KUDOS & RECONHECIMENTO (corporate_kudos)
CREATE TABLE IF NOT EXISTS corporate_kudos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  core_value text NOT NULL CHECK (core_value IN ('inovacao', 'uniao', 'foco_cliente', 'agilidade', 'excelencia', 'resiliencia')),
  message text NOT NULL,
  badge_icon text DEFAULT 'Award',
  created_at timestamptz DEFAULT now()
);
ALTER TABLE corporate_kudos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_corporate_kudos" ON corporate_kudos;
CREATE POLICY "anon_all_corporate_kudos" ON corporate_kudos FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 13. DIRETORIA: OKRs & METAS ESTRATÉGICAS (executive_okrs)
CREATE TABLE IF NOT EXISTS executive_okrs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle text NOT NULL DEFAULT '2026-Q3' CHECK (cycle IN ('2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4', '2026-ANUAL')),
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('financeiro', 'expansao', 'clientes', 'pessoas', 'operacoes')),
  owner_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  company_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  target_value numeric(12,2) NOT NULL,
  current_value numeric(12,2) NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT '%', -- '%', 'R$', 'qtd', 'lojas'
  progress_percent integer DEFAULT 0,
  status text NOT NULL DEFAULT 'no_prazo' CHECK (status IN ('no_prazo', 'atencao', 'em_risco', 'concluido')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE executive_okrs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_executive_okrs" ON executive_okrs;
CREATE POLICY "anon_all_executive_okrs" ON executive_okrs FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Inserção de dados iniciais de exemplo para Status de Sistemas
INSERT INTO it_system_status (service_name, category, status, uptime_percent, incident_message)
VALUES 
  ('ERP Corporativo & Faturamento', 'core', 'operacional', 99.9, 'Todos os serviços em operação normal.'),
  ('PDVs & Caixas das Lojas', 'lojas', 'operacional', 99.8, 'Sincronização em tempo real.'),
  ('Servidor de E-mails & Chat Órbita', 'comunicacao', 'operacional', 100.0, 'Operando normalmente.'),
  ('Conexão Link Principal & VPN', 'infra', 'operacional', 99.95, 'Latência estável.')
ON CONFLICT DO NOTHING;
