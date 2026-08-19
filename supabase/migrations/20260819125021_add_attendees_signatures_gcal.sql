/*
# Agenda com Convidados, Google Calendar Sync e Assinaturas

## Visão Geral
1. Adiciona tabela `event_attendees` para vincular pessoas específicas a eventos da agenda.
   - Cada evento só aparece na agenda de quem foi convidado (ou de quem criou).
2. Adiciona tabela `employee_signatures` para guardar a assinatura de cada funcionário.
   - Cada funcionário pode ter uma assinatura salva no perfil e usá-la ao assinar documentos.
3. Adiciona tabela `google_calendar_tokens` para guardar tokens OAuth do Google de cada funcionário.
   - Permite sincronizar eventos com o Google Agenda pessoal.
4. Adiciona `signed_file_url` e `signed_by` na tabela `forms` para armazenar a versão assinada do documento.

## Tabelas Criadas

### event_attendees
- id (uuid, pk)
- event_id (uuid, fk events, cascade)
- employee_id (uuid, fk employees, cascade)
- created_at (timestamp)
- UNIQUE (event_id, employee_id)

### employee_signatures
- id (uuid, pk)
- employee_id (uuid, fk employees, cascade)
- signature_data (text) - assinatura em base64 PNG
- created_at (timestamp)
- updated_at (timestamp)

### google_calendar_tokens
- id (uuid, pk)
- employee_id (uuid, fk employees, cascade, unique)
- access_token (text)
- refresh_token (text)
- token_expires_at (timestamptz)
- google_email (text)
- created_at (timestamp)
- updated_at (timestamp)

## Modificações em `forms`
- Adiciona `signed_file_url` (text) - URL do documento com assinatura aplicada
- Adiciona `signed_by` (uuid, fk employees) - quem assinou
- Adiciona `signed_at` (timestamptz) - quando assinou

## Segurança
- RLS habilitado em todas as novas tabelas
- Políticas abertas (anon + authenticated) - single-tenant sem login
*/

-- event_attendees
CREATE TABLE IF NOT EXISTS event_attendees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE (event_id, employee_id)
);
ALTER TABLE event_attendees ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_event_attendees" ON event_attendees;
CREATE POLICY "anon_select_event_attendees" ON event_attendees FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_event_attendees" ON event_attendees;
CREATE POLICY "anon_insert_event_attendees" ON event_attendees FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_event_attendees" ON event_attendees;
CREATE POLICY "anon_delete_event_attendees" ON event_attendees FOR DELETE TO anon, authenticated USING (true);

-- employee_signatures
CREATE TABLE IF NOT EXISTS employee_signatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  signature_data text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE employee_signatures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_signatures" ON employee_signatures;
CREATE POLICY "anon_select_signatures" ON employee_signatures FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_signatures" ON employee_signatures;
CREATE POLICY "anon_insert_signatures" ON employee_signatures FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_signatures" ON employee_signatures;
CREATE POLICY "anon_update_signatures" ON employee_signatures FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_signatures" ON employee_signatures;
CREATE POLICY "anon_delete_signatures" ON employee_signatures FOR DELETE TO anon, authenticated USING (true);

-- google_calendar_tokens
CREATE TABLE IF NOT EXISTS google_calendar_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  google_email text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (employee_id)
);
ALTER TABLE google_calendar_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_gcal_tokens" ON google_calendar_tokens;
CREATE POLICY "anon_select_gcal_tokens" ON google_calendar_tokens FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_gcal_tokens" ON google_calendar_tokens;
CREATE POLICY "anon_insert_gcal_tokens" ON google_calendar_tokens FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_gcal_tokens" ON google_calendar_tokens;
CREATE POLICY "anon_update_gcal_tokens" ON google_calendar_tokens FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_gcal_tokens" ON google_calendar_tokens;
CREATE POLICY "anon_delete_gcal_tokens" ON google_calendar_tokens FOR DELETE TO anon, authenticated USING (true);

-- Add signed_file_url, signed_by, signed_at to forms
DO $$ BEGIN
  ALTER TABLE forms ADD COLUMN IF NOT EXISTS signed_file_url text;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE forms ADD COLUMN IF NOT EXISTS signed_by uuid REFERENCES employees(id) ON DELETE SET NULL;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE forms ADD COLUMN IF NOT EXISTS signed_at timestamptz;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_event_attendees_event_id ON event_attendees (event_id);
CREATE INDEX IF NOT EXISTS idx_event_attendees_employee_id ON event_attendees (employee_id);
CREATE INDEX IF NOT EXISTS idx_signatures_employee_id ON employee_signatures (employee_id);