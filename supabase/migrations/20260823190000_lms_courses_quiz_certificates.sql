-- Migration: Expansão do LMS / Cursos com Texto, Áudio, Vídeo, Prova/Quiz, Certificados e RBAC
-- Data: 2026-08-23

-- 1. Colunas complementares para cursos em rh_trainings
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS content_type text DEFAULT 'multimidia';
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS text_content text;
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS audio_url text;
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS min_role_level text DEFAULT 'todos';
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS lessons jsonb DEFAULT '[]'::jsonb;
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS quiz jsonb DEFAULT '[]'::jsonb;
ALTER TABLE rh_trainings ADD COLUMN IF NOT EXISTS passing_score_percent integer DEFAULT 70;

-- 2. Colunas complementares para inscrições, notas e certificados em rh_training_enrollments
ALTER TABLE rh_training_enrollments ADD COLUMN IF NOT EXISTS completed_lessons jsonb DEFAULT '[]'::jsonb;
ALTER TABLE rh_training_enrollments ADD COLUMN IF NOT EXISTS certificate_code text;

-- 3. Políticas RLS
ALTER TABLE rh_trainings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_rh_trainings" ON rh_trainings;
CREATE POLICY "anon_all_rh_trainings" ON rh_trainings FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE rh_training_enrollments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_all_rh_training_enrollments" ON rh_training_enrollments;
CREATE POLICY "anon_all_rh_training_enrollments" ON rh_training_enrollments FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 4. Seed de Cursos Oficiais Padrão com UUIDs Válidos
INSERT INTO rh_trainings (id, title, category, description, content_type, duration_minutes, cover_url, min_role_level, passing_score_percent, lessons, quiz)
VALUES 
(
  'a0000000-0000-0000-0000-000000000101',
  'Manual do Operador de Caixa: Atendimento, Sangria e Fechamento',
  'operacional',
  'Guia essencial para operadores: abertura de gaveta, registro ágil de itens, formas de pagamento (PIX, TEF, Cartão), procedimentos de sangria e fechamento cego sem quebra.',
  'multimidia',
  40,
  'https://images.unsplash.com/photo-1556742049-0a67c5574f73?w=600&auto=format&fit=crop&q=80',
  'todos',
  75,
  '[
    {
      "id": "l1",
      "title": "Aula 1: Abertura de Caixa e Fundo de Troco",
      "type": "texto",
      "duration_minutes": 10,
      "content": "### 1. Preparação Diária e Fundo de Troco\nAntes de liberar o primeiro cliente na fila, siga o checklist obrigatório:\n- **Conferência de Cédulas e Moedas**: Conte o fundo de troco fornecido pelo tesoureiro/fiscal na presença de um supervisor.\n- **Teste de Equipamentos**: Verifique o leitor de código de barras (scanner), a impressora de cupom fiscal e o terminal PIN-pad de cartão.\n- **Bobinas de Papel Reserva**: Tenha sempre ao menos 2 bobinas de papel térmico sob a bancada para evitar pausas no atendimento.\n\n> 💡 **Dica de Ouro**: Nunca compartilhe sua senha de operador de caixa com outros colegas. Toda movimentação na gaveta é de sua responsabilidade pessoal."
    },
    {
      "id": "l2",
      "title": "Aula 2: Vídeo Prático - Agilidade no Scanner e Registro de Itens",
      "type": "video",
      "duration_minutes": 15,
      "content": "https://www.youtube.com/embed/dQw4w9WgXcQ"
    },
    {
      "id": "l3",
      "title": "Aula 3: Procedimento de Sangria e Fechamento sem Quebra de Caixa",
      "type": "texto",
      "duration_minutes": 15,
      "content": "### 3. Sangrias de Segurança e Fechamento\n- **Limite de Gaveta**: Quando o valor acumulado em dinheiro ultrapassar o teto da loja (ex: R$ 500,00), chame o fiscal para a sangria imediata.\n- **Conferência das Vias**: Assine e guarde a via de sangria lacrada no cofre do PDV.\n- **Fechamento Cego**: No término do turno, emita a leitura X e conte os valores com atenção, separando comprovantes de cartão e dinheiro vivo."
    }
  ]'::jsonb,
  '[
    {
      "id": "q1",
      "question": "O que deve ser feito ao atingir o valor limite de dinheiro em espécie na gaveta do caixa?",
      "options": [
        "Guardar o dinheiro no bolso até o fim do expediente",
        "Solicitar a presença do fiscal/tesoureiro para efetuar a sangria imediata",
        "Interromper o atendimento e levar o dinheiro sozinho ao cofre",
        "Transferir o dinheiro para o caixa do colega ao lado"
      ],
      "correct_option_index": 1,
      "explanation": "A sangria de segurança deve ser feita pelo fiscal autorizado com emissão de comprovante em duas vias."
    },
    {
      "id": "q2",
      "question": "É permitido que outro colaborador utilize o caixa logado na sua matrícula/senha?",
      "options": [
        "Sim, em horários de pico ou almoço",
        "Não, o acesso do operador é pessoal e intransferível",
        "Sim, desde que autorizado verbalmente por um colega",
        "Apenas aos finais de semana"
      ],
      "correct_option_index": 1,
      "explanation": "A responsabilidade financeira do caixa é estritamente individual do operador cadastrado."
    }
  ]'::jsonb
),
(
  'a0000000-0000-0000-0000-000000000102',
  'Livro de Regras: Organização, Reposição e Precificação de Seção',
  'operacional',
  'Padrão visual corporativo Órbita: aplicação da regra PEPS (Primeiro que Entra, Primeiro que Sai), etiquetagem correta, facing de produtos e limpeza de gôndolas.',
  'texto',
  30,
  'https://images.unsplash.com/photo-1578916171728-46686eac8d58?w=600&auto=format&fit=crop&q=80',
  'operador',
  70,
  '[
    {
      "id": "l1",
      "title": "Aula 1: A Regra de Ouro do PEPS / FIFO",
      "type": "texto",
      "duration_minutes": 15,
      "content": "### 📦 Regra PEPS (Primeiro que Entra, Primeiro que Sai)\nAo abastecer as prateleiras e gôndolas da loja:\n1. **Puxe os itens mais antigos para a frente**: Os produtos com data de validade mais próxima devem ficar sempre na linha de frente do cliente.\n2. **Abasteça os itens novos no fundo**: Nunca coloque caixas recém-chegadas na frente das que já estavam expostas.\n3. **Auditoria de Validade Diária**: Reporte ao supervisor produtos com menos de 15 dias para o vencimento para inclusão na etiqueta de desconto rápido."
    },
    {
      "id": "l2",
      "title": "Aula 2: Padrão Visual de Facing e Precificação",
      "type": "texto",
      "duration_minutes": 15,
      "content": "### 🏷️ Facing e Etiquetas de Preço\n- **Rótulo sempre voltado para a frente**: Nenhum produto deve ficar virado de costas ou deitado sem necessidade.\n- **Alinhamento do Bloco**: Não deixe buracos na prateleira (\"espaço dente de vampiro\"). Use o espelho de reposição.\n- **Preço Visível**: Toda etiqueta de preço deve estar posicionada exatamente abaixo da primeira unidade da esquerda do produto."
    }
  ]'::jsonb,
  '[
    {
      "id": "q1",
      "question": "Qual o significado e a correta aplicação do método PEPS na reposição?",
      "options": [
        "Produtos mais novos ficam na frente e antigos atrás",
        "Primeiro que Entra, Primeiro que Sai (itens com validade mais próxima ficam na frente)",
        "Repor apenas o que o cliente pedir no balcão",
        "Colocar os produtos mais caros na altura dos olhos"
      ],
      "correct_option_index": 1,
      "explanation": "PEPS garante giro correto do estoque e evita perdas por vencimento."
    }
  ]'::jsonb
),
(
  'a0000000-0000-0000-0000-000000000103',
  'Gestão de Metas, Escalas e Liderança de Equipes de Loja',
  'lideranca',
  'Exclusivo para Supervisores e Gerentes: gestão de indicadores diários (ticket médio, conversão), elaboração de escala 6x1, feedbacks assertivos e engajamento.',
  'multimidia',
  60,
  'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=600&auto=format&fit=crop&q=80',
  'supervisor',
  80,
  '[
    {
      "id": "l1",
      "title": "Aula 1: Podcast Corporativo - O Papel do Líder Inspirador",
      "type": "audio",
      "duration_minutes": 20,
      "content": "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
      "summary": "Áudio-aula sobre comunicação não-violenta e alinhamento de expectativas com o time."
    },
    {
      "id": "l2",
      "title": "Aula 2: Elaboração de Escalas Trabalhistas e Alocação de Ponto",
      "type": "texto",
      "duration_minutes": 20,
      "content": "### 🗓️ Planejamento de Escalas & Legislação\n- **Descanso Semanal Remunerado (DSR)**: Obrigatório conceder 1 folga semanal, sendo ao menos um domingo no mês para mulheres e a cada 3 semanas para homens.\n- **Intervalo Interjornada**: Respeitar o intervalo mínimo de 11 horas consecutivas entre um expediente e outro.\n- **Turnos de Pico**: Concentre operadores nos horários de maior fluxo de vendas (11h-14h e 17h-20h)."
    }
  ]'::jsonb,
  '[
    {
      "id": "q1",
      "question": "Qual o intervalo mínimo obrigatório entre o fim de uma jornada de trabalho e o início da próxima (interjornada)?",
      "options": [
        "8 horas",
        "11 horas",
        "24 horas",
        "6 horas"
      ],
      "correct_option_index": 1,
      "explanation": "A CLT estipula no artigo 66 o descanso interjornada mínimo de 11 horas consecutivas."
    }
  ]'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  content_type = EXCLUDED.content_type,
  duration_minutes = EXCLUDED.duration_minutes,
  cover_url = EXCLUDED.cover_url,
  min_role_level = EXCLUDED.min_role_level,
  passing_score_percent = EXCLUDED.passing_score_percent,
  lessons = EXCLUDED.lessons,
  quiz = EXCLUDED.quiz;
