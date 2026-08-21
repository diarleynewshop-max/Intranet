-- ====================================================================
-- SISTEMA COMPLETO DE BENEFÍCIOS CORPORATIVOS & REGRAS DE ELEGIBILIDADE
-- ====================================================================

-- 1. Tabela do Catálogo de Benefícios Oferecidos pela Empresa
CREATE TABLE IF NOT EXISTS company_benefits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('alimentacao', 'transporte', 'saude', 'odonto', 'bem_estar', 'educacao', 'seguro', 'outro')),
  provider text NOT NULL,
  description text NOT NULL,
  company_value text NOT NULL,
  legal_basis text,
  convention_link text,
  payroll_deduction_rule text NOT NULL,
  deduction_calculation_example text,
  prerequisite_benefit_id uuid REFERENCES company_benefits(id) ON DELETE SET NULL,
  prerequisite_name text,
  allows_employee_request boolean DEFAULT true,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 2. Tabela de Benefícios Atribuídos / Ativos de Cada Colaborador
CREATE TABLE IF NOT EXISTS employee_benefits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  benefit_id uuid NOT NULL REFERENCES company_benefits(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'suspenso', 'cancelado')),
  opt_in_date date DEFAULT CURRENT_DATE,
  custom_value numeric(10,2),
  custom_details jsonb DEFAULT '{}'::jsonb,
  notes text,
  assigned_by uuid REFERENCES employees(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, benefit_id)
);

-- 3. Atualização / Adequação da Tabela benefit_requests
ALTER TABLE benefit_requests ADD COLUMN IF NOT EXISTS benefit_id uuid REFERENCES company_benefits(id) ON DELETE SET NULL;
ALTER TABLE benefit_requests ADD COLUMN IF NOT EXISTS benefit_name text;
ALTER TABLE benefit_requests ADD COLUMN IF NOT EXISTS reviewer_feedback text;
ALTER TABLE benefit_requests ADD COLUMN IF NOT EXISTS manager_approval_status text DEFAULT 'pendente';

-- 4. Habilitar RLS
ALTER TABLE company_benefits ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_benefits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_all_company_benefits" ON company_benefits;
CREATE POLICY "anon_all_company_benefits" ON company_benefits FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_all_employee_benefits" ON employee_benefits;
CREATE POLICY "anon_all_employee_benefits" ON employee_benefits FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 5. Índices para performance
CREATE INDEX IF NOT EXISTS idx_company_benefits_category ON company_benefits(category);
CREATE INDEX IF NOT EXISTS idx_employee_benefits_emp ON employee_benefits(employee_id);
CREATE INDEX IF NOT EXISTS idx_employee_benefits_benefit ON employee_benefits(benefit_id);
CREATE INDEX IF NOT EXISTS idx_benefit_requests_emp ON benefit_requests(employee_id);

