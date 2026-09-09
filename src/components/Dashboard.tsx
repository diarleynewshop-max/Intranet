import { useEffect, useState } from 'react';
import {
  Megaphone,
  CalendarDays,
  Receipt,
  Users,
  TrendingUp,
  Clock,
  Palmtree,
  Sparkles,
  Briefcase,
  Gift,
  Landmark,
  ShieldAlert,
  Pin,
  AlertTriangle,
  ChevronRight,
  UserCheck,
  UserX,
  Shield,
  Flame,
  PartyPopper,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type Announcement,
  type CompanyEvent,
  type Company,
  type AnnouncementCategory,
  priorityLabels,
  priorityColors,
  categoryLabels,
  categoryColors,
} from '@/lib/supabase';
import type { View } from '@/App';
import { canAccessView, type ViewAccessKey } from '@/lib/permissions';
import { useI18n } from '@/lib/i18n';
import { CampaignBanner } from './CampaignBanner';
import { BirthdayWidget } from './BirthdayWidget';
import { TaskCenter } from './TaskCenter';
import { QuickReports } from './QuickReports';
import { SectorDashboard } from './SectorDashboard';

interface DashboardProps {
  employees: Employee[];
  currentEmployee?: Employee | null;
  unreadCountsByView?: Record<string, number>;
  setView: (v: View) => void;
  onStartDirectChat?: (recipient: Employee) => void;
}

