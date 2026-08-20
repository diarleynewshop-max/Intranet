import { useEffect, useState } from 'react';
import {
  Megaphone,
  CalendarDays,
  Receipt,
  FileText,
  MessageSquare,
  Users,
  TrendingUp,
  Clock,
  Sparkles,
  Briefcase,
  Gift,
  Landmark,
  ShieldAlert,
} from 'lucide-react';
import { supabase, type Employee, type Announcement, type CompanyEvent, type Company } from '@/lib/supabase';
import type { View } from '@/App';
import { CampaignBanner } from './CampaignBanner';
import { BirthdayWidget } from './BirthdayWidget';

interface DashboardProps {
  employees: Employee[];
  currentEmployee?: Employee | null;
  setView: (v: View) => void;
}

export function Dashboard({ employees, currentEmployee, setView }: DashboardProps) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [events, setEvents] = useState<CompanyEvent[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [groupCount, setGroupCount] = useState(0);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);
  const [openJobsCount, setOpenJobsCount] = useState(0);

  useEffect(() => {
    (async () => {
      const [
        { data: ann },
        { data: ev },
        { data: comp },
        { count: gc },
        { count: pc },
        { count: jc },
      ] = await Promise.all([
        supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(5),
        supabase.from('events').select('*').gte('start_time', new Date().toISOString()).order('start_time').limit(5),
        supabase.from('companies').select('*').order('name'),
        supabase.from('chat_groups').select('*', { count: 'exact', head: true }),
        supabase.from('payment_requests').select('*', { count: 'exact', head: true }).eq('status', 'pendente_aprovacao'),
        supabase.from('job_postings').select('*', { count: 'exact', head: true }).eq('status', 'aberta'),
      ]);
      if (ann) setAnnouncements(ann as Announcement[]);
      if (ev) setEvents(ev as CompanyEvent[]);
      if (comp) setCompanies(comp as Company[]);
      setGroupCount(gc || 0);
      setPendingPaymentsCount(pc || 0);
      setOpenJobsCount(jc || 0);
    })();
  }, []);

  const stats = [
    { label: 'Orçamentos Pendentes', value: pendingPaymentsCount, icon: Receipt, color: 'from-emerald-600 to-teal-600', view: 'payments' as View },
    { label: 'Próximos Eventos', value: events.length, icon: CalendarDays, color: 'from-cyan-500 to-blue-600', view: 'calendar' as View },
    { label: 'Vagas Abertas (RH)', value: openJobsCount, icon: Briefcase, color: 'from-indigo-600 to-purple-600', view: 'rh' as View },
    { label: 'Equipe em Órbita', value: employees.length, icon: Users, color: 'from-pink-600 to-rose-600', view: 'employees' as View },
  ];

  const quickActions = [
    { label: 'Bater Ponto (DP)', icon: Clock, view: 'dp' as View },
    { label: 'Vagas de Carreira (RH)', icon: Briefcase, view: 'rh' as View },
    { label: 'Meus Benefícios (VR/VT)', icon: Gift, view: 'benefits' as View },
    { label: 'Novo Orçamento', icon: Receipt, view: 'payments' as View },
    { label: 'Novo Comunicado', icon: Megaphone, view: 'announcements' as View },
    { label: 'Novo Evento', icon: CalendarDays, view: 'calendar' as View },
    { label: 'Gestão de Riscos (GRIS)', icon: ShieldAlert, view: 'gris' as View },
    { label: 'Painel da Diretoria', icon: Landmark, view: 'executive' as View },
  ];

  return (
    <div className="space-y-8">
      {/* Campaign Banner */}
      <CampaignBanner currentEmployee={currentEmployee} onActionClick={() => setView('announcements')} />

      {/* Welcome Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#0b1428] via-[#101e3d] to-[#0b1428] rounded-3xl border border-[#172545] p-6 sm:p-8 shadow-2xl">
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-500/10 border border-blue-500/30 rounded-full text-blue-400 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Painel Geral Órbita</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Olá, {currentEmployee?.name ? currentEmployee.name.split(' ')[0] : 'Colaborador'}!
            </h1>
            <p className="text-slate-400 text-sm mt-1 max-w-xl">
              Plataforma unificada para RH, ponto eletrônico, benefícios, comunicação e governança corporativa.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setView('dp')}
              className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition-all shrink-0 flex items-center gap-1.5"
            >
              <Clock className="w-4 h-4" />
              Bater Ponto
            </button>
            <button
              onClick={() => setView('chat')}
              className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-blue-600/30 transition-all shrink-0"
            >
              Chat Interno
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.label}
              onClick={() => setView(s.view)}
              className="bg-[#0b1428] rounded-2xl p-5 border border-[#172545] hover:border-blue-500/40 hover:shadow-xl hover:shadow-blue-900/10 hover:-translate-y-0.5 transition-all text-left group"
            >
              <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${s.color} flex items-center justify-center mb-3 shadow-lg shadow-black/40`}>
                <Icon className="w-5 h-5 text-white" />
              </div>
              <p className="text-3xl font-extrabold text-white tracking-tight">{s.value}</p>
              <p className="text-xs font-medium text-slate-400 mt-1">{s.label}</p>
            </button>
          );
        })}
      </div>

      {/* Aniversariantes do Mês Widget */}
      <BirthdayWidget
        employees={employees}
        companies={companies}
        currentEmployee={currentEmployee || null}
        onSendWish={() => setView('chat')}
      />

      {/* Quick Actions */}
      <div>
        <h2 className="text-base font-semibold text-slate-200 mb-3 flex items-center gap-2">
          Ações & Setores Rápidos
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {quickActions.map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.label}
                onClick={() => setView(a.view)}
                className="flex items-center gap-3 px-4 py-3.5 bg-[#0b1428] rounded-xl border border-[#172545] hover:border-blue-500/50 hover:bg-[#121f3f] transition-all text-left group"
              >
                <div className="p-2 rounded-lg bg-[#070d1e] text-blue-400 group-hover:text-white group-hover:bg-blue-600 transition-colors">
                  <Icon className="w-4 h-4 shrink-0" />
                </div>
                <span className="text-xs font-semibold text-slate-200 group-hover:text-white">{a.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Two columns: announcements + events */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent announcements */}
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-200 flex items-center gap-2 text-sm">
              <TrendingUp className="w-4 h-4 text-blue-400" />
              Comunicados Recentes
            </h2>
            <button onClick={() => setView('announcements')} className="text-xs text-blue-400 hover:text-blue-300 font-medium">
              Ver todos
            </button>
          </div>
          {announcements.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">Nenhum comunicado cadastrado ainda.</p>
          ) : (
            <div className="space-y-3">
              {announcements.map((a) => (
                <div key={a.id} className="p-3.5 rounded-xl bg-[#070d1e] border border-[#172545] hover:border-blue-500/30 transition-all">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-200 text-sm truncate">{a.title}</p>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-950 text-blue-400 border border-blue-800/50 font-bold uppercase shrink-0">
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
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-200 flex items-center gap-2 text-sm">
              <Clock className="w-4 h-4 text-cyan-400" />
              Próximos Eventos da Agenda
            </h2>
            <button onClick={() => setView('calendar')} className="text-xs text-blue-400 hover:text-blue-300 font-medium">
              Ver agenda
            </button>
          </div>
          {events.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">Nenhum evento agendado.</p>
          ) : (
            <div className="space-y-3">
              {events.map((e) => {
                const d = new Date(e.start_time);
                return (
                  <div key={e.id} className="flex items-start gap-3.5 p-3.5 rounded-xl bg-[#070d1e] border border-[#172545]">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-b from-blue-600/30 to-indigo-900/30 border border-blue-500/30 flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold text-blue-400 uppercase">{d.toLocaleDateString('pt-BR', { month: 'short' })}</span>
                      <span className="text-base font-extrabold text-white leading-none">{d.getDate()}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-200 text-sm truncate">{e.title}</p>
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
