-- ==============================================================================
-- Migração: Sincronização Bidirecional de Eventos da Agenda com Salas de Reunião
-- Data: 2026-08-26
-- Descrição:
-- 1. Sincroniza eventos criados no Calendário (events) para 'physical_room_reservations'
-- 2. Sincroniza salas do Órbita Meet geradas na Agenda para 'virtual_meeting_rooms'
-- ==============================================================================

-- 1. Função para sincronizar eventos da agenda para reservas de reunião
CREATE OR REPLACE FUNCTION sync_calendar_event_to_meeting_reservation()
RETURNS TRIGGER AS $$
DECLARE
  v_res_id UUID;
  v_virtual_url TEXT;
  v_slug TEXT;
  v_end_time TIMESTAMPTZ;
  v_title TEXT;
BEGIN
  -- Se o evento veio de uma reserva física (evita loop infinito de triggers)
  IF NEW.description IS NOT NULL AND NEW.description LIKE '%[RES_ID:%' THEN
    RETURN NEW;
  END IF;

  -- Determina a URL virtual se houver
  IF NEW.location IS NOT NULL AND (NEW.location LIKE '%http%' OR NEW.location LIKE '%meet.jit.si%') THEN
    v_virtual_url := NEW.location;
    -- Extrai o slug
    IF NEW.location LIKE '%meet.jit.si/%' THEN
      v_slug := split_part(split_part(split_part(NEW.location, 'meet.jit.si/', 2), '#', 1), '?', 1);
    END IF;
  ELSE
    v_virtual_url := NULL;
  END IF;

  v_end_time := COALESCE(NEW.end_time, NEW.start_time + interval '1 hour');
  v_title := regexp_replace(NEW.title, '^📅 Reunião:\s*', '');

  -- Procura reserva existente vinculada ao evento
  SELECT id INTO v_res_id FROM physical_room_reservations 
  WHERE notes LIKE '%[EVENT_ID:' || NEW.id || ']%' OR id::text = NEW.description LIMIT 1;

  IF v_res_id IS NULL THEN
    INSERT INTO physical_room_reservations (
      organizer_id,
      title,
      description,
      virtual_room_url,
      start_time,
      end_time,
      status,
      attendees_count,
      meeting_type,
      notes,
      check_in_status,
      created_at,
      updated_at
    ) VALUES (
      NEW.created_by,
      v_title,
      NEW.description,
      v_virtual_url,
      NEW.start_time,
      v_end_time,
      'confirmed',
      1,
      CASE WHEN v_virtual_url IS NOT NULL THEN 'virtual' ELSE 'presencial' END,
      COALESCE(NEW.description, '') || E'\n[EVENT_ID:' || NEW.id || ']',
      'pending',
      now(),
      now()
    ) RETURNING id INTO v_res_id;
  ELSE
    UPDATE physical_room_reservations SET
      title = v_title,
      description = NEW.description,
      virtual_room_url = v_virtual_url,
      start_time = NEW.start_time,
      end_time = v_end_time,
      updated_at = now()
    WHERE id = v_res_id;
  END IF;

  -- Se possui slug do Órbita Meet, garante cadastro na lista de Salas Virtuais
  IF v_slug IS NOT NULL AND length(v_slug) > 0 THEN
    INSERT INTO virtual_meeting_rooms (
      name,
      slug,
      category,
      is_permanent,
      min_role_level,
      description,
      created_by,
      created_at,
      updated_at
    ) VALUES (
      '📅 ' || v_title,
      v_slug,
      'agenda',
      false,
      'todos',
      'Sala Órbita Meet gerada pela Agenda Corporativa.',
      NEW.created_by,
      now(),
      now()
    )
    ON CONFLICT (slug) DO UPDATE SET
      name = '📅 ' || v_title,
      updated_at = now();
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_calendar_event_to_meeting_reservation ON events;
CREATE TRIGGER trg_sync_calendar_event_to_meeting_reservation
AFTER INSERT OR UPDATE ON events
FOR EACH ROW
EXECUTE FUNCTION sync_calendar_event_to_meeting_reservation();

-- Sincronizar participantes de event_attendees para attendee_ids da physical_room_reservations
CREATE OR REPLACE FUNCTION sync_attendees_to_meeting_reservation()
RETURNS TRIGGER AS $$
DECLARE
  v_res_id UUID;
  v_attendee_ids UUID[];
BEGIN
  -- Busca o ID da reserva vinculada ao evento
  SELECT id INTO v_res_id FROM physical_room_reservations
  WHERE notes LIKE '%[EVENT_ID:' || COALESCE(NEW.event_id, OLD.event_id) || ']%' LIMIT 1;

  IF v_res_id IS NOT NULL THEN
    -- Coleta todos os attendee_ids atuais do evento
    SELECT array_agg(employee_id) INTO v_attendee_ids
    FROM event_attendees
    WHERE event_id = COALESCE(NEW.event_id, OLD.event_id);

    UPDATE physical_room_reservations SET
      attendee_ids = COALESCE(v_attendee_ids, ARRAY[]::UUID[]),
      attendees_count = COALESCE(array_length(v_attendee_ids, 1), 0) + 1,
      updated_at = now()
    WHERE id = v_res_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_attendees_to_meeting_reservation ON event_attendees;
CREATE TRIGGER trg_sync_attendees_to_meeting_reservation
AFTER INSERT OR UPDATE OR DELETE ON event_attendees
FOR EACH ROW
EXECUTE FUNCTION sync_attendees_to_meeting_reservation();
