import { useState, useMemo } from 'react';
import {
  LayoutDashboard,
  Megaphone,
  CalendarDays,
  Receipt,
  FileText,
  MessageSquare,
  Users,
  Store,
  Menu,
  X,
  UserCircle,
  Bell,
  LogOut,
  Briefcase,
  Clock,
  Gift,
  Landmark,
  ShieldAlert,
  Headphones,
  Search,
  ChevronRight,
  Layers,
  DownloadCloud,
  GraduationCap,
  Moon,
  Sun,
  ClipboardSignature,
  Video,
  BookOpen,
} from 'lucide-react';
import type { View } from '@/App';
import { type Employee, roleLabels, roleColors } from '@/lib/supabase';
import { canAccessView, hasPermission, isStandardEmployee, type ViewAccessKey } from '@/lib/permissions';
import { OrbitaLogo } from './OrbitaLogo';

interface SidebarProps {
  view: View;
  setView: (v: View) => void;
  currentEmployee: Employee | null;
  unreadNotificationsCount?: number;
  unreadCountsByView?: Record<string, number>;
  onOpenNotifications?: () => void;
  onLogout?: () => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
}

interface NavItem {
  id: View;
  label: string;
  shortLabel?: string;
  icon: typeof LayoutDashboard;
  badge?: string;
  desc?: string;
  requiredAction?: Parameters<typeof hasPermission>[1];
}

interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

