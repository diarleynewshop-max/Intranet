/*
# Supercharge do Módulo de Comunicados & Mural Corporativo

## Novas Colunas em announcements:
- `category`: 'geral' | 'demissao' | 'contratacao' | 'aniversario' | 'regras' | 'novidades' | 'campanha'
- `target_company_id`: uuid (filtro de audiência por loja/empresa)
- `target_department`: text (filtro por departamento)
- `target_role`: text (filtro por nível de acesso)
- `image_url`: text (imagem/banner anexado)
- `link_url`: text (link externo)
- `link_label`: text (título/texto do botão do link)
- `is_pinned`: boolean (fixado no topo)
- `show_on_home`: boolean (aparecer na Home/Dashboard)
- `formatted_content`: text (conteúdo com marcação formatada)

## Novas Tabelas:
1. `announcement_polls`: Enquetes anexadas a comunicados
2. `announcement_poll_options`: Opções de resposta das enquetes
3. `announcement_poll_votes`: Votos registrados por colaborador

## RLS & Políticas:
- Políticas de visualização, inserção, edição e exclusão habilitadas.
*/

-- 1. Novas colunas em announcements
DO $$ BEGIN
  ALTER TABLE announcements ADD COLUMN IF NOT EXISTS category text DEFAULT 'geral';
  ALTER TABLE announcements ADD COLUMN IF NOT EXISTS target_company_id uuid REFERENCES companies(id) ON DELETE SET NULL;
  ALTER TABLE announcements ADD COLUMN IF NOT EXISTS target_department text;
  ALTER TABLE announcements ADD COLUMN IF NOT EXISTS target_role text;
  ALTER TABLE announcements ADD COLUMN IF NOT EXISTS image_url text;
  ALTER TABLE announcements ADD COLUMN IF NOT EXISTS link_url text;
  ALTER TABLE announcements ADD COLUMN IF NOT EXISTS link_label text;
  ALTER TABLE announcements ADD COLUMN IF NOT EXISTS is_pinned boolean DEFAULT false;
  ALTER TABLE announcements ADD COLUMN IF NOT EXISTS show_on_home boolean DEFAULT true;
  ALTER TABLE announcements ADD COLUMN IF NOT EXISTS formatted_content text;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- 2. Tabela de Enquetes
CREATE TABLE IF NOT EXISTS announcement_polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id uuid NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  question text NOT NULL,
  multiple_choice boolean DEFAULT false,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE announcement_polls ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_announcement_polls" ON announcement_polls;
CREATE POLICY "anon_select_announcement_polls" ON announcement_polls FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_announcement_polls" ON announcement_polls;
CREATE POLICY "anon_insert_announcement_polls" ON announcement_polls FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_announcement_polls" ON announcement_polls;
CREATE POLICY "anon_update_announcement_polls" ON announcement_polls FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_announcement_polls" ON announcement_polls;
CREATE POLICY "anon_delete_announcement_polls" ON announcement_polls FOR DELETE TO anon, authenticated USING (true);

-- 3. Tabela de Opções da Enquete
CREATE TABLE IF NOT EXISTS announcement_poll_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES announcement_polls(id) ON DELETE CASCADE,
  option_text text NOT NULL,
  position int DEFAULT 0
);
ALTER TABLE announcement_poll_options ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_announcement_poll_options" ON announcement_poll_options;
CREATE POLICY "anon_select_announcement_poll_options" ON announcement_poll_options FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_announcement_poll_options" ON announcement_poll_options;
CREATE POLICY "anon_insert_announcement_poll_options" ON announcement_poll_options FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_announcement_poll_options" ON announcement_poll_options;
CREATE POLICY "anon_update_announcement_poll_options" ON announcement_poll_options FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_announcement_poll_options" ON announcement_poll_options;
CREATE POLICY "anon_delete_announcement_poll_options" ON announcement_poll_options FOR DELETE TO anon, authenticated USING (true);

-- 4. Tabela de Votos da Enquete
CREATE TABLE IF NOT EXISTS announcement_poll_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES announcement_polls(id) ON DELETE CASCADE,
  option_id uuid NOT NULL REFERENCES announcement_poll_options(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(poll_id, employee_id, option_id)
);
ALTER TABLE announcement_poll_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_announcement_poll_votes" ON announcement_poll_votes;
CREATE POLICY "anon_select_announcement_poll_votes" ON announcement_poll_votes FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_announcement_poll_votes" ON announcement_poll_votes;
CREATE POLICY "anon_insert_announcement_poll_votes" ON announcement_poll_votes FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_announcement_poll_votes" ON announcement_poll_votes;
CREATE POLICY "anon_delete_announcement_poll_votes" ON announcement_poll_votes FOR DELETE TO anon, authenticated USING (true);

-- Índices para alta performance
CREATE INDEX IF NOT EXISTS idx_announcements_category ON announcements(category);
CREATE INDEX IF NOT EXISTS idx_announcements_target_company ON announcements(target_company_id);
CREATE INDEX IF NOT EXISTS idx_announcements_is_pinned ON announcements(is_pinned);
CREATE INDEX IF NOT EXISTS idx_announcement_polls_announcement_id ON announcement_polls(announcement_id);
CREATE INDEX IF NOT EXISTS idx_announcement_poll_options_poll_id ON announcement_poll_options(poll_id);
CREATE INDEX IF NOT EXISTS idx_announcement_poll_votes_poll_id ON announcement_poll_votes(poll_id);
CREATE INDEX IF NOT EXISTS idx_announcement_poll_votes_employee_id ON announcement_poll_votes(employee_id);
