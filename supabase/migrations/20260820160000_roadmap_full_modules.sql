/*
# Roadmap Completo - Todos os Setores da Órbita Intranet

Módulos incluídos nesta migration:
1. Comunicação & Endomarketing (Aniversários, Admissão, Campanhas e Banners)
2. RH - Recursos Humanos (Vagas Internas, Candidaturas e Desligamentos/Offboarding)
3. DP - Departamento Pessoal (Ponto Eletrônico, Atestados Médicos e Ajustes de Ponto)
4. Benefícios (VR/VA, VT, Plano de Saúde e Dependentes)
5. Diretoria (Painel Executivo e Atas Confidenciais)
6. GRIS - Gestão de Riscos (Matriz de Riscos, Não Conformidades 5W2H e Auditorias)
*/

-- ==========================================
-- 1. EXPANSÃO DE EMPLOYEES & COMUNICAÇÃO
-- ==========================================
DO $$ BEGIN
  ALTER TABLE employees ADD COLUMN IF NOT EXISTS birth_date date;
  ALTER TABLE employees ADD COLUMN IF NOT EXISTS admission_date date;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- Tabela de Campanhas e Banners de Endomarketing
CREATE TABLE IF NOT EXISTS campaign_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subtitle text,
  banner_url text,
  campaign_type text NOT NULL DEFAULT 'geral', -- 'outubro_rosa', 'novembro_azul', 'natal', 'geral', 'treinamento'
  active boolean NOT NULL DEFAULT true,
  start_date date,
  end_date date,
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE campaign_banners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_campaign_banners" ON campaign_banners;
CREATE POLICY "anon_select_campaign_banners" ON campaign_banners FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_campaign_banners" ON campaign_banners;
CREATE POLICY "anon_insert_campaign_banners" ON campaign_banners FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_campaign_banners" ON campaign_banners;
CREATE POLICY "anon_update_campaign_banners" ON campaign_banners FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_campaign_banners" ON campaign_banners;
CREATE POLICY "anon_delete_campaign_banners" ON campaign_banners FOR DELETE TO anon, authenticated USING (true);


-- ==========================================
-- 2. RH - RECURSOS HUMANOS
-- ==========================================

-- Vagas Internas
CREATE TABLE IF NOT EXISTS job_postings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  department text NOT NULL,
  company_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  description text NOT NULL,
  requirements text,
  salary_range text,
  status text NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'em_processo', 'encerrada', 'cancelada')),
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE job_postings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_job_postings" ON job_postings;
CREATE POLICY "anon_select_job_postings" ON job_postings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_job_postings" ON job_postings;
CREATE POLICY "anon_insert_job_postings" ON job_postings FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_job_postings" ON job_postings;
CREATE POLICY "anon_update_job_postings" ON job_postings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_job_postings" ON job_postings;
CREATE POLICY "anon_delete_job_postings" ON job_postings FOR DELETE TO anon, authenticated USING (true);

-- Candidaturas Internas
CREATE TABLE IF NOT EXISTS job_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  cover_letter text,
  resume_url text,
  stage text NOT NULL DEFAULT 'triagem' CHECK (stage IN ('triagem', 'entrevista_gestor', 'teste_pratico', 'aprovado', 'reprovado')),
  feedback text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(job_id, employee_id)
);
ALTER TABLE job_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_job_applications" ON job_applications;
CREATE POLICY "anon_select_job_applications" ON job_applications FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_job_applications" ON job_applications;
CREATE POLICY "anon_insert_job_applications" ON job_applications FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_job_applications" ON job_applications;
CREATE POLICY "anon_update_job_applications" ON job_applications FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_job_applications" ON job_applications;
CREATE POLICY "anon_delete_job_applications" ON job_applications FOR DELETE TO anon, authenticated USING (true);

