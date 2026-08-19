import { useEffect, useState } from 'react';
import { Megaphone, CalendarDays, FileText, Table2, MessageSquare, Users, TrendingUp, Clock } from 'lucide-react';
import { supabase, type Employee, type Announcement, type CompanyEvent } from '@/lib/supabase';
import type { View } from '@/App';

interface DashboardProps {
  employees: Employee[];
  setView: (v: View) => void;
}

export function Dashboard({ employees, setView }: DashboardProps) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [events, setEvents] = useState<CompanyEvent[]>([]);
  const [groupCount, setGroupCount] = useState(0);

  useEffect(() => {
    (async () => {
      const [{ data: ann }, { data: ev }, { count: gc }] = await Promise.all([
        supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(5),
        supabase.from('events').select('*').gte('start_time', new Date().toISOString()).order('start_time').limit(5),
        supabase.from('chat_groups').select('*', { count: 'exact', head: true }),
      ]);
      if (ann) setAnnouncements(ann as Announcement[]);
      if (ev) setEvents(ev as CompanyEvent[]);
      setGroupCount(gc || 0);
    })();
  }, []);

  const stats = [
    { label: 'Comunicados', value: announcements.length, icon: Megaphone, color: 'from-blue-500 to-blue-600', view: 'announcements' as View },
    { label: 'Próximos Eventos', value: events.length, icon: CalendarDays, color: 'from-emerald-500 to-emerald-600', view: 'calendar' as View },
    { label: 'Funcionários', value: employees.length, icon: Users, color: 'from-amber-500 to-amber-600', view: 'employees' as View },
    { label: 'Grupos de Chat', value: groupCount, icon: MessageSquare, color: 'from-violet-500 to-violet-600', view: 'chat' as View },
  ];

  const quickActions = [
    { label: 'Novo Comunicado', icon: Megaphone, view: 'announcements' as View },
    { label: 'Novo Evento', icon: CalendarDays, view: 'calendar' as View },
    { label: 'Subir Formulário', icon: FileText, view: 'forms' as View },
    { label: 'Nova Planilha', icon: Table2, view: 'spreadsheets' as View },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">Bem-vindo à Intranet</h1>
        <p className="text-slate-500 mt-1">Acompanhe os comunicados, eventos e conversas da empresa.</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.label}
              onClick={() => setView(s.view)}
              className="bg-white rounded-2xl p-5 border border-slate-200 hover:shadow-lg hover:-translate-y-0.5 transition-all text-left group"
            >
              <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${s.color} flex items-center justify-center mb-3 shadow-md`}>
                <Icon className="w-5 h-5 text-white" />
              </div>
              <p className="text-2xl font-bold text-slate-800">{s.value}</p>
              <p className="text-sm text-slate-500">{s.label}</p>
            </button>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg font-semibold text-slate-700 mb-3">Ações Rápidas</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {quickActions.map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.label}
                onClick={() => setView(a.view)}
                className="flex items-center gap-3 px-4 py-3 bg-white rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50 transition-all text-left"
              >
                <Icon className="w-5 h-5 text-blue-600 shrink-0" />
                <span className="text-sm font-medium text-slate-700">{a.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Two columns: announcements + events */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent announcements */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-700 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-blue-600" />
              Comunicados Recentes
            </h2>
            <button onClick={() => setView('announcements')} className="text-sm text-blue-600 hover:underline font-medium">
              Ver todos
            </button>
          </div>
          {announcements.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">Nenhum comunicado ainda.</p>
          ) : (
            <div className="space-y-3">
              {announcements.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-slate-700 text-sm truncate">{a.title}</p>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 font-semibold uppercase">
                      {a.priority}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{a.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming events */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-700 flex items-center gap-2">
              <Clock className="w-5 h-5 text-emerald-600" />
              Próximos Eventos
            </h2>
            <button onClick={() => setView('calendar')} className="text-sm text-blue-600 hover:underline font-medium">
              Ver agenda
            </button>
          </div>
          {events.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">Nenhum evento agendado.</p>
          ) : (
            <div className="space-y-3">
              {events.map((e) => {
                const d = new Date(e.start_time);
                return (
                  <div key={e.id} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50">
                    <div className="w-12 h-12 rounded-xl bg-emerald-100 flex flex-col items-center justify-center shrink-0">
                      <span className="text-xs font-medium text-emerald-700">{d.toLocaleDateString('pt-BR', { month: 'short' })}</span>
                      <span className="text-lg font-bold text-emerald-800 leading-none">{d.getDate()}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-slate-700 text-sm truncate">{e.title}</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        {e.location && ` · ${e.location}`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
