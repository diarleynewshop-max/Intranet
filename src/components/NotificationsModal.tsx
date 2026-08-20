import React from 'react';
import { Bell, MessageSquare, Megaphone, Calendar, Check, X, Clock } from 'lucide-react';
import type { View } from '@/App';

export interface NotificationItem {
  id: string;
  type: 'announcement' | 'chat' | 'event' | 'general';
  title: string;
  subtitle: string;
  timestamp: string;
  read: boolean;
  targetView: View;
  metadata?: {
    event_id?: string;
    start_time?: string;
    inviter_name?: string;
    location?: string;
    [key: string]: any;
  } | null;
}

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onSelectNotification: (targetView: View, eventId?: string) => void;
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
    <div className="fixed inset-0 z-50 flex items-start justify-end p-4 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-[#0b1428] w-full max-w-sm rounded-3xl shadow-2xl border border-[#172545] overflow-hidden flex flex-col mt-12 sm:mt-14">
        {/* Header */}
        <div className="p-4 border-b border-[#172545] flex items-center justify-between bg-[#070d1e]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-500/20 text-blue-400 rounded-xl border border-blue-500/30">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm">Notificações</h3>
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
                className="p-1.5 text-xs text-blue-400 hover:bg-blue-950/40 rounded-lg font-medium flex items-center gap-1 transition-colors cursor-pointer"
                title="Marcar todas como lidas"
              >
                <Check className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Limpar</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-[#142347] rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="max-h-[380px] overflow-y-auto divide-y divide-[#172545]">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">
              <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
              Nenhuma notificação no momento.
            </div>
          ) : (
            notifications.map((item) => {
              const iconMap = {
                announcement: <Megaphone className="w-4 h-4 text-amber-400" />,
                chat: <MessageSquare className="w-4 h-4 text-blue-400" />,
                event: <Calendar className="w-4 h-4 text-cyan-400" />,
                general: <Bell className="w-4 h-4 text-purple-400" />,
              };

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    onMarkAsRead(item.id);
                    onSelectNotification(item.targetView, item.metadata?.event_id);
                    onClose();
                  }}
                  className={`p-3.5 flex items-start gap-3 cursor-pointer transition-colors ${
                    !item.read ? 'bg-blue-950/30 hover:bg-blue-900/40' : 'hover:bg-[#121f3f]'
                  }`}
                >
                  <div className="p-2 rounded-xl bg-[#070d1e] border border-[#172545] shrink-0">
                    {iconMap[item.type] || iconMap.general}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className={`text-xs font-semibold truncate ${!item.read ? 'text-white' : 'text-slate-300'}`}>
                        {item.title}
                      </p>
                      <span className="text-[10px] text-slate-500 shrink-0 ml-1">{item.timestamp}</span>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{item.subtitle}</p>
                    {item.metadata?.start_time && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-blue-400 mt-1 font-medium">
                        <Clock className="w-3 h-3" />
                        {new Date(item.metadata.start_time).toLocaleDateString('pt-BR')} às{' '}
                        {new Date(item.metadata.start_time).toLocaleTimeString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                  {!item.read && <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0 mt-1.5" />}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
