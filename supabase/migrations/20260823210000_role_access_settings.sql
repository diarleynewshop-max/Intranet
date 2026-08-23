/*
  # Controle de acesso por perfil

  Configura, por nivel de acesso, quais telas aparecem e quais acoes sao
  permitidas. Admin sempre fica com acesso total para evitar bloqueio acidental.
*/

CREATE TABLE IF NOT EXISTS public.role_access_settings (
  role text NOT NULL CHECK (role IN ('admin', 'gerente', 'supervisor', 'operador', 'funcionario')),
  kind text NOT NULL CHECK (kind IN ('view', 'action')),
  key text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz DEFAULT now(),
  updated_by uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  PRIMARY KEY (role, kind, key)
);

ALTER TABLE public.role_access_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.role_access_settings TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.role_access_settings TO authenticated;
REVOKE ALL ON public.role_access_settings FROM anon;

DROP POLICY IF EXISTS "role_access_select_authenticated" ON public.role_access_settings;
DROP POLICY IF EXISTS "role_access_write_admin" ON public.role_access_settings;
DROP POLICY IF EXISTS "role_access_update_admin" ON public.role_access_settings;
DROP POLICY IF EXISTS "role_access_delete_admin" ON public.role_access_settings;

CREATE POLICY "role_access_select_authenticated" ON public.role_access_settings
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "role_access_write_admin" ON public.role_access_settings
  FOR INSERT TO authenticated WITH CHECK (public.app_is_admin());

CREATE POLICY "role_access_update_admin" ON public.role_access_settings
  FOR UPDATE TO authenticated
  USING (public.app_is_admin())
  WITH CHECK (public.app_is_admin());

CREATE POLICY "role_access_delete_admin" ON public.role_access_settings
  FOR DELETE TO authenticated USING (public.app_is_admin());

WITH roles(role, score) AS (
  VALUES
    ('admin', 5),
    ('gerente', 4),
    ('supervisor', 3),
    ('operador', 2),
    ('funcionario', 1)
),
views(key) AS (
  VALUES
    ('dashboard'), ('payments'), ('announcements'), ('calendar'), ('trainings'),
    ('rh'), ('dp'), ('benefits'), ('executive'), ('gris'), ('it'), ('forms'),
    ('chat'), ('employees'), ('companies'), ('profile')
),
seed AS (
  SELECT
    r.role,
    'view'::text AS kind,
    v.key,
    CASE
      WHEN r.role = 'admin' THEN true
      WHEN v.key IN ('dashboard', 'profile') THEN true
      WHEN v.key = 'payments' THEN r.role <> 'funcionario'
      WHEN v.key = 'executive' THEN r.score >= 4
      WHEN v.key IN ('gris', 'companies') THEN r.score >= 3
      ELSE true
    END AS enabled
  FROM roles r CROSS JOIN views v
),
actions(key) AS (
  VALUES
    ('manage_companies'), ('manage_employees'), ('create_announcements'),
    ('delete_announcements'), ('upload_forms'), ('delete_forms'),
    ('create_payments'), ('approve_payments'), ('pay_payments'), ('delete_payments'),
    ('manage_rh'), ('create_jobs'), ('manage_offboarding'), ('manage_dp'),
    ('manage_vacations'), ('manage_payslips'), ('manage_epis'),
    ('approve_time_adjustments'), ('review_medical_certificates'),
    ('manage_it'), ('manage_benefits'), ('manage_reimbursements'), ('view_executive'),
    ('manage_executive'), ('manage_okrs'), ('manage_risks'), ('manage_audits'),
    ('manage_whistleblower'), ('manage_procedures'), ('manage_trainings'),
    ('view_financial_costs'), ('view_confidential_cpf')
),
action_seed AS (
  SELECT
    r.role,
    'action'::text AS kind,
    a.key,
    CASE
      WHEN r.role = 'admin' THEN true
      WHEN a.key = 'manage_companies' THEN false
      WHEN a.key IN ('manage_employees', 'delete_announcements', 'delete_forms') THEN r.score >= 4
      WHEN a.key IN ('create_announcements', 'upload_forms', 'manage_dp', 'manage_vacations',
                     'manage_payslips', 'manage_epis', 'approve_time_adjustments',
                     'review_medical_certificates', 'manage_it', 'manage_risks',
                     'manage_audits', 'manage_procedures', 'view_confidential_cpf') THEN r.score >= 3
      WHEN a.key = 'create_payments' THEN r.role <> 'funcionario'
      WHEN a.key IN ('approve_payments', 'pay_payments', 'manage_rh', 'create_jobs',
                     'manage_offboarding', 'manage_benefits', 'manage_reimbursements',
                     'view_executive', 'view_financial_costs') THEN r.score >= 4
      WHEN a.key IN ('delete_payments', 'manage_executive', 'manage_okrs',
                     'manage_whistleblower', 'manage_trainings') THEN false
      ELSE false
    END AS enabled
  FROM roles r CROSS JOIN actions a
)
INSERT INTO public.role_access_settings (role, kind, key, enabled)
SELECT role, kind, key, enabled FROM seed
UNION ALL
SELECT role, kind, key, enabled FROM action_seed
ON CONFLICT (role, kind, key) DO NOTHING;
