-- ==========================================================
-- Migração: Suporte a Mensagens Diretas (1:1) e Grupos no Chat Corporativo
-- ==========================================================

-- 1. Atualizar a tabela chat_groups com is_direct e updated_at
ALTER TABLE IF EXISTS chat_groups 
ADD COLUMN IF NOT EXISTS is_direct boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- 2. Atualizar a tabela chat_messages com suporte a anexos
ALTER TABLE IF EXISTS chat_messages 
ADD COLUMN IF NOT EXISTS attachment_url text,
ADD COLUMN IF NOT EXISTS attachment_name text;

-- 3. Criar índices para performance de busca e listagem em tempo real
CREATE INDEX IF NOT EXISTS idx_chat_groups_is_direct ON chat_groups(is_direct);
CREATE INDEX IF NOT EXISTS idx_chat_groups_updated_at ON chat_groups(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON chat_messages(created_at ASC);

-- 4. Garantir que as políticas RLS continuem abrangentes
DROP POLICY IF EXISTS "anon_select_chat_groups" ON chat_groups;
CREATE POLICY "anon_select_chat_groups" ON chat_groups FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_chat_groups" ON chat_groups;
CREATE POLICY "anon_insert_chat_groups" ON chat_groups FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_chat_groups" ON chat_groups;
CREATE POLICY "anon_update_chat_groups" ON chat_groups FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_chat_groups" ON chat_groups;
CREATE POLICY "anon_delete_chat_groups" ON chat_groups FOR DELETE TO anon, authenticated USING (true);
