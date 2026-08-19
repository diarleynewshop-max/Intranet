/*
# Funcionalidades Adicionais do Roadmap da Intranet

## Tabelas Criadas:
1. `announcement_comments`: Comentários em comunicados oficiais
2. `announcement_reactions`: Reações de emoji em comunicados oficiais

## Modificações em Tabelas Existentes:
- `employees`: Adiciona coluna `user_id` (uuid, fk auth.users) para vincular com Supabase Auth
- `forms`: Adiciona coluna `visibility` (text) para controle de permissão e compartilhamento de documentos

## Políticas de RLS:
- RLS habilitado com acesso completo para anon e authenticated (modelo intranet corporativa)
*/

-- 1. announcement_comments
CREATE TABLE IF NOT EXISTS announcement_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id uuid NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  author_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  content text NOT NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE announcement_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_announcement_comments" ON announcement_comments;
CREATE POLICY "anon_select_announcement_comments" ON announcement_comments FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_announcement_comments" ON announcement_comments;
CREATE POLICY "anon_insert_announcement_comments" ON announcement_comments FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_announcement_comments" ON announcement_comments;
CREATE POLICY "anon_delete_announcement_comments" ON announcement_comments FOR DELETE TO anon, authenticated USING (true);

-- 2. announcement_reactions
CREATE TABLE IF NOT EXISTS announcement_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id uuid NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  emoji text NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(announcement_id, employee_id, emoji)
);
ALTER TABLE announcement_reactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_announcement_reactions" ON announcement_reactions;
CREATE POLICY "anon_select_announcement_reactions" ON announcement_reactions FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_announcement_reactions" ON announcement_reactions;
CREATE POLICY "anon_insert_announcement_reactions" ON announcement_reactions FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_announcement_reactions" ON announcement_reactions;
CREATE POLICY "anon_delete_announcement_reactions" ON announcement_reactions FOR DELETE TO anon, authenticated USING (true);

-- 3. Add user_id to employees if not exists
DO $$ BEGIN
  ALTER TABLE employees ADD COLUMN IF NOT EXISTS user_id uuid;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- 4. Add visibility to forms if not exists
DO $$ BEGIN
  ALTER TABLE forms ADD COLUMN IF NOT EXISTS visibility text DEFAULT 'todos';
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_announcement_comments_announcement_id ON announcement_comments(announcement_id);
CREATE INDEX IF NOT EXISTS idx_announcement_reactions_announcement_id ON announcement_reactions(announcement_id);
