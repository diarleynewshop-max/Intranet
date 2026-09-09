import React, { useState, useMemo, useEffect } from 'react';
import {
  Bell,
  MessageSquare,
  Megaphone,
  Calendar,
  Receipt,
  Check,
  X,
  Clock,
  CheckCircle2,
  RefreshCw,
  Filter,
  Layers,
  Sparkles,
} from 'lucide-react';
import type { View } from '@/App';
import { useI18n } from '@/lib/i18n';

export interface NotificationItem {
  id: string;
  type: 'announcement' | 'chat' | 'event' | 'general' | 'payment';
  title: string;
  subtitle: string;
  timestamp: string;
  read: boolean;
  targetView: View;
  metadata?: {
    event_id?: string;
    payment_id?: string;
    start_time?: string;
    inviter_name?: string;
    location?: string;
    status?: 'accepted' | 'declined' | 'pending';
    action?: string;
    [key: string]: any;
  } | null;
}

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onSelectNotification: (targetView: View, targetId?: string) => void;
  onRsvp?: (eventId: string, status: 'accepted' | 'declined', notificationId?: string) => Promise<void>;
}

type NotifFilter = 'todas' | 'nao_lidas' | 'financeiro' | 'eventos' | 'chat' | 'comunicados';

export function NotificationsModal({
  isOpen,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onSelectNotification,
  onRsvp,
}: NotificationsModalProps) {
  const { t } = useI18n();
  const [loadingEventId, setLoadingEventId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<NotifFilter>('todas');

  const unreadCount = notifications.filter((n) => !n.read).length;

  const counts = useMemo(() => {
    return {
      todas: notifications.length,
      nao_lidas: notifications.filter((n) => !n.read).length,
      financeiro: notifications.filter((n) => n.type === 'payment').length,
      eventos: notifications.filter((n) => n.type === 'event').length,
      chat: notifications.filter((n) => n.type === 'chat').length,
      comunicados: notifications.filter((n) => n.type === 'announcement' || n.type === 'general').length,
    };
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    switch (activeFilter) {
      case 'nao_lidas':
        return notifications.filter((n) => !n.read);
      case 'financeiro':
        return notifications.filter((n) => n.type === 'payment');
      case 'eventos':
        return notifications.filter((n) => n.type === 'event');
      case 'chat':
        return notifications.filter((n) => n.type === 'chat');
      case 'comunicados':
        return notifications.filter((n) => n.type === 'announcement' || n.type === 'general');
      default:
        return notifications;
    }
  }, [notifications, activeFilter]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleQuickRsvp = async (e: React.MouseEvent, eventId: string, status: 'accepted' | 'declined', notifId: string) => {
    e.stopPropagation();
    if (!onRsvp) return;
    setLoadingEventId(eventId);
    try {
      await onRsvp(eventId, status, notifId);
    } finally {
      setLoadingEventId(null);
    }
  };

  const filterTabs: { id: NotifFilter; label: string; count: number }[] = [
    { id: 'todas', label: t('notificationsModal.all'), count: counts.todas },
    { id: 'nao_lidas', label: t('notificationsModal.unread'), count: counts.nao_lidas },
    { id: 'financeiro', label: t('notificationsModal.financial'), count: counts.financeiro },
    { id: 'eventos', label: t('notificationsModal.events'), count: counts.eventos },
    { id: 'chat', label: t('notificationsModal.chat'), count: counts.chat },
    { id: 'comunicados', label: t('notificationsModal.announcements'), count: counts.comunicados },
  ];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-end p-4 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#0b1428] w-full max-w-md rounded-3xl shadow-2xl border border-[#172545] overflow-hidden flex flex-col mt-12 sm:mt-14 cursor-default"
      >
        {/* Header */}
        <div className="p-4 border-b border-[#172545] flex items-center justify-between bg-[#070d1e]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-500/20 text-blue-400 rounded-xl border border-blue-500/30">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm">{t('notificationsModal.title')}</h3>
              <p className="text-xs text-slate-400">
                {unreadCount > 0 ? t('notificationsModal.pendingCount', { count: unreadCount }) : t('notificationsModal.everythingUpToDate')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllAsRead}
                className="px-2.5 py-1 text-xs text-blue-400 hover:bg-blue-950/40 rounded-lg font-medium flex items-center gap-1 transition-colors cursor-pointer border border-blue-800/40"
                title={t('notificationsModal.markAllRead')}
              >
                <Check className="w-3.5 h-3.5" />
                <span>{t('notificationsModal.markAllRead')}</span>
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

        {/* Categories Bar */}
        <div className="px-3 py-2 bg-[#081024] border-b border-[#172545] flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {filterTabs.map((tab) => {
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-[#142347]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-[#172545] text-slate-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="max-h-[420px] overflow-y-auto divide-y divide-[#172545]">
          {filteredNotifications.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">
              <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
              {t('notificationsModal.noNotifications')}
            </div>
          ) : (
            filteredNotifications.map((item) => {
              const iconMap = {
                announcement: <Megaphone className="w-4 h-4 text-amber-400" />,
                chat: <MessageSquare className="w-4 h-4 text-blue-400" />,
                event: <Calendar className="w-4 h-4 text-cyan-400" />,
                payment: <Receipt className="w-4 h-4 text-emerald-400" />,
                general: <Bell className="w-4 h-4 text-purple-400" />,
              };

              const isEventInvitation = item.type === 'event' && item.metadata?.event_id && item.title.toLowerCase().includes('convite');
              const isAccepted = item.metadata?.status === 'accepted';
              const isDeclined = item.metadata?.status === 'declined';
              const isLoading = loadingEventId === item.metadata?.event_id;
              const targetId = item.metadata?.payment_id || item.metadata?.event_id;

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    onMarkAsRead(item.id);
                    onSelectNotification(item.targetView, targetId);
                    onClose();
                  }}
                  className={`p-3.5 flex flex-col gap-2 cursor-pointer transition-colors ${
                    !item.read ? 'bg-blue-950/30 hover:bg-blue-900/40' : 'hover:bg-[#121f3f]'
                  }`}
                >
                  <div className="flex items-start gap-3">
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
                      <p className="text-xs text-slate-400 mt-0.5">{item.subtitle}</p>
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

                  {/* Quick RSVP buttons for event invitations */}
                  {isEventInvitation && item.metadata?.event_id && onRsvp && (
                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#172545]/60 mt-1">
                      {isAccepted ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-800/40">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Presença Confirmada
                        </span>
                      ) : isDeclined ? (
                        <span className="text-[11px] font-bold text-red-400 bg-red-950/60 px-2 py-0.5 rounded-md border border-red-800/40">
                          Recusado
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={(e) => handleQuickRsvp(e, item.metadata!.event_id!, 'accepted', item.id)}
                            disabled={isLoading}
                            className="flex items-center gap-1 px-3 py-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                          >
                            {isLoading ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                            {t('notificationsModal.rsvpAccept')}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleQuickRsvp(e, item.metadata!.event_id!, 'declined', item.id)}
                            disabled={isLoading}
                            className="px-2.5 py-1 bg-[#142347] hover:bg-red-950/60 text-slate-300 hover:text-red-300 border border-[#1e2d54] rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                          >
                            {t('notificationsModal.rsvpDecline')}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
