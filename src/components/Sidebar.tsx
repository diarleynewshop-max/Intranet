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

const navItems: { id: View; label: string; icon: typeof LayoutDashboard; badge?: string }[] = [
  { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
  { id: 'payments', label: 'Pagamentos & Custos', icon: Receipt },
  { id: 'announcements', label: 'Comunicados & Mural', icon: Megaphone },
  { id: 'calendar', label: 'Agenda Corporativa', icon: CalendarDays },
  { id: 'rh', label: 'Recursos Humanos (RH)', icon: Briefcase },
  { id: 'dp', label: 'Departamento Pessoal (DP)', icon: Clock },
  { id: 'benefits', label: 'Benefícios & Convênios', icon: Gift },
  { id: 'executive', label: 'Diretoria & Governança', icon: Landmark },
  { id: 'gris', label: 'Gestão de Riscos (GRIS)', icon: ShieldAlert },
  { id: 'forms', label: 'Formulários & Arquivos', icon: FileText },
  { id: 'chat', label: 'Chat Interno', icon: MessageSquare },
  { id: 'employees', label: 'Funcionários', icon: Users },
  { id: 'companies', label: 'Empresas & Lojas', icon: Store },
  { id: 'profile', label: 'Meu Perfil', icon: UserCircle },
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
        <div className="h-20 px-6 flex items-center justify-between border-b border-[#172545]">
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

        {/* Nav */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/25 font-bold'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-[#121f3f]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Current user card */}
        {currentEmployee && (
          <div className="p-4 border-t border-[#172545]">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#0b1428] border border-[#172545]">
              {currentEmployee.avatar_url ? (
                <img
                  src={currentEmployee.avatar_url}
                  alt={currentEmployee.name}
                  className="w-10 h-10 rounded-full object-cover shrink-0 border-2 border-blue-500/50"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-bold text-sm shrink-0 border border-blue-400/30">
                  {currentEmployee.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-100 truncate">{currentEmployee.name}</p>
                <span
                  className={`inline-block text-[11px] px-2 py-0.5 rounded-full border ${roleColors[currentEmployee.role]}`}
                >
                  {roleLabels[currentEmployee.role]}
                </span>
              </div>
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-950/40 rounded-lg transition-colors"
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