-- Desligamentos / Offboarding
CREATE TABLE IF NOT EXISTS offboarding_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  requested_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  reason text NOT NULL,
  last_working_day date NOT NULL,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'em_andamento', 'concluido', 'cancelado')),
  interview_feedback text,
  checklist jsonb NOT NULL DEFAULT '{"cracha_devolvido": false, "notebook_devolvido": false, "celular_devolvido": false, "acessos_revogados": false, "uniforme_devolvido": false}'::jsonb,
  signed_termination_url text,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE offboarding_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_offboarding_requests" ON offboarding_requests;
CREATE POLICY "anon_select_offboarding_requests" ON offboarding_requests FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_offboarding_requests" ON offboarding_requests;
CREATE POLICY "anon_insert_offboarding_requests" ON offboarding_requests FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_offboarding_requests" ON offboarding_requests;
CREATE POLICY "anon_update_offboarding_requests" ON offboarding_requests FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_offboarding_requests" ON offboarding_requests;
CREATE POLICY "anon_delete_offboarding_requests" ON offboarding_requests FOR DELETE TO anon, authenticated USING (true);


-- ==========================================
-- 3. DP - DEPARTAMENTO PESSOAL
-- ==========================================

-- Registros de Ponto Eletrônico
CREATE TABLE IF NOT EXISTS time_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  record_date date NOT NULL DEFAULT CURRENT_DATE,
  clock_in_1 timestamptz,
  clock_out_1 timestamptz,
  clock_in_2 timestamptz,
  clock_out_2 timestamptz,
  total_minutes integer DEFAULT 0,
  location_lat double precision,
  location_lng double precision,
  photo_url text,
  status text NOT NULL DEFAULT 'normal' CHECK (status IN ('normal', 'ajuste_solicitado', 'aprovado_gestor', 'rejeitado')),
  notes text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, record_date)
);
ALTER TABLE time_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_time_records" ON time_records;
CREATE POLICY "anon_select_time_records" ON time_records FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_time_records" ON time_records;
CREATE POLICY "anon_insert_time_records" ON time_records FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_time_records" ON time_records;
CREATE POLICY "anon_update_time_records" ON time_records FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_time_records" ON time_records;
CREATE POLICY "anon_delete_time_records" ON time_records FOR DELETE TO anon, authenticated USING (true);

-- Atestados Médicos
CREATE TABLE IF NOT EXISTS medical_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  days_off integer NOT NULL DEFAULT 1,
  cid text,
  doctor_name text,
  doctor_crm text,
  file_url text,
  file_name text,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'homologado', 'recusado')),
  notes text,
  reviewed_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE medical_certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_medical_certificates" ON medical_certificates;
CREATE POLICY "anon_select_medical_certificates" ON medical_certificates FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_medical_certificates" ON medical_certificates;
CREATE POLICY "anon_insert_medical_certificates" ON medical_certificates FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_medical_certificates" ON medical_certificates;
CREATE POLICY "anon_update_medical_certificates" ON medical_certificates FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_medical_certificates" ON medical_certificates;
CREATE POLICY "anon_delete_medical_certificates" ON medical_certificates FOR DELETE TO anon, authenticated USING (true);

-- Ajustes e Abonos de Ponto
CREATE TABLE IF NOT EXISTS time_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  record_date date NOT NULL,
  adjustment_type text NOT NULL CHECK (adjustment_type IN ('esquecimento', 'servico_externo', 'falha_sistema', 'abono_declaracao', 'outro')),
  time_type text NOT NULL CHECK (time_type IN ('clock_in_1', 'clock_out_1', 'clock_in_2', 'clock_out_2', 'dia_todo')),
  requested_time timestamptz,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aprovado', 'recusado')),
  reviewed_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  reviewer_feedback text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE time_adjustments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_time_adjustments" ON time_adjustments;
