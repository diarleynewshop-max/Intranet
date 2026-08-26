-- ==============================================================================
-- Migração: Agendamento de Reuniões no Chat, ATA Prévia e Sincronização de Calendário
-- Data: 2026-08-26
-- Descrição:
-- 1. Suporte a mensagens de convite de reunião no chat (message_type, metadata, meeting_reservation_id).
-- 2. Permite reservas de reuniões 100% virtuais ou híbridas (room_id opcional em physical_room_reservations).
-- 3. Campo de ATA Prévia / Pauta e Deliberações (meeting_minutes).
-- 4. Sincronização automática de reuniões agendadas com a tabela events e event_attendees (Agenda do Colaborador).
-- ==============================================================================

-- 1. Tornar room_id opcional em physical_room_reservations e adicionar novos campos
ALTER TABLE physical_room_reservations
  ALTER COLUMN room_id DROP NOT NULL;

ALTER TABLE physical_room_reservations
  ADD COLUMN IF NOT EXISTS meeting_minutes TEXT,
  ADD COLUMN IF NOT EXISTS meeting_type TEXT DEFAULT 'hibrida',
  ADD COLUMN IF NOT EXISTS chat_group_id UUID REFERENCES chat_groups(id) ON DELETE SET NULL;

-- 2. Atualizar chat_messages com suporte a convites estruturados de reunião
ALTER TABLE chat_messages
  ADD COLUMN IF NOT EXISTS message_type TEXT DEFAULT 'text',
  ADD COLUMN IF NOT EXISTS meeting_reservation_id UUID REFERENCES physical_room_reservations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::JSONB;

CREATE INDEX IF NOT EXISTS idx_chat_messages_meeting_res ON chat_messages(meeting_reservation_id);

-- 3. Trigger para sincronizar reservas de reuniões com a tabela 'events' e 'event_attendees'
CREATE OR REPLACE FUNCTION sync_meeting_reservation_to_calendar()
RETURNS TRIGGER AS $$
DECLARE
  v_event_id UUID;
  v_location TEXT;
  v_room_name TEXT;
  v_attendee_id UUID;
BEGIN
  -- Se o status for cancelado
  IF NEW.status = 'cancelled' THEN
    -- Deleta o evento sincronizado se existir
    DELETE FROM events WHERE description LIKE '%[RES_ID:' || NEW.id || ']%';
    RETURN NEW;
  END IF;

  -- Determina a localização
  IF NEW.room_id IS NOT NULL THEN
    SELECT name INTO v_room_name FROM physical_meeting_rooms WHERE id = NEW.room_id;
    v_location := COALESCE(v_room_name, 'Sala Física') || CASE WHEN NEW.virtual_room_url IS NOT NULL THEN ' + Vídeo Órbita Meet' ELSE '' END;
  ELSE
    v_location := 'Vídeo Online — Órbita Meet';
  END IF;

  -- Procura evento existente
  SELECT id INTO v_event_id FROM events WHERE description LIKE '%[RES_ID:' || NEW.id || ']%' LIMIT 1;

  IF v_event_id IS NULL THEN
    -- Insere novo evento na agenda
    INSERT INTO events (
      title,
      description,
      location,
      start_time,
      end_time,
      created_by,
      created_at
    ) VALUES (
      '📅 Reunião: ' || NEW.title,
      COALESCE(NEW.description, '') || CASE WHEN NEW.meeting_minutes IS NOT NULL THEN E'\n\n📋 ATA Prévia / Pauta:\n' || NEW.meeting_minutes ELSE '' END || E'\n\n[RES_ID:' || NEW.id || ']',
      v_location,
      NEW.start_time,
      NEW.end_time,
      NEW.organizer_id,
      now()
    ) RETURNING id INTO v_event_id;
  ELSE
    -- Atualiza evento existente
    UPDATE events SET
      title = '📅 Reunião: ' || NEW.title,
      description = COALESCE(NEW.description, '') || CASE WHEN NEW.meeting_minutes IS NOT NULL THEN E'\n\n📋 ATA Prévia / Pauta:\n' || NEW.meeting_minutes ELSE '' END || E'\n\n[RES_ID:' || NEW.id || ']',
      location = v_location,
      start_time = NEW.start_time,
      end_time = NEW.end_time
    WHERE id = v_event_id;
  END IF;

  -- Sincroniza participantes na tabela event_attendees
  -- 1. Organizador
  INSERT INTO event_attendees (event_id, employee_id, status, responded_at, created_at)
  VALUES (v_event_id, NEW.organizer_id, 'accepted', now(), now())
  ON CONFLICT DO NOTHING;

  -- 2. Convidados
  IF NEW.attendee_ids IS NOT NULL AND array_length(NEW.attendee_ids, 1) > 0 THEN
    FOREACH v_attendee_id IN ARRAY NEW.attendee_ids LOOP
      INSERT INTO event_attendees (event_id, employee_id, status, responded_at, created_at)
      VALUES (v_event_id, v_attendee_id, 'accepted', now(), now())
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_meeting_reservation_to_calendar ON physical_room_reservations;
CREATE TRIGGER trg_sync_meeting_reservation_to_calendar
AFTER INSERT OR UPDATE ON physical_room_reservations
FOR EACH ROW
EXECUTE FUNCTION sync_meeting_reservation_to_calendar();
