/*
  # Migração de Segurança: Supabase Auth + RLS por papel

  Substitui a autenticação client-side (senha em texto puro na tabela `employees`
  comparada no navegador) por Supabase Auth, e troca as políticas RLS abertas
  (`TO anon ... USING (true)`) por políticas baseadas em `auth.uid()` e no papel
  do colaborador.

  ATENÇÃO — passos manuais obrigatórios após aplicar esta migração:
    1. No painel Supabase > Authentication > Providers > Email:
       ative "Confirm email". Sem isso, qualquer pessoa que saiba o e-mail de um
       admin pode se cadastrar com ele e herdar o papel de admin (ver etapa 3).
    2. Todos os colaboradores precisam se cadastrar novamente (mesmo e-mail) ou
       usar "Esqueci minha senha". As senhas antigas foram descartadas.
    3. Promova o primeiro admin manualmente via SQL:
         update employees set role = 'admin' where email = 'voce@empresa.com.br';

  Ordem: 1) vínculo com auth.users  2) funções auxiliares de papel
         3) limpeza das políticas antigas  4) políticas novas por tabela
*/

-- ===========================================================================
-- 1. VÍNCULO ENTRE employees E auth.users
-- ===========================================================================

-- `user_id` já existia como uuid solto; vira FK real para auth.users.
ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS user_id uuid;

-- Limpa vínculos órfãos antes de criar a FK (ex.: dados de teste).
UPDATE employees e
   SET user_id = NULL
 WHERE e.user_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = e.user_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'employees_user_id_fkey'
  ) THEN
    ALTER TABLE employees
      ADD CONSTRAINT employees_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS employees_user_id_key
  ON employees (user_id) WHERE user_id IS NOT NULL;

-- E-mail passa a ser comparado sempre em minúsculas (o login normaliza).
CREATE UNIQUE INDEX IF NOT EXISTS employees_email_lower_key
  ON employees (lower(email));

-- A senha em texto puro deixa de existir. O hash agora vive em auth.users.
ALTER TABLE employees DROP COLUMN IF EXISTS password;

/*
  Ao criar um usuário no Supabase Auth:
    - se já existe um employee com o mesmo e-mail, apenas vincula (preserva
      papel, departamento, histórico);
    - caso contrário cria um employee novo com o papel mínimo.

  O papel NUNCA vem do cliente: quem se cadastra sempre entra como
  'funcionario'. Promoção só por admin (ver política de UPDATE em employees).
*/
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  existing_id uuid;
  clean_email text := lower(trim(NEW.email));
BEGIN
  SELECT id INTO existing_id
    FROM public.employees
   WHERE lower(email) = clean_email
   LIMIT 1;

  IF existing_id IS NOT NULL THEN
    UPDATE public.employees
       SET user_id = NEW.id,
           email   = clean_email
     WHERE id = existing_id;
  ELSE
    INSERT INTO public.employees (user_id, email, name, role, department)
    VALUES (
      NEW.id,
      clean_email,
      COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''), split_part(clean_email, '@', 1)),
      'funcionario',
      COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'department'), ''), 'Geral')
    );
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ===========================================================================
-- 2. FUNÇÕES AUXILIARES DE PAPEL
-- ===========================================================================
/*
  SECURITY DEFINER de propósito: as políticas de `employees` chamam estas
  funções, e sem o bypass de RLS a consulta interna reentraria na própria
  política (recursão infinita). `search_path` fixo evita sequestro por
  objetos criados em schemas do usuário.

  Espelha src/lib/permissions.ts:
    admin 5 > gerente 4 > supervisor 3 > operador 2 > funcionario 1
*/

CREATE OR REPLACE FUNCTION public.app_current_employee_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT id FROM public.employees WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.app_current_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT role FROM public.employees WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.app_role_score(r text)
RETURNS int
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE r
    WHEN 'admin'       THEN 5
    WHEN 'gerente'     THEN 4
    WHEN 'supervisor'  THEN 3
    WHEN 'operador'    THEN 2
    WHEN 'funcionario' THEN 1
    ELSE 0
  END;