CREATE POLICY "anon_select_time_adjustments" ON time_adjustments FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_time_adjustments" ON time_adjustments;
CREATE POLICY "anon_insert_time_adjustments" ON time_adjustments FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_time_adjustments" ON time_adjustments;
CREATE POLICY "anon_update_time_adjustments" ON time_adjustments FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_time_adjustments" ON time_adjustments;
CREATE POLICY "anon_delete_time_adjustments" ON time_adjustments FOR DELETE TO anon, authenticated USING (true);


-- ==========================================
-- 4. BENEFÍCIOS CORPORATIVOS
-- ==========================================

-- Solicitações de Benefícios (VR/VA, VT, Saúde, etc.)
CREATE TABLE IF NOT EXISTS benefit_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  benefit_type text NOT NULL CHECK (benefit_type IN ('vr_va', 'vt', 'plano_saude', 'plano_odonto', 'seguro_vida', 'gympass', 'outro')),
  request_type text NOT NULL, -- 'alteracao_divisao', '2a_via_cartao', 'renuncia_vt', 'inclusao_dependente', 'adesao', 'cancelamento'
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'em_analise', 'atendido', 'recusado')),
  notes text,
  reviewed_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE benefit_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_benefit_requests" ON benefit_requests;
CREATE POLICY "anon_select_benefit_requests" ON benefit_requests FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_benefit_requests" ON benefit_requests;
CREATE POLICY "anon_insert_benefit_requests" ON benefit_requests FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_benefit_requests" ON benefit_requests;
CREATE POLICY "anon_update_benefit_requests" ON benefit_requests FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_benefit_requests" ON benefit_requests;
CREATE POLICY "anon_delete_benefit_requests" ON benefit_requests FOR DELETE TO anon, authenticated USING (true);

-- Dependentes de Funcionários
CREATE TABLE IF NOT EXISTS employee_dependents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  name text NOT NULL,
  kinship text NOT NULL, -- 'filho(a)', 'conjuge', 'pai/mae', 'outro'
  birth_date date NOT NULL,
  cpf text,
  document_url text,
  health_plan_enrolled boolean DEFAULT false,
  dental_plan_enrolled boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE employee_dependents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_employee_dependents" ON employee_dependents;
CREATE POLICY "anon_select_employee_dependents" ON employee_dependents FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_employee_dependents" ON employee_dependents;
CREATE POLICY "anon_insert_employee_dependents" ON employee_dependents FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_employee_dependents" ON employee_dependents;
CREATE POLICY "anon_update_employee_dependents" ON employee_dependents FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_employee_dependents" ON employee_dependents;
CREATE POLICY "anon_delete_employee_dependents" ON employee_dependents FOR DELETE TO anon, authenticated USING (true);


-- ==========================================
-- 5. DIRETORIA & ATAS CONFIDENCIAIS
-- ==========================================

-- Atas de Reunião da Diretoria
CREATE TABLE IF NOT EXISTS executive_minutes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  meeting_date date NOT NULL DEFAULT CURRENT_DATE,
  attendees text[] DEFAULT '{}'::text[],
  content text NOT NULL,
  document_url text,
  confidentiality_level text NOT NULL DEFAULT 'restrito_diretoria' CHECK (confidentiality_level IN ('publico_gerencia', 'restrito_diretoria', 'altamente_confidencial')),
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE executive_minutes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_executive_minutes" ON executive_minutes;
CREATE POLICY "anon_select_executive_minutes" ON executive_minutes FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_executive_minutes" ON executive_minutes;
CREATE POLICY "anon_insert_executive_minutes" ON executive_minutes FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_executive_minutes" ON executive_minutes;
CREATE POLICY "anon_update_executive_minutes" ON executive_minutes FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_executive_minutes" ON executive_minutes;
CREATE POLICY "anon_delete_executive_minutes" ON executive_minutes FOR DELETE TO anon, authenticated USING (true);


-- ==========================================
-- 6. GRIS - GESTÃO DE RISCOS & AUDITORIA
-- ==========================================

