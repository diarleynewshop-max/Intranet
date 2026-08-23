-- Migration: Expansão do LMS / Cursos com Texto, Áudio, Vídeo, Prova/Quiz, Certificados e RBAC
-- Data: 2026-08-23

-- 1. Colunas complementares para cursos em rh_trainings
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS content_type text DEFAULT 'multimidia';
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS text_content text;
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS audio_url text;
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS min_role_level text DEFAULT 'todos';
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS lessons jsonb DEFAULT '[]'::jsonb;
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS quiz jsonb DEFAULT '[]'::jsonb;
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS passing_score_percent integer DEFAULT 70;

-- 2. Colunas complementares para inscrições, notas e certificados em rh_training_enrollments
ALTER TABLE rh_training_enrollments ADD COLUMN IF NOT EXISTS completed_lessons jsonb DEFAULT '[]'::jsonb;
ALTER TABLE rh_training_enrollments ADD COLUMN IF NOT EXISTS certificate_code text;

-- 3. Políticas RLS
ALTER TABLE rh_trainings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_rh_trainings" ON rh_trainings;
CREATE POLICY "anon_all_rh_trainings" ON rh_trainings FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE rh_training_enrollments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_rh_training_enrollments" ON rh_training_enrollments;
CREATE POLICY "anon_all_rh_training_enrollments" ON rh_training_enrollments FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