$$;

-- true se o usuário logado tem papel >= o mínimo exigido.
CREATE OR REPLACE FUNCTION public.app_has_min_role(min_role text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.app_role_score(public.app_current_role())
         >= public.app_role_score(min_role);
$$;

CREATE OR REPLACE FUNCTION public.app_is_admin()
RETURNS boolean
LANGUAGE sql STABLE
AS $$ SELECT public.app_current_role() = 'admin'; $$;

-- Confere se a linha pertence ao colaborador logado.
CREATE OR REPLACE FUNCTION public.app_is_self(target uuid)
RETURNS boolean
LANGUAGE sql STABLE
AS $$ SELECT target IS NOT NULL AND target = public.app_current_employee_id(); $$;

/*
  Trava de escalação de privilégio.

  A política de UPDATE em `employees` deixa cada um editar o próprio cadastro
  (nome, avatar, telefone...), mas RLS não sabe distinguir COLUNAS. Sem isto,
  qualquer colaborador poderia mandar {"role":"admin"} no próprio registro.
  O trigger devolve os campos sensíveis ao valor anterior quando quem edita
  não é admin.
*/
CREATE OR REPLACE FUNCTION public.protect_employee_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.app_is_admin() THEN
    RETURN NEW;
  END IF;

  NEW.role       := OLD.role;
  NEW.user_id    := OLD.user_id;
  NEW.company_id := OLD.company_id;
  NEW.cpf        := OLD.cpf;
  NEW.email      := OLD.email;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS employees_protect_privileged_fields ON employees;
CREATE TRIGGER employees_protect_privileged_fields
  BEFORE UPDATE ON employees
  FOR EACH ROW EXECUTE FUNCTION public.protect_employee_privileged_fields();

-- ===========================================================================
-- 3. REMOÇÃO DAS POLÍTICAS ABERTAS + BLOQUEIO DO PAPEL anon
-- ===========================================================================
/*
  Remove TODAS as políticas existentes do schema public. As antigas eram
  `TO anon, authenticated USING (true)`, ou seja: qualquer pessoa de posse da
  anon key (que é pública e vai no bundle JS) lia e escrevia folha de
  pagamento, atestados, denúncias e tokens OAuth. Recriamos do zero abaixo.
*/
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname
      FROM pg_policies
     WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I',
                   p.policyname, p.schemaname, p.tablename);
  END LOOP;
END $$;

-- Garante RLS ligado (e forçado) em todas as tabelas do schema public.
DO $$
DECLARE t record;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;

-- anon perde qualquer acesso a dados: só serve para o fluxo de login/signup.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- ===========================================================================
-- 4. POLÍTICAS NOVAS
-- ===========================================================================

-- --- employees -------------------------------------------------------------
-- Diretório interno: todo colaborador logado vê os colegas (chat, organograma,
-- aniversários). Escrita: só o próprio cadastro ou RH/admin — e o trigger
-- acima impede que alguém mude o próprio papel.
CREATE POLICY "employees_select" ON employees
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "employees_insert_admin" ON employees
  FOR INSERT TO authenticated
  WITH CHECK (app_has_min_role('gerente'));

CREATE POLICY "employees_update_self_or_hr" ON employees
  FOR UPDATE TO authenticated
  USING (app_is_self(id) OR app_has_min_role('gerente'))
  WITH CHECK (app_is_self(id) OR app_has_min_role('gerente'));

CREATE POLICY "employees_delete_admin" ON employees
  FOR DELETE TO authenticated USING (app_is_admin());

-- --- Categoria A: conteúdo institucional -----------------------------------
-- Qualquer colaborador logado LÊ; escrita exige o papel mínimo indicado.
-- (Os papéis espelham hasPermission() em src/lib/permissions.ts.)
DO $$
DECLARE
  spec record;