export function Sidebar({
  view,
  setView,
  currentEmployee,
  unreadNotificationsCount = 0,
  unreadCountsByView = {},
  onOpenNotifications,
  onLogout,
  theme = 'dark',
  onToggleTheme,
  canInstallPwa = false,
  onInstallPwa,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moduleSearch, setModuleSearch] = useState('');

  const isStandard = isStandardEmployee(currentEmployee?.role);

  // Dynamic Navigation Groups according to User Role & RBAC
  const navGroups: NavGroup[] = useMemo(() => {
    const groups: NavGroup[] = [
      {
        id: 'overview',
        title: 'Visão Geral & Mural',
        items: [
          { id: 'dashboard', label: 'Início & Painel', shortLabel: 'Início', icon: LayoutDashboard, desc: 'Visão geral da empresa' },
          { id: 'announcements', label: 'Comunicados & Mural', shortLabel: 'Mural', icon: Megaphone, desc: 'Notícias, avisos e campanhas' },
          { id: 'calendar', label: 'Agenda Corporativa', shortLabel: 'Agenda', icon: CalendarDays, desc: 'Eventos e convites Google' },
          { id: 'meetings', label: 'Salas de Reunião & Meet', shortLabel: 'Reuniões', icon: Video, desc: 'Salas virtuais Meet e reservas físicas' },
          { id: 'chat', label: 'Chat Interno', shortLabel: 'Chat', icon: MessageSquare, desc: 'Mensagens diretas e canais' },
        ],
      },
      {
        id: 'people',
        title: isStandard ? 'Meu Autoatendimento' : 'Gestão de Pessoas',
        items: [
          {
            id: 'dp',
            label: isStandard ? 'Meu Ponto & Holerites' : 'Departamento Pessoal (DP)',
            shortLabel: 'DP',
            icon: Clock,
            desc: isStandard ? 'Bater ponto, espelho e holerites' : 'Férias, holerites, ponto e atestados',
          },
          {
            id: 'benefits',
            label: isStandard ? 'Meus Benefícios & Reembolsos' : 'Benefícios & Empresas',
            shortLabel: 'Benefícios',
            icon: Gift,
            desc: isStandard ? 'Planos de saúde, VR/VA e reembolsos' : 'Gestão de benefícios e reembolsos',
          },
          {
            id: 'trainings',
            label: isStandard ? 'Meus Cursos & Certificados' : 'Universidade Corporativa & LMS',
            shortLabel: 'Cursos',
            icon: GraduationCap,
            desc: isStandard ? 'Cursos, manuais, videoaulas e certificados' : 'Gestão de cursos, quizzes e certificações',
          },
          {
            id: 'pops',
            label: isStandard ? 'Meus POPs & Manuais' : 'POPs & Procedimentos Padrão',
            shortLabel: 'POPs',
            icon: BookOpen,
            desc: 'Instruções de trabalho e manuais operacionais com assinatura',
          },
          {
            id: 'rh',
            label: isStandard ? 'Vagas & Oportunidades' : 'Recursos Humanos (RH)',
            shortLabel: 'RH',
            icon: Briefcase,
            desc: isStandard ? 'Oportunidades internas e vagas' : 'Vagas, recrutamento, clima e performance',
          },
        ],
      },
    ];

    // Seções de Governança e Finanças
    const governanceItems: NavItem[] = [
      {
        id: 'payments',
        label: isStandard ? 'Minhas Solicitações' : 'Pagamentos & Custos',
        shortLabel: 'Pagamentos',
        icon: Receipt,
        desc: isStandard ? 'Solicitar e acompanhar reembolsos' : 'Orçamentos e autorizações financeiras',
      },
    ];

    if (hasPermission(currentEmployee?.role, 'view_executive')) {
      governanceItems.push({
        id: 'executive',
        label: 'Diretoria & Governança',
        shortLabel: 'Diretoria',
        icon: Landmark,
        desc: 'OKRs, atas e indicadores executivos',
        requiredAction: 'view_executive',
      });
    }

    if (hasPermission(currentEmployee?.role, 'manage_risks')) {
      governanceItems.push({
        id: 'gris',
        label: 'Gestão de Riscos (GRIS)',
        shortLabel: 'Riscos',
        icon: ShieldAlert,
        desc: 'Compliance e auditorias de loja',
        requiredAction: 'manage_risks',
      });
    }

    groups.push({
      id: 'governance',
      title: isStandard ? 'Solicitações Financeiras' : 'Finanças & Governança',
      items: governanceItems,
    });

    // Operações e Tecnologia
    const operationsItems: NavItem[] = [
      { id: 'asset_terms', label: 'Termos Patrimoniais', shortLabel: 'Termos', icon: ClipboardSignature, desc: 'Entrega, devolução e PDFs de ativos' },
      { id: 'it', label: 'TI & Suporte Técnico', shortLabel: 'TI', icon: Headphones, desc: 'Chamados e inventário de TI' },
      { id: 'forms', label: 'Formulários & Arquivos', shortLabel: 'Formulários', icon: FileText, desc: 'Repositório e assinaturas' },
      { id: 'employees', label: 'Funcionários', shortLabel: 'Equipe', icon: Users, desc: 'Diretório e organograma' },
    ];

    if (hasPermission(currentEmployee?.role, 'manage_companies') || !isStandard) {
      operationsItems.push({
        id: 'companies',
        label: 'Empresas & Lojas',
        shortLabel: 'Empresas',
        icon: Store,
        desc: 'Unidades e filiais',
        requiredAction: 'manage_companies',
      });
    }

    groups.push({
      id: 'operations',
      title: 'Operações & Tecnologia',
      items: operationsItems,
    });

    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => canAccessView(currentEmployee?.role, item.id as ViewAccessKey)),
      }))
      .filter((group) => group.items.length > 0);
  }, [currentEmployee?.role, isStandard]);

  // Quick bottom navigation items on mobile: Início, Chat, Mural, Reunião, Módulos
  const primaryMobileTabs = useMemo(() => {
    const tabs: { id: View; label: string; icon: typeof LayoutDashboard }[] = [
      { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
      { id: 'chat', label: 'Chat', icon: MessageSquare },
      { id: 'announcements', label: 'Mural', icon: Megaphone },
      { id: 'meetings', label: 'Reunião', icon: Video },
    ];
    return tabs.filter((tab) => canAccessView(currentEmployee?.role, tab.id as ViewAccessKey));
  }, [currentEmployee?.role]);

  const handleNav = (v: View) => {
    setView(v);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Filter modules in mobile search
  const allModulesList = useMemo(() => {
    const list: (NavItem & { groupTitle: string })[] = [];
    navGroups.forEach((g) => {
      g.items.forEach((item) => {
        list.push({ ...item, groupTitle: g.title });
      });
    });
    return list;
  }, [navGroups]);

  const filteredModules = useMemo(() => {
    if (!moduleSearch.trim()) return allModulesList;
    const q = moduleSearch.toLowerCase();
    return allModulesList.filter(
      (m) =>
        m.label.toLowerCase().includes(q) ||
        (m.shortLabel && m.shortLabel.toLowerCase().includes(q)) ||
        (m.desc && m.desc.toLowerCase().includes(q)) ||
        m.groupTitle.toLowerCase().includes(q)
    );
  }, [allModulesList, moduleSearch]);

  const isPrimaryTabActive = primaryMobileTabs.some((t) => t.id === view);

  // Count unread notifications in modules outside the bottom bar
  const otherModulesUnreadCount = useMemo(() => {
    const primarySet = new Set(primaryMobileTabs.map((t) => t.id));
    return Object.entries(unreadCountsByView)
      .filter(([viewKey, count]) => !primarySet.has(viewKey as View) && count > 0)
      .reduce((acc, [, count]) => acc + count, 0);
  }, [primaryMobileTabs, unreadCountsByView]);

  return (
    <>
      {/* 1. Mobile Top Header Bar */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-[#070d1e]/95 backdrop-blur-md border-b border-[#172545] px-3.5 pt-[env(safe-area-inset-top,0px)] h-[calc(3.5rem+env(safe-area-inset-top,0px))] flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => handleNav('dashboard')}>
          <OrbitaLogo size="sm" />
        </div>

        <div className="flex items-center gap-1.5">
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-xl text-slate-300 hover:bg-[#142347] active:scale-95 transition-all"
              title={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-300" /> : <Moon className="w-5 h-5 text-blue-500" />}
            </button>
          )}
          {/* Notifications Button */}
          <button
            type="button"
            onClick={onOpenNotifications}
            className="p-2 rounded-xl text-slate-300 hover:bg-[#142347] active:scale-95 relative transition-all"
            title="Notificações"
          >
            <Bell className="w-5 h-5 text-slate-200" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500 border border-[#070d1e]"></span>
              </span>
            )}
          </button>

          {/* User Avatar Button */}
          {currentEmployee && (
            <button
              type="button"
              onClick={() => handleNav('profile')}
              className={`p-1 rounded-full border transition-all active:scale-95 relative ${
                view === 'profile'
                  ? 'border-blue-500 ring-2 ring-blue-500/40'
                  : 'border-[#1e2d54] hover:border-blue-400'
              }`}
              title="Meu Perfil"
            >
              {currentEmployee.avatar_url ? (
                <img
                  src={currentEmployee.avatar_url}
                  alt={currentEmployee.name}
                  className="w-7 h-7 rounded-full object-cover"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-bold text-xs">
                  {currentEmployee.name.charAt(0).toUpperCase()}
                </div>
              )}
              {unreadCountsByView['profile'] > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-[#070d1e]" />
              )}
            </button>
          )}

          {/* Full Drawer Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-xl text-slate-300 hover:bg-[#142347] active:scale-95 transition-all ml-0.5 relative"
            aria-label="Abrir Menu de Módulos"
          >
            {mobileOpen ? <X className="w-6 h-6 text-blue-400" /> : <Menu className="w-6 h-6 text-slate-200" />}
            {!mobileOpen && otherModulesUnreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500 border border-[#070d1e]"></span>
              </span>
            )}
          </button>
        </div>
      </header>

      {/* 2. Mobile Bottom Navigation Tab Bar (Native App Style com Safe Area) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#070d1e]/95 backdrop-blur-lg border-t border-[#172545] px-2 pt-1 pb-[max(0.65rem,calc(env(safe-area-inset-bottom,0px)+0.35rem))] flex items-center justify-around shadow-2xl">
        {primaryMobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active = view === tab.id;
          const tabUnread = unreadCountsByView[tab.id] || 0;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNav(tab.id)}
              className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl min-w-[58px] transition-all active:scale-90 relative ${
                active ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div
                className={`p-1.5 rounded-xl transition-all relative ${
                  active
                    ? 'bg-blue-600/20 text-blue-400 shadow-lg shadow-blue-500/20 ring-1 ring-blue-500/40'
                    : ''
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-2'}`} />
                {tabUnread > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500 border border-[#070d1e]"></span>
                  </span>
                )}
              </div>
              <span className={`text-[10px] mt-0.5 font-medium tracking-tight ${active ? 'font-bold text-white' : 'text-slate-400'}`}>
                {tab.label}
              </span>
              {active && (
                <span className="w-1 h-1 rounded-full bg-blue-400 mt-0.5" />
              )}
            </button>
          );
        })}

        {/* Mais / Módulos Button */}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl min-w-[58px] transition-all active:scale-90 relative ${
            !isPrimaryTabActive || mobileOpen ? 'text-indigo-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <div
            className={`p-1.5 rounded-xl transition-all relative ${
              !isPrimaryTabActive || mobileOpen
                ? 'bg-indigo-600/20 text-indigo-400 shadow-lg shadow-indigo-500/20 ring-1 ring-indigo-500/40'
                : ''
            }`}
          >
            <Layers className="w-5 h-5 stroke-2" />
            {otherModulesUnreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500 border border-[#070d1e]"></span>
              </span>
            )}
          </div>
          <span
            className={`text-[10px] mt-0.5 font-medium tracking-tight ${
              !isPrimaryTabActive || mobileOpen ? 'font-bold text-white' : 'text-slate-400'
            }`}
          >
            Módulos
          </span>
          {(!isPrimaryTabActive || mobileOpen) && (
            <span className="w-1 h-1 rounded-full bg-indigo-400 mt-0.5" />
          )}
        </button>
      </nav>

      {/* 3. Mobile Backdrop Overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 top-[calc(3.5rem+env(safe-area-inset-top,0px))] bottom-0 bg-black/75 backdrop-blur-sm z-40 transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* 4. Responsive Sidebar & Mobile Full Drawer */}
      <aside
        className={`fixed top-0 left-0 h-full w-80 lg:w-72 bg-[#070d1e] border-r border-[#172545] z-50 flex flex-col transition-transform duration-300 ease-out shadow-2xl ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Header (Desktop + Mobile Drawer Top) */}
        <div className="h-20 pt-[env(safe-area-inset-top,0px)] px-5 flex items-center justify-between border-b border-[#172545] shrink-0 bg-[#070d1e]">
          <OrbitaLogo size="md" />

          {/* Desktop Notifications / Mobile Close */}
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenNotifications}
              className="hidden lg:flex relative p-2 text-slate-400 hover:text-white hover:bg-[#142347] rounded-xl transition-colors"
              title="Notificações"
            >
              <Bell className="w-5 h-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1 right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500 border-2 border-[#070d1e]"></span>
                </span>
              )}
            </button>

            {/* Mobile Close Button */}
            <button
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-2 text-slate-400 hover:text-white hover:bg-[#142347] rounded-xl transition-colors"
              title="Fechar menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Quick Search on Mobile Drawer */}
        <div className="lg:hidden px-3 pt-3 pb-1 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={moduleSearch}
              onChange={(e) => setModuleSearch(e.target.value)}
              placeholder="Buscar setor ou módulo..."
              className="w-full pl-9 pr-8 py-2 bg-[#091124] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
            />
            {moduleSearch && (
              <button
                onClick={() => setModuleSearch('')}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Nav Items List */}
        <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto custom-scrollbar pb-24 lg:pb-4">
          {moduleSearch.trim() ? (
            /* Search Results on Mobile */
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 block">
                Resultados ({filteredModules.length})
              </span>
              {filteredModules.length === 0 ? (
                <div className="text-center py-8 text-slate-500 text-xs">
                  Nenhum módulo encontrado com "{moduleSearch}".
                </div>
              ) : (
                filteredModules.map((item) => {
                  const Icon = item.icon;
                  const active = view === item.id;
                  const unreadCount = unreadCountsByView[item.id] || 0;

                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNav(item.id)}
                      className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl text-left transition-all ${
                        active
                          ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/30'
                          : 'bg-[#091124] hover:bg-[#121f3f] text-slate-200 border border-[#142347]/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`p-2 rounded-lg relative ${active ? 'bg-white/20 text-white' : 'bg-[#070d1e] text-blue-400'}`}>
                          <Icon className="w-4 h-4 shrink-0" />
                          {unreadCount > 0 && (
                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border border-[#070d1e]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{item.label}</p>
                          <p className={`text-[10px] truncate ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                            {item.desc || item.groupTitle}
                          </p>
                        </div>
                      </div>

                      {unreadCount > 0 ? (
                        <span className="flex items-center gap-1.5 shrink-0">
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500 text-white font-extrabold shadow-sm">
                            {unreadCount}
                          </span>
                        </span>
                      ) : (
                        <ChevronRight className="w-4 h-4 opacity-50 shrink-0" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            /* Standard Categorized Groups */
            navGroups.map((group) => {
              return (
                <div key={group.id} className="space-y-1">
                  {/* Block Title Header */}
                  <div className="px-3 pb-1 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {group.title}
                    </span>
                  </div>

                  {/* Block Group Items Container */}
                  <div className="space-y-0.5 bg-[#091124]/50 p-1 rounded-2xl border border-[#142347]/60">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = view === item.id;
                      const unreadCount = unreadCountsByView[item.id] || 0;

                      return (
                        <button
                          key={item.id}
                          onClick={() => handleNav(item.id)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] ${
                            active
                              ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/30 font-bold'
                              : 'text-slate-400 hover:text-slate-100 hover:bg-[#121f3f]'
                          }`}
                        >
                          <div className="relative shrink-0">
                            <Icon
                              className={`w-4 h-4 transition-colors ${
                                active ? 'text-white' : 'text-slate-400 group-hover:text-blue-400'
                              }`}
                            />
                            {unreadCount > 0 && !active && (
                              <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full" />
                            )}
                          </div>
                          <span className="truncate flex-1 text-left">{item.label}</span>
                          
                          {/* Notification badge / Red Dot */}
                          {unreadCount > 0 ? (
                            <span className="flex items-center gap-1 shrink-0 ml-auto">
                              <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                              </span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-red-500 text-white font-extrabold shadow-sm shadow-red-500/50">
                                {unreadCount}
                              </span>
                            </span>
                          ) : item.badge ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold border border-blue-500/30">
                              {item.badge}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}

          {/* PWA Install Button Option */}
          {onInstallPwa && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onInstallPwa}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-blue-600/20 to-indigo-600/20 hover:from-blue-600/30 hover:to-indigo-600/30 border border-blue-500/30 text-blue-300 transition-all shadow-sm"
              >
                <DownloadCloud className="w-4 h-4 text-blue-400 shrink-0" />
                <span>Instalar App Órbita</span>
              </button>
            </div>
          )}
        </nav>

        {/* Current user card footer */}
        {currentEmployee && (
          <div className="p-3 border-t border-[#172545] shrink-0 bg-[#070d1e] pb-[max(0.75rem,calc(env(safe-area-inset-bottom,0px)+0.4rem))]">
            <div
              onClick={() => handleNav('profile')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  handleNav('profile');
                }
              }}
              className={`flex items-center gap-3 p-2.5 rounded-xl border transition-all cursor-pointer group active:scale-[0.98] ${
                view === 'profile'
                  ? 'bg-blue-600/20 border-blue-500/60 ring-1 ring-blue-500/30'
                  : 'bg-[#0b1428] border-[#172545] hover:border-blue-500/40 hover:bg-[#121f3f]'
              }`}
              title="Acessar Meu Perfil"
            >
              {currentEmployee.avatar_url ? (
                <img
                  src={currentEmployee.avatar_url}
                  alt={currentEmployee.name}
                  className="w-9 h-9 rounded-full object-cover shrink-0 border-2 border-blue-500/50 group-hover:border-blue-400 transition-colors"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-bold text-xs shrink-0 border border-blue-400/30">
                  {currentEmployee.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-semibold text-slate-100 truncate group-hover:text-blue-300 transition-colors">
                    {currentEmployee.name}
                  </p>
                  <UserCircle className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </div>
                <span
                  className={`inline-block text-[10px] px-1.5 py-0.2 rounded-full border mt-0.5 ${
                    roleColors[currentEmployee.role]
                  }`}
                >
                  {roleLabels[currentEmployee.role]}
                </span>
              </div>
              {onLogout && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLogout();
                  }}
                  className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-950/40 rounded-lg transition-colors shrink-0"
                  title="Sair / Trocar Conta"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-[#172545] bg-[#091124] px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-[#121f3f] hover:text-white"
                title={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
              >
                {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-blue-500" />}
                {theme === 'dark' ? 'Tema claro' : 'Tema escuro'}
              </button>
            )}
            <div className="text-center text-[10px] text-slate-500 pt-0.5">
              Aplicativo feito por <span className="text-slate-400 font-medium">Diarley Duarte</span>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