export function Dashboard({ employees, currentEmployee, unreadCountsByView = {}, setView, onStartDirectChat }: DashboardProps) {
  const { t } = useI18n();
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
        supabase
          .from('announcements')
          .select('*, author:employees(*), company:companies(*)')
          .order('is_pinned', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(8),
        supabase.from('events').select('*').gte('start_time', new Date().toISOString()).order('start_time').limit(5),
        supabase.from('companies').select('*').order('name'),
        supabase.from('chat_groups').select('*', { count: 'exact', head: true }),
        supabase.from('payment_requests').select('*', { count: 'exact', head: true }).eq('status', 'pendente_aprovacao'),
        supabase.from('job_postings').select('*', { count: 'exact', head: true }).eq('status', 'aberta'),
      ]);

      if (ann) {
        // Filter by target store if specified
        const filtered = (ann as Announcement[]).filter((a) => {
          if (!currentEmployee) return true;
          if (a.target_company_id && a.target_company_id !== currentEmployee.company_id) {
            return false;
          }
          return true;
        });
        setAnnouncements(filtered);
      }
      if (ev) setEvents(ev as CompanyEvent[]);
      if (comp) setCompanies(comp as Company[]);
      setGroupCount(gc || 0);
      setPendingPaymentsCount(pc || 0);
      setOpenJobsCount(jc || 0);
    })();
  }, [currentEmployee]);

  const stats = [
    { label: t('dashboard.statsPendingPayments'), value: pendingPaymentsCount, icon: Receipt, color: 'from-emerald-600 to-teal-600', view: 'payments' as View },
    { label: t('dashboard.statsUpcomingEvents'), value: events.length, icon: CalendarDays, color: 'from-cyan-500 to-blue-600', view: 'calendar' as View },
    { label: t('dashboard.statsOpenJobs'), value: openJobsCount, icon: Briefcase, color: 'from-indigo-600 to-purple-600', view: 'rh' as View },
    { label: t('dashboard.statsTeam'), value: employees.length, icon: Users, color: 'from-pink-600 to-rose-600', view: 'employees' as View },
  ].filter((item) => canAccessView(currentEmployee?.role, item.view as ViewAccessKey));

  const quickActions = [
    { label: t('dashboard.actionDp'), icon: Palmtree, view: 'dp' as View },
    { label: t('dashboard.actionRh'), icon: Briefcase, view: 'rh' as View },
    { label: t('dashboard.actionBenefits'), icon: Gift, view: 'benefits' as View },
    { label: t('dashboard.actionNewPayment'), icon: Receipt, view: 'payments' as View },
    { label: t('dashboard.actionNewAnnouncement'), icon: Megaphone, view: 'announcements' as View },
    { label: t('dashboard.actionNewEvent'), icon: CalendarDays, view: 'calendar' as View },
    { label: t('dashboard.actionGris'), icon: ShieldAlert, view: 'gris' as View },
    { label: t('dashboard.actionExecutive'), icon: Landmark, view: 'executive' as View },
  ].filter((item) => canAccessView(currentEmployee?.role, item.view as ViewAccessKey));

  // Check for urgent or pinned announcement for top alert banner
  const urgentOrPinned = announcements.find(
    (a) => a.priority === 'urgente' || a.is_pinned
  );

  const renderCategoryIcon = (cat?: AnnouncementCategory) => {
    switch (cat) {
      case 'demissao':
        return <UserX className="w-3 h-3 text-slate-400" />;
      case 'contratacao':
        return <UserCheck className="w-3 h-3 text-emerald-400" />;
      case 'aniversario':
        return <PartyPopper className="w-3 h-3 text-pink-400" />;
      case 'regras':
        return <Shield className="w-3 h-3 text-amber-400" />;
      case 'campanha':
        return <Sparkles className="w-3 h-3 text-indigo-400" />;
      case 'novidades':
        return <Flame className="w-3 h-3 text-purple-400" />;
      default:
        return <Megaphone className="w-3 h-3 text-blue-400" />;
    }
  };

  return (
    <div className="space-y-3 sm:space-y-6">
      {/* Campaign Banner at the top */}
      <CampaignBanner currentEmployee={currentEmployee} />

      {/* Urgent or Pinned Banner */}
      {urgentOrPinned && (
        <div
          onClick={() => setView('announcements')}
          className={`p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border flex items-center justify-between gap-2.5 sm:gap-4 cursor-pointer transition-all hover:scale-[1.005] ${
            urgentOrPinned.priority === 'urgente'
              ? 'bg-red-950/40 border-red-500/40 text-red-200'
              : 'bg-blue-950/40 border-blue-500/40 text-blue-200'
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className={`p-1.5 sm:p-2 rounded-xl shrink-0 ${
              urgentOrPinned.priority === 'urgente' ? 'bg-red-500/20 text-red-400' : 'bg-blue-500/20 text-blue-400'
            }`}>
              {urgentOrPinned.priority === 'urgente' ? <AlertTriangle className="w-3.5 h-3.5 sm:w-5 sm:h-5" /> : <Pin className="w-3.5 h-3.5 sm:w-5 sm:h-5" />}
            </div>
            <div className="min-w-0">
              <span className={`text-[9px] sm:text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                urgentOrPinned.priority === 'urgente' ? 'bg-red-500/20 text-red-300' : 'bg-blue-500/20 text-blue-300'
              }`}>
                {urgentOrPinned.priority === 'urgente' ? 'Comunicado Urgente' : 'Destaque'}
              </span>
              <h4 className="font-bold text-white text-xs sm:text-sm mt-0.5 truncate">{urgentOrPinned.title}</h4>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </div>
      )}

      {/* Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-blue-950 via-[#0b1428] to-indigo-950 border border-[#172545] p-3.5 sm:p-7">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] sm:text-xs font-medium mb-1.5 sm:mb-2">
              <Sparkles className="w-3 h-3" />
              <span>Painel Geral Órbita</span>
            </div>
            <h1 className="text-lg sm:text-3xl font-bold text-white tracking-tight">
              Olá, {currentEmployee?.name ? currentEmployee.name.split(' ')[0] : 'Colaborador'}!
            </h1>
            <p className="text-slate-400 text-[11px] sm:text-sm mt-0.5 max-w-xl">
              Plataforma unificada para RH, DP, benefícios, comunicação e governança.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setView('dp')}
              className="px-3 py-1.5 sm:px-4 sm:py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-amber-600/30 transition-all shrink-0 flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Palmtree className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              Férias & DP
            </button>
            <button
              onClick={() => setView('announcements')}
              className="px-3 py-1.5 sm:px-4 sm:py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-blue-600/30 transition-all shrink-0 flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Megaphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              Ver Mural
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.label}
              onClick={() => setView(s.view)}
              className="bg-[#0b1428] rounded-xl sm:rounded-2xl p-2.5 sm:p-5 border border-[#172545] hover:border-blue-500/40 hover:shadow-xl hover:shadow-blue-900/10 hover:-translate-y-0.5 transition-all text-left group cursor-pointer active:scale-[0.98]"
            >
              <div className={`w-7 h-7 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-gradient-to-br ${s.color} flex items-center justify-center mb-1.5 sm:mb-3 shadow-lg shadow-black/40`}>
                <Icon className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-white" />
              </div>
              <p className="text-lg sm:text-3xl font-extrabold text-white tracking-tight">{s.value}</p>
              <p className="text-[10px] sm:text-xs font-medium text-slate-400 mt-0.5 sm:mt-1 truncate">{s.label}</p>
            </button>
          );
        })}
      </div>

      {/* Aniversariantes do Mês Widget */}
      <BirthdayWidget
        employees={employees}
        companies={companies}
        currentEmployee={currentEmployee || null}
        onSendWish={(recipient) => {
          if (onStartDirectChat) {
            onStartDirectChat(recipient);
          } else {
            setView('chat');
          }
        }}
      />

      <TaskCenter currentEmployee={currentEmployee} setView={setView} />

      <SectorDashboard currentEmployee={currentEmployee} employees={employees} companies={companies} setView={setView} />

      <QuickReports currentEmployee={currentEmployee} employees={employees} companies={companies} />

      {/* Quick Actions */}
      <div>
        <h2 className="text-xs sm:text-base font-bold text-slate-200 mb-2 flex items-center gap-2">
          {t('dashboard.quickActionsTitle')}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-3">
          {quickActions.map((a) => {
            const Icon = a.icon;
            const notifCount = unreadCountsByView[a.view] || 0;

            return (
              <button
                key={a.label}
                onClick={() => setView(a.view)}
                className="flex items-center justify-between gap-1.5 px-2 py-2 sm:px-4 sm:py-3.5 bg-[#0b1428] rounded-xl border border-[#172545] hover:border-blue-500/50 hover:bg-[#121f3f] transition-all text-left group relative cursor-pointer active:scale-[0.98]"
              >
                <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
                  <div className="p-1 sm:p-2 rounded-lg bg-[#070d1e] text-blue-400 group-hover:text-white group-hover:bg-blue-600 transition-colors relative shrink-0">
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    {notifCount > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500 border border-[#070d1e]"></span>
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] sm:text-xs font-semibold text-slate-200 group-hover:text-white truncate">
                    {a.label}
                  </span>
                </div>

                {notifCount > 0 && (
                  <span className="text-[9px] sm:text-[10px] px-1.5 py-0.2 rounded-full bg-red-500 text-white font-extrabold shadow-sm shrink-0">
                    {notifCount}
                  </span>
                )}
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
              {t('dashboard.feedTitle')}
            </h2>
            <button onClick={() => setView('announcements')} className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1">
              <span>{t('dashboard.viewAll')}</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          {announcements.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">{t('dashboard.noAnnouncements')}</p>
          ) : (
            <div className="space-y-3">
              {announcements.slice(0, 5).map((a) => (
                <div
                  key={a.id}
                  onClick={() => setView('announcements')}
                  className="p-3.5 rounded-xl bg-[#070d1e] border border-[#172545] hover:border-blue-500/40 hover:bg-[#101e3d]/50 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {a.is_pinned && (
                        <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                          📌 Fixado
                        </span>
                      )}
                      {a.category && (
                        <span
                          className={`flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.2 rounded border uppercase ${
                            categoryColors[a.category] || categoryColors.geral
                          }`}
                        >
                          {renderCategoryIcon(a.category)}
                          {categoryLabels[a.category]}
                        </span>
                      )}
                    </div>

                    <span
                      className={`text-[9px] px-2 py-0.5 rounded-full border font-bold uppercase shrink-0 ${
                        priorityColors[a.priority] || priorityColors.media
                      }`}
                    >
                      {priorityLabels[a.priority] || a.priority}
                    </span>
                  </div>

                  <p className="font-bold text-slate-100 text-xs truncate group-hover:text-blue-400 transition-colors">
                    {a.title}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                    {a.content}
                  </p>

                  <div className="flex items-center justify-between text-[10px] text-slate-500 mt-2 pt-1.5 border-t border-[#172545]">
                    <span>{a.author?.name ? `Por ${a.author.name}` : 'Comunicado Oficial'}</span>
                    <span>{new Date(a.created_at).toLocaleDateString('pt-BR')}</span>
                  </div>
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
            <button onClick={() => setView('calendar')} className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1">
              <span>Ver agenda</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          {events.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">Nenhum evento agendado.</p>
          ) : (
            <div className="space-y-3">
              {events.map((e) => {
                const d = new Date(e.start_time);
                return (
                  <div
                    key={e.id}
                    onClick={() => setView('calendar')}
                    className="flex items-start gap-3.5 p-3.5 rounded-xl bg-[#070d1e] border border-[#172545] hover:border-blue-500/40 hover:bg-[#101e3d]/50 transition-all cursor-pointer group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-b from-blue-600/30 to-indigo-900/30 border border-blue-500/30 flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold text-blue-400 uppercase">{d.toLocaleDateString('pt-BR', { month: 'short' })}</span>
                      <span className="text-base font-extrabold text-white leading-none">{d.getDate()}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-200 text-sm truncate group-hover:text-blue-400 transition-colors">
                        {e.title}
                      </p>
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
