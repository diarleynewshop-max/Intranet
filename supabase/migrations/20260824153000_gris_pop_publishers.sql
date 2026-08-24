-- POPs só podem ser publicados/alterados por Gerência, Diretoria/Admin ou TI.
CREATE OR REPLACE FUNCTION public.app_can_publish_gris_pop()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.app_current_role() IN ('admin', 'gerente')
    OR EXISTS (
      SELECT 1
      FROM public.employees
      WHERE id = public.app_current_employee_id()
        AND (
          coalesce(position, '') ~* '(^|[^[:alpha:]])ti([^[:alpha:]]|$)|tecnologia|informática|informatica'
          OR coalesce(department, '') ~* '(^|[^[:alpha:]])ti([^[:alpha:]]|$)|tecnologia|informática|informatica'
        )
    );
$$;

DROP POLICY IF EXISTS gris_standard_procedures_insert_role ON public.gris_standard_procedures;
DROP POLICY IF EXISTS gris_standard_procedures_update_role ON public.gris_standard_procedures;
DROP POLICY IF EXISTS gris_standard_procedures_delete_role ON public.gris_standard_procedures;

CREATE POLICY gris_standard_procedures_insert_authorized ON public.gris_standard_procedures
  FOR INSERT TO authenticated WITH CHECK (public.app_can_publish_gris_pop());
CREATE POLICY gris_standard_procedures_update_authorized ON public.gris_standard_procedures
  FOR UPDATE TO authenticated
  USING (public.app_can_publish_gris_pop())
  WITH CHECK (public.app_can_publish_gris_pop());
CREATE POLICY gris_standard_procedures_delete_authorized ON public.gris_standard_procedures
  FOR DELETE TO authenticated USING (public.app_can_publish_gris_pop());
