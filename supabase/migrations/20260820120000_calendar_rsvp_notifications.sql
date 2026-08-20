/*
# Agenda com RSVP (Presença), Notificações e Google Calendar

## Modificações:
1. `event_attendees`:
   - Adiciona coluna `status` ('pending', 'accepted', 'declined')
   - Adiciona coluna `responded_at` (timestamptz)
   - Adiciona coluna `google_event_id` (text)
2. `notifications`:
   - Cria tabela de notificações persistentes para funcionários da intranet.
*/

-- 1. Alter event_attendees
DO $$ BEGIN
  ALTER TABLE event_attendees ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined'));
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE event_attendees ADD COLUMN IF NOT EXISTS responded_at timestamptz;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE event_attendees ADD COLUMN IF NOT EXISTS google_event_id text;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- 2. Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'event' CHECK (type IN ('event', 'announcement', 'chat', 'general')),
  title text NOT NULL,
  subtitle text,
  target_view text DEFAULT 'calendar',
  read boolean DEFAULT false,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_notifications" ON notifications;
CREATE POLICY "anon_select_notifications" ON notifications FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_notifications" ON notifications;
CREATE POLICY "anon_insert_notifications" ON notifications FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_notifications" ON notifications;
CREATE POLICY "anon_update_notifications" ON notifications FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_notifications" ON notifications;
CREATE POLICY "anon_delete_notifications" ON notifications FOR DELETE TO anon, authenticated USING (true);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_notifications_employee_id ON notifications(employee_id);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_event_attendees_status ON event_attendees(status);
