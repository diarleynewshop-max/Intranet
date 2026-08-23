/*
  # Nivel de acesso gerenciado pelo admin

  Mantem gerente criando colaborador operacional, mas impede criacao direta de
  supervisor/gerente/admin por quem nao e admin. Alteracao posterior de role ja
  e bloqueada pelo trigger protect_employee_privileged_fields.
*/

DROP POLICY IF EXISTS "employees_insert_admin" ON public.employees;
DROP POLICY IF EXISTS "employees_insert_manager_limited" ON public.employees;

CREATE POLICY "employees_insert_manager_limited" ON public.employees
  FOR INSERT TO authenticated
  WITH CHECK (
    public.app_is_admin()
    OR (
      public.app_has_min_role('gerente')
      AND role IN ('funcionario', 'operador')
      AND account_status = 'aprovado'
    )
  );