-- 6. Inserção de Benefícios Padrão Realistas (com exemplos fornecidos)
INSERT INTO company_benefits (
  id,
  title,
  category,
  provider,
  description,
  company_value,
  legal_basis,
  convention_link,
  payroll_deduction_rule,
  deduction_calculation_example,
  allows_employee_request,
  active
) VALUES 
(
  'b0000000-0000-0000-0000-000000000001',
  'Vale Refeição / Alimentação (VR)',
  'alimentacao',
  'Libercard',
  'Nosso vale refeição é oferecido pela empresa Libercard. Pode ser utilizado em supermercados credenciados, restaurantes, padarias e lanchonetes. ATENÇÃO: NÃO É PERMITIDA A COMPRA DE BEBIDAS ALCOÓLICAS, CIGARROS OU QUALQUER OUTRO PRODUTO QUE NÃO SEJA GÊNERO ALIMENTÍCIO!',
  'R$ 14,10 por dia útil trabalhado',
  'Valor estabelecido pela Convenção Coletiva de Trabalho (CCT) do Comércio Varejista.',
  'https://www.sindcomerciarios.org.br/convencoes-coletivas',
  'Desconto em folha de 6% sobre o valor total do benefício fornecido no mês.',
  'Exemplo: Escala 6x1 = R$ 14,10 x 6 dias x 4 semanas = R$ 338,40 total de crédito. Desconto em folha de 6%: R$ 338,40 x 0,06 = R$ 20,30 descontados na carteira de trabalho (CTPS).',
  true,
  true
),
(
  'b0000000-0000-0000-0000-000000000002',
  'Plano de Saúde Coparticipativo',
  'saude',
  'Hapvida / NotreDame Intermédica',
  'Cobertura médica ambulatorial, hospitalar e obstetrícia em rede própria e credenciada. Acomodação em enfermaria com ampla cobertura de consultas e exames especializados.',
  'Empresa subsidia 70% da mensalidade base do titular.',
  'Benefício corporativo sob política interna de retenção e saúde ocupacional.',
  'https://www.hapvida.com.br/guia-medico',
  'Desconto em folha de 30% da mensalidade do titular + coparticipação em consultas e exames simples (R$ 18,00 por consulta eletiva).',
  'Exemplo: Mensalidade base R$ 180,00 -> Desconto do titular em folha: R$ 54,00/mês + coparticipações de atendimentos realizados.',
  true,
  true
),
(
  'b0000000-0000-0000-0000-000000000003',
  'TotalPass - Academias & Bem-Estar',
  'bem_estar',
  'TotalPass (Rede Smart Fit e Bio Ritmo)',
  'Acesso a mais de 10.000 academias e estúdios de musculação, natação, crossfit e yoga em todo o Brasil, além de treinos online no aplicativo.',
  'Acesso liberado com planos a partir de R$ 69,90/mês (desconto corporativo de até 70%).',
  'Convênio corporativo de qualidade de vida e bem-estar físico.',
  'https://totalpass.com.br/planos',
  'Desconto integral da modalidade escolhida diretamente no contracheque (mensalidade TP1 de R$ 69,90).',
  'Exemplo: Ao aderir ao plano TP1 (R$ 69,90/mês), o valor fixo de R$ 69,90 é descontado no fechamento da folha.',
  true,
  true
),
(
  'b0000000-0000-0000-0000-000000000004',
  'Vale Transporte (VT)',
  'transporte',
  'Sindiônibus / Metrô / Cartão Transporte',
  'Fornecimento de passagens para o deslocamento residência-trabalho e vice-versa, conforme a legislação vigente (Lei 7.418/85).',
  'Crédito integral das passagens necessárias para os dias úteis da escala.',
  'Lei Federal nº 7.418/1985 e Decreto nº 95.247/1987.',
  'http://www.planalto.gov.br/ccivil_03/leis/l7418.htm',
  'Desconto legal de 6% sobre o salário-base do colaborador, limitado ao valor total das passagens fornecidas.',
  'Exemplo: Salário R$ 1.600,00 -> 6% = R$ 96,00. Se o gasto de VT for R$ 220,00, desconta R$ 96,00. Se o gasto for R$ 80,00, desconta apenas R$ 80,00.',
  true,
  true
),
(
  'b0000000-0000-0000-0000-000000000005',
  'Plano Odontológico Integral',
  'odonto',
  'Unimed Odonto',
  'Cobertura odontológica completa com mais de 200 procedimentos cobertos pelo Rol ANS: restaurações, canal, extrações, profilaxia, raio-x e emergência 24h.',
  '100% subsidiado pela empresa para o colaborador titular.',
  'Acordo Coletivo de Trabalho.',
  'https://www.unimedodonto.com.br',
  'Isento de desconto para o titular. Inclusão de dependentes com desconto de R$ 24,90 por dependente/mês.',
  'Exemplo: Titular = R$ 0,00. Com 1 dependente (filho) = Desconto de R$ 24,90/mês na folha.',
  true,
  true
),
(
  'b0000000-0000-0000-0000-000000000006',
  'Seguro de Vida em Grupo',
  'seguro',
  'MetLife Seguros',
  'Cobertura para morte natural/acidental, invalidez permanente total ou parcial por acidente e assistência funeral estendida à família.',
  '100% pago pela empresa para todos os colaboradores CLT.',
  'Apólice corporativa e CCT.',
  NULL,
  'Totalmente gratuito para o funcionário (Custeio integral da empresa).',
  'Exemplo: Desconto R$ 0,00 no contracheque.',
  false,
  true
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  provider = EXCLUDED.provider,
  description = EXCLUDED.description,
  company_value = EXCLUDED.company_value,
  legal_basis = EXCLUDED.legal_basis,
  convention_link = EXCLUDED.convention_link,
  payroll_deduction_rule = EXCLUDED.payroll_deduction_rule,
  deduction_calculation_example = EXCLUDED.deduction_calculation_example,
  allows_employee_request = EXCLUDED.allows_employee_request,
  active = EXCLUDED.active;

-- Atualizar o pré-requisito do TotalPass apontando para o Plano de Saúde Hapvida
UPDATE company_benefits 
SET prerequisite_benefit_id = 'b0000000-0000-0000-0000-000000000002',
    prerequisite_name = 'Plano de Saúde Coparticipativo (Hapvida)'
WHERE id = 'b0000000-0000-0000-0000-000000000003';
