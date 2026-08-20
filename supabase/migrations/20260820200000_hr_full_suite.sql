-- ==========================================================
-- Migração: Suite Completa de Recursos Humanos (RH) - 6 Pilares
-- ==========================================================

-- 1. Reuniões 1:1 (One-on-One)
CREATE TABLE IF NOT EXISTS hr_one_on_ones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manager_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  meeting_date date NOT NULL DEFAULT CURRENT_DATE,
  topics text NOT NULL,
  action_items text,
  mood_rating integer CHECK (mood_rating >= 1 AND mood_rating <= 5),
  is_private boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE hr_one_on_ones ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_hr_one_on_ones" ON hr_one_on_ones;
CREATE POLICY "anon_all_hr_one_on_ones" ON hr_one_on_ones FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 2. Metas de PDI (Plano de Desenvolvimento Individual)
CREATE TABLE IF NOT EXISTS hr_pdi_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('tecnica', 'comportamental', 'lideranca', 'processos', 'geral')),
  deadline date,
  progress integer DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  status text NOT NULL DEFAULT 'em_andamento' CHECK (status IN ('nao_iniciado', 'em_andamento', 'concluido', 'pausado')),
  notes text,
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE hr_pdi_goals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_hr_pdi_goals" ON hr_pdi_goals;
CREATE POLICY "anon_all_hr_pdi_goals" ON hr_pdi_goals FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 3. Avaliações de Desempenho
CREATE TABLE IF NOT EXISTS hr_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_name text NOT NULL,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  evaluator_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  self_score numeric(3,1),
  manager_score numeric(3,1),
  strengths text,
  improvements text,
  status text NOT NULL DEFAULT 'em_andamento' CHECK (status IN ('pendente', 'em_andamento', 'concluido')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE hr_evaluations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_hr_evaluations" ON hr_evaluations;
CREATE POLICY "anon_all_hr_evaluations" ON hr_evaluations FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 4. Checklists de Onboarding & Experiência (30/60/90 dias)
CREATE TABLE IF NOT EXISTS hr_onboarding_checklists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  company_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  probation_45_date date,
  probation_90_date date,
  probation_status text NOT NULL DEFAULT 'em_andamento' CHECK (probation_status IN ('em_andamento', 'aprovado_45', 'efetivado_90', 'desligado')),
  tasks jsonb NOT NULL DEFAULT '[
    {"id": "task_1", "title": "Kit de Boas-Vindas & Crachá", "completed": false},
    {"id": "task_2", "title": "Criação de e-mail corporativo & Acessos de TI", "completed": false},
    {"id": "task_3", "title": "Apresentação da Loja/Equipe & Tour", "completed": false},
    {"id": "task_4", "title": "Treinamento Institucional de Cultura e Regras", "completed": false},
    {"id": "task_5", "title": "Alinhamento & Feedback de 30 dias", "completed": false},
    {"id": "task_6", "title": "Avaliação de Experiência - 45 dias CLT", "completed": false},
    {"id": "task_7", "title": "Avaliação Final & Efetivação - 90 dias CLT", "completed": false}
  ]'::jsonb,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(employee_id)
);

ALTER TABLE hr_onboarding_checklists ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_hr_onboarding_checklists" ON hr_onboarding_checklists;
CREATE POLICY "anon_all_hr_onboarding_checklists" ON hr_onboarding_checklists FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 5. Pesquisas de Clima & eNPS
CREATE TABLE IF NOT EXISTS hr_climate_surveys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  is_active boolean DEFAULT true,
  month_ref text NOT NULL DEFAULT to_char(CURRENT_DATE, 'YYYY-MM'),
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE hr_climate_surveys ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_hr_climate_surveys" ON hr_climate_surveys;
CREATE POLICY "anon_all_hr_climate_surveys" ON hr_climate_surveys FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS hr_climate_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_id uuid NOT NULL REFERENCES hr_climate_surveys(id) ON DELETE CASCADE,
  company_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  department text,
  score integer NOT NULL CHECK (score >= 0 AND score <= 10),
  feedback text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE hr_climate_votes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_hr_climate_votes" ON hr_climate_votes;
CREATE POLICY "anon_all_hr_climate_votes" ON hr_climate_votes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 6. Índices para Otimização
CREATE INDEX IF NOT EXISTS idx_hr_one_on_ones_employee_id ON hr_one_on_ones(employee_id);
CREATE INDEX IF NOT EXISTS idx_hr_one_on_ones_manager_id ON hr_one_on_ones(manager_id);
CREATE INDEX IF NOT EXISTS idx_hr_pdi_goals_employee_id ON hr_pdi_goals(employee_id);
CREATE INDEX IF NOT EXISTS idx_hr_evaluations_employee_id ON hr_evaluations(employee_id);
CREATE INDEX IF NOT EXISTS idx_hr_onboarding_employee_id ON hr_onboarding_checklists(employee_id);
CREATE INDEX IF NOT EXISTS idx_hr_climate_votes_survey_id ON hr_climate_votes(survey_id);