BEGIN
  FOR spec IN
    SELECT * FROM (VALUES
      ('companies',                    'admin'),
      ('announcements',                'supervisor'),
      ('announcement_polls',           'supervisor'),
      ('announcement_poll_options',    'supervisor'),
      ('campaign_banners',             'supervisor'),
      ('forms',                        'supervisor'),
      ('spreadsheets',                 'supervisor'),
      ('job_postings',                 'gerente'),
      ('rh_trainings',                 'gerente'),
      ('company_benefits',             'gerente'),
      ('benefit_partners',             'gerente'),
      ('it_system_status',             'supervisor'),
      ('it_assets',                    'supervisor'),
      ('gris_standard_procedures',     'supervisor'),
      ('risk_matrix',                  'supervisor'),
      ('non_conformities',             'supervisor'),
      ('audit_checklists',             'supervisor'),
      ('store_budget_limits',          'gerente'),
      ('hr_climate_surveys',           'gerente')
    ) AS t(tbl, min_role)
  LOOP
    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I
        FOR SELECT TO authenticated USING (true)$f$,
      spec.tbl || '_select_all', spec.tbl);

    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I
        FOR INSERT TO authenticated WITH CHECK (public.app_has_min_role(%3$L))$f$,
      spec.tbl || '_insert_role', spec.tbl, spec.min_role);

    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I
        FOR UPDATE TO authenticated
        USING (public.app_has_min_role(%3$L))
        WITH CHECK (public.app_has_min_role(%3$L))$f$,
      spec.tbl || '_update_role', spec.tbl, spec.min_role);

    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I
        FOR DELETE TO authenticated USING (public.app_has_min_role(%3$L))$f$,
      spec.tbl || '_delete_role', spec.tbl, spec.min_role);
  END LOOP;
END $$;

-- --- Categoria B: dado pessoal do colaborador ------------------------------
-- Cada um enxerga APENAS a própria linha; RH/gestão (papel mínimo por tabela)
-- enxerga todas. É o que protege holerite, atestado, férias, avaliação.
DO $$
DECLARE
  spec record;
BEGIN
  FOR spec IN
    SELECT * FROM (VALUES
      ('dp_payslips',                    'employee_id', 'supervisor'),
      ('medical_certificates',           'employee_id', 'supervisor'),
      ('dp_vacation_requests',           'employee_id', 'supervisor'),
      ('dp_epi_assignments',             'employee_id', 'supervisor'),
      ('time_records',                   'employee_id', 'supervisor'),
      ('time_adjustments',               'employee_id', 'supervisor'),
      ('employee_dependents',            'employee_id', 'supervisor'),
      ('employee_signatures',            'employee_id', 'supervisor'),
      ('benefit_requests',               'employee_id', 'gerente'),
      ('benefit_reimbursements',         'employee_id', 'gerente'),
      ('employee_benefits',              'employee_id', 'gerente'),
      ('hr_one_on_ones',                 'employee_id', 'gerente'),
      ('hr_pdi_goals',                   'employee_id', 'gerente'),
      ('hr_evaluations',                 'employee_id', 'gerente'),
      ('hr_onboarding_checklists',       'employee_id', 'gerente'),
      ('job_applications',               'employee_id', 'gerente'),
      ('offboarding_requests',           'employee_id', 'gerente'),
      ('rh_training_enrollments',        'employee_id', 'gerente'),
      ('gris_procedure_acknowledgments', 'employee_id', 'supervisor')
    ) AS t(tbl, owner_col, min_role)
  LOOP
    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I
        FOR SELECT TO authenticated
        USING (public.app_is_self(%3$I) OR public.app_has_min_role(%4$L))$f$,
      spec.tbl || '_select_self_or_hr', spec.tbl, spec.owner_col, spec.min_role);

    -- O colaborador cria a própria solicitação (férias, reembolso, adesão).
    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I
        FOR INSERT TO authenticated
        WITH CHECK (public.app_is_self(%3$I) OR public.app_has_min_role(%4$L))$f$,
      spec.tbl || '_insert_self_or_hr', spec.tbl, spec.owner_col, spec.min_role);

    -- Aprovar/alterar é sempre de RH: evita auto-aprovação de férias, etc.
    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I
        FOR UPDATE TO authenticated
        USING (public.app_has_min_role(%3$L))
        WITH CHECK (public.app_has_min_role(%3$L))$f$,
      spec.tbl || '_update_hr', spec.tbl, spec.min_role);

    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I
        FOR DELETE TO authenticated USING (public.app_has_min_role(%3$L))$f$,
      spec.tbl || '_delete_hr', spec.tbl, spec.min_role);
  END LOOP;
