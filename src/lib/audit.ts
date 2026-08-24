import { supabase } from '@/lib/supabase';

type AuditPayload = {
  actorEmployeeId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, any>;
};

export async function recordAuditLog({
  actorEmployeeId,
  action,
  entityType,
  entityId,
  summary,
  metadata = {},
}: AuditPayload) {
  if (!actorEmployeeId) return;

  const { data: sessionData } = await supabase.auth.getSession();
  const { error } = await supabase.from('audit_logs').insert({
    actor_employee_id: actorEmployeeId,
    actor_user_id: sessionData.session?.user?.id || null,
    action,
    entity_type: entityType,
    entity_id: entityId || null,
    summary,
    metadata,
  });

  if (error) {
    console.warn('Nao foi possivel gravar auditoria:', error.message);
  }
}
