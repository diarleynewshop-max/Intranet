-- Migration: 20260827120000_roadmap_final_suite.sql
-- Description: Final Roadmap suite additions (Onboarding Checklists, Email Templates, Multi-Tier Approval Rules)

-- 1. Tabela de Onboarding de Colaboradores
CREATE TABLE IF NOT EXISTS public.hr_onboarding_checklists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  mentor_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  target_completion_date DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'em_andamento' CHECK (status IN ('planejado', 'em_andamento', 'concluido', 'cancelado')),
  progress_percent NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.hr_onboarding_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  checklist_id UUID NOT NULL REFERENCES public.hr_onboarding_checklists(id) ON DELETE CASCADE,
  category VARCHAR(50) NOT NULL DEFAULT 'documentacao' CHECK (category IN ('documentacao', 'acessos_ti', 'termos_lgpd', 'equipamentos', 'treinamento_lms', 'integracao_equipe')),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  is_completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ,
  completed_by UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  due_date DATE,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Tabela de Templates de E-mail Corporativo e Logs de Disparo
CREATE TABLE IF NOT EXISTS public.email_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(100) UNIQUE NOT NULL,
  title VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'geral',
  html_body TEXT NOT NULL,
  variables JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.email_dispatch_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_code VARCHAR(100),
  recipient_email VARCHAR(255) NOT NULL,
  recipient_name VARCHAR(255),
  subject VARCHAR(255) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'enviado' CHECK (status IN ('pendente', 'enviado', 'falha', 'simulado')),
  error_message TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. Inserção de templates iniciais de e-mail corporativo
INSERT INTO public.email_templates (code, title, subject, category, html_body, variables)
VALUES
  (
    'account_approved',
    'Acesso Aprovado na Intranet',
    'Bem-vindo(a) à Órbita Intranet — Seu acesso foi liberado!',
    'acesso',
    '<div style="font-family: sans-serif; background: #030712; color: #f8fafc; padding: 32px; border-radius: 16px;"><h2 style="color: #60a5fa;">Olá, {{name}}!</h2><p>Seu cadastro na <strong>Órbita Intranet</strong> foi aprovado pela administração.</p><p>Você já pode acessar a plataforma utilizando seu e-mail <strong>{{email}}</strong>.</p><a href="{{login_url}}" style="display:inline-block; background:#2563eb; color:#fff; padding:12px 24px; border-radius:8px; text-decoration:none; font-weight:bold; margin-top:16px;">Acessar a Intranet</a></div>',
    '["name", "email", "login_url"]'::jsonb
  ),
  (
    'payment_pending_approval',
    'Pagamento Aguardando Aprovação',
    'Solicitação de Pagamento pendente de aprovação — {{title}}',
    'financeiro',
    '<div style="font-family: sans-serif; background: #030712; color: #f8fafc; padding: 32px; border-radius: 16px;"><h2 style="color: #34d399;">Nova Solicitação de Pagamento</h2><p>Uma nova despesa no valor de <strong>R$ {{amount}}</strong> foi cadastrada por <strong>{{requester_name}}</strong> para a empresa <strong>{{company_name}}</strong>.</p><p>Vencimento: <strong>{{due_date}}</strong></p><a href="{{payment_url}}" style="display:inline-block; background:#059669; color:#fff; padding:12px 24px; border-radius:8px; text-decoration:none; font-weight:bold; margin-top:16px;">Revisar e Aprovar</a></div>',
    '["title", "amount", "requester_name", "company_name", "due_date", "payment_url"]'::jsonb
  ),
  (
    'asset_custody_sign_request',
    'Termo Patrimonial para Assinatura',
    'Termo de Guarda e Responsabilidade de Equipamento — {{asset_name}}',
    'ti',
    '<div style="font-family: sans-serif; background: #030712; color: #f8fafc; padding: 32px; border-radius: 16px;"><h2 style="color: #a78bfa;">Termo de Guarda Patrimonial</h2><p>Prezado(a) <strong>{{name}}</strong>, o equipamento <strong>{{asset_name}} (Patrimônio: {{serial_number}})</strong> foi alocado para você.</p><p>Por favor, acerte e assine eletronicamente o termo de responsabilidade na Intranet.</p><a href="{{asset_url}}" style="display:inline-block; background:#7c3aed; color:#fff; padding:12px 24px; border-radius:8px; text-decoration:none; font-weight:bold; margin-top:16px;">Visualizar e Assinar Termo</a></div>',
    '["name", "asset_name", "serial_number", "asset_url"]'::jsonb
  )
ON CONFLICT (code) DO UPDATE SET
  title = EXCLUDED.title,
  subject = EXCLUDED.subject,
  html_body = EXCLUDED.html_body,
  variables = EXCLUDED.variables,
  updated_at = timezone('utc'::text, now());

-- 4. Habilitar RLS e Políticas
ALTER TABLE public.hr_onboarding_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hr_onboarding_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_dispatch_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Onboarding checklists visiveis para colaboradores autenticados"
ON public.hr_onboarding_checklists FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Onboarding items visiveis para colaboradores autenticados"
ON public.hr_onboarding_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Templates de email visiveis para colaboradores autenticados"
ON public.email_templates FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Logs de email visiveis para colaboradores autenticados"
ON public.email_dispatch_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 5. Triggers para auditoria
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'audit_tracked_changes') THEN
    DROP TRIGGER IF EXISTS trg_audit_hr_onboarding ON public.hr_onboarding_checklists;
    CREATE TRIGGER trg_audit_hr_onboarding
      AFTER INSERT OR UPDATE OR DELETE ON public.hr_onboarding_checklists
      FOR EACH ROW EXECUTE FUNCTION public.audit_tracked_changes();

    DROP TRIGGER IF EXISTS trg_audit_email_templates ON public.email_templates;
    CREATE TRIGGER trg_audit_email_templates
      AFTER INSERT OR UPDATE OR DELETE ON public.email_templates
      FOR EACH ROW EXECUTE FUNCTION public.audit_tracked_changes();
  END IF;
END $$;
