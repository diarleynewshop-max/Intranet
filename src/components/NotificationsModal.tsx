import React from 'react';
import { Bell, MessageSquare, Megaphone, Calendar, Check, X } from 'lucide-react';
import type { View } from '@/App';

export interface NotificationItem {
  id: string;
  type: 'announcement' | 'chat' | 'event';
  title: string;
  subtitle: string;
  timestamp: string;
  read: boolean;
  targetView: View;
}

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onSelectNotification: (targetView: View) => void;
}

export function NotificationsModal({
  isOpen,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onSelectNotification,
}: NotificationsModalProps) {
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end p-4 sm:p-6 bg-black/30 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col mt-12 sm:mt-14">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-100 text-blue-600 rounded-xl">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800 text-sm">Notificações</h3>
              <p className="text-xs text-slate-400">
                {unreadCount > 0 ? `${unreadCount} não lida(s)` : 'Todas as notificações lidas'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllAsRead}
                className="p-1.5 text-xs text-blue-600 hover:bg-blue-50 rounded-lg font-medium flex items-center gap-1 transition-colors"
                title="Marcar todas como lidas"
              >
                <Check className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Limpar</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm">
              <Bell className="w-8 h-8 mx-auto mb-2 opacity-40" />
              Nenhuma notificação por enquanto.
            </div>
          ) : (
            notifications.map((item) => {
              const iconMap = {
                announcement: <Megaphone className="w-4 h-4 text-amber-600" />,
                chat: <MessageSquare className="w-4 h-4 text-blue-600" />,
                event: <Calendar className="w-4 h-4 text-emerald-600" />,
              };

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    onMarkAsRead(item.id);
                    onSelectNotification(item.targetView);
                    onClose();
                  }}
                  className={`p-3.5 flex items-start gap-3 cursor-pointer transition-colors ${
                    !item.read ? 'bg-blue-50/50 hover:bg-blue-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="p-2 rounded-xl bg-white shadow-xs border border-slate-200/60 shrink-0">
                    {iconMap[item.type]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className={`text-xs font-semibold truncate ${!item.read ? 'text-slate-900' : 'text-slate-700'}`}>
                        {item.title}
                      </p>
                      <span className="text-[10px] text-slate-400 shrink-0 ml-1">{item.timestamp}</span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{item.subtitle}</p>
                  </div>
                  {!item.read && <div className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-1.5" />}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
