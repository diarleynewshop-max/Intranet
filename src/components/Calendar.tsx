import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  Plus,
  CalendarDays,
  Trash2,
  X,
  MapPin,
  Clock,
  Users,
  Check,
  AlertCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Search,
  CheckCircle2,
  XCircle,
  HelpCircle,
  FileText,
  Calendar as CalendarIcon,
  Video,
  ExternalLink,
} from 'lucide-react';
import {
  supabase,
  type CompanyEvent,
  type Employee,
  type EventAttendee,
} from '@/lib/supabase';

interface Props {
  currentEmployee: Employee | null;
  employees: Employee[];
  initialSelectedEventId?: string | null;
  onOpenVideoRoom?: (slugOrUrl: string, title?: string) => void;
}

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  import.meta.env.GOOGLE_CLIENT_ID ||
  '236030287919-nborp2up4ttt2vegh7ddqkfk3fgfgkav.apps.googleusercontent.com';

function GoogleIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        fill="#EA4335"
      />
    </svg>
  );
}

const WEEK_DAYS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

function formatDateString(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatTimeString(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function formatDuration(startTime: string, endTime?: string | null): string {
  if (!endTime) return '60 min';
  const start = new Date(startTime).getTime();
  const end = new Date(endTime).getTime();
  const mins = Math.round((end - start) / 60000);
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const remainMins = mins % 60;
  return remainMins > 0 ? `${hours}h ${remainMins}min` : `${hours}h`;
}

function formatDayHeader(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function Calendar({
  currentEmployee,
  employees,
  initialSelectedEventId,
  onOpenVideoRoom,
}: Props) {
  const [events, setEvents] = useState<CompanyEvent[]>([]);
  const [attendeesMap, setAttendeesMap] = useState<Record<string, EventAttendee[]>>({});
  const [loading, setLoading] = useState(true);

  // View state
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [viewMode, setViewMode] = useState<'month' | 'list'>('month');
  const [search, setSearch] = useState('');

  // Selected Date / Event Details Modal
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CompanyEvent | null>(null);
  const [modalMessage, setModalMessage] = useState<{ text: string; type: 'info' | 'success' | 'error' } | null>(null);
  const [rsvpLoadingEventId, setRsvpLoadingEventId] = useState<string | null>(null);

  // Create Event Form State
  const [showForm, setShowForm] = useState(false);
  const [attendeeSearch, setAttendeeSearch] = useState('');
  const [form, setForm] = useState({
    title: '',
    description: '',
    location: '',
    date: getLocalDateKey(new Date()),
    time: '09:00',
    duration: '60',
    selectedAttendees: [] as string[],
  });
  const [submitting, setSubmitting] = useState(false);

  // Google Calendar State
  const [googleConnected, setGoogleConnected] = useState(false);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [syncingEventId, setSyncingEventId] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<{ text: string; type: 'info' | 'success' | 'error' } | null>(null);
  const tokenClientRef = useRef<any>(null);

  // Load Events & Attendees
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from('events').select('*').order('start_time', { ascending: true });
      if (error) {
        console.error('Erro ao buscar eventos:', error.message);
      }
      const allEvents = (data || []) as CompanyEvent[];

      // Filter visible events: created by current user OR user is attendee
      let visibleEvents = allEvents;
      if (currentEmployee) {
        const { data: myAttendances } = await supabase
          .from('event_attendees')
          .select('event_id')
          .eq('employee_id', currentEmployee.id);
        const myEventIds = new Set((myAttendances || []).map((a: { event_id: string }) => a.event_id));
        visibleEvents = allEvents.filter(
          (e) => e.created_by === currentEmployee.id || myEventIds.has(e.id)
        );
      }
      setEvents(visibleEvents);

      // Load attendees with full employee info
      const attendees: Record<string, EventAttendee[]> = {};
      if (visibleEvents.length > 0) {
        const { data: attData } = await supabase
          .from('event_attendees')
          .select('*, employee:employees(*)')
          .in('event_id', visibleEvents.map((e) => e.id));

        if (attData) {
          (attData as EventAttendee[]).forEach((a) => {
            if (!attendees[a.event_id]) attendees[a.event_id] = [];
            attendees[a.event_id].push(a);
          });
        }
      }
      setAttendeesMap(attendees);

      // If initialSelectedEventId was provided, select that event
      if (initialSelectedEventId) {
        const target = allEvents.find((e) => e.id === initialSelectedEventId);
        if (target) {
          setSelectedEvent(target);
          const d = new Date(target.start_time);
          setCurrentDate(d);
          setSelectedDateKey(getLocalDateKey(d));
        }
      }
    } catch (err) {
      console.error('Erro ao carregar agenda:', err);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee, initialSelectedEventId]);

  // Check Google Calendar connection status
  const checkGoogleStatus = useCallback(async () => {
    if (!currentEmployee) return;
    try {
      const { data, error } = await supabase
        .from('google_calendar_tokens')
        .select('access_token, token_expires_at, google_email')
        .eq('employee_id', currentEmployee.id)
        .maybeSingle();

      if (error) {
        console.warn('Verificação de token Google:', error.message);
        return;
      }

      if (data && data.access_token) {
        const isExpired = data.token_expires_at && new Date(data.token_expires_at) < new Date();
        setGoogleConnected(!isExpired);
        setGoogleEmail(data.google_email || null);
        if (isExpired) {
          setSyncMessage({
            text: 'A autorização do Google Agenda expirou. Clique em Reconectar para renovar.',
            type: 'info',
          });
        }
      } else {
        setGoogleConnected(false);
        setGoogleEmail(null);
      }
    } catch {
      // ignore
    }
  }, [currentEmployee]);

  // Initialize Google Identity Services Token Client
  const initGoogleAuth = useCallback(() => {
    if (!window.google?.accounts?.oauth2 || !GOOGLE_CLIENT_ID || !currentEmployee) return;

    try {
      tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/userinfo.email',
        callback: async (tokenResponse: any) => {
          if (tokenResponse.error) {
            setSyncMessage({
              text: `Erro na autorização do Google: ${tokenResponse.error_description || tokenResponse.error}`,
              type: 'error',
            });
            return;
          }

          const accessToken = tokenResponse.access_token;
          const expiresIn = parseInt(tokenResponse.expires_in || '3600', 10);
          const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

          let email = currentEmployee.email;
          try {
            const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            const userInfo = await userRes.json();
            if (userInfo.email) email = userInfo.email;
          } catch {
            // fallback
          }

          const { error: upsertErr } = await supabase.from('google_calendar_tokens').upsert(
            {
              employee_id: currentEmployee.id,
              access_token: accessToken,
              token_expires_at: expiresAt,
              google_email: email,
            },
            { onConflict: 'employee_id' }
          );

          if (upsertErr) {
            setSyncMessage({
              text: `Erro ao salvar credenciais: ${upsertErr.message}`,
              type: 'error',
            });
          } else {
            setGoogleConnected(true);
            setGoogleEmail(email);
            setSyncMessage({
              text: `Google Agenda conectado com sucesso (${email})!`,
              type: 'success',
            });
          }
        },
      });
    } catch (err: any) {
      console.warn('Erro ao inicializar Google OAuth:', err);
    }
  }, [currentEmployee]);

  useEffect(() => {
    load();
    checkGoogleStatus();

    if (!window.google?.accounts?.oauth2) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => initGoogleAuth();
      document.body.appendChild(script);
      return () => {
        if (document.body.contains(script)) {
          document.body.removeChild(script);
        }
      };
    } else {
      initGoogleAuth();
    }
  }, [load, checkGoogleStatus, initGoogleAuth]);

  const handleConnectGoogle = () => {
    if (!currentEmployee) return;
    if (!GOOGLE_CLIENT_ID) {
      setSyncMessage({
        text: 'VITE_GOOGLE_CLIENT_ID não configurado no arquivo .env.',
        type: 'error',
      });
      return;
    }
    if (!tokenClientRef.current) {
      initGoogleAuth();
    }
    if (tokenClientRef.current) {
      tokenClientRef.current.requestAccessToken({ prompt: 'consent' });
    }
  };

  const handleDisconnectGoogle = async () => {
    if (!currentEmployee) return;
    await supabase.from('google_calendar_tokens').delete().eq('employee_id', currentEmployee.id);
    setGoogleConnected(false);
    setGoogleEmail(null);
    setSyncMessage({
      text: 'Google Agenda desconectado.',
      type: 'info',
    });
  };

  // Sync event to Google Calendar for a specific user
  const syncToGoogle = async (eventId: string, eventData: CompanyEvent, attendeeIds: string[], forEmployeeId?: string) => {
    const targetEmpId = forEmployeeId || currentEmployee?.id;
    if (!targetEmpId) return { error: 'Usuário não especificado' };

    const { data: tokenRow } = await supabase
      .from('google_calendar_tokens')
      .select('*')
      .eq('employee_id', targetEmpId)
      .maybeSingle();

    if (!tokenRow || !tokenRow.access_token) {
      if (targetEmpId === currentEmployee?.id) setGoogleConnected(false);
      return { error: 'Google Agenda não conectado nesta conta', needsAuth: true };
    }

    if (tokenRow.token_expires_at && new Date(tokenRow.token_expires_at) < new Date()) {
      if (targetEmpId === currentEmployee?.id) setGoogleConnected(false);
      return { error: 'Conexão com Google expirada. Reconecte para sincronizar.', needsAuth: true };
    }

    const attendeeEmails = attendeeIds
      .map((id) => employees.find((e) => e.id === id)?.email)
      .filter(Boolean) as string[];

    const startTime = new Date(eventData.start_time).toISOString();
    const endTime = eventData.end_time
      ? new Date(eventData.end_time).toISOString()
      : new Date(new Date(eventData.start_time).getTime() + 60 * 60 * 1000).toISOString();

    const gEvent = {
      summary: eventData.title,
      description: eventData.description || '',
      location: eventData.location || '',
      start: {
        dateTime: startTime,
        timeZone: 'America/Sao_Paulo',
      },
      end: {
        dateTime: endTime,
        timeZone: 'America/Sao_Paulo',
      },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 30 },
          { method: 'email', minutes: 30 },
        ],
      },
      attendees: attendeeEmails.map((email) => ({ email })),
    };

    try {
      const gRes = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenRow.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(gEvent),
      });

      const gData = await gRes.json();

      if (!gRes.ok) {
        if (gRes.status === 401 && targetEmpId === currentEmployee?.id) {
          setGoogleConnected(false);
          return { error: 'Sessão do Google expirada.', needsAuth: true };
        }
        return { error: gData.error?.message || 'Erro ao sincronizar com Google Agenda.' };
      }

      // Update event or attendee with google_event_id
      await supabase.from('events').update({ google_event_id: gData.id }).eq('id', eventId);
      if (forEmployeeId) {
        await supabase
          .from('event_attendees')
          .update({ google_event_id: gData.id })
          .eq('event_id', eventId)
          .eq('employee_id', forEmployeeId);
      }

      setEvents((prev) =>
        prev.map((item) => (item.id === eventId ? { ...item, google_event_id: gData.id } : item))
      );

      return { success: true, googleEventId: gData.id };
    } catch (err: any) {
      return { error: err.message || 'Falha ao comunicar com a API do Google.' };
    }
  };

  // RSVP: Accept or Decline event invitation
  const handleRsvp = async (eventId: string, newStatus: 'accepted' | 'declined') => {
    if (!currentEmployee) {
      alert('Você precisa estar logado para responder ao convite.');
      return;
    }

    setRsvpLoadingEventId(eventId);
    setModalMessage({ text: 'Atualizando sua presença...', type: 'info' });

    try {
      // 1. Check if attendee record exists, upsert it
      const { data: existingAttendee } = await supabase
        .from('event_attendees')
        .select('id')
        .eq('event_id', eventId)
        .eq('employee_id', currentEmployee.id)
        .maybeSingle();

      let updateError: any = null;

      if (existingAttendee) {
        // Try update with status and responded_at
        const { error } = await supabase
          .from('event_attendees')
          .update({
            status: newStatus,
            responded_at: new Date().toISOString(),
          })
          .eq('id', existingAttendee.id);
        updateError = error;
      } else {
        // Insert new attendee record
        const { error } = await supabase.from('event_attendees').insert({
          event_id: eventId,
          employee_id: currentEmployee.id,
          status: newStatus,
          responded_at: new Date().toISOString(),
        });
        updateError = error;
      }

      // If database returned error (e.g. column status missing or RLS), log and handle gracefully
      if (updateError) {
        console.warn('Erro ao atualizar banco de dados de presença:', updateError.message);
      }

      // 2. Update local state immediately for instant feedback
      setAttendeesMap((prev) => {
        const list = prev[eventId] || [];
        const existingIndex = list.findIndex((a) => a.employee_id === currentEmployee.id);
        if (existingIndex >= 0) {
          const updated = [...list];
          updated[existingIndex] = {
            ...updated[existingIndex],
            status: newStatus,
            responded_at: new Date().toISOString(),
          };
          return { ...prev, [eventId]: updated };
        } else {
          return {
            ...prev,
            [eventId]: [
              ...list,
              {
                id: `local-${Date.now()}`,
                event_id: eventId,
                employee_id: currentEmployee.id,
                status: newStatus,
                responded_at: new Date().toISOString(),
                created_at: new Date().toISOString(),
                employee: currentEmployee,
              },
            ],
          };
        }
      });

      const ev = events.find((e) => e.id === eventId);

      // 3. If accepted & Google is connected, sync to user's Google Calendar!
      if (newStatus === 'accepted' && ev) {
        if (googleConnected) {
          setModalMessage({
            text: 'Presença confirmada! Sincronizando com seu Google Agenda...',
            type: 'info',
          });
          const syncRes = await syncToGoogle(eventId, ev, [currentEmployee.id], currentEmployee.id);
          if (syncRes.success) {
            setModalMessage({
              text: '✅ Presença confirmada e salva no seu Google Agenda (com alerta de 30 min)!',
              type: 'success',
            });
          } else {
            setModalMessage({
              text: `✅ Presença confirmada! (Aviso Google: ${syncRes.error})`,
              type: 'success',
            });
          }
        } else {
          setModalMessage({
            text: `✅ Presença confirmada com sucesso no evento "${ev.title}"!`,
            type: 'success',
          });
        }

        // Notify event creator
        if (ev.created_by && ev.created_by !== currentEmployee.id) {
          try {
            await supabase.from('notifications').insert({
              employee_id: ev.created_by,
              type: 'event',
              title: `Presença Confirmada: ${ev.title}`,
              subtitle: `${currentEmployee.name} confirmou presença no seu evento.`,
              target_view: 'calendar',
              read: false,
              metadata: { event_id: ev.id, attendee_id: currentEmployee.id, status: 'accepted' },
            });
          } catch {
            // ignore
          }
        }
      } else if (newStatus === 'declined' && ev) {
        setModalMessage({
          text: `Você marcou como não comparecerá ao evento "${ev.title}".`,
          type: 'info',
        });
        if (ev.created_by && ev.created_by !== currentEmployee.id) {
          try {
            await supabase.from('notifications').insert({
              employee_id: ev.created_by,
              type: 'event',
              title: `Convite Recusado: ${ev.title}`,
              subtitle: `${currentEmployee.name} não poderá comparecer ao evento.`,
              target_view: 'calendar',
              read: false,
              metadata: { event_id: ev.id, attendee_id: currentEmployee.id, status: 'declined' },
            });
          } catch {
            // ignore
          }
        }
      }
    } catch (err: any) {
      console.error('Erro no RSVP:', err);
      setModalMessage({ text: `Erro: ${err.message}`, type: 'error' });
    } finally {
      setRsvpLoadingEventId(null);
    }
  };

  // Helper: Generate Instant Órbita Meet Link
  const handleGenerateOrbitaMeetLink = () => {
    const randomCode = Math.random().toString(36).substring(2, 7);
    const meetUrl = `https://meet.jit.si/orbita-agenda-${Date.now().toString(36)}-${randomCode}`;
    setForm((prev) => ({
      ...prev,
      location: meetUrl,
    }));
  };

  // Create Event Form Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.date || !form.time || !currentEmployee) return;
    setSubmitting(true);

    try {
      const startTime = new Date(`${form.date}T${form.time}`);
      const endTime = form.duration
        ? new Date(startTime.getTime() + parseInt(form.duration) * 60 * 1000)
        : null;

      const { data: eventData, error: insertErr } = await supabase
        .from('events')
        .insert({
          title: form.title.trim(),
          description: form.description.trim() || null,
          location: form.location.trim() || null,
          start_time: startTime.toISOString(),
          end_time: endTime ? endTime.toISOString() : null,
          created_by: currentEmployee.id,
        })
        .select()
        .single();

      if (insertErr) {
        setSyncMessage({
          text: `Erro ao criar evento: ${insertErr.message}`,
          type: 'error',
        });
        setSubmitting(false);
        return;
      }

      if (eventData) {
        // Prepare attendees list (creator is auto-accepted, others are pending)
        const otherInvitees = form.selectedAttendees.filter((id) => id !== currentEmployee.id);
        const attendeeRecords = [
          {
            event_id: eventData.id,
            employee_id: currentEmployee.id,
            status: 'accepted',
            responded_at: new Date().toISOString(),
          },
          ...otherInvitees.map((empId) => ({
            event_id: eventData.id,
            employee_id: empId,
            status: 'pending',
          })),
        ];

        // Insert attendees with fallback if status column doesn't exist
        try {
          const { error: attInsertErr } = await supabase.from('event_attendees').insert(attendeeRecords);
          if (attInsertErr) {
            // fallback without status
            await supabase.from('event_attendees').insert(
              attendeeRecords.map(({ event_id, employee_id }) => ({ event_id, employee_id }))
            );
          }
        } catch (attErr) {
          console.warn('Erro ao inserir participantes:', attErr);
        }

        // Direct Mirror: Create corresponding reservation in physical_room_reservations
        try {
          const isMeet =
            form.location &&
            (form.location.startsWith('http') ||
              form.location.includes('meet.jit.si') ||
              form.location.toLowerCase().includes('meet'));

          await supabase.from('physical_room_reservations').insert({
            organizer_id: currentEmployee.id,
            title: form.title.trim(),
            description: form.description.trim() || null,
            virtual_room_url: form.location.startsWith('http') ? form.location.trim() : null,
            start_time: startTime.toISOString(),
            end_time: endTime ? endTime.toISOString() : new Date(startTime.getTime() + 3600000).toISOString(),
            status: 'confirmed',
            attendees_count: form.selectedAttendees.length + 1,
            attendee_ids: form.selectedAttendees,
            meeting_type: isMeet ? 'virtual' : 'presencial',
            meeting_minutes: form.description.trim() || null,
            notes: `[EVENT_ID:${eventData.id}]`,
            check_in_status: 'pending',
          });
        } catch (mirrorErr) {
          console.warn('Aviso de espelhamento de reserva:', mirrorErr);
        }

        // Send notifications to all invited employees
        if (otherInvitees.length > 0) {
          const notifRecords = otherInvitees.map((empId) => ({
            employee_id: empId,
            type: 'event',
            title: `Convite: ${eventData.title}`,
            subtitle: `${currentEmployee.name} convidou você para uma reunião em ${startTime.toLocaleDateString('pt-BR')} às ${startTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`,
            target_view: 'calendar',
            read: false,
            metadata: {
              event_id: eventData.id,
              start_time: eventData.start_time,
              inviter_name: currentEmployee.name,
              location: eventData.location,
            },
          }));

          try {
            await supabase.from('notifications').insert(notifRecords);
          } catch (notifErr) {
            console.warn('Erro ao disparar notificações de convite:', notifErr);
          }
        }

        // Sync to Creator's Google Calendar if connected
        if (googleConnected) {
          const allAttendeeIds = [currentEmployee.id, ...otherInvitees];
          const result = await syncToGoogle(eventData.id, eventData as CompanyEvent, allAttendeeIds);
          if (result.success) {
            setSyncMessage({
              text: `Evento criado com sucesso e sincronizado no Google Agenda (${otherInvitees.length} convidado(s) notificados)!`,
              type: 'success',
            });
          } else {
            setSyncMessage({
              text: `Evento criado com sucesso! Notificações enviadas aos convidados.`,
              type: 'success',
            });
          }
        } else {
          setSyncMessage({
            text: `Evento criado com sucesso! ${otherInvitees.length} convite(s) e notificação(ões) enviados.`,
            type: 'success',
          });
        }
      }

      setForm({
        title: '',
        description: '',
        location: '',
        date: getLocalDateKey(new Date()),
        time: '09:00',
        duration: '60',
        selectedAttendees: [],
      });
      setShowForm(false);
      load();
    } catch (err: any) {
      setSyncMessage({ text: `Erro: ${err.message}`, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja realmente excluir este evento da agenda?')) return;
    await supabase.from('events').delete().eq('id', id);
    if (selectedEvent?.id === id) setSelectedEvent(null);
    load();
  };

  const toggleAttendee = (empId: string) => {
    setForm((prev) => ({
      ...prev,
      selectedAttendees: prev.selectedAttendees.includes(empId)
        ? prev.selectedAttendees.filter((id) => id !== empId)
        : [...prev.selectedAttendees, empId],
    }));
  };

  const handleSelectAllAttendees = () => {
    const selectable = employees.filter((e) => e.id !== currentEmployee?.id).map((e) => e.id);
    setForm((prev) => ({
      ...prev,
      selectedAttendees: prev.selectedAttendees.length === selectable.length ? [] : selectable,
    }));
  };

  // Calendar Grid generation
  const calendarGrid = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    const firstDayWeekday = firstDayOfMonth.getDay(); // 0 = Sun, 1 = Mon ...
    const totalDaysInMonth = lastDayOfMonth.getDate();

    const days = [];

    // Previous month padding days
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = firstDayWeekday - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      days.push({
        date: d,
        dateKey: getLocalDateKey(d),
        dayNumber: d.getDate(),
        isCurrentMonth: false,
        isToday: getLocalDateKey(d) === getLocalDateKey(new Date()),
      });
    }

    // Current month days
    for (let i = 1; i <= totalDaysInMonth; i++) {
      const d = new Date(year, month, i);
      days.push({
        date: d,
        dateKey: getLocalDateKey(d),
        dayNumber: i,
        isCurrentMonth: true,
        isToday: getLocalDateKey(d) === getLocalDateKey(new Date()),
      });
    }

    // Next month padding days to complete 35 or 42 grid cells
    const remainingDays = 42 - days.length;
    for (let i = 1; i <= (remainingDays >= 7 ? remainingDays : remainingDays + 7); i++) {
      if (days.length >= 42) break;
      const d = new Date(year, month + 1, i);
      days.push({
        date: d,
        dateKey: getLocalDateKey(d),
        dayNumber: d.getDate(),
        isCurrentMonth: false,
        isToday: getLocalDateKey(d) === getLocalDateKey(new Date()),
      });
    }

    return days;
  }, [currentDate]);

  // Filter events
  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (!search.trim()) return true;
      const term = search.toLowerCase();
      return (
        e.title.toLowerCase().includes(term) ||
        (e.description && e.description.toLowerCase().includes(term)) ||
        (e.location && e.location.toLowerCase().includes(term))
      );
    });
  }, [events, search]);

  // Events indexed by date key (YYYY-MM-DD) - Suporta eventos de múltiplos dias (atestados, afastamentos, férias)
  const eventsByDate = useMemo(() => {
    const map: Record<string, CompanyEvent[]> = {};
    filteredEvents.forEach((e) => {
      const startD = new Date(e.start_time);
      const endD = e.end_time ? new Date(e.end_time) : startD;

      const curr = new Date(startD.getFullYear(), startD.getMonth(), startD.getDate());
      const end = new Date(endD.getFullYear(), endD.getMonth(), endD.getDate());

      while (curr <= end) {
        const key = getLocalDateKey(curr);
        if (!map[key]) map[key] = [];
        if (!map[key].some((ev) => ev.id === e.id)) {
          map[key].push(e);
        }
        curr.setDate(curr.getDate() + 1);
      }
    });
    return map;
  }, [filteredEvents]);

  // Events for selected date
  const selectedDateEvents = useMemo(() => {
    if (!selectedDateKey) return [];
    return eventsByDate[selectedDateKey] || [];
  }, [selectedDateKey, eventsByDate]);

  // Month navigation
  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };
  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };
  const handleGoToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDateKey(getLocalDateKey(now));
  };

  const openNewEventForDate = (dateKey: string) => {
    setForm({
      title: '',
      description: '',
      location: '',
      date: dateKey,
      time: '09:00',
      duration: '60',
      selectedAttendees: [],
    });
    setShowForm(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">Agenda Corporativa</h1>
              <p className="text-slate-400 text-xs mt-0.5">
                Google Calendar Dark UI • Convites com lista de funcionários, notificações e confirmação de presença.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* View Toggle */}
          <div className="bg-[#0b1428] p-1 rounded-xl border border-[#172545] flex items-center gap-1">
            <button
              onClick={() => setViewMode('month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'month'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-[#121f3f]'
              }`}
            >
              Mês (Grade)
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'list'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-[#121f3f]'
              }`}
            >
              <span>Lista</span>
              {events.filter((e) =>
                (attendeesMap[e.id] || []).some(
                  (a) => a.employee_id === currentEmployee?.id && a.status === 'pending'
                )
              ).length > 0 && (
                <span className="flex items-center gap-1">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                  </span>
                </span>
              )}
            </button>
          </div>

          <button
            onClick={() => {
              setForm({
                title: '',
                description: '',
                location: '',
                date: getLocalDateKey(new Date()),
                time: '09:00',
                duration: '60',
                selectedAttendees: [],
              });
              setShowForm(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-semibold text-xs shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Criar Evento
          </button>
        </div>
      </div>

      {/* Google Sync Bar & Search */}
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 shadow-xl flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por título, local ou pauta..."
            className="w-full pl-9 pr-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
          />
        </div>

        {/* Google Status */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#070d1e] border border-[#1e2d54] flex items-center justify-center">
              <GoogleIcon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">Google Agenda</p>
              {googleConnected ? (
                <p className="text-[11px] text-emerald-400 flex items-center gap-1 font-medium">
                  <Check className="w-3 h-3" />
                  Sincronizado {googleEmail ? `(${googleEmail})` : ''}
                </p>
              ) : (
                <p className="text-[11px] text-slate-400">Não conectado</p>
              )}
            </div>
          </div>

          <div>
            {googleConnected ? (
              <button
                onClick={handleDisconnectGoogle}
                className="text-[11px] px-3 py-1.5 rounded-lg border border-red-900/50 text-red-400 hover:bg-red-950/40 transition-colors cursor-pointer"
              >
                Desconectar
              </button>
            ) : (
              <button
                onClick={handleConnectGoogle}
                className="flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium transition-all shadow cursor-pointer"
              >
                <GoogleIcon className="w-3.5 h-3.5" />
                Conectar Conta Google
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sync Message Alert */}
      {syncMessage && (
        <div
          className={`flex items-center justify-between gap-2 text-xs font-medium rounded-xl px-4 py-3 border transition-all ${
            syncMessage.type === 'success'
              ? 'bg-emerald-950/40 text-emerald-300 border-emerald-800/50'
              : syncMessage.type === 'error'
              ? 'bg-red-950/40 text-red-300 border-red-800/50'
              : 'bg-blue-950/40 text-blue-300 border-blue-800/50'
          }`}
        >
          <div className="flex items-center gap-2">
            {syncMessage.type === 'success' ? (
              <Check className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-blue-400" />
            )}
            <span>{syncMessage.text}</span>
          </div>
          <button
            onClick={() => setSyncMessage(null)}
            className="p-1 rounded-md hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Month Navigation Toolbar */}
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-3 shadow-xl flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={handleGoToday}
            className="px-3 py-1.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-200 rounded-xl text-xs font-semibold transition-all cursor-pointer"
          >
            Hoje
          </button>
          <div className="flex items-center gap-1">
            <button
              onClick={handlePrevMonth}
              className="p-1.5 hover:bg-[#121f3f] rounded-xl text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Mês Anterior"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={handleNextMonth}
              className="p-1.5 hover:bg-[#121f3f] rounded-xl text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Próximo Mês"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
          <h2 className="text-lg font-bold text-white tracking-wide ml-2 capitalize">
            {currentDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
          </h2>
        </div>

        <div className="text-xs text-slate-400 font-medium hidden sm:block">
          {events.length} evento(s) agendado(s)
        </div>
      </div>

      {/* Main Calendar View: Month Grid (Google Calendar Dark Mode) */}
      {viewMode === 'month' ? (
        <div className="bg-[#070d1e] rounded-2xl border border-[#172545] overflow-hidden shadow-2xl">
          {/* Weekday Column Headers */}
          <div className="grid grid-cols-7 border-b border-[#172545] bg-[#0b1428]">
            {WEEK_DAYS.map((day, idx) => (
              <div
                key={day}
                className={`py-3 text-center text-xs font-bold uppercase tracking-wider ${
                  idx === 0 || idx === 6 ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {day}
              </div>
            ))}
          </div>

          {/* Day Cells Grid */}
          <div className="grid grid-cols-7 divide-x divide-y divide-[#172545] bg-[#070d1e]">
            {calendarGrid.map((day) => {
              const dayEvents = eventsByDate[day.dateKey] || [];
              const isSelected = selectedDateKey === day.dateKey;

              return (
                <div
                  key={day.dateKey}
                  onClick={() => {
                    setSelectedDateKey(day.dateKey);
                    setModalMessage(null);
                    if (dayEvents.length === 1) {
                      setSelectedEvent(dayEvents[0]);
                    }
                  }}
                  className={`min-h-[110px] sm:min-h-[125px] p-1.5 sm:p-2 flex flex-col justify-between transition-all cursor-pointer group relative ${
                    !day.isCurrentMonth
                      ? 'bg-[#050914]/50 opacity-40 hover:opacity-75'
                      : 'hover:bg-[#0b1428]/80'
                  } ${isSelected ? 'ring-2 ring-blue-500 ring-inset bg-blue-950/20' : ''}`}
                >
                  {/* Top Bar: Day Number */}
                  <div className="flex items-center justify-between mb-1">
                    {day.isToday ? (
                      <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-md shadow-blue-600/40">
                        {day.dayNumber}
                      </span>
                    ) : (
                      <span
                        className={`text-xs font-semibold px-1 ${
                          day.isCurrentMonth ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        {day.dayNumber}
                      </span>
                    )}

                    {/* Quick "+" add button on hover */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openNewEventForDate(day.dateKey);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-blue-600 text-slate-400 hover:text-white rounded-md transition-all text-[10px]"
                      title="Adicionar evento nesta data"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Event Pills List */}
                  <div className="flex-1 space-y-1 overflow-hidden">
                    {dayEvents.slice(0, 3).map((ev) => {
                      const startTimeStr = formatTimeString(ev.start_time);
                      const isCreator = currentEmployee?.id === ev.created_by;
                      const myAttendance = (attendeesMap[ev.id] || []).find(
                        (a) => a.employee_id === currentEmployee?.id
                      );
                      const isAccepted =
                        isCreator || !myAttendance || myAttendance.status === 'accepted';
                      const isMedical = ev.title.includes('🩺') || ev.title.toLowerCase().includes('atestado') || ev.title.toLowerCase().includes('afastamento');
                      const isVacation = ev.title.includes('🌴') || ev.title.toLowerCase().includes('férias');

                      const pillStyle = isMedical
                        ? 'bg-rose-950/70 border-rose-700/60 text-rose-200 hover:bg-rose-900/80 font-semibold shadow-xs'
                        : isVacation
                        ? 'bg-amber-950/70 border-amber-700/60 text-amber-200 hover:bg-amber-900/80 font-semibold shadow-xs'
                        : isAccepted
                        ? 'bg-blue-950/60 border-blue-800/60 text-blue-200 hover:bg-blue-900/80'
                        : 'bg-amber-950/50 border-amber-800/50 text-amber-200 hover:bg-amber-900/70';

                      const dotColor = isMedical
                        ? 'bg-rose-400 animate-pulse'
                        : isVacation
                        ? 'bg-amber-400'
                        : isAccepted
                        ? 'bg-blue-400'
                        : 'bg-amber-400';

                      return (
                        <div
                          key={ev.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDateKey(day.dateKey);
                            setSelectedEvent(ev);
                            setModalMessage(null);
                          }}
                          className={`text-[11px] font-medium px-1.5 py-0.5 rounded-md truncate transition-all flex items-center gap-1 border ${pillStyle}`}
                          title={`${startTimeStr} ${ev.title}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`}
                          />
                          <span className="text-[10px] opacity-80 shrink-0">{startTimeStr}</span>
                          <span className="truncate">{ev.title}</span>
                        </div>
                      );
                    })}

                    {dayEvents.length > 3 && (
                      <p className="text-[10px] text-blue-400 font-semibold pl-1 hover:underline">
                        +{dayEvents.length - 3} mais
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* List View */
        <div className="space-y-4">
          {filteredEvents.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <CalendarDays className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm">Nenhum evento encontrado para os filtros atuais.</p>
            </div>
          ) : (
            filteredEvents.map((e) => {
              const d = new Date(e.start_time);
              const attendees = attendeesMap[e.id] || [];
              const isSynced = Boolean(e.google_event_id);
              const myAttendance = attendees.find((a) => a.employee_id === currentEmployee?.id);

              return (
                <div
                  key={e.id}
                  onClick={() => {
                    setSelectedDateKey(getLocalDateKey(d));
                    setSelectedEvent(e);
                    setModalMessage(null);
                  }}
                  className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 shadow-xl hover:border-blue-500/40 transition-all cursor-pointer group"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-xl bg-gradient-to-b from-blue-600 to-indigo-700 flex flex-col items-center justify-center shrink-0 text-white shadow-lg border border-blue-400/30">
                      <span className="text-[10px] font-bold uppercase opacity-90">
                        {d.toLocaleDateString('pt-BR', { month: 'short' })}
                      </span>
                      <span className="text-xl font-extrabold leading-none">{d.getDate()}</span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-white text-base group-hover:text-blue-300 transition-colors">
                          {e.title}
                        </h3>
                        {isSynced && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400 bg-emerald-950/50 border border-emerald-800/40 px-2 py-0.5 rounded-full">
                            <Check className="w-3 h-3" />
                            No Google Agenda
                          </span>
                        )}
                        {myAttendance && (
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                              myAttendance.status === 'accepted'
                                ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800/50'
                                : myAttendance.status === 'declined'
                                ? 'bg-red-950/60 text-red-400 border-red-800/50'
                                : 'bg-amber-950/60 text-amber-400 border-amber-800/50'
                            }`}
                          >
                            {myAttendance.status === 'accepted'
                              ? 'Presença Confirmada'
                              : myAttendance.status === 'declined'
                              ? 'Recusado'
                              : 'Convite Pendente'}
                          </span>
                        )}
                      </div>

                      {e.description && (
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">{e.description}</p>
                      )}

                      <div className="flex items-center gap-4 mt-2 text-xs text-slate-400 flex-wrap">
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-blue-400" />
                          {formatTimeString(e.start_time)}
                          {e.end_time && ` — ${formatTimeString(e.end_time)}`}
                          <span className="text-slate-500 font-medium">
                            ({formatDuration(e.start_time, e.end_time)})
                          </span>
                        </span>
                        {e.location && (
                          <span className="flex items-center gap-1.5 flex-wrap">
                            {e.location.includes('http') || e.location.toLowerCase().includes('meet') ? (
                              <Video className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                            )}
                            <span>
                              {e.location.includes('meet.jit.si') ? 'Vídeo — Órbita Meet' : e.location}
                            </span>
                            {e.location.startsWith('http') && (
                              <button
                                type="button"
                                onClick={(evt) => {
                                  evt.stopPropagation();
                                  if (onOpenVideoRoom && e.location) {
                                    onOpenVideoRoom(e.location, e.title);
                                  } else {
                                    window.open(e.location, '_blank');
                                  }
                                }}
                                className="ml-1 px-2 py-0.5 bg-blue-600/30 hover:bg-blue-600 text-blue-300 hover:text-white rounded-md text-[10px] font-bold border border-blue-500/40 inline-flex items-center gap-1 transition-all cursor-pointer"
                              >
                                <Video className="w-3 h-3" />
                                Entrar no Meet
                              </button>
                            )}
                          </span>
                        )}
                      </div>

                      {attendees.length > 0 && (
                        <div className="flex items-center gap-2 mt-3 pt-2 border-t border-[#172545]">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <div className="flex -space-x-2">
                            {attendees.slice(0, 6).map(
                              (a) =>
                                a.employee && (
                                  a.employee.avatar_url ? (
                                    <img
                                      key={a.id}
                                      src={a.employee.avatar_url}
                                      alt={a.employee.name}
                                      className="w-6 h-6 rounded-full object-cover border-2 border-[#0b1428]"
                                      title={`${a.employee.name} (${a.status})`}
                                    />
                                  ) : (
                                    <div
                                      key={a.id}
                                      className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-[10px] font-bold border-2 border-[#0b1428]"
                                      title={`${a.employee.name} (${a.status})`}
                                    >
                                      {a.employee.name.charAt(0).toUpperCase()}
                                    </div>
                                  )
                                )
                            )}
                          </div>
                          <span className="text-xs text-slate-400 font-medium">
                            {attendees.length} participante(s)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Date & Event Details Modal (Opens when user clicks on any date cell or event) */}
      {selectedDateKey && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => {
            setSelectedDateKey(null);
            setSelectedEvent(null);
            setModalMessage(null);
          }}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-bold text-sm shadow-md">
                  <CalendarIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white capitalize">
                    {formatDateString(selectedDateKey)}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {selectedDateEvents.length} compromisso(s) agendado(s)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => openNewEventForDate(selectedDateKey)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold text-xs transition-all shadow cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Novo Evento</span>
                </button>
                <button
                  onClick={() => {
                    setSelectedDateKey(null);
                    setSelectedEvent(null);
                    setModalMessage(null);
                  }}
                  className="p-2 rounded-xl hover:bg-[#142347] text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* In-Modal Feedback Alert */}
            {modalMessage && (
              <div
                className={`flex items-center justify-between gap-2 text-xs font-medium rounded-xl px-4 py-3 border transition-all ${
                  modalMessage.type === 'success'
                    ? 'bg-emerald-950/80 text-emerald-200 border-emerald-700'
                    : modalMessage.type === 'error'
                    ? 'bg-red-950/80 text-red-200 border-red-700'
                    : 'bg-blue-950/80 text-blue-200 border-blue-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  {modalMessage.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : modalMessage.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  ) : (
                    <RefreshCw className="w-4 h-4 text-blue-400 shrink-0 animate-spin" />
                  )}
                  <span>{modalMessage.text}</span>
                </div>
                <button
                  onClick={() => setModalMessage(null)}
                  className="p-1 rounded-md hover:bg-white/10 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Events on this Date */}
            {selectedDateEvents.length === 0 ? (
              <div className="p-8 text-center bg-[#070d1e] rounded-2xl border border-[#172545]">
                <CalendarDays className="w-10 h-10 text-slate-600 mx-auto mb-2 opacity-40" />
                <p className="text-slate-300 text-sm font-semibold">Nenhum evento para esta data.</p>
                <p className="text-slate-500 text-xs mt-1">Clique em "Novo Evento" para agendar uma reunião.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {selectedDateEvents.map((ev) => {
                  const attendees = attendeesMap[ev.id] || [];
                  const creator = employees.find((e) => e.id === ev.created_by);
                  const isCreator = currentEmployee?.id === ev.created_by;
                  const myAttendance = attendees.find((a) => a.employee_id === currentEmployee?.id);
                  const isSynced = Boolean(ev.google_event_id);
                  const isSyncingThis = syncingEventId === ev.id;
                  const isRsvpLoading = rsvpLoadingEventId === ev.id;

                  const confirmedCount = attendees.filter((a) => a.status === 'accepted').length;
                  const pendingCount = attendees.filter((a) => a.status === 'pending').length;
                  const declinedCount = attendees.filter((a) => a.status === 'declined').length;

                  return (
                    <div
                      key={ev.id}
                      className="bg-[#070d1e] rounded-2xl border border-[#1e2d54] p-5 space-y-4 shadow-lg"
                    >
                      {/* Title and Top Badges */}
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-bold text-white">{ev.title}</h3>
                          <div className="flex items-center gap-3 text-xs text-slate-400 mt-1 flex-wrap">
                            <span className="flex items-center gap-1 text-blue-400 font-semibold">
                              <Clock className="w-3.5 h-3.5" />
                              {formatTimeString(ev.start_time)}
                              {ev.end_time && ` — ${formatTimeString(ev.end_time)}`}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-blue-950/80 text-blue-300 border border-blue-800/40 text-[11px] font-medium">
                              Duração: {formatDuration(ev.start_time, ev.end_time)}
                            </span>
                          </div>
                        </div>

                        {/* Delete / Actions */}
                        <div className="flex items-center gap-1">
                          {isCreator && (
                            <button
                              onClick={() => handleDelete(ev.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-colors cursor-pointer"
                              title="Excluir evento"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Location / Meeting link */}
                      {ev.location && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-slate-300 bg-[#0b1428] p-3 rounded-xl border border-[#172545]">
                          <div className="flex items-center gap-2 min-w-0">
                            {ev.location.toLowerCase().includes('meet') ||
                            ev.location.toLowerCase().includes('zoom') ||
                            ev.location.toLowerCase().includes('http') ? (
                              <Video className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : (
                              <MapPin className="w-4 h-4 text-cyan-400 shrink-0" />
                            )}
                            <span className="font-medium truncate">{ev.location}</span>
                          </div>
                          {ev.location.startsWith('http') && (
                            <button
                              type="button"
                              onClick={() => {
                                if (onOpenVideoRoom && ev.location) {
                                  onOpenVideoRoom(ev.location, ev.title);
                                } else {
                                  window.open(
                                    ev.location.includes('meet.jit.si')
                                      ? `${ev.location}#userInfo.displayName="${encodeURIComponent(
                                          currentEmployee?.name || 'Colaborador Órbita'
                                        )}"`
                                      : ev.location,
                                    '_blank'
                                  );
                                }
                              }}
                              className="px-3.5 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/30 flex items-center justify-center gap-1.5 transition-all shrink-0 cursor-pointer"
                            >
                              <Video className="w-3.5 h-3.5" />
                              Entrar no Órbita Meet
                            </button>
                          )}
                        </div>
                      )}

                      {/* Observações / Descrição */}
                      {ev.description && (
                        <div className="bg-[#0b1428] p-3.5 rounded-xl border border-[#172545]">
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-slate-400" />
                            Observações / Pauta
                          </p>
                          <p className="text-xs text-slate-200 whitespace-pre-line leading-relaxed">
                            {ev.description}
                          </p>
                        </div>
                      )}

                      {/* Organizer */}
                      {creator && (
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <span className="font-semibold text-slate-400">Organizador:</span>
                          <div className="flex items-center gap-1.5 bg-[#0b1428] px-2.5 py-1 rounded-lg border border-[#172545]">
                            {creator.avatar_url ? (
                              <img
                                src={creator.avatar_url}
                                alt={creator.name}
                                className="w-5 h-5 rounded-full object-cover border border-blue-400/50"
                              />
                            ) : (
                              <div className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[10px] flex items-center justify-center">
                                {creator.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span className="text-slate-200 font-medium">{creator.name}</span>
                            <span className="text-[10px] text-slate-500">({creator.department})</span>
                          </div>
                        </div>
                      )}

                      {/* Attendees and RSVP list */}
                      <div className="space-y-2 pt-2 border-t border-[#172545]">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-blue-400" />
                            Convidados e Presença ({attendees.length})
                          </span>
                          <div className="flex items-center gap-2 text-[10px]">
                            <span className="text-emerald-400 font-semibold">
                              {confirmedCount} confirmado(s)
                            </span>
                            {pendingCount > 0 && (
                              <span className="text-amber-400 font-semibold">
                                • {pendingCount} pendente(s)
                              </span>
                            )}
                            {declinedCount > 0 && (
                              <span className="text-red-400 font-semibold">
                                • {declinedCount} recusado(s)
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                          {attendees.map((a) => {
                            const emp = a.employee || employees.find((e) => e.id === a.employee_id);
                            if (!emp) return null;
                            const isSelf = emp.id === currentEmployee?.id;

                            return (
                              <div
                                key={a.id}
                                className={`flex items-center justify-between gap-2 p-2 rounded-xl border ${
                                  a.status === 'accepted'
                                    ? 'bg-emerald-950/20 border-emerald-800/30'
                                    : a.status === 'declined'
                                    ? 'bg-red-950/20 border-red-800/30'
                                    : 'bg-[#0b1428] border-[#172545]'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {emp.avatar_url ? (
                                    <img
                                      src={emp.avatar_url}
                                      alt={emp.name}
                                      className="w-7 h-7 rounded-full object-cover border border-blue-400/50 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold shrink-0">
                                      {emp.name.charAt(0).toUpperCase()}
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-200 truncate">
                                      {emp.name} {isSelf && <span className="text-blue-400">(Você)</span>}
                                    </p>
                                    <p className="text-[10px] text-slate-400 truncate">{emp.department}</p>
                                  </div>
                                </div>

                                <div className="shrink-0">
                                  {a.status === 'accepted' ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-800/40">
                                      <CheckCircle2 className="w-3 h-3" /> Confirmado
                                    </span>
                                  ) : a.status === 'declined' ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-400 bg-red-950/60 px-2 py-0.5 rounded-md border border-red-800/40">
                                      <XCircle className="w-3 h-3" /> Recusado
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-800/40">
                                      <HelpCircle className="w-3 h-3" /> Pendente
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* RSVP Action for current user if invited or viewing */}
                      {!isCreator && (
                        <div className="p-3.5 bg-[#0b1428] rounded-xl border border-blue-900/40 flex flex-col sm:flex-row items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-bold text-white">Sua Presença neste Evento</p>
                            <p className="text-[11px] text-slate-400">
                              {myAttendance?.status === 'accepted'
                                ? '✅ Você confirmou presença neste evento.'
                                : myAttendance?.status === 'declined'
                                ? '❌ Você marcou como não comparecerá.'
                                : 'Você foi convidado! Deseja participar deste evento?'}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleRsvp(ev.id, 'accepted')}
                              disabled={isRsvpLoading || myAttendance?.status === 'accepted'}
                              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                myAttendance?.status === 'accepted'
                                  ? 'bg-emerald-600/60 text-emerald-200 border border-emerald-500/40 cursor-default'
                                  : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-900/40'
                              } disabled:opacity-75`}
                            >
                              {isRsvpLoading ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              {myAttendance?.status === 'accepted' ? 'Presença Confirmada' : 'Aceitar Convite'}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRsvp(ev.id, 'declined')}
                              disabled={isRsvpLoading || myAttendance?.status === 'declined'}
                              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                myAttendance?.status === 'declined'
                                  ? 'bg-red-600/60 text-red-200 border border-red-500/40 cursor-default'
                                  : 'bg-[#142347] hover:bg-red-950/60 text-slate-300 hover:text-red-300 border border-[#1e2d54]'
                              } disabled:opacity-75`}
                            >
                              <X className="w-3.5 h-3.5" />
                              Recusar
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Google Sync button for this event */}
                      <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
                        {isSynced ? (
                          <span className="text-emerald-400 flex items-center gap-1 text-[11px] font-medium">
                            <Check className="w-3.5 h-3.5" /> Sincronizado no Google Agenda
                          </span>
                        ) : (
                          <button
                            onClick={async () => {
                              if (!googleConnected) {
                                handleConnectGoogle();
                                return;
                              }
                              setSyncingEventId(ev.id);
                              const atts = attendees.map((a) => a.employee_id);
                              const res = await syncToGoogle(ev.id, ev, atts);
                              if (res.success) {
                                setModalMessage({
                                  text: `✅ Evento "${ev.title}" salvo no seu Google Agenda!`,
                                  type: 'success',
                                });
                              } else {
                                setModalMessage({ text: res.error || 'Erro ao sincronizar', type: 'error' });
                              }
                              setSyncingEventId(null);
                            }}
                            disabled={isSyncingThis}
                            className="flex items-center gap-1.5 text-blue-400 hover:text-blue-300 font-semibold cursor-pointer text-xs"
                          >
                            {isSyncingThis ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <GoogleIcon className="w-3.5 h-3.5" />
                            )}
                            Salvar no Google Agenda
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Event Modal */}
      {showForm && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => !submitting && setShowForm(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#172545] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md">
                  <Plus className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-bold text-white">Criar Novo Evento</h2>
              </div>
              <button
                onClick={() => !submitting && setShowForm(false)}
                className="p-2 rounded-xl hover:bg-[#142347] text-slate-400 hover:text-white cursor-pointer"
                disabled={submitting}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Title */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Título do Evento *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Ex: [NewShop] Alinhamento de Projeto"
                />
              </div>

              {/* Date & Time & Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Data *</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    required
                    className="w-full px-3 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Horário *</label>
                  <input
                    type="time"
                    value={form.time}
                    onChange={(e) => setForm({ ...form, time: e.target.value })}
                    required
                    className="w-full px-3 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Duração</label>
                  <select
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  >
                    <option value="15">15 minutos</option>
                    <option value="30">30 minutos</option>
                    <option value="45">45 minutos</option>
                    <option value="60">1 hora</option>
                    <option value="90">1h 30min</option>
                    <option value="120">2 horas</option>
                    <option value="180">3 horas</option>
                  </select>
                </div>
              </div>

              {/* Location or Link with Órbita Meet 1-Click Generator */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-300">
                    Localização ou Link da Reunião
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerateOrbitaMeetLink}
                    className="text-xs px-2.5 py-1 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold shadow-md shadow-blue-600/30 flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    Gerar Órbita Meet
                  </button>
                </div>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all font-mono"
                  placeholder="Ex: https://meet.jit.si/orbita-... ou Sala Principal"
                />
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleGenerateOrbitaMeetLink}
                    className={`text-[11px] px-2.5 py-1 rounded-lg border font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                      form.location.includes('meet.jit.si')
                        ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                        : 'bg-[#070d1e] border-[#1e2d54] text-blue-400 hover:bg-blue-950/40'
                    }`}
                  >
                    <Video className="w-3 h-3" />
                    + Órbita Meet (Vídeo)
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, location: 'Sala de Reunião Principal' })}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-[#070d1e] border border-[#1e2d54] text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    + Sala Principal
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, location: 'Presencial - Escritório' })}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-[#070d1e] border border-[#1e2d54] text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    + Presencial
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, location: 'Google Meet' })}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-[#070d1e] border border-[#1e2d54] text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    + Google Meet
                  </button>
                </div>
              </div>

              {/* Observações / Descrição */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Observações / Pauta
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all resize-none"
                  placeholder="Descreva a pauta da reunião, itens a serem discutidos ou observações para os convidados..."
                />
              </div>

              {/* Attendees Picker with Full Intranet Employee Directory */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-300">
                    Convidados ({form.selectedAttendees.length} selecionado(s))
                  </label>
                  <button
                    type="button"
                    onClick={handleSelectAllAttendees}
                    className="text-xs text-blue-400 hover:text-blue-300 font-medium"
                  >
                    {form.selectedAttendees.length ===
                    employees.filter((e) => e.id !== currentEmployee?.id).length
                      ? 'Desmarcar Todos'
                      : 'Selecionar Todos'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mb-2">
                  Cada convidado receberá uma notificação na intranet e poderá confirmar presença.
                </p>

                {/* Search attendee input */}
                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={attendeeSearch}
                    onChange={(e) => setAttendeeSearch(e.target.value)}
                    placeholder="Filtrar por nome, cargo ou departamento..."
                    className="w-full pl-8 pr-3 py-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="max-h-44 overflow-y-auto border border-[#172545] bg-[#070d1e] rounded-xl divide-y divide-[#172545]">
                  {employees
                    .filter((e) => e.id !== currentEmployee?.id)
                    .filter((e) => {
                      if (!attendeeSearch.trim()) return true;
                      const q = attendeeSearch.toLowerCase();
                      return (
                        e.name.toLowerCase().includes(q) ||
                        e.department.toLowerCase().includes(q) ||
                        (e.position && e.position.toLowerCase().includes(q)) ||
                        e.email.toLowerCase().includes(q)
                      );
                    })
                    .map((emp) => {
                      const isChecked = form.selectedAttendees.includes(emp.id);
                      return (
                        <label
                          key={emp.id}
                          className={`flex items-center gap-3 p-2.5 cursor-pointer transition-colors ${
                            isChecked ? 'bg-blue-950/40' : 'hover:bg-[#121f3f]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleAttendee(emp.id)}
                            className="w-4 h-4 rounded border-[#1e2d54] text-blue-600 focus:ring-blue-500 bg-[#070d1e]"
                          />
                          {emp.avatar_url ? (
                            <img
                              src={emp.avatar_url}
                              alt={emp.name}
                              className="w-7 h-7 rounded-full object-cover border border-blue-400/50 shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold shrink-0">
                              {emp.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-slate-200 truncate">{emp.name}</p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {emp.department} {emp.position ? `• ${emp.position}` : ''}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                </div>
              </div>

              {googleConnected && (
                <div className="flex items-center gap-2 text-xs text-blue-300 bg-blue-950/40 rounded-xl p-3 border border-blue-800/50 font-medium">
                  <GoogleIcon className="w-4 h-4 shrink-0" />
                  Sincronização automática com o Google Agenda com lembrete de 30 minutos ativa.
                </div>
              )}

              {/* Submit Buttons */}
              <div className="flex gap-3 justify-end pt-2 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => !submitting && setShowForm(false)}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-[#1e2d54] text-slate-300 font-semibold text-xs hover:bg-[#121f3f] transition-all disabled:opacity-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Salvando & Enviando Convites...' : 'Salvar e Convidar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
