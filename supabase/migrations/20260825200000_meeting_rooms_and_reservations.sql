-- ==============================================================================
-- Migração: Salas de Reunião no Órbita (Virtuais & Reservas Físicas)
-- Data: 2026-08-25
-- Descrição:
-- 1. Criação de tabelas para salas virtuais (Órbita Meet / Jitsi)
-- 2. Criação de tabelas para salas de reunião físicas e controle de reservas
-- 3. Trigger para prevenção de choque de horários em reservas de salas físicas
-- 4. Políticas de segurança (RLS) e dados semente (Seed data)
-- ==============================================================================

-- 1. Tabela de Salas Virtuais
CREATE TABLE IF NOT EXISTS virtual_meeting_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'geral', -- 'geral', 'setor', 'diretoria', 'ti', 'rapida'
  is_permanent BOOLEAN NOT NULL DEFAULT true,
  min_role_level TEXT NOT NULL DEFAULT 'todos', -- 'todos', 'funcionario', 'supervisor', 'gerente', 'admin'
  company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
  created_by UUID REFERENCES employees(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Tabela de Salas Físicas de Reunião
CREATE TABLE IF NOT EXISTS physical_meeting_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  location_details TEXT,
  capacity INTEGER NOT NULL DEFAULT 6,
  amenities TEXT[] DEFAULT ARRAY['tv', 'ar_condicionado', 'wifi']::TEXT[],
  min_role_level TEXT NOT NULL DEFAULT 'todos',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Tabela de Reservas de Salas Físicas
CREATE TABLE IF NOT EXISTS physical_room_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES physical_meeting_rooms(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  organizer_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'completed')),
  attendees_count INTEGER DEFAULT 1,
  requires_it_support BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT valid_reservation_period CHECK (end_time > start_time)
);

-- 4. Função e Trigger para Prevenir Choque de Horários em Reservas Físicas
CREATE OR REPLACE FUNCTION check_physical_room_reservation_conflict()
RETURNS TRIGGER AS $$
DECLARE
  conflict_count INTEGER;
BEGIN
  -- Se o status for cancelado, não gera conflito
  IF NEW.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  -- Verifica se existe outra reserva confirmada que sobreponha o mesmo intervalo de tempo na mesma sala física
  SELECT COUNT(*)
  INTO conflict_count
  FROM physical_room_reservations
  WHERE room_id = NEW.room_id
    AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
    AND status = 'confirmed'
    AND (
      (NEW.start_time >= start_time AND NEW.start_time < end_time) OR
      (NEW.end_time > start_time AND NEW.end_time <= end_time) OR
      (NEW.start_time <= start_time AND NEW.end_time >= end_time)
    );

  IF conflict_count > 0 THEN
    RAISE EXCEPTION 'Conflito de Horário: Esta sala de reunião já possui uma reserva confirmada para o horário selecionado.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_room_reservation_conflict ON physical_room_reservations;
CREATE TRIGGER trg_check_room_reservation_conflict
BEFORE INSERT OR UPDATE ON physical_room_reservations
FOR EACH ROW
EXECUTE FUNCTION check_physical_room_reservation_conflict();

-- 5. Índices para Otimização de Consultas
CREATE INDEX IF NOT EXISTS idx_virtual_meeting_rooms_slug ON virtual_meeting_rooms(slug);
CREATE INDEX IF NOT EXISTS idx_virtual_meeting_rooms_company ON virtual_meeting_rooms(company_id);
CREATE INDEX IF NOT EXISTS idx_physical_meeting_rooms_company ON physical_meeting_rooms(company_id);
CREATE INDEX IF NOT EXISTS idx_physical_room_reservations_room_time ON physical_room_reservations(room_id, start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_physical_room_reservations_organizer ON physical_room_reservations(organizer_id);

-- 6. Habilitação de RLS (Row Level Security)
ALTER TABLE virtual_meeting_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE physical_meeting_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE physical_room_reservations ENABLE ROW LEVEL SECURITY;

-- Políticas de RLS para Salas Virtuais
CREATE POLICY "Leitura de salas virtuais"
  ON virtual_meeting_rooms FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Criação e edição de salas virtuais"
  ON virtual_meeting_rooms FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Políticas de RLS para Salas Físicas
CREATE POLICY "Leitura de salas físicas"
  ON physical_meeting_rooms FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Gerenciamento de salas físicas"
  ON physical_meeting_rooms FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Políticas de RLS para Reservas Físicas
CREATE POLICY "Leitura de reservas de salas físicas"
  ON physical_room_reservations FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Criação e edição de reservas de salas físicas"
  ON physical_room_reservations FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 7. Carga Inicial de Salas Virtuais Fixas (Seed)
INSERT INTO virtual_meeting_rooms (name, slug, description, category, min_role_level, is_permanent)
VALUES
  ('Sala Geral — Órbita', 'orbita-geral-matriz', 'Espaço virtual para alinhamentos gerais, comunicados e apresentações da equipe.', 'geral', 'todos', true),
  ('Sala TI & Inovação', 'orbita-ti-suporte-tech', 'Ponto de encontro técnico para equipe de infraestrutura, chamados e desenvolvimento.', 'ti', 'todos', true),
  ('Sala RH & Gente e Gestão', 'orbita-rh-treinamentos', 'Entrevistas, acolhimento, feedback e treinamentos corporativos.', 'setor', 'todos', true),
  ('Sala Executiva & Diretoria', 'orbita-comite-executivo-confidencial', 'Reuniões restritas de governança corporativa, conselho e diretoria.', 'diretoria', 'gerente', true),
  ('Café Virtual & Convivência', 'orbita-cafe-virtual-descontracao', 'Espaço aberto para pausas, bate-papo informal e integração entre equipes.', 'geral', 'todos', true)
ON CONFLICT (slug) DO NOTHING;