-- Matriz de Riscos
CREATE TABLE IF NOT EXISTS risk_matrix (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('operacional', 'financeiro', 'ti_seguranca', 'juridico', 'reputacao')),
  impact text NOT NULL CHECK (impact IN ('baixo', 'medio', 'alto', 'critico')),
  probability text NOT NULL CHECK (probability IN ('baixa', 'media', 'alta', 'quase_certa')),
  mitigation_plan text NOT NULL,
  owner_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'mitigado', 'monitorado', 'encerrado')),
  created_at timestamptz DEFAULT now()
);
ALTER TABLE risk_matrix ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_risk_matrix" ON risk_matrix;
CREATE POLICY "anon_select_risk_matrix" ON risk_matrix FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_risk_matrix" ON risk_matrix;
CREATE POLICY "anon_insert_risk_matrix" ON risk_matrix FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_risk_matrix" ON risk_matrix;
CREATE POLICY "anon_update_risk_matrix" ON risk_matrix FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_risk_matrix" ON risk_matrix;
CREATE POLICY "anon_delete_risk_matrix" ON risk_matrix FOR DELETE TO anon, authenticated USING (true);

-- Não Conformidades e Planos de Ação (5W2H)
CREATE TABLE IF NOT EXISTS non_conformities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  store_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  severity text NOT NULL DEFAULT 'media' CHECK (severity IN ('baixa', 'media', 'alta', 'grave')),
  description text NOT NULL,
  root_cause text,
  action_plan jsonb NOT NULL DEFAULT '{"what": "", "why": "", "where": "", "when": "", "who": "", "how": "", "how_much": ""}'::jsonb,
  responsible_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  deadline date,
  status text NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto', 'em_tratamento', 'resolvido', 'cancelado')),
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE non_conformities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_non_conformities" ON non_conformities;
CREATE POLICY "anon_select_non_conformities" ON non_conformities FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_non_conformities" ON non_conformities;
CREATE POLICY "anon_insert_non_conformities" ON non_conformities FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_non_conformities" ON non_conformities;
CREATE POLICY "anon_update_non_conformities" ON non_conformities FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_non_conformities" ON non_conformities;
CREATE POLICY "anon_delete_non_conformities" ON non_conformities FOR DELETE TO anon, authenticated USING (true);

-- Checklists de Auditoria e Vistorias
CREATE TABLE IF NOT EXISTS audit_checklists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  store_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  auditor_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  audit_date date NOT NULL DEFAULT CURRENT_DATE,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  score numeric(5,2) DEFAULT 100.00,
  notes text,
  status text NOT NULL DEFAULT 'concluido' CHECK (status IN ('agendado', 'em_andamento', 'concluido')),
  created_at timestamptz DEFAULT now()
);
ALTER TABLE audit_checklists ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_audit_checklists" ON audit_checklists;
CREATE POLICY "anon_select_audit_checklists" ON audit_checklists FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_audit_checklists" ON audit_checklists;
CREATE POLICY "anon_insert_audit_checklists" ON audit_checklists FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_audit_checklists" ON audit_checklists;
CREATE POLICY "anon_update_audit_checklists" ON audit_checklists FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_audit_checklists" ON audit_checklists;
CREATE POLICY "anon_delete_audit_checklists" ON audit_checklists FOR DELETE TO anon, authenticated USING (true);

-- Índices de performance
CREATE INDEX IF NOT EXISTS idx_time_records_employee_date ON time_records(employee_id, record_date);
CREATE INDEX IF NOT EXISTS idx_medical_certificates_employee ON medical_certificates(employee_id);
CREATE INDEX IF NOT EXISTS idx_job_postings_status ON job_postings(status);
CREATE INDEX IF NOT EXISTS idx_job_applications_job ON job_applications(job_id);
CREATE INDEX IF NOT EXISTS idx_non_conformities_store ON non_conformities(store_id);
CREATE INDEX IF NOT EXISTS idx_audit_checklists_store ON audit_checklists(store_id);
