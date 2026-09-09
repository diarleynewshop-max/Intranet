import { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import type { Session } from '@supabase/supabase-js';
import { positionOptions, supabase, type DbNotification, type Employee, type RoleAccessSetting } from '@/lib/supabase';
import { Sidebar } from '@/components/Sidebar';
import { SignatureManager } from '@/components/SignatureManager';
import { Login } from '@/components/Login';
import { ModuleLoadingSkeleton } from '@/components/ModuleLoadingSkeleton';
import { GlobalSearch } from '@/components/GlobalSearch';
import type { NotificationItem } from '@/components/NotificationsModal';
import { Upload, Check, Shield, Scale, FileText } from 'lucide-react';
import { canAccessView, setRoleAccessSettings, type ViewAccessKey } from '@/lib/permissions';
import { recordAuditLog } from '@/lib/audit';
import { useI18n, translations } from '@/lib/i18n';

// Lazy Loaded Modules (Code-Splitting para alta performance)
const Dashboard = lazy(() => import('@/components/Dashboard').then((m) => ({ default: m.Dashboard })));
const Payments = lazy(() => import('@/components/Payments').then((m) => ({ default: m.Payments })));
const Announcements = lazy(() => import('@/components/Announcements').then((m) => ({ default: m.Announcements })));
const Calendar = lazy(() => import('@/components/Calendar').then((m) => ({ default: m.Calendar })));
const Forms = lazy(() => import('@/components/Forms').then((m) => ({ default: m.Forms })));
const Chat = lazy(() => import('@/components/Chat').then((m) => ({ default: m.Chat })));
const Employees = lazy(() => import('@/components/Employees').then((m) => ({ default: m.Employees })));
const Companies = lazy(() => import('@/components/Companies').then((m) => ({ default: m.Companies })));
const HumanResources = lazy(() => import('@/components/HumanResources').then((m) => ({ default: m.HumanResources })));
const DepartmentPersonnel = lazy(() => import('@/components/DepartmentPersonnel').then((m) => ({ default: m.DepartmentPersonnel })));
const Benefits = lazy(() => import('@/components/Benefits').then((m) => ({ default: m.Benefits })));
const ExecutiveBoard = lazy(() => import('@/components/ExecutiveBoard').then((m) => ({ default: m.ExecutiveBoard })));
const RiskManagement = lazy(() => import('@/components/RiskManagement').then((m) => ({ default: m.RiskManagement })));
const ITSupport = lazy(() => import('@/components/ITSupport').then((m) => ({ default: m.ITSupport })));
const AssetTerms = lazy(() => import('@/components/AssetTerms').then((m) => ({ default: m.AssetTerms })));
const NotificationsModal = lazy(() => import('@/components/NotificationsModal').then((m) => ({ default: m.NotificationsModal })));
const PrivacyPolicyModal = lazy(() => import('@/components/LegalModals').then((m) => ({ default: m.PrivacyPolicyModal })));
const LgpdModal = lazy(() => import('@/components/LegalModals').then((m) => ({ default: m.LgpdModal })));
const TermsModal = lazy(() => import('@/components/LegalModals').then((m) => ({ default: m.TermsModal })));
const PolicyAcceptanceGate = lazy(() => import('@/components/PolicyAcceptanceGate').then((m) => ({ default: m.PolicyAcceptanceGate })));
const EmployeeAchievements = lazy(() => import('@/components/EmployeeAchievements').then((m) => ({ default: m.EmployeeAchievements })));
const TrainingsLMS = lazy(() => import('@/components/TrainingsLMS').then((m) => ({ default: m.TrainingsLMS })));
const MeetingRooms = lazy(() => import('@/components/MeetingRooms').then((m) => ({ default: m.MeetingRooms })));
const StandardProcedures = lazy(() => import('@/components/StandardProcedures').then((m) => ({ default: m.StandardProcedures })));

export type View =
  | 'dashboard'
  | 'meetings'
  | 'payments'
  | 'announcements'
  | 'calendar'
  | 'trainings'
  | 'pops'
  | 'rh'
  | 'dp'
  | 'benefits'
  | 'executive'
  | 'gris'
  | 'it'
  | 'asset_terms'
  | 'forms'
  | 'chat'
  | 'employees'
  | 'companies'
  | 'profile';

type AppTheme = 'dark' | 'light';

function getSavedTheme(): AppTheme {
  if (typeof window === 'undefined') return 'dark';
  return window.localStorage.getItem('orbita-theme') === 'light' ? 'light' : 'dark';
}

function formatRelativeTime(dateStr: string): string {
  const lang = (typeof window !== 'undefined' ? (window.localStorage.getItem('orbita-language') as 'pt' | 'en' | 'zh') : null) || 'pt';
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const tTime = translations[lang]?.time || translations.pt.time;

  if (diffSec < 60) return tTime.now;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return tTime.minAgo.replace('{count}', String(diffMin));
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return tTime.hoursAgo.replace('{count}', String(diffHours));
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return tTime.yesterday;
  return tTime.daysAgo.replace('{count}', String(diffDays));
}

function formatNotification(n: DbNotification): NotificationItem {
  return {
    id: n.id,
    type: (n.type as NotificationItem['type']) || 'general',
    title: n.title,
    subtitle: n.subtitle || '',
    timestamp: formatRelativeTime(n.created_at),
    read: Boolean(n.read),
    targetView: (n.target_view as View) || 'calendar',
    metadata: n.metadata,
  };
}

function App() {
  const { t } = useI18n();
  const [view, setView] = useState<View>('dashboard');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [policiesAccepted, setPoliciesAccepted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [roleAccessVersion, setRoleAccessVersion] = useState(0);
  const auditedAccessTokenRef = useRef<string | null>(null);
  const authenticatedUserIdRef = useRef<string | null>(null);
  const [theme, setTheme] = useState<AppTheme>(getSavedTheme);

  // PWA Install Prompt State
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);

  // Selected event for Calendar deep link
  const [selectedCalendarEventId, setSelectedCalendarEventId] = useState<string | null>(null);

  // Selected payment for Payments deep link
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);

  // Selected employee for Chat 1:1 deep link
  const [chatTargetEmployee, setChatTargetEmployee] = useState<Employee | null>(null);

  // Selected in-app meeting room for direct in-app video conference
  const [activeMeetingRoomData, setActiveMeetingRoomData] = useState<{
    slug: string;
    name: string;
    tab?: 'virtual' | 'physical' | 'my_reservations' | 'metrics';
  } | null>(null);

  const handleOpenInAppVideoRoom = (slugOrUrl: string, title?: string) => {
    let slug = slugOrUrl;
    if (slugOrUrl.includes('meet.jit.si/')) {
      slug = slugOrUrl.split('meet.jit.si/')[1].split('#')[0].split('?')[0];
    }
    setActiveMeetingRoomData({
      slug,
      name: title || 'Sala Órbita Meet',
      tab: 'virtual',
    });
    setView('meetings');
  };

  // Profile Edit State
  const [editName, setEditName] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editPosition, setEditPosition] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string>('');
  const [savingProfile, setSavingProfile] = useState(false);

  // PWA Install Handler
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    window.localStorage.setItem('orbita-theme', theme);
  }, [theme]);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallPwa = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredInstallPrompt(null);
      }
    } else {
      alert(
        'Como instalar o Órbita:\n\n' +
        '• No Chrome/Edge (Desktop): Clique no ícone de instalar na barra de endereços (ao lado da estrela).\n' +
        '• No Android (Chrome): Toque nos 3 pontos e selecione "Instalar aplicativo" ou "Adicionar à tela inicial".\n' +
        '• No iPhone/iPad (Safari): Toque no botão Compartilhar (quadrado com seta) e selecione "Adicionar à Tela de Início".'
      );
    }
  };

  // Profile Avatar Handler
  const handleProfileFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        setAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    setSavingProfile(true);

    try {
      let avatarUrl = avatarPreview || currentEmployee.avatar_url;

      if (avatarFile) {
        const fileExt = avatarFile.name.split('.').pop();
        const fileName = `avatars/${currentEmployee.id}-${Date.now()}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage
          .from('forms')
          .upload(fileName, avatarFile, { upsert: true });
        if (!uploadErr) {
          const { data: urlData } = supabase.storage.from('forms').getPublicUrl(fileName);
          avatarUrl = urlData.publicUrl;
        } else if (avatarPreview) {
          // Fallback to data URL
          avatarUrl = avatarPreview;
        }
      }

      const { data: updated, error: updateErr } = await supabase
        .from('employees')
        .update({
          name: editName,
          department: editDept,
          position: editPosition || null,
          avatar_url: avatarUrl,
        })
        .eq('id', currentEmployee.id)
        .select('*')
        .single();

      if (updateErr) throw updateErr;

      if (updated) {
        const updatedEmp = updated as Employee;
        setCurrentEmployee(updatedEmp);
        setAvatarFile(null);
        setAvatarPreview(updatedEmp.avatar_url || '');
        await refreshEmployees();
        alert('Perfil e foto atualizados com sucesso!');
      }
    } catch (err: any) {
      alert('Erro ao atualizar perfil: ' + err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  // Notifications State
  const [showNotifications, setShowNotifications] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showLgpdModal, setShowLgpdModal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  const unreadCountsByView = useMemo(() => {
    const map: Record<string, number> = {};
    notifications.forEach((n) => {
      if (!n.read && n.targetView) {
        map[n.targetView] = (map[n.targetView] || 0) + 1;
      }
    });
    return map;
  }, [notifications]);

  const loadRoleAccessSettings = useCallback(async () => {
    const { data, error } = await supabase.from('role_access_settings').select('*');
    if (!error && data) {
      setRoleAccessSettings(data as RoleAccessSetting[]);
      setRoleAccessVersion((version) => version + 1);
    }
  }, []);

  // Load real notifications for current employee
  const loadNotifications = useCallback(async (empId: string) => {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('employee_id', empId)
        .order('created_at', { ascending: false })
        .limit(30);

      if (!error && data) {
        setNotifications((data as DbNotification[]).map(formatNotification));
        return;
      }

      setNotifications([]);
    } catch (err) {
      console.warn('Erro ao carregar notificações:', err);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const applySession = async (session: Session | null, authEvent?: string) => {
      if (!session?.user) {
        if (!active) return;
        setRoleAccessSettings([]);
        setRoleAccessVersion((version) => version + 1);
        setCurrentEmployee(null);
        setIsAuthenticated(false);
        setPoliciesAccepted(false);
        setEmployees([]);
        auditedAccessTokenRef.current = null;
        authenticatedUserIdRef.current = null;
        setLoading(false);
        return;
      }

      // Renovacao silenciosa do token nao deve reiniciar a sessao nem reabrir o aceite.
      if (authEvent === 'TOKEN_REFRESHED' && authenticatedUserIdRef.current === session.user.id) {
        return;
      }

      // O trigger handle_new_auth_user garante um employee para cada auth.user.
      const { data: empByUserId } = await supabase
        .from('employees')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

      let emp = empByUserId as Employee | null;
      if (!emp) {
        const { data: claimedEmp } = await supabase.rpc('claim_approved_employee_by_email');
        emp = (claimedEmp as Employee | null) || null;
      }

      if (!active) return;

      if (!emp) {
        await supabase.auth.signOut();
        setAuthNotice('Seu e-mail ainda nao esta aprovado na intranet. Envie o cadastro e aguarde o admin.');
        setCurrentEmployee(null);
        setIsAuthenticated(false);
        setLoading(false);
        return;
      }

      const active_emp = emp as Employee;
      if (active_emp.account_status && active_emp.account_status !== 'aprovado') {
        await recordAuditLog({
          actorEmployeeId: active_emp.id,
          action: 'auth.access_denied',
          entityType: 'seguranca',
          entityId: active_emp.id,
          summary: `Acesso recusado: cadastro ${active_emp.account_status}`,
          metadata: { account_status: active_emp.account_status, source: 'auth_guard' },
        });
        await supabase.auth.signOut();
        setAuthNotice(
          active_emp.account_status === 'rejeitado'
            ? 'Seu cadastro foi rejeitado pelo admin.'
            : 'Seu cadastro esta pendente de aprovacao do admin.'
        );
        setCurrentEmployee(null);
        setIsAuthenticated(false);
        setLoading(false);
        return;
      }

      setAuthNotice(null);
      await loadRoleAccessSettings();
      const isSameAuthenticatedUser = authenticatedUserIdRef.current === session.user.id;
      setCurrentEmployee(active_emp);
      if (!isSameAuthenticatedUser) setPoliciesAccepted(false);
      authenticatedUserIdRef.current = session.user.id;
      setEditName(active_emp.name);
      setEditDept(active_emp.department);
      setEditPosition(active_emp.position || '');
      setIsAuthenticated(true);

      if (authEvent === 'SIGNED_IN' && auditedAccessTokenRef.current !== session.access_token) {
        auditedAccessTokenRef.current = session.access_token;
        await recordAuditLog({
          actorEmployeeId: active_emp.id,
          action: 'auth.login_success',
          entityType: 'seguranca',
          entityId: active_emp.id,
          summary: 'Login realizado com sucesso',
          metadata: { provider: session.user.app_metadata?.provider || 'email' },
        });
      }

      // O diretório só é legível depois de autenticar (RLS bloqueia anon).
      const { data: empData } = await supabase.from('employees').select('*').order('name');
      if (active && empData) setEmployees(empData as Employee[]);

      loadNotifications(active_emp.id);
      setLoading(false);
    };

    supabase.auth.getSession().then(({ data }) => applySession(data.session));

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      applySession(session, event);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadNotifications, loadRoleAccessSettings]);

  // Real-time notifications for current employee.
  useEffect(() => {
    if (!currentEmployee) return;
    loadNotifications(currentEmployee.id);

    const channel = supabase
      .channel(`notifications:${currentEmployee.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `employee_id=eq.${currentEmployee.id}`,
        },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as Partial<DbNotification>;
            if (oldRow.id) {
              setNotifications((prev) => prev.filter((n) => n.id !== oldRow.id));
            }
            return;
          }

          const nextRow = payload.new as DbNotification;
          const nextNotification = formatNotification(nextRow);
          setNotifications((prev) => {
            const exists = prev.some((n) => n.id === nextNotification.id);
            const next = exists
              ? prev.map((n) => (n.id === nextNotification.id ? nextNotification : n))
              : [nextNotification, ...prev];
            return next.slice(0, 30);
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentEmployee, loadNotifications]);

  const refreshEmployees = async () => {
    const { data } = await supabase.from('employees').select('*').order('name');
    if (data) setEmployees(data as Employee[]);
  };

  const handleLogout = async () => {
    if (currentEmployee) {
      await recordAuditLog({
        actorEmployeeId: currentEmployee.id,
        action: 'auth.logout',
        entityType: 'seguranca',
        entityId: currentEmployee.id,
        summary: 'Logout realizado',
        metadata: { source: 'sidebar' },
      });
    }
    await supabase.auth.signOut();
    setRoleAccessSettings([]);
    setRoleAccessVersion((version) => version + 1);
    setCurrentEmployee(null);
    setIsAuthenticated(false);
    setPoliciesAccepted(false);
  };

  const handleMarkAsRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    if (!id.startsWith('sample-')) {
      await supabase.from('notifications').update({ read: true }).eq('id', id);
    }
  };

  const handleMarkAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (currentEmployee) {
      await supabase
        .from('notifications')
        .update({ read: true })
        .eq('employee_id', currentEmployee.id);
    }
  };

  const markNotificationsForViewAsRead = useCallback(async (targetView: View) => {
    if (!currentEmployee) return;

    const hasUnread = notifications.some((n) => !n.read && n.targetView === targetView);
    if (!hasUnread) return;

    setNotifications((prev) =>
      prev.map((n) => (n.targetView === targetView ? { ...n, read: true } : n))
    );

    await supabase
      .from('notifications')
      .update({ read: true })
      .eq('employee_id', currentEmployee.id)
      .eq('target_view', targetView)
      .eq('read', false);
  }, [currentEmployee, notifications]);

  useEffect(() => {
    if (!currentEmployee) return;
    markNotificationsForViewAsRead(view);
  }, [currentEmployee, markNotificationsForViewAsRead, view]);

  useEffect(() => {
    if (!currentEmployee) return;
    if (!canAccessView(currentEmployee.role, view as ViewAccessKey)) {
      setView('dashboard');
    }
  }, [currentEmployee, roleAccessVersion, view]);

  const handleRsvpFromNotification = async (
    eventId: string,
    status: 'accepted' | 'declined',
    notifId?: string
  ) => {
    if (!currentEmployee) return;

    try {
      // 1. Update or Insert in event_attendees
      const { data: existing } = await supabase
        .from('event_attendees')
        .select('id')
        .eq('event_id', eventId)
        .eq('employee_id', currentEmployee.id)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('event_attendees')
          .update({ status, responded_at: new Date().toISOString() })
          .eq('id', existing.id);
      } else {
        await supabase.from('event_attendees').insert({
          event_id: eventId,
          employee_id: currentEmployee.id,
          status,
          responded_at: new Date().toISOString(),
        });
      }

      // 2. Mark notification as read and update metadata status
      if (notifId) {
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === notifId
              ? { ...n, read: true, metadata: { ...n.metadata, status } }
              : n
          )
        );
        if (!notifId.startsWith('sample-')) {
          await supabase
            .from('notifications')
            .update({
              read: true,
              metadata: { status },
            })
            .eq('id', notifId);
        }
      }

      // 3. If accepted, sync to Google Calendar if employee has token
      if (status === 'accepted') {
        const { data: tokenRow } = await supabase
          .from('google_calendar_tokens')
          .select('*')
          .eq('employee_id', currentEmployee.id)
          .maybeSingle();

        if (tokenRow && tokenRow.access_token) {
          const { data: evData } = await supabase
            .from('events')
            .select('*')
            .eq('id', eventId)
            .maybeSingle();

          if (evData) {
            const startTime = new Date(evData.start_time).toISOString();
            const endTime = evData.end_time
              ? new Date(evData.end_time).toISOString()
              : new Date(new Date(evData.start_time).getTime() + 60 * 60 * 1000).toISOString();

            try {
              await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${tokenRow.access_token}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  summary: evData.title,
                  description: evData.description || '',
                  location: evData.location || '',
                  start: { dateTime: startTime, timeZone: 'America/Sao_Paulo' },
                  end: { dateTime: endTime, timeZone: 'America/Sao_Paulo' },
                  reminders: {
                    useDefault: false,
                    overrides: [
                      { method: 'popup', minutes: 30 },
                      { method: 'email', minutes: 30 },
                    ],
                  },
                }),
              });
            } catch {
              // ignore
            }
          }
        }

        // Notify creator
        const { data: ev } = await supabase
          .from('events')
          .select('created_by, title')
          .eq('id', eventId)
          .maybeSingle();

        if (ev && ev.created_by && ev.created_by !== currentEmployee.id) {
          await supabase.from('notifications').insert({
            employee_id: ev.created_by,
            type: 'event',
            title: `Presença Confirmada: ${ev.title}`,
            subtitle: `${currentEmployee.name} confirmou presença no seu evento.`,
            target_view: 'calendar',
            read: false,
            metadata: { event_id: eventId, attendee_id: currentEmployee.id, status: 'accepted' },
          });
        }
      }

      alert(
        status === 'accepted'
          ? 'Presença confirmada com sucesso! O evento está na sua agenda.'
          : 'Você recusou o convite para este evento.'
      );
    } catch (err: any) {
      console.error('Erro ao responder convite:', err);
      alert('Erro ao responder convite: ' + err.message);
    }
  };

  const navigateToView = useCallback((targetView: View) => {
    if (!currentEmployee) return;
    if (!canAccessView(currentEmployee.role, targetView as ViewAccessKey)) {
      void recordAuditLog({
        actorEmployeeId: currentEmployee.id,
        action: 'auth.access_denied',
        entityType: 'seguranca',
        entityId: targetView,
        summary: `Tentativa de acesso negada à seção ${targetView}`,
        metadata: { target_view: targetView, role: currentEmployee.role, source: 'navigation_guard' },
      });
      setView('dashboard');
      return;
    }
    setView(targetView);
  }, [currentEmployee, roleAccessVersion]);

  const handleSelectNotification = (targetView: View, targetId?: string) => {
    navigateToView(targetView);
    if (targetView === 'calendar' && targetId) {
      setSelectedCalendarEventId(targetId);
    } else if (targetView === 'payments' && targetId) {
      setSelectedPaymentId(targetId);
    }
  };

  const handleGlobalSearchSelect = (targetView: View, targetId?: string) => {
    navigateToView(targetView);
    if (targetView === 'calendar' && targetId) {
      setSelectedCalendarEventId(targetId);
    } else if (targetView === 'payments' && targetId) {
      setSelectedPaymentId(targetId);
    } else {
      setSelectedCalendarEventId(null);
      setSelectedPaymentId(null);
    }
  };

  const handlePoliciesAccepted = useCallback(() => {
    setPoliciesAccepted(true);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#030712] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400 text-sm font-medium">{t('common.loadingApp')}</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !currentEmployee) {
    return <Login initialMessage={authNotice} />;
  }

  if (!policiesAccepted) {
    return <Suspense fallback={<ModuleLoadingSkeleton />}><PolicyAcceptanceGate currentEmployee={currentEmployee} onAccepted={handlePoliciesAccepted} /></Suspense>;
  }

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 flex">
      <Sidebar
        view={view}
        setView={(v) => {
          navigateToView(v);
          if (v !== 'calendar') setSelectedCalendarEventId(null);
          if (v !== 'payments') setSelectedPaymentId(null);
        }}
        currentEmployee={currentEmployee}
        unreadNotificationsCount={unreadCount}
        unreadCountsByView={unreadCountsByView}
        onOpenNotifications={() => setShowNotifications(true)}
        onLogout={handleLogout}
        theme={theme}
        onToggleTheme={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
        canInstallPwa={Boolean(deferredInstallPrompt)}
        onInstallPwa={handleInstallPwa}
      />

      <main className={`flex-1 lg:ml-72 min-h-screen pt-[calc(3.75rem+env(safe-area-inset-top,0px))] lg:pt-0 ${view === 'chat' ? 'pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] lg:pb-8' : 'pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] lg:pb-8'} overflow-x-hidden`}>
        <div className={`${view === 'chat' ? 'p-0 sm:p-6 lg:p-8' : 'p-3.5 sm:p-6 lg:p-8'} max-w-7xl mx-auto`}>
          {view !== 'chat' ? (
            <GlobalSearch
              currentEmployee={currentEmployee}
              employees={employees}
              onSelect={handleGlobalSearchSelect}
            />
          ) : (
            <div className="hidden sm:block">
              <GlobalSearch
                currentEmployee={currentEmployee}
                employees={employees}
                onSelect={handleGlobalSearchSelect}
              />
            </div>
          )}

          <Suspense fallback={<ModuleLoadingSkeleton />}>
            {view === 'dashboard' && (
              <Dashboard
                employees={employees}
                currentEmployee={currentEmployee}
                unreadCountsByView={unreadCountsByView}
                setView={navigateToView}
                onStartDirectChat={(targetEmp) => {
                  setChatTargetEmployee(targetEmp);
                  navigateToView('chat');
                }}
              />
            )}

            {view === 'payments' && (
              <Payments
                currentEmployee={currentEmployee}
                employees={employees}
                initialSelectedId={selectedPaymentId}
              />
            )}

            {view === 'announcements' && <Announcements currentEmployee={currentEmployee} />}

            {view === 'meetings' && (
              <MeetingRooms
                currentEmployee={currentEmployee}
                employees={employees}
                initialActiveSlug={activeMeetingRoomData?.slug}
                initialActiveName={activeMeetingRoomData?.name}
                initialTab={activeMeetingRoomData?.tab}
                onClearInitialRoom={() => setActiveMeetingRoomData(null)}
              />
            )}

            {view === 'calendar' && (
              <Calendar
                currentEmployee={currentEmployee}
                employees={employees}
                initialSelectedEventId={selectedCalendarEventId}
                onOpenVideoRoom={handleOpenInAppVideoRoom}
              />
            )}

            {view === 'trainings' && (
              <TrainingsLMS currentEmployee={currentEmployee} employees={employees} />
            )}

            {view === 'pops' && (
              <StandardProcedures currentEmployee={currentEmployee} employees={employees} />
            )}

            {view === 'rh' && (
              <HumanResources currentEmployee={currentEmployee} employees={employees} />
            )}

            {view === 'dp' && (
              <DepartmentPersonnel currentEmployee={currentEmployee} employees={employees} />
            )}

            {view === 'benefits' && (
              <Benefits currentEmployee={currentEmployee} employees={employees} />
            )}

            {view === 'executive' && (
              <ExecutiveBoard currentEmployee={currentEmployee} employees={employees} />
            )}

            {view === 'gris' && (
              <RiskManagement currentEmployee={currentEmployee} employees={employees} />
            )}

            {view === 'it' && (
              <ITSupport currentEmployee={currentEmployee} employees={employees} />
            )}

            {view === 'asset_terms' && (
              <AssetTerms currentEmployee={currentEmployee} employees={employees} />
            )}

            {view === 'forms' && <Forms currentEmployee={currentEmployee} />}
            {view === 'chat' && (
              <Chat
                currentEmployee={currentEmployee}
                employees={employees}
                initialTargetEmployee={chatTargetEmployee}
                onResetInitialTarget={() => setChatTargetEmployee(null)}
                onOpenVideoRoom={handleOpenInAppVideoRoom}
              />
            )}
            {view === 'employees' && (
              <Employees
                employees={employees}
                onRefresh={refreshEmployees}
                currentEmployee={currentEmployee}
                onRoleAccessChanged={loadRoleAccessSettings}
              />
            )}
            {view === 'companies' && (
              <Companies employees={employees} onRefresh={refreshEmployees} />
            )}

            {view === 'profile' && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold text-white tracking-tight">{t('profile.title')}</h1>
                  <p className="text-slate-400 mt-1 text-sm">
                    {t('profile.subtitle')}
                  </p>
                </div>

                {currentEmployee && (
                  <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl">
                    <form onSubmit={handleSaveProfile} className="space-y-6">
                      <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-4">
                        <div className="flex items-center gap-6 flex-wrap">
                          <div className="relative">
                            {avatarPreview || currentEmployee.avatar_url ? (
                              <img
                                src={avatarPreview || currentEmployee.avatar_url!}
                                alt={currentEmployee.name}
                                className="w-24 h-24 rounded-full object-cover border-2 border-blue-500 shadow-xl"
                              />
                            ) : (
                              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-bold text-3xl shrink-0 border border-blue-400/30 shadow-xl">
                                {currentEmployee.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <label className="absolute bottom-0 right-0 p-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full cursor-pointer shadow-lg transition-all hover:scale-105">
                              <Upload className="w-4 h-4" />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleProfileFileChange}
                              />
                            </label>
                          </div>

                          <div className="flex-1 min-w-[200px] space-y-2">
                            <div>
                              <h2 className="font-bold text-white text-xl">{currentEmployee.name}</h2>
                              <p className="text-sm text-slate-400">{currentEmployee.email}</p>
                            </div>

                            <div className="flex items-center gap-3 pt-1">
                              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0b1428] hover:bg-[#121f3f] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-200 cursor-pointer transition-all">
                                <Upload className="w-3.5 h-3.5 text-blue-400" />
                                <span>{avatarFile ? avatarFile.name : 'Escolher nova foto'}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={handleProfileFileChange}
                                />
                              </label>

                              {(avatarPreview || currentEmployee.avatar_url) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAvatarFile(null);
                                    setAvatarPreview('');
                                    if (currentEmployee) {
                                      currentEmployee.avatar_url = null;
                                    }
                                  }}
                                  className="text-xs text-red-400 hover:text-red-300 font-semibold px-2 py-1"
                                >
                                  Remover Foto
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Preset Avatars */}
                        <div className="pt-3 border-t border-[#172545]">
                          <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider block mb-2">
                            Ou selecione um avatar pré-definido:
                          </span>
                          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                            {[
                              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
                              'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
                              'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
                              'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
                              'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
                              'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
                            ].map((url, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  setAvatarFile(null);
                                  setAvatarPreview(url);
                                }}
                                className={`w-10 h-10 rounded-full overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                                  (avatarPreview || currentEmployee.avatar_url) === url
                                    ? 'border-blue-500 scale-110 shadow-lg shadow-blue-600/30'
                                    : 'border-transparent opacity-70 hover:opacity-100'
                                }`}
                              >
                                <img src={url} alt={`Preset ${idx}`} className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-3 gap-4 pt-2">
                        <div>
                          <label className="block text-xs font-semibold text-slate-300 mb-1">
                            Nome Completo
                          </label>
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            required
                            className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-300 mb-1">
                            Departamento
                          </label>
                          <input
                            type="text"
                            value={editDept}
                            onChange={(e) => setEditDept(e.target.value)}
                            required
                            className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-300 mb-1">
                            Cargo
                          </label>
                          <select
                            value={editPosition}
                            onChange={(e) => setEditPosition(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                          >
                            <option value="">Selecione</option>
                            {editPosition && !positionOptions.includes(editPosition) && (
                              <option value={editPosition}>{editPosition}</option>
                            )}
                            {positionOptions.map((option) => (
                              <option key={option} value={option}>{option}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={savingProfile}
                          className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2 disabled:opacity-50"
                        >
                          {savingProfile ? (
                            'Salvando...'
                          ) : (
                            <>
                              <Check className="w-4 h-4" />
                              Salvar Alterações do Perfil
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {currentEmployee && (
                  <EmployeeAchievements
                    currentEmployee={currentEmployee}
                    onNavigateToTrainings={() => navigateToView('trainings')}
                  />
                )}

                <SignatureManager currentEmployee={currentEmployee} />
              </div>
            )}
          </Suspense>

          {/* Compliance, Copyright & Privacy Footer */}
          <footer className="mt-16 pt-6 pb-6 border-t border-[#172545]/60 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex flex-col sm:flex-row items-center gap-2 text-center sm:text-left">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-400">Órbita Intranet</span>
                <span>•</span>
                <span>Sistema Corporativo Integrado</span>
              </div>
              <span className="hidden sm:inline text-slate-700">|</span>
              <span className="text-slate-400">
                Aplicativo feito por <strong className="text-blue-400 font-semibold">Diarley Duarte</strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 text-[11px]">
              <button
                type="button"
                onClick={() => setShowPrivacyModal(true)}
                className="text-slate-400 hover:text-blue-400 transition flex items-center gap-1"
              >
                <Shield className="w-3.5 h-3.5 text-blue-400" /> Política de Privacidade
              </button>
              <button
                type="button"
                onClick={() => setShowLgpdModal(true)}
                className="text-slate-400 hover:text-emerald-400 transition flex items-center gap-1"
              >
                <Scale className="w-3.5 h-3.5 text-emerald-400" /> LGPD (Lei 13.709/2018)
              </button>
              <button
                type="button"
                onClick={() => setShowTermsModal(true)}
                className="text-slate-400 hover:text-blue-400 transition flex items-center gap-1"
              >
                <FileText className="w-3.5 h-3.5 text-blue-400" /> Termos de Uso
              </button>
            </div>
          </footer>
        </div>
      </main>

      <Suspense fallback={null}>
        <NotificationsModal
          isOpen={showNotifications}
          onClose={() => setShowNotifications(false)}
          notifications={notifications}
          onMarkAsRead={handleMarkAsRead}
          onMarkAllAsRead={handleMarkAllAsRead}
          onSelectNotification={handleSelectNotification}
          onRsvp={handleRsvpFromNotification}
        />

        {/* Modais Legais e LGPD */}
        <PrivacyPolicyModal isOpen={showPrivacyModal} onClose={() => setShowPrivacyModal(false)} />
        <LgpdModal isOpen={showLgpdModal} onClose={() => setShowLgpdModal(false)} />
        <TermsModal isOpen={showTermsModal} onClose={() => setShowTermsModal(false)} />
      </Suspense>
    </div>
  );
}

export default App;
