/*
# Intranet - Schema de Comunicação Interna

## Visão Gal
Cria o schema completo para um sistema de intranet corporativa com comunicação interna.
Como o usuário solicitou SEM tela de login por enquanto, é um app single-tenant onde
todos os dados são compartilhados (anon + authenticated têm acesso total).

## Tabelas Criadas

### employees
- Funcionários da empresa com nível de hierarquia (admin, gerente, funcionario)
- id, name, email, role, department, avatar_url, created_at

### announcements (Comunicados)
- Comunicados oficiais da empresa
- id, title, content, author_id, priority (alta/media/baixa), created_at

### events (Agenda da Empresa)
- Eventos e compromissos corporativos
- id, title, description, location, start_time, end_time, created_by, created_at

### forms (Formulários)
- Formulários subidos/documentos da empresa
- id, title, description, file_url, file_name, created_by, created_at

### spreadsheets (Planilhas)
- Planilhas com dados em formato JSON
- id, title, data (jsonb), created_by, created_at

### chat_groups (Grupos de Chat)
- Grupos de comunicação (1+ pessoas)
- id, name, created_by, created_at

### chat_group_members
- Membros de cada grupo
- id, group_id, employee_id, joined_at

### chat_messages (Mensagens do Chat)
- Mensagens trocadas nos grupos
- id, group_id, sender_id, content, created_at

## Segurança
- RLS habilitado em todas as tabelas
- Políticas abertas (anon + authenticated) pois é single-tenant sem login
*/

-- Employees
CREATE TABLE IF NOT EXISTS employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  role text NOT NULL DEFAULT 'funcionario' CHECK (role IN ('admin', 'gerente', 'funcionario')),
  department text NOT NULL DEFAULT 'Geral',
  avatar_url text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_employees" ON employees;
CREATE POLICY "anon_select_employees" ON employees FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_employees" ON employees;
CREATE POLICY "anon_insert_employees" ON employees FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_employees" ON employees;
CREATE POLICY "anon_update_employees" ON employees FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_employees" ON employees;
CREATE POLICY "anon_delete_employees" ON employees FOR DELETE TO anon, authenticated USING (true);

-- Announcements
CREATE TABLE IF NOT EXISTS announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  author_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  priority text NOT NULL DEFAULT 'media' CHECK (priority IN ('alta', 'media', 'baixa')),
  created_at timestamptz DEFAULT now()
);
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_announcements" ON announcements;
CREATE POLICY "anon_select_announcements" ON announcements FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_announcements" ON announcements;
CREATE POLICY "anon_insert_announcements" ON announcements FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_announcements" ON announcements;
CREATE POLICY "anon_update_announcements" ON announcements FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_announcements" ON announcements;
CREATE POLICY "anon_delete_announcements" ON announcements FOR DELETE TO anon, authenticated USING (true);

-- Events
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  location text,
  start_time timestamptz NOT NULL,
  end_time timestamptz,
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_events" ON events;
CREATE POLICY "anon_select_events" ON events FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_events" ON events;
CREATE POLICY "anon_insert_events" ON events FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_events" ON events;
CREATE POLICY "anon_update_events" ON events FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_events" ON events;
CREATE POLICY "anon_delete_events" ON events FOR DELETE TO anon, authenticated USING (true);

-- Forms
CREATE TABLE IF NOT EXISTS forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  file_url text NOT NULL,
  file_name text NOT NULL,
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE forms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_forms" ON forms;
CREATE POLICY "anon_select_forms" ON forms FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_forms" ON forms;
CREATE POLICY "anon_insert_forms" ON forms FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_forms" ON forms;
CREATE POLICY "anon_update_forms" ON forms FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_forms" ON forms;
CREATE POLICY "anon_delete_forms" ON forms FOR DELETE TO anon, authenticated USING (true);

-- Spreadsheets
CREATE TABLE IF NOT EXISTS spreadsheets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  data jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE spreadsheets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_spreadsheets" ON spreadsheets;
CREATE POLICY "anon_select_spreadsheets" ON spreadsheets FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_spreadsheets" ON spreadsheets;
CREATE POLICY "anon_insert_spreadsheets" ON spreadsheets FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_spreadsheets" ON spreadsheets;
CREATE POLICY "anon_update_spreadsheets" ON spreadsheets FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_spreadsheets" ON spreadsheets;
CREATE POLICY "anon_delete_spreadsheets" ON spreadsheets FOR DELETE TO anon, authenticated USING (true);

-- Chat Groups
CREATE TABLE IF NOT EXISTS chat_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE chat_groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_chat_groups" ON chat_groups;
CREATE POLICY "anon_select_chat_groups" ON chat_groups FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_chat_groups" ON chat_groups;
CREATE POLICY "anon_insert_chat_groups" ON chat_groups FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_chat_groups" ON chat_groups;
CREATE POLICY "anon_update_chat_groups" ON chat_groups FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_chat_groups" ON chat_groups;
CREATE POLICY "anon_delete_chat_groups" ON chat_groups FOR DELETE TO anon, authenticated USING (true);

-- Chat Group Members
CREATE TABLE IF NOT EXISTS chat_group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  joined_at timestamptz DEFAULT now(),
  UNIQUE (group_id, employee_id)
);
ALTER TABLE chat_group_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_chat_group_members" ON chat_group_members;
CREATE POLICY "anon_select_chat_group_members" ON chat_group_members FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_chat_group_members" ON chat_group_members;
CREATE POLICY "anon_insert_chat_group_members" ON chat_group_members FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_chat_group_members" ON chat_group_members;
CREATE POLICY "anon_delete_chat_group_members" ON chat_group_members FOR DELETE TO anon, authenticated USING (true);

-- Chat Messages
CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  content text NOT NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_chat_messages" ON chat_messages;
CREATE POLICY "anon_select_chat_messages" ON chat_messages FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_chat_messages" ON chat_messages;
CREATE POLICY "anon_insert_chat_messages" ON chat_messages FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_chat_messages" ON chat_messages;
CREATE POLICY "anon_delete_chat_messages" ON chat_messages FOR DELETE TO anon, authenticated USING (true);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_announcements_created_at ON announcements (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_start_time ON events (start_time);
CREATE INDEX IF NOT EXISTS idx_chat_messages_group_id ON chat_messages (group_id, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_group_members_group_id ON chat_group_members (group_id);
CREATE INDEX IF NOT EXISTS idx_chat_group_members_employee_id ON chat_group_members (employee_id);

-- Seed: insert a default admin employee so the app has someone to attribute content to
INSERT INTO employees (name, email, role, department)
SELECT 'Administrador', 'admin@empresa.com', 'admin', 'Diretoria'
WHERE NOT EXISTS (SELECT 1 FROM employees LIMIT 1);