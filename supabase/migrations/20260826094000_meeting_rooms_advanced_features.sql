-- ==============================================================================
-- Migração: Funcionalidades Avançadas para Salas de Reunião no Órbita
-- Data: 2026-08-26
-- Descrição:
-- 1. Novos campos em physical_room_reservations: convidados múltiplos (attendee_ids),
--    visitantes externos (external_guests), coffee break (requires_coffee_break, coffee_break_notes),
--    detalhes de suporte TI (it_support_notes), link híbrido Órbita Meet (virtual_room_url)
--    e controle de check-in / no-show (checked_in_at, check_in_status).
-- 2. Trigger automático para envio de notificações aos convidados ao criar agendamento.
-- ==============================================================================

-- 1. Adicionar novas colunas na tabela physical_room_reservations
ALTER TABLE physical_room_reservations
  ADD COLUMN IF NOT EXISTS attendee_ids UUID[] DEFAULT ARRAY[]::UUID[],
  ADD COLUMN IF NOT EXISTS external_guests JSONB DEFAULT '[]'::JSONB,
  ADD COLUMN IF NOT EXISTS requires_coffee_break BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS coffee_break_notes TEXT,
  ADD COLUMN IF NOT EXISTS it_support_notes TEXT,
  ADD COLUMN IF NOT EXISTS virtual_room_url TEXT,
  ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS check_in_status TEXT DEFAULT 'pending' CHECK (check_in_status IN ('pending', 'checked_in', 'no_show', 'completed'));

-- 2. Trigger para notificar convidados quando uma reunião for agendada
CREATE OR REPLACE FUNCTION notify_meeting_attendees()
RETURNS TRIGGER AS $$
DECLARE
  attendee_id UUID;
  organizer_name TEXT;
  room_name TEXT;
  start_formatted TEXT;
BEGIN
  -- Obter nome do organizador
  SELECT name INTO organizer_name FROM employees WHERE id = NEW.organizer_id;
  IF organizer_name IS NULL THEN
    organizer_name := 'Um colega';
  END IF;

  -- Obter nome da sala
  SELECT name INTO room_name FROM physical_meeting_rooms WHERE id = NEW.room_id;
  IF room_name IS NULL THEN
    room_name := 'Sala de Reunião';
  END IF;

  start_formatted := to_char(NEW.start_time AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI');

  -- Notificar cada participante da lista
  IF NEW.attendee_ids IS NOT NULL AND array_length(NEW.attendee_ids, 1) > 0 THEN
    FOREACH attendee_id IN ARRAY NEW.attendee_ids LOOP
      -- Não notificar o próprio organizador
      IF attendee_id <> NEW.organizer_id THEN
        INSERT INTO notifications (
          employee_id,
          title,
          message,
          type,
          link,
          read,
          created_at
        ) VALUES (
          attendee_id,
          '📅 Convite de Reunião: ' || NEW.title,
          organizer_name || ' convidou você para a reunião "' || NEW.title || '" na ' || room_name || ' em ' || start_formatted || '.',
          'meeting',
          '/meeting-rooms',
          false,
          now()
        );
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_notify_meeting_attendees ON physical_room_reservations;
CREATE TRIGGER trg_notify_meeting_attendees
AFTER INSERT ON physical_room_reservations
FOR EACH ROW
EXECUTE FUNCTION notify_meeting_attendees();
