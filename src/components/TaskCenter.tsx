import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronRight, ClipboardList, Clock3, Receipt, UserCheck } from 'lucide-react';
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
    <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            <ClipboardList className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-200 text-sm">Minhas Pendencias</h2>
            <p className="text-xs text-slate-500">
              {loading ? 'Atualizando...' : total > 0 ? `${total} item${total === 1 ? '' : 's'} para resolver` : 'Nada pendente agora'}
            </p>
          </div>
        </div>
        {total > 0 && (
          <span className="text-[11px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-700/50 rounded-full px-2 py-1">
            Real time
          </span>
        )}
      </div>

      {total === 0 ? (
        <div className="rounded-xl bg-[#070d1e] border border-[#172545] p-4 text-center">
          <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto mb-2" />
          <p className="text-xs text-slate-400">Sem tarefas abertas para seu usuario.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {derivedTasks.map((task) => {
            const Icon = task.icon;
            return (
              <button
                key={task.id}
                onClick={() => setView(task.target_view)}
                className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-[#070d1e] border border-[#172545] hover:border-amber-500/40 text-left transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-700/40 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{task.title}</p>
                    <p className="text-[11px] text-slate-400 truncate">{task.subtitle}</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
            );
          })}

          {visibleTasks.map((task) => {
            const due = formatDueDate(task.due_at);
            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#070d1e] border border-[#172545]"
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
