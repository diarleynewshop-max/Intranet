-- ==========================================================
-- Migration: Melhorias em Agenda, LMS, POPs e Tópicos de Formulários
-- Data: 2026-08-26
-- ==========================================================

-- 1. LMS: CURSOS OBRIGATÓRIOS POR CARGO E LOJA, E TIPOS DE MÍDIA
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS is_mandatory boolean DEFAULT false;
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS target_companies jsonb DEFAULT '[]'::jsonb;
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS target_positions jsonb DEFAULT '[]'::jsonb;
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS target_roles jsonb DEFAULT '[]'::jsonb;
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS attachments jsonb DEFAULT '[]'::jsonb;

-- 2. POPs: REPOSITÓRIO INDEPENDENTE COM NÍVEL DE ACESSO, LOJA E ASSINATURA
ALTER TABLE gris_standard_procedures ADD COLUMN IF NOT EXISTS min_role_level text DEFAULT 'todos';
ALTER TABLE gris_standard_procedures ADD COLUMN IF NOT EXISTS target_companies jsonb DEFAULT '[]'::jsonb;
ALTER TABLE gris_standard_procedures ADD COLUMN IF NOT EXISTS target_positions jsonb DEFAULT '[]'::jsonb;
ALTER TABLE gris_standard_procedures ADD COLUMN IF NOT EXISTS content text;
ALTER TABLE gris_standard_procedures ADD COLUMN IF NOT EXISTS attachments jsonb DEFAULT '[]'::jsonb;

ALTER TABLE gris_procedure_acknowledgments ADD COLUMN IF NOT EXISTS signature_data text;
ALTER TABLE gris_procedure_acknowledgments ADD COLUMN IF NOT EXISTS signed_at timestamptz DEFAULT now();

-- Permissões para que todos os colaboradores possam visualizar POPs
ALTER TABLE gris_standard_procedures ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_select_gris_standard_procedures" ON gris_standard_procedures;
CREATE POLICY "anon_select_gris_standard_procedures" ON gris_standard_procedures FOR SELECT TO anon, authenticated USING (true);

ALTER TABLE gris_procedure_acknowledgments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_gris_procedure_acknowledgments" ON gris_procedure_acknowledgments;
CREATE POLICY "anon_all_gris_procedure_acknowledgments" ON gris_procedure_acknowledgments FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 3. FORMULÁRIOS: TÓPICOS / PASTAS DE COLETA COM PRAZO E DEVOLUÇÕES
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'forms_kind_check' AND conrelid = 'public.forms'::regclass
  ) THEN
    ALTER TABLE public.forms DROP CONSTRAINT forms_kind_check;
  END IF;
  
  ALTER TABLE public.forms
    ADD CONSTRAINT forms_kind_check CHECK (kind IN ('document', 'formulario', 'topico'));
END $$;

ALTER TABLE forms ADD COLUMN IF NOT EXISTS template_file_url text;
ALTER TABLE forms ADD COLUMN IF NOT EXISTS template_file_name text;
ALTER TABLE forms ADD COLUMN IF NOT EXISTS template_storage_path text;
ALTER TABLE forms ADD COLUMN IF NOT EXISTS template_file_size bigint;
ALTER TABLE forms ADD COLUMN IF NOT EXISTS due_date date;
ALTER TABLE forms ADD COLUMN IF NOT EXISTS target_companies jsonb DEFAULT '[]'::jsonb;
ALTER TABLE forms ADD COLUMN IF NOT EXISTS target_departments jsonb DEFAULT '[]'::jsonb;

-- Tabela de Submissões de Arquivos / Devoluções em Tópicos
CREATE TABLE IF NOT EXISTS form_topic_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  company_id uuid REFERENCES companies(id) ON DELETE SET NULL,
  submitted_file_url text NOT NULL,
  submitted_file_name text NOT NULL,
  submitted_storage_path text,
  file_size bigint,
  notes text,
  status text NOT NULL DEFAULT 'enviado' CHECK (status IN ('enviado', 'aprovado', 'necessita_ajuste', 'rejeitado')),
  reviewed_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  feedback text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(form_id, employee_id)
);

ALTER TABLE form_topic_submissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_form_topic_submissions" ON form_topic_submissions;
CREATE POLICY "anon_all_form_topic_submissions" ON form_topic_submissions FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 4. BUCKET PARA TREINAMENTOS E POPS
INSERT INTO storage.buckets (id, name, public)
VALUES ('trainings', 'trainings', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('procedures', 'procedures', true)
ON CONFLICT (id) DO NOTHING;
