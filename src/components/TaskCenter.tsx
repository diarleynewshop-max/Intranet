import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronRight, ClipboardList, Clock3, FileSignature, Gift, GraduationCap, Headphones, Palmtree, Receipt, UserCheck } from 'lucide-react';
import { supabase, type Employee, type TaskItem } from '@/lib/supabase';
import type { View } from '@/App';
import { canAccessView, type ViewAccessKey } from '@/lib/permissions';
import { recordAuditLog } from '@/lib/audit';

interface TaskCenterProps {
  currentEmployee: Employee | null | undefined;
  setView: (view: View) => void;
}

type DerivedTask = {
  id: string;
  title: string;
  subtitle: string;
  target_view: View;
  priority: TaskItem['priority'];
  icon: typeof UserCheck;
};

const validViews = new Set<View>([
  'dashboard',
  'payments',
  'announcements',
  'calendar',
  'trainings',
  'rh',
  'dp',
  'benefits',
  'executive',
  'gris',
  'it',
  'forms',
  'chat',
  'employees',
  'companies',
  'profile',
]);

const priorityClass: Record<TaskItem['priority'], string> = {
  low: 'text-slate-400 bg-slate-500/10 border-slate-700/50',
  normal: 'text-blue-300 bg-blue-500/10 border-blue-700/50',
  high: 'text-amber-300 bg-amber-500/10 border-amber-700/50',
  urgent: 'text-red-300 bg-red-500/10 border-red-700/50',
};

function resolveTargetView(view: string): View {
  return validViews.has(view as View) ? (view as View) : 'dashboard';
}