END $$;

-- --- Categoria C: estritamente privado (nem RH acessa) ---------------------
-- notifications: caixa pessoal. google_calendar_tokens: credencial OAuth —
-- vazar isto dá acesso à agenda Google do colaborador.
-- Ler/marcar como lida/apagar: só o dono da notificação.
CREATE POLICY "notifications_select_own" ON notifications
  FOR SELECT TO authenticated USING (app_is_self(employee_id));
CREATE POLICY "notifications_update_own" ON notifications
  FOR UPDATE TO authenticated
  USING (app_is_self(employee_id)) WITH CHECK (app_is_self(employee_id));
CREATE POLICY "notifications_delete_own" ON notifications
  FOR DELETE TO authenticated USING (app_is_self(employee_id));
/*
  Inserir para OUTRO colaborador é intencional: RSVP avisa quem criou o evento,
  mensagem no chat avisa o destinatário, aprovação de férias avisa o solicitante.
  Restringir a inserção ao próprio usuário quebraria todos esses fluxos.
*/
CREATE POLICY "notifications_insert_any" ON notifications
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "gcal_tokens_own" ON google_calendar_tokens
  FOR ALL TO authenticated
  USING (app_is_self(employee_id))
  WITH CHECK (app_is_self(employee_id));

-- --- Chat: acesso restrito aos membros do grupo ----------------------------
CREATE OR REPLACE FUNCTION public.app_is_group_member(gid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.chat_group_members m
     WHERE m.group_id = gid
       AND m.employee_id = public.app_current_employee_id()
  );
$$;

CREATE OR REPLACE FUNCTION public.app_is_group_owner(gid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.chat_groups g
     WHERE g.id = gid AND g.created_by = public.app_current_employee_id()
  );
$$;

/*
  O dono também precisa enxergar: ao criar um grupo o app faz
  .insert().select().single(), e nesse instante ele ainda não consta como
  membro (os membros são inseridos no passo seguinte). Sem "OU dono", o
  select pós-insert volta vazio e a criação de conversa quebra.
*/
CREATE POLICY "chat_groups_member_select" ON chat_groups
  FOR SELECT TO authenticated
  USING (app_is_group_member(id) OR app_is_group_owner(id));
CREATE POLICY "chat_groups_insert" ON chat_groups
  FOR INSERT TO authenticated WITH CHECK (app_is_self(created_by));
CREATE POLICY "chat_groups_update_member" ON chat_groups
  FOR UPDATE TO authenticated
  USING (app_is_group_member(id)) WITH CHECK (app_is_group_member(id));
CREATE POLICY "chat_groups_delete_owner" ON chat_groups
  FOR DELETE TO authenticated USING (app_is_group_owner(id) OR app_is_admin());

-- Membros: o próprio usuário entra/sai; membros já dentro veem a lista e
-- podem convidar (o app cria a DM inserindo os dois participantes).
CREATE POLICY "chat_members_select" ON chat_group_members
  FOR SELECT TO authenticated
  USING (app_is_self(employee_id) OR app_is_group_member(group_id));
CREATE POLICY "chat_members_insert" ON chat_group_members
  FOR INSERT TO authenticated
  WITH CHECK (
    app_is_self(employee_id)
    OR app_is_group_member(group_id)
    OR app_is_group_owner(group_id)
  );
CREATE POLICY "chat_members_delete" ON chat_group_members
  FOR DELETE TO authenticated
  USING (app_is_self(employee_id) OR app_is_group_member(group_id));

