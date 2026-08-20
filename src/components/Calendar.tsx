import { useEffect, useState, useCallback, useRef } from 'react';
import { Plus, CalendarDays, Trash2, X, MapPin, Clock, Users, Check, AlertCircle, RefreshCw, ExternalLink } from 'lucide-react';
import { supabase, type CompanyEvent, type Employee, type EventAttendee } from '@/lib/supabase';

interface Props {
  currentEmployee: Employee | null;
  employees: Employee[];
}

declare global {
  interface Window {
    google?: any;
  }
}

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  import.meta.env.GOOGLE_CLIENT_ID ||
  '236030287919-nborp2up4ttt2vegh7ddqkfk3fgfgkav.apps.googleusercontent.com';

function GoogleIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
    </svg>
  );
}

export function Calendar({ currentEmployee, employees }: Props) {
  const [events, setEvents] = useState<CompanyEvent[]>([]);
  const [attendeesMap, setAttendeesMap] = useState<Record<string, EventAttendee[]>>({});
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    location: '',
    date: '',
    time: '',
    duration: '60',
    selectedAttendees: [] as string[],
  });
  const [submitting, setSubmitting] = useState(false);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [syncingEventId, setSyncingEventId] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<{ text: string; type: 'info' | 'success' | 'error' } | null>(null);
  const [search, setSearch] = useState('');
  const tokenClientRef = useRef<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from('events').select('*').order('start_time', { ascending: true });
    const allEvents = (data || []) as CompanyEvent[];

    // Filter events: show events created by current user OR events where user is an attendee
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

    // Load attendees for all visible events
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
    setLoading(false);
  }, [currentEmployee]);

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
            text: 'A autorização do Google Agenda expirou. Clique em Reconectar.',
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
            // fallback to employee email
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
      console.warn('Erro ao inicializar Google OAuth Token Client:', err);
    }
  }, [currentEmployee]);

  useEffect(() => {
    load();
    checkGoogleStatus();

    // Check if Google script is loaded or dynamically load it
    if (!window.google?.accounts?.oauth2) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => {
        initGoogleAuth();
      };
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
    } else {
      setSyncMessage({
        text: 'Serviço de autenticação do Google carregando... tente novamente em alguns segundos.',
        type: 'info',
      });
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

  const syncToGoogle = async (eventId: string, eventData: CompanyEvent, attendeeIds: string[]) => {
    if (!currentEmployee) return { error: 'Usuário não autenticado' };

    const { data: tokenRow } = await supabase
      .from('google_calendar_tokens')
      .select('*')
      .eq('employee_id', currentEmployee.id)
      .maybeSingle();

    if (!tokenRow || !tokenRow.access_token) {
      setGoogleConnected(false);
      return { error: 'Google Agenda não conectado', needsAuth: true };
    }

    if (tokenRow.token_expires_at && new Date(tokenRow.token_expires_at) < new Date()) {
      setGoogleConnected(false);
      return { error: 'Conexão com Google expirada. Clique em Conectar para renovar.', needsAuth: true };
    }

    const attendeeEmails = attendeeIds
      .map((id) => employees.find((e) => e.id === id)?.email)
      .filter(Boolean) as string[];
    if (currentEmployee.email && !attendeeEmails.includes(currentEmployee.email)) {
      attendeeEmails.push(currentEmployee.email);
    }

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
        if (gRes.status === 401) {
          setGoogleConnected(false);
          return { error: 'Sessão do Google expirada. Reconecte para sincronizar.', needsAuth: true };
        }
        return { error: gData.error?.message || 'Erro ao sincronizar com Google Agenda.' };
      }

      await supabase.from('events').update({ google_event_id: gData.id }).eq('id', eventId);

      setEvents((prev) =>
        prev.map((item) => (item.id === eventId ? { ...item, google_event_id: gData.id } : item))
      );

      return { success: true, googleEventId: gData.id };
    } catch (err: any) {
      return { error: err.message || 'Falha de conexão com a API do Google.' };
    }
  };

  const handleSyncSingleEvent = async (e: CompanyEvent) => {
    if (!googleConnected) {
      handleConnectGoogle();
      return;
    }
    setSyncingEventId(e.id);
    setSyncMessage({
      text: `Sincronizando "${e.title}" com o Google Agenda...`,
      type: 'info',
    });
    const atts = (attendeesMap[e.id] || []).map((a) => a.employee_id);
    const result = await syncToGoogle(e.id, e, atts);
    if (result.success) {
      setSyncMessage({
        text: `Evento "${e.title}" sincronizado com sucesso no Google Agenda (alerta de 30min ativo)!`,
        type: 'success',
      });
    } else {
      setSyncMessage({
        text: result.error || 'Erro ao sincronizar evento.',
        type: 'error',
      });
    }
    setSyncingEventId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.date || !form.time || !currentEmployee) return;
    setSubmitting(true);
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
      // Add attendees
      const allAttendees = [...new Set([currentEmployee.id, ...form.selectedAttendees])];
      const attendeeRecords = allAttendees.map((empId) => ({
        event_id: eventData.id,
        employee_id: empId,
      }));
      await supabase.from('event_attendees').insert(attendeeRecords);

      // Sync to Google if connected
      if (googleConnected) {
        setSyncMessage({
          text: 'Evento criado! Sincronizando com Google Agenda...',
          type: 'info',
        });
        const result = await syncToGoogle(eventData.id, eventData as CompanyEvent, allAttendees);
        if (result.success) {
          setSyncMessage({
            text: 'Evento criado e sincronizado com o Google Agenda (alerta de 30min configurado)!',
            type: 'success',
          });
        } else if (result.needsAuth) {
          setSyncMessage({
            text: 'Evento criado, mas a conexão com o Google expirou. Reconecte para sincronizar.',
            type: 'info',
          });
        } else {
          setSyncMessage({
            text: `Evento criado, mas falhou ao sincronizar: ${result.error}`,
            type: 'error',
          });
        }
      } else {
        setSyncMessage({
          text: 'Evento criado com sucesso na agenda corporativa!',
          type: 'success',
        });
      }
    }

    setForm({ title: '', description: '', location: '', date: '', time: '', duration: '60', selectedAttendees: [] });
    setShowForm(false);
    setSubmitting(false);
    load();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('events').delete().eq('id', id);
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

  // Group events by month
  const grouped: Record<string, CompanyEvent[]> = {};
  const filteredEvents = events.filter((e) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      e.title.toLowerCase().includes(term) ||
      (e.description && e.description.toLowerCase().includes(term)) ||
      (e.location && e.location.toLowerCase().includes(term))
    );
  });

  filteredEvents.forEach((e) => {
    const d = new Date(e.start_time);
    const key = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(e);
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Agenda Corporativa</h1>
          <p className="text-slate-400 text-sm mt-1">Marque reuniões com participantes específicos e sincronize com o Google Agenda.</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium text-sm shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo Evento
        </button>
      </div>

      {/* Search and Google Calendar connection */}
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 space-y-4 shadow-xl">
        <div className="relative">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar reuniões por título, local ou detalhes..."
            className="w-full pl-4 pr-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
          />
        </div>

        <div className="flex items-center justify-between flex-wrap gap-3 pt-2 border-t border-[#172545]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center border border-blue-400/30">
              <GoogleIcon className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-white text-xs">Google Agenda Sync</h3>
              {googleConnected ? (
                <p className="text-[11px] text-emerald-400 flex items-center gap-1 font-medium">
                  <Check className="w-3.5 h-3.5" />
                  Conectado{googleEmail ? ` · ${googleEmail}` : ''}
                </p>
              ) : (
                <p className="text-[11px] text-slate-400">Não conectado — sincronize eventos com alerta de 30min</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {googleConnected ? (
              <>
                <button
                  onClick={checkGoogleStatus}
                  className="text-xs px-3 py-1.5 rounded-xl border border-[#1e2d54] text-slate-300 hover:bg-[#121f3f] transition-colors cursor-pointer"
                >
                  Verificar Status
                </button>
                <button
                  onClick={handleDisconnectGoogle}
                  className="text-xs px-3 py-1.5 rounded-xl border border-red-900/50 text-red-400 hover:bg-red-950/40 transition-colors cursor-pointer"
                >
                  Desconectar
                </button>
              </>
            ) : (
              <button
                onClick={handleConnectGoogle}
                className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium hover:from-blue-500 hover:to-indigo-500 transition-all shadow-md cursor-pointer"
              >
                <GoogleIcon className="w-3.5 h-3.5" />
                Conectar Google Agenda
              </button>
            )}
          </div>
        </div>
      </div>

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

      {loading ? (
        <div className="text-center py-20 text-slate-500">Carregando eventos da agenda...</div>
      ) : events.length === 0 ? (
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
          <CalendarDays className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
          <p className="text-slate-400 text-sm">Nenhum evento na sua agenda.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(grouped).map(([month, evs]) => (
            <div key={month}>
              <h2 className="text-xs font-bold text-blue-400 uppercase tracking-widest mb-3">{month}</h2>
              <div className="space-y-3">
                {evs.map((e) => {
                  const d = new Date(e.start_time);
                  const isPast = d < today;
                  const attendees = attendeesMap[e.id] || [];
                  const isSyncingThis = syncingEventId === e.id;
                  const isSynced = Boolean(e.google_event_id);

                  return (
                    <div
                      key={e.id}
                      className={`bg-[#0b1428] rounded-2xl border border-[#172545] p-4 shadow-xl hover:border-blue-500/30 transition-all group ${
                        isPast ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-14 h-14 rounded-xl bg-gradient-to-b from-blue-600 to-indigo-700 flex flex-col items-center justify-center shrink-0 text-white shadow-lg border border-blue-400/30">
                          <span className="text-[10px] font-bold uppercase opacity-90">{d.toLocaleDateString('pt-BR', { month: 'short' })}</span>
                          <span className="text-xl font-extrabold leading-none">{d.getDate()}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-white text-base">{e.title}</h3>
                            {isSynced && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-950/50 border border-emerald-800/40 px-2 py-0.5 rounded-full">
                                <Check className="w-3 h-3" />
                                No Google Agenda
                              </span>
                            )}
                          </div>
                          {e.description && <p className="text-xs text-slate-400 mt-1">{e.description}</p>}
                          <div className="flex items-center gap-4 mt-2.5 text-xs text-slate-400 flex-wrap">
                            <span className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-blue-400" />
                              {d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                              {e.end_time && ` — ${new Date(e.end_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}
                            </span>
                            {e.location && (
                              <span className="flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                                {e.location}
                              </span>
                            )}
                          </div>
                          {attendees.length > 0 && (
                            <div className="flex items-center gap-2 mt-3 pt-2 border-t border-[#172545]">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              <div className="flex -space-x-2">
                                {attendees.map((a) => (
                                  a.employee && (
                                    <div
                                      key={a.id}
                                      className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold border-2 border-[#0b1428]"
                                      title={a.employee.name}
                                    >
                                      {a.employee.name.charAt(0).toUpperCase()}
                                    </div>
                                  )
                                ))}
                              </div>
                              <span className="text-xs text-slate-400 font-medium">
                                {attendees.length} convidado(s)
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          {!isSynced && (
                            <button
                              onClick={() => handleSyncSingleEvent(e)}
                              disabled={isSyncingThis}
                              title="Sincronizar este evento com o Google Agenda"
                              className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-xl border border-blue-800/40 text-blue-300 hover:bg-blue-900/40 hover:text-white transition-all cursor-pointer disabled:opacity-50"
                            >
                              {isSyncingThis ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <GoogleIcon className="w-3.5 h-3.5" />
                              )}
                              <span className="hidden sm:inline">Sincronizar</span>
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(e.id)}
                            className="opacity-0 group-hover:opacity-100 p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all cursor-pointer"
                            title="Excluir evento"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4" onClick={() => !submitting && setShowForm(false)}>
          <div className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-white">Novo Evento na Agenda</h2>
              <button onClick={() => !submitting && setShowForm(false)} className="p-2 rounded-lg hover:bg-[#142347] text-slate-400 cursor-pointer" disabled={submitting}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Título do Evento</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Ex: Reunião de Alinhamento"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Descrição</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all resize-none"
                  placeholder="Pauta ou detalhes da reunião..."
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Local ou Link</label>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Ex: Sala de Reunião 1 ou Link do Meet"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Data</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    required
                    className="w-full px-3 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Hora</label>
                  <input
                    type="time"
                    value={form.time}
                    onChange={(e) => setForm({ ...form, time: e.target.value })}
                    required
                    className="w-full px-3 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Duração (min)</label>
                  <input
                    type="number"
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    placeholder="60"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>
              </div>

              {/* Attendees selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Convidados ({form.selectedAttendees.length} selecionado{form.selectedAttendees.length !== 1 ? 's' : ''})
                </label>
                <p className="text-xs text-slate-400 mb-2">Apenas você e os convidados visualizarão este evento.</p>
                <div className="max-h-40 overflow-y-auto border border-[#172545] bg-[#070d1e] rounded-xl divide-y divide-[#172545]">
                  {employees
                    .filter((e) => e.id !== currentEmployee?.id)
                    .map((emp) => (
                      <label
                        key={emp.id}
                        className={`flex items-center gap-3 p-2.5 cursor-pointer transition-colors ${
                          form.selectedAttendees.includes(emp.id) ? 'bg-blue-950/50' : 'hover:bg-[#121f3f]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={form.selectedAttendees.includes(emp.id)}
                          onChange={() => toggleAttendee(emp.id)}
                          className="w-4 h-4 rounded border-[#1e2d54] text-blue-600 focus:ring-blue-500 bg-[#070d1e]"
                        />
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold">
                          {emp.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-200 truncate">{emp.name}</p>
                          <p className="text-[11px] text-slate-400 truncate">{emp.email}</p>
                        </div>
                      </label>
                    ))}
                </div>
              </div>
              {googleConnected && (
                <div className="flex items-center gap-2 text-xs text-blue-400 bg-blue-950/40 rounded-xl p-3 border border-blue-800/50 font-medium">
                  <GoogleIcon className="w-4 h-4 shrink-0 text-white" />
                  Sincronização com o Google Agenda ativa (alerta 30min antes).
                </div>
              )}
              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => !submitting && setShowForm(false)}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-[#1e2d54] text-slate-300 font-medium text-sm hover:bg-[#121f3f] transition-all disabled:opacity-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Salvando...' : 'Salvar Evento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