function formatDueDate(date?: string | null) {
  if (!date) return null;
  return new Date(date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function TaskCenter({ currentEmployee, setView }: TaskCenterProps) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [derivedTasks, setDerivedTasks] = useState<DerivedTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    if (!currentEmployee) {
      setTasks([]);
      return;
    }

    setLoading(true);
    const { data } = await supabase
      .from('task_items')
      .select('*')
      .eq('employee_id', currentEmployee.id)
      .eq('status', 'pending')
      .order('priority', { ascending: false })
      .order('due_at', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(8);

    setTasks((data as TaskItem[]) || []);
    setLoading(false);
  }, [currentEmployee]);

  const loadDerivedTasks = useCallback(async () => {
    if (!currentEmployee) {
      setDerivedTasks([]);
      return;
    }

    const next: DerivedTask[] = [];

    if (currentEmployee.role === 'admin') {
      const { count } = await supabase
        .from('account_requests')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pendente');

      if ((count || 0) > 0) {
        next.push({
          id: 'account-requests',
          title: 'Aprovar cadastros pendentes',
          subtitle: `${count} cadastro${count === 1 ? '' : 's'} aguardando decisao`,
          target_view: 'employees',
          priority: 'high',
          icon: UserCheck,
        });
      }
    }

    if (canAccessView(currentEmployee.role, 'payments' as ViewAccessKey)) {
      const { count } = await supabase
        .from('payment_requests')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pendente_aprovacao');

      if ((count || 0) > 0) {
        next.push({
          id: 'payment-approvals',
          title: 'Revisar orcamentos pendentes',
          subtitle: `${count} solicitacao${count === 1 ? '' : 'es'} aguardando aprovacao`,
          target_view: 'payments',
          priority: 'high',
          icon: Receipt,
        });
      }
    }

    if (canAccessView(currentEmployee.role, 'payments' as ViewAccessKey)) {
      const { count } = await supabase
        .from('payment_requests')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'aprovado');

      if ((count || 0) > 0) {
        next.push({
          id: 'payment-execution',
          title: 'Executar pagamentos aprovados',
          subtitle: `${count} orcamento${count === 1 ? '' : 's'} aguardando pagamento`,
          target_view: 'payments',
          priority: 'high',
          icon: Receipt,
        });
      }
    }

    if (canAccessView(currentEmployee.role, 'dp' as ViewAccessKey)) {
      const [{ count: vacationCount }, { count: certCount }, { count: adjustmentCount }] = await Promise.all([
        supabase.from('dp_vacation_requests').select('*', { count: 'exact', head: true }).eq('status', 'pendente'),
        supabase.from('medical_certificates').select('*', { count: 'exact', head: true }).eq('status', 'pendente'),
        supabase.from('time_adjustments').select('*', { count: 'exact', head: true }).eq('status', 'pendente'),
      ]);
      const totalDp = (vacationCount || 0) + (certCount || 0) + (adjustmentCount || 0);

      if (totalDp > 0) {
        next.push({
          id: 'dp-pending',
          title: 'Resolver pendencias de DP',
          subtitle: `${vacationCount || 0} ferias, ${certCount || 0} atestado(s), ${adjustmentCount || 0} ajuste(s)`,
          target_view: 'dp',
          priority: 'high',
          icon: Palmtree,
        });
      }
    }

    if (canAccessView(currentEmployee.role, 'benefits' as ViewAccessKey)) {
      const [{ count: benefitCount }, { count: refundCount }] = await Promise.all([
        supabase.from('benefit_requests').select('*', { count: 'exact', head: true }).eq('status', 'pendente'),
        supabase.from('benefit_reimbursements').select('*', { count: 'exact', head: true }).eq('status', 'pendente'),
      ]);
      const totalBenefits = (benefitCount || 0) + (refundCount || 0);

      if (totalBenefits > 0) {
        next.push({
          id: 'benefits-pending',
          title: 'Revisar beneficios e reembolsos',
          subtitle: `${benefitCount || 0} beneficio(s), ${refundCount || 0} reembolso(s)`,
          target_view: 'benefits',
          priority: 'normal',
          icon: Gift,
        });
      }
    }

    if (canAccessView(currentEmployee.role, 'forms' as ViewAccessKey)) {
      const { count } = await supabase
        .from('form_recipients')
        .select('*', { count: 'exact', head: true })
        .eq('employee_id', currentEmployee.id)
        .eq('status', 'pendente');

      if ((count || 0) > 0) {
        next.push({
          id: 'forms-signature',
          title: 'Resolver documentos pendentes',
          subtitle: `${count} documento${count === 1 ? '' : 's'} aguardando sua ação`,
          target_view: 'forms',
          priority: 'normal',
          icon: FileSignature,
        });
      }
    }

    if (canAccessView(currentEmployee.role, 'trainings' as ViewAccessKey)) {
      const { count } = await supabase
        .from('rh_training_enrollments')
        .select('*', { count: 'exact', head: true })
        .eq('employee_id', currentEmployee.id)
        .neq('status', 'concluido');

      if ((count || 0) > 0) {
        next.push({
          id: 'training-pending',
          title: 'Concluir treinamentos',
          subtitle: `${count} treinamento${count === 1 ? '' : 's'} em aberto`,
          target_view: 'trainings',
          priority: 'normal',
          icon: GraduationCap,
        });
      }
    }

    if (canAccessView(currentEmployee.role, 'it' as ViewAccessKey)) {
      const [{ count: ownTickets }, { count: assignedTickets }] = await Promise.all([
        supabase
          .from('it_tickets')
          .select('*', { count: 'exact', head: true })
          .eq('requester_id', currentEmployee.id)
          .neq('status', 'resolvido')
          .neq('status', 'cancelado'),
        supabase
          .from('it_tickets')
          .select('*', { count: 'exact', head: true })
          .eq('assigned_to', currentEmployee.id)
          .neq('status', 'resolvido')
          .neq('status', 'cancelado'),
      ]);
      const totalIt = (ownTickets || 0) + (assignedTickets || 0);

      if (totalIt > 0) {
        next.push({
          id: 'it-pending',
          title: 'Acompanhar chamados de TI',
          subtitle: `${ownTickets || 0} seu(s), ${assignedTickets || 0} atribuido(s) a voce`,
          target_view: 'it',
          priority: 'normal',
          icon: Headphones,
        });
      }
    }

    setDerivedTasks(next);
  }, [currentEmployee]);

  useEffect(() => {
    loadTasks();
    loadDerivedTasks();
  }, [loadTasks, loadDerivedTasks]);

  useEffect(() => {
    if (!currentEmployee) return;

    const channel = supabase
      .channel(`task-center:${currentEmployee.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'task_items',
          filter: `employee_id=eq.${currentEmployee.id}`,
        },
        () => loadTasks()
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'account_requests' }, () => loadDerivedTasks())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_requests' }, () => loadDerivedTasks())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dp_vacation_requests' }, () => loadDerivedTasks())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'medical_certificates' }, () => loadDerivedTasks())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'time_adjustments' }, () => loadDerivedTasks())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'benefit_requests' }, () => loadDerivedTasks())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'benefit_reimbursements' }, () => loadDerivedTasks())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'forms' }, () => loadDerivedTasks())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'form_recipients' }, () => loadDerivedTasks())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'form_signatures' }, () => loadDerivedTasks())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'form_responses' }, () => loadDerivedTasks())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rh_training_enrollments' }, () => loadDerivedTasks())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'it_tickets' }, () => loadDerivedTasks())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentEmployee, loadDerivedTasks, loadTasks]);

  const total = tasks.length + derivedTasks.length;
  const visibleTasks = useMemo(() => tasks.slice(0, Math.max(0, 6 - derivedTasks.length)), [derivedTasks.length, tasks]);

  const completeTask = async (task: TaskItem) => {
    if (!currentEmployee) return;
    setUpdatingId(task.id);
    const { error } = await supabase
      .from('task_items')
      .update({ status: 'done' })
      .eq('id', task.id);

    if (!error) {
      await recordAuditLog({
        actorEmployeeId: currentEmployee.id,
        action: 'task.done',
        entityType: 'task_items',
        entityId: task.id,
        summary: `Tarefa concluida: ${task.title}`,
        metadata: { target_view: task.target_view, priority: task.priority },
      });
      await loadTasks();
    }
    setUpdatingId(null);
  };

  return (
    <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-3.5 sm:p-5 shadow-xl">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 sm:p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            <ClipboardList className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-bold text-slate-200 text-xs sm:text-sm">Minhas Pendências</h2>
            <p className="text-[10px] sm:text-xs text-slate-400">
              {loading ? 'Atualizando...' : total > 0 ? `${total} item${total === 1 ? '' : 's'} para resolver` : 'Nada pendente agora'}
            </p>
          </div>
        </div>
        {total > 0 && (
          <span className="text-[10px] sm:text-[11px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-700/50 rounded-full px-2 py-0.5">
            Ao Vivo
          </span>
        )}
      </div>

      {total === 0 ? (
        <div className="rounded-xl bg-[#070d1e] border border-[#172545] p-3 text-center">
          <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto mb-1.5" />
          <p className="text-[11px] sm:text-xs text-slate-400">Sem tarefas abertas para seu usuário.</p>
        </div>
      ) : (
        <div className="space-y-1.5 sm:space-y-2">
          {derivedTasks.map((task) => {
            const Icon = task.icon;
            return (
              <button
                key={task.id}
                onClick={() => setView(task.target_view)}
                className="w-full flex items-center justify-between gap-2.5 p-2.5 sm:p-3 rounded-xl bg-[#070d1e] border border-[#172545] hover:border-amber-500/40 text-left transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div className="p-1.5 sm:p-2 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-700/40 shrink-0 group-hover:bg-amber-500/20 transition-colors">
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-bold text-white truncate">{task.title}</p>
                    <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">{task.subtitle}</p>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500 shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </button>
            );
          })}

          {visibleTasks.map((task) => {
            const due = formatDueDate(task.due_at);
            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-2.5 p-2.5 sm:p-3 rounded-xl bg-[#070d1e] border border-[#172545]"
              >
                <button
                  type="button"
                  onClick={() => setView(resolveTargetView(task.target_view))}
                  className="flex items-center gap-3 min-w-0 text-left flex-1"
                >
                  <div className={`p-2 rounded-lg border shrink-0 ${priorityClass[task.priority]}`}>
                    {task.priority === 'urgent' ? <AlertCircle className="w-4 h-4" /> : <Clock3 className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{task.title}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {task.subtitle || (due ? `Vence em ${due}` : 'Tarefa aberta')}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => completeTask(task)}
                  disabled={updatingId === task.id}
                  className="p-2 rounded-lg text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-50"
                  title="Concluir tarefa"
                >
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