CREATE POLICY "chat_messages_member_select" ON chat_messages
  FOR SELECT TO authenticated USING (app_is_group_member(group_id));
CREATE POLICY "chat_messages_insert" ON chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (app_is_self(sender_id) AND app_is_group_member(group_id));
-- Só o autor apaga a própria mensagem.
CREATE POLICY "chat_messages_delete_own" ON chat_messages
  FOR DELETE TO authenticated USING (app_is_self(sender_id) OR app_is_admin());

-- --- Mural: interações do próprio colaborador ------------------------------
CREATE POLICY "ann_comments_select" ON announcement_comments
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "ann_comments_insert" ON announcement_comments
  FOR INSERT TO authenticated WITH CHECK (app_is_self(author_id));
CREATE POLICY "ann_comments_delete" ON announcement_comments
  FOR DELETE TO authenticated
  USING (app_is_self(author_id) OR app_has_min_role('gerente'));

CREATE POLICY "ann_reactions_select" ON announcement_reactions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "ann_reactions_insert" ON announcement_reactions
  FOR INSERT TO authenticated WITH CHECK (app_is_self(employee_id));
CREATE POLICY "ann_reactions_delete" ON announcement_reactions
  FOR DELETE TO authenticated USING (app_is_self(employee_id));

CREATE POLICY "poll_votes_select" ON announcement_poll_votes
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "poll_votes_insert" ON announcement_poll_votes
  FOR INSERT TO authenticated WITH CHECK (app_is_self(employee_id));
CREATE POLICY "poll_votes_delete" ON announcement_poll_votes
  FOR DELETE TO authenticated USING (app_is_self(employee_id));

-- --- Agenda: confirmação de presença ---------------------------------------
CREATE POLICY "event_attendees_select" ON event_attendees
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "event_attendees_insert" ON event_attendees
  FOR INSERT TO authenticated
  WITH CHECK (
    app_is_self(employee_id)
    OR EXISTS (SELECT 1 FROM events e
                WHERE e.id = event_id AND app_is_self(e.created_by))
  );
-- RSVP: só o convidado muda o próprio status.
CREATE POLICY "event_attendees_update_self" ON event_attendees
  FOR UPDATE TO authenticated
  USING (app_is_self(employee_id)) WITH CHECK (app_is_self(employee_id));
CREATE POLICY "event_attendees_delete" ON event_attendees
  FOR DELETE TO authenticated
  USING (
    app_is_self(employee_id)
    OR EXISTS (SELECT 1 FROM events e
                WHERE e.id = event_id AND app_is_self(e.created_by))
  );

-- --- Financeiro: solicitações de pagamento ---------------------------------
/*
  Vê quem: criou, é aprovador/pagador designado, foi marcado como stakeholder,
  ou tem papel de gestão (approve_payments = gerente+).
  Aprovar/pagar continua sendo gerente+; excluir, só admin.
*/
CREATE OR REPLACE FUNCTION public.app_can_see_payment(req_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.app_has_min_role('gerente')
      OR EXISTS (
           SELECT 1 FROM public.payment_requests r
            WHERE r.id = req_id
              AND (public.app_is_self(r.created_by)
                OR public.app_is_self(r.approver_id)
                OR public.app_is_self(r.payer_id))
         )
      OR EXISTS (
           SELECT 1 FROM public.payment_request_stakeholders s
            WHERE s.payment_request_id = req_id
              AND public.app_is_self(s.employee_id)
         );
$$;

CREATE POLICY "payment_requests_select" ON payment_requests
  FOR SELECT TO authenticated USING (app_can_see_payment(id));
CREATE POLICY "payment_requests_insert" ON payment_requests
  FOR INSERT TO authenticated WITH CHECK (app_is_self(created_by));
CREATE POLICY "payment_requests_update" ON payment_requests
  FOR UPDATE TO authenticated
  USING (app_has_min_role('gerente') OR app_is_self(created_by))
  WITH CHECK (app_has_min_role('gerente') OR app_is_self(created_by));
CREATE POLICY "payment_requests_delete" ON payment_requests
  FOR DELETE TO authenticated USING (app_is_admin());

-- Tabelas-filhas herdam a visibilidade da solicitação-pai.
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'payment_request_splits',
    'payment_request_quotes',
    'payment_request_stakeholders',
    'payment_request_comments',
    'payment_request_logs'
  ]
  LOOP
    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I
        FOR SELECT TO authenticated
        USING (public.app_can_see_payment(payment_request_id))$f$,
      tbl || '_select', tbl);

    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I
        FOR INSERT TO authenticated
        WITH CHECK (public.app_can_see_payment(payment_request_id))$f$,
      tbl || '_insert', tbl);

    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I
        FOR UPDATE TO authenticated
        USING (public.app_has_min_role('gerente'))
        WITH CHECK (public.app_has_min_role('gerente'))$f$,
      tbl || '_update', tbl);

    EXECUTE format($f$
      CREATE POLICY %1$I ON public.%2$I
        FOR DELETE TO authenticated
        USING (public.app_has_min_role('gerente'))$f$,
      tbl || '_delete', tbl);
  END LOOP;
