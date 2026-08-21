import { useState } from 'react';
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
} from 'lucide-react';
import type { View } from '@/App';
import { type Employee, roleLabels, roleColors } from '@/lib/supabase';
import { OrbitaLogo } from './OrbitaLogo';

interface SidebarProps {
  view: View;
  setView: (v: View) => void;
  currentEmployee: Employee | null;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  onLogout?: () => void;
}

interface NavItem {
  id: View;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string;
}

interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    id: 'overview',
    title: 'Visão Geral & Mural',
    items: [
      { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
      { id: 'announcements', label: 'Comunicados & Mural', icon: Megaphone },
      { id: 'calendar', label: 'Agenda Corporativa', icon: CalendarDays },
      { id: 'chat', label: 'Chat Interno', icon: MessageSquare },
    ],
  },
  {
    id: 'people',
    title: 'Gestão de Pessoas',
    items: [
      { id: 'rh', label: 'Recursos Humanos (RH)', icon: Briefcase },
      { id: 'dp', label: 'Departamento Pessoal (DP)', icon: Clock },
      { id: 'benefits', label: 'Benefícios & Reembolsos', icon: Gift },
    ],
  },
  {
    id: 'governance',
    title: 'Finanças & Governança',
    items: [
      { id: 'payments', label: 'Pagamentos & Custos', icon: Receipt },
      { id: 'executive', label: 'Diretoria & Governança', icon: Landmark },
      { id: 'gris', label: 'Gestão de Riscos (GRIS)', icon: ShieldAlert },
    ],
  },
  {
    id: 'operations',
    title: 'Operações & Tecnologia',
    items: [
      { id: 'it', label: 'TI & Suporte Técnico', icon: Headphones },
      { id: 'forms', label: 'Formulários & Arquivos', icon: FileText },
      { id: 'employees', label: 'Funcionários', icon: Users },
      { id: 'companies', label: 'Empresas & Lojas', icon: Store },
    ],
  },
];

export function Sidebar({
  view,
  setView,
  currentEmployee,
  unreadNotificationsCount = 0,
  onOpenNotifications,
  onLogout,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (v: View) => {
    setView(v);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-[#070d1e] border-b border-[#172545] px-4 h-16 flex items-center justify-between shadow-lg">
        <OrbitaLogo size="sm" />
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenNotifications}
            className="p-2 rounded-xl text-slate-300 hover:bg-[#142347] relative transition-colors"
          >
            <Bell className="w-5 h-5" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-[#070d1e]" />
            )}
          </button>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-xl text-slate-300 hover:bg-[#142347] transition-colors"
          >
            {mobileOpen ? <X className="w-6 h-6 text-slate-200" /> : <Menu className="w-6 h-6 text-slate-200" />}
          </button>
        </div>
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 top-16 bg-black/60 backdrop-blur-xs z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 h-full w-72 bg-[#070d1e] border-r border-[#172545] z-40 flex flex-col transition-transform duration-300 shadow-2xl ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Logo / Brand */}
        <div className="h-20 px-6 flex items-center justify-between border-b border-[#172545] shrink-0">
          <OrbitaLogo size="md" />

          <button
            onClick={onOpenNotifications}
            className="hidden lg:flex relative p-2 text-slate-400 hover:text-white hover:bg-[#142347] rounded-xl transition-colors"
            title="Notificações"
          >
            <Bell className="w-5 h-5" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1 right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500 border-2 border-[#070d1e]"></span>
              </span>
            )}
          </button>
        </div>

        {/* Nav with Unified Blocks */}
        <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto custom-scrollbar">
          {navGroups.map((group) => {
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
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleNav(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                          active
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/30 font-bold'
                            : 'text-slate-400 hover:text-slate-100 hover:bg-[#121f3f]'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            active ? 'text-white' : 'text-slate-400 group-hover:text-blue-400'
                          }`}
                        />
                        <span className="truncate flex-1 text-left">{item.label}</span>
                        {item.badge && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold border border-blue-500/30">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Current user card */}
        {currentEmployee && (
          <div className="p-3 border-t border-[#172545] shrink-0 bg-[#070d1e]/80">
            <div
              onClick={() => handleNav('profile')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  handleNav('profile');
                }
              }}
              className={`flex items-center gap-3 p-2.5 rounded-xl border transition-all cursor-pointer group ${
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
                  className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-950/40 rounded-lg transition-colors shrink-0"
                  title="Sair / Trocar Conta"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
