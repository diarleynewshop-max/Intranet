import { useState } from 'react';
import {
  LayoutDashboard,
  Megaphone,
  CalendarDays,
  FileText,
  Table2,
  MessageSquare,
  Users,
  Building2,
  Store,
  Menu,
  X,
  UserCircle,
  Bell,
  LogOut,
} from 'lucide-react';
import type { View } from '@/App';
import { type Employee, roleLabels, roleColors } from '@/lib/supabase';

interface SidebarProps {
  view: View;
  setView: (v: View) => void;
  currentEmployee: Employee | null;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  onLogout?: () => void;
}

const navItems: { id: View; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
  { id: 'announcements', label: 'Comunicados', icon: Megaphone },
  { id: 'calendar', label: 'Agenda', icon: CalendarDays },
  { id: 'forms', label: 'Formulários', icon: FileText },
  { id: 'spreadsheets', label: 'Planilhas', icon: Table2 },
  { id: 'chat', label: 'Chat Interno', icon: MessageSquare },
  { id: 'employees', label: 'Funcionários', icon: Users },
  { id: 'companies', label: 'Empresas / Lojas', icon: Store },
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
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-slate-800">Intranet</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenNotifications}
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 relative transition-colors"
          >
            <Bell className="w-5 h-5" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white" />
            )}
          </button>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5 text-slate-600" /> : <Menu className="w-5 h-5 text-slate-600" />}
          </button>
        </div>
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 top-14 bg-black/30 z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 h-full w-72 bg-white border-r border-slate-200 z-40 flex flex-col transition-transform duration-300 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Logo / Brand */}
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl flex items-center justify-center shadow-md shadow-blue-600/20">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-slate-800 text-lg leading-tight">Intranet</h1>
              <p className="text-xs text-slate-400">Comunicação Interna</p>
            </div>
          </div>

          <button
            onClick={onOpenNotifications}
            className="hidden lg:flex relative p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
            title="Notificações"
          >
            <Bell className="w-5 h-5" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1 right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500 border-2 border-white"></span>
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
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Current user card */}
        {currentEmployee && (
          <div className="p-4 border-t border-slate-200">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50">
              {currentEmployee.avatar_url ? (
                <img
                  src={currentEmployee.avatar_url}
                  alt={currentEmployee.name}
                  className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white font-semibold text-sm shrink-0">
                  {currentEmployee.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-700 truncate">{currentEmployee.name}</p>
                <span
                  className={`inline-block text-xs px-2 py-0.5 rounded-full border ${roleColors[currentEmployee.role]}`}
                >
                  {roleLabels[currentEmployee.role]}
                </span>
              </div>
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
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