END $$;

-- --- Diretoria: confidencial (view_executive = admin|gerente) --------------
CREATE POLICY "executive_minutes_all" ON executive_minutes
  FOR ALL TO authenticated
  USING (app_has_min_role('gerente')) WITH CHECK (app_has_min_role('gerente'));

CREATE POLICY "executive_okrs_select" ON executive_okrs
  FOR SELECT TO authenticated USING (app_has_min_role('gerente'));
CREATE POLICY "executive_okrs_write" ON executive_okrs
  FOR ALL TO authenticated USING (app_is_admin()) WITH CHECK (app_is_admin());

-- --- TI: chamados ----------------------------------------------------------
CREATE POLICY "it_tickets_select" ON it_tickets
  FOR SELECT TO authenticated
  USING (app_is_self(requester_id) OR app_is_self(assigned_to) OR app_has_min_role('supervisor'));
CREATE POLICY "it_tickets_insert" ON it_tickets
  FOR INSERT TO authenticated WITH CHECK (app_is_self(requester_id));
CREATE POLICY "it_tickets_update" ON it_tickets
  FOR UPDATE TO authenticated
  USING (app_is_self(assigned_to) OR app_has_min_role('supervisor'))
  WITH CHECK (app_is_self(assigned_to) OR app_has_min_role('supervisor'));
CREATE POLICY "it_tickets_delete" ON it_tickets
  FOR DELETE TO authenticated USING (app_has_min_role('supervisor'));

-- Notas internas (is_internal) ficam invisíveis para o solicitante.
CREATE POLICY "it_ticket_messages_select" ON it_ticket_messages
  FOR SELECT TO authenticated
  USING (
    (NOT COALESCE(is_internal, false) OR app_has_min_role('supervisor'))
    AND EXISTS (
      SELECT 1 FROM it_tickets t
       WHERE t.id = ticket_id
         AND (app_is_self(t.requester_id) OR app_is_self(t.assigned_to)
              OR app_has_min_role('supervisor'))
    )
  );
CREATE POLICY "it_ticket_messages_insert" ON it_ticket_messages
  FOR INSERT TO authenticated WITH CHECK (app_is_self(sender_id));
CREATE POLICY "it_ticket_messages_delete" ON it_ticket_messages
  FOR DELETE TO authenticated USING (app_has_min_role('supervisor'));

-- --- Reconhecimento entre colegas ------------------------------------------
CREATE POLICY "kudos_select" ON corporate_kudos
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "kudos_insert" ON corporate_kudos
  FOR INSERT TO authenticated
  WITH CHECK (app_is_self(sender_id) AND sender_id <> receiver_id);
CREATE POLICY "kudos_delete" ON corporate_kudos
  FOR DELETE TO authenticated USING (app_is_self(sender_id) OR app_is_admin());

-- --- Canal de denúncias: anonimato real ------------------------------------
/*
  A tabela não guarda quem denunciou (de propósito). Antes, porém, qualquer um
  com a anon key lia TODAS as denúncias, inclusive as que o acusam.

  Agora: só o comitê (admin, = manage_whistleblower) lê pela tabela. O
  denunciante acompanha o caso pelo código de protocolo, via função
  SECURITY DEFINER que exige o código exato — sem código, sem acesso.
*/
CREATE POLICY "whistleblower_reports_insert" ON gris_whistleblower_reports
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "whistleblower_reports_committee" ON gris_whistleblower_reports
  FOR SELECT TO authenticated USING (app_is_admin());
CREATE POLICY "whistleblower_reports_update" ON gris_whistleblower_reports
  FOR UPDATE TO authenticated USING (app_is_admin()) WITH CHECK (app_is_admin());
CREATE POLICY "whistleblower_reports_delete" ON gris_whistleblower_reports
  FOR DELETE TO authenticated USING (app_is_admin());

CREATE POLICY "whistleblower_messages_committee" ON gris_whistleblower_messages
  FOR ALL TO authenticated USING (app_is_admin()) WITH CHECK (app_is_admin());

-- Consulta por protocolo (usada pelo denunciante, sem expor a tabela).
CREATE OR REPLACE FUNCTION public.track_whistleblower_report(p_code text)
RETURNS TABLE (
  id uuid, protocol_code text, topic text, description text,
  status text, resolution_notes text, created_at timestamptz, updated_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT r.id, r.protocol_code, r.topic, r.description,
         r.status, r.resolution_notes, r.created_at, r.updated_at
    FROM public.gris_whistleblower_reports r
   WHERE r.protocol_code = upper(trim(p_code))
   LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.track_whistleblower_report(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.track_whistleblower_report(text) TO authenticated;

-- --- Pesquisa de clima: voto anônimo ---------------------------------------
-- Os votos não têm employee_id (anônimos). Mas o campo `feedback` é texto
-- livre e identificável, então a leitura fica restrita à gestão.
CREATE POLICY "climate_votes_insert" ON hr_climate_votes
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "climate_votes_select_hr" ON hr_climate_votes
  FOR SELECT TO authenticated USING (app_has_min_role('gerente'));
CREATE POLICY "climate_votes_delete_admin" ON hr_climate_votes
  FOR DELETE TO authenticated USING (app_is_admin());

-- ===========================================================================
-- 5. REDE DE SEGURANÇA
-- ===========================================================================
/*
  Qualquer tabela do schema public que tenha ficado sem política nenhuma
  (esquecida aqui, ou criada por uma migração futura) fica inacessível por
  padrão — RLS sem política = nega tudo. Este bloco apenas AVISA no log,
  para que a falta apareça no deploy em vez de virar uma tela quebrada.
*/
DO $$
DECLARE t record;
BEGIN
  FOR t IN
    SELECT c.relname
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind = 'r'
       AND NOT EXISTS (
         SELECT 1 FROM pg_policies p
          WHERE p.schemaname = 'public' AND p.tablename = c.relname
       )
  LOOP
    RAISE WARNING 'Tabela sem política RLS (acesso negado por padrão): %', t.relname;
  END LOOP;
END $$;

-- --- Agenda: eventos -------------------------------------------------------
-- Qualquer colaborador cria evento, mas só o criador (ou supervisor+) edita
-- e apaga — senão um funcionário apagaria a reunião de outro.
CREATE POLICY "events_select_all" ON events
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "events_insert" ON events
  FOR INSERT TO authenticated WITH CHECK (app_is_self(created_by));
CREATE POLICY "events_update_owner" ON events
  FOR UPDATE TO authenticated
  USING (app_is_self(created_by) OR app_has_min_role('supervisor'))
  WITH CHECK (app_is_self(created_by) OR app_has_min_role('supervisor'));
CREATE POLICY "events_delete_owner" ON events
  FOR DELETE TO authenticated
  USING (app_is_self(created_by) OR app_has_min_role('supervisor'));
