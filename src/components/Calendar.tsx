import { useEffect, useState, useCallback } from 'react';
import { Plus, CalendarDays, Trash2, X, MapPin, Clock, Users, Check, AlertCircle } from 'lucide-react';
import { supabase, type CompanyEvent, type Employee, type EventAttendee } from '@/lib/supabase';

const GoogleIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
  </svg>
);

interface Props {
  currentEmployee: Employee | null;
  employees: Employee[];
}

const FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-calendar-sync`;

export function Calendar({ currentEmployee, employees }: Props) {
  const [events, setEvents] = useState<CompanyEvent[]>([]);
  const [attendeesMap, setAttendeesMap] = useState<Record<string, EventAttendee[]>>({});
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', location: '', date: '', time: '', duration: '60', selectedAttendees: [] as string[] });
  const [submitting, setSubmitting] = useState(false);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');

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
      const res = await fetch(`${FUNCTION_URL}?action=status&employeeId=${currentEmployee.id}`, {
        headers: { Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` },
      });
      const data = await res.json();
      setGoogleConnected(data.connected);
      setGoogleEmail(data.email || null);
    } catch {
      // ignore
    }
  }, [currentEmployee]);

  useEffect(() => {
    load();
    checkGoogleStatus();
  }, [load, checkGoogleStatus]);

  const handleConnectGoogle = async () => {
    if (!currentEmployee) return;
    try {
      const res = await fetch(`${FUNCTION_URL}?action=auth-url&employeeId=${currentEmployee.id}`, {
        headers: { Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` },
      });
      const data = await res.json();
      if (data.error) {
        setSyncMessage(`Erro: ${data.error}`);
        return;
      }
      if (data.authUrl) {
        window.open(data.authUrl, '_blank');
        setSyncMessage('Após autorizar o Google, clique em "Verificar Conexão".');
      }
    } catch {
      setSyncMessage('Erro ao gerar link de autorização.');
    }
  };

  const handleDisconnectGoogle = async () => {
    if (!currentEmployee) return;
    await fetch(`${FUNCTION_URL}?action=disconnect&employeeId=${currentEmployee.id}`, {
      headers: { Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` },
    });
    setGoogleConnected(false);
    setGoogleEmail(null);
  };

  const syncToGoogle = async (eventId: string, eventData: CompanyEvent, attendeeIds: string[]) => {
    const attendeeEmails = attendeeIds
      .map((id) => employees.find((e) => e.id === id)?.email)
      .filter(Boolean) as string[];
    if (currentEmployee) attendeeEmails.push(currentEmployee.email);

    try {
      const res = await fetch(`${FUNCTION_URL}?action=sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          employeeId: currentEmployee?.id,
          event: {
            title: eventData.title,
            description: eventData.description,
            location: eventData.location,
            start_time: eventData.start_time,
            end_time: eventData.end_time,
            attendees: attendeeEmails.map((email) => ({ email })),
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        await supabase.from('events').update({ google_event_id: data.googleEventId }).eq('id', eventId);
      }
      return data;
    } catch {
      return { error: 'Falha na sincronização' };
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.date || !form.time || !currentEmployee) return;
    setSubmitting(true);
    const startTime = new Date(`${form.date}T${form.time}`);
    const endTime = form.duration
      ? new Date(startTime.getTime() + parseInt(form.duration) * 60 * 1000)
      : null;

    const { data: eventData } = await supabase.from('events').insert({
      title: form.title.trim(),
      description: form.description.trim() || null,
      location: form.location.trim() || null,
      start_time: startTime.toISOString(),
      end_time: endTime ? endTime.toISOString() : null,
      created_by: currentEmployee.id,
    }).select().single();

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
        setSyncMessage('Sincronizando com Google Agenda...');
        const result = await syncToGoogle(eventData.id, eventData as CompanyEvent, allAttendees);
        if (result.success) {
          setSyncMessage('Evento sincronizado com Google Agenda (alerta de 30min configurado).');
        } else if (result.needsAuth) {
          setSyncMessage('Conexão com Google expirada. Reconecte para sincronizar.');
        } else {
          setSyncMessage('Evento criado, mas falha ao sincronizar com Google.');
        }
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

  const [search, setSearch] = useState('');

  // Filtered events
  const filteredEvents = events.filter((e) => {
    return (
      e.title.toLowerCase().includes(search.toLowerCase()) ||
      (e.location && e.location.toLowerCase().includes(search.toLowerCase())) ||
      (e.description && e.description.toLowerCase().includes(search.toLowerCase()))
    );
  });

  // Group events by month
  const grouped: Record<string, CompanyEvent[]> = {};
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
          <h1 className="text-2xl font-bold text-slate-800">Agenda</h1>
          <p className="text-slate-500 mt-1">Marque reuniões com pessoas específicas — só elas vejam o evento.</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors shadow-md shadow-blue-600/20"
        >
          <Plus className="w-5 h-5" />
          Novo Evento
        </button>
      </div>

      {/* Search and Google Calendar connection */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="relative">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar reuniões ou locais..."
            className="w-full pl-4 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center justify-between flex-wrap gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-red-500 flex items-center justify-center">
              <GoogleIcon className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-700 text-xs">Google Agenda</h3>
              {googleConnected ? (
                <p className="text-[11px] text-green-600 flex items-center gap-1">
                  <Check className="w-3 h-3" />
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
                  className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Verificar
                </button>
                <button
                  onClick={handleDisconnectGoogle}
                  className="text-xs px-3 py-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 transition-colors"
                >
                  Desconectar
                </button>
              </>
            ) : (
              <button
                onClick={handleConnectGoogle}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors"
              >
                <GoogleIcon className="w-3.5 h-3.5" />
                Conectar Google
              </button>
            )}
          </div>
        </div>
      </div>

      {syncMessage && (
        <div className="flex items-center gap-2 text-sm text-blue-600 bg-blue-50 rounded-xl px-4 py-2.5 border border-blue-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {syncMessage}
        </div>
      )}

      {loading ? (
        <div className="text-center py-20 text-slate-400">Carregando...</div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <CalendarDays className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">Nenhum evento na sua agenda.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(grouped).map(([month, evs]) => (
            <div key={month}>
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wide mb-3">{month}</h2>
              <div className="space-y-3">
                {evs.map((e) => {
                  const d = new Date(e.start_time);
                  const isPast = d < today;
                  const attendees = attendeesMap[e.id] || [];
                  return (
                    <div
                      key={e.id}
                      className={`bg-white rounded-2xl border border-slate-200 p-4 hover:shadow-md transition-shadow group ${
                        isPast ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex flex-col items-center justify-center shrink-0 text-white">
                          <span className="text-xs font-medium opacity-80">{d.toLocaleDateString('pt-BR', { month: 'short' })}</span>
                          <span className="text-xl font-bold leading-none">{d.getDate()}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-slate-800">{e.title}</h3>
                          {e.description && <p className="text-sm text-slate-500 mt-1">{e.description}</p>}
                          <div className="flex items-center gap-4 mt-2 text-xs text-slate-400 flex-wrap">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                              {e.end_time && ` — ${new Date(e.end_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}
                            </span>
                            {e.location && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" />
                                {e.location}
                              </span>
                            )}
                          </div>
                          {attendees.length > 0 && (
                            <div className="flex items-center gap-2 mt-2">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              <div className="flex -space-x-2">
                                {attendees.map((a) => (
                                  a.employee && (
                                    <div
                                      key={a.id}
                                      className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white text-xs font-semibold border-2 border-white"
                                      title={a.employee.name}
                                    >
                                      {a.employee.name.charAt(0).toUpperCase()}
                                    </div>
                                  )
                                ))}
                              </div>
                              <span className="text-xs text-slate-400">
                                {attendees.length} convidado(s)
                              </span>
                            </div>
                          )}
                        </div>
                        <button
                          onClick={() => handleDelete(e.id)}
                          className="opacity-0 group-hover:opacity-100 p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => !submitting && setShowForm(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-slate-800">Novo Evento</h2>
              <button onClick={() => !submitting && setShowForm(false)} className="p-2 rounded-lg hover:bg-slate-100" disabled={submitting}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Título</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Nome do evento"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Descrição</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
                  placeholder="Detalhes do evento..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Local</label>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Onde será realizado"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Data</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    required
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Hora</label>
                  <input
                    type="time"
                    value={form.time}
                    onChange={(e) => setForm({ ...form, time: e.target.value })}
                    required
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Duração (min)</label>
                  <input
                    type="number"
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    placeholder="60"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>
              {/* Attendees selector */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Convidados ({form.selectedAttendees.length} selecionado{form.selectedAttendees.length !== 1 ? 's' : ''})
                </label>
                <p className="text-xs text-slate-400 mb-2">Você será incluído automaticamente. Só os convidados verão este evento.</p>
                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {employees
                    .filter((e) => e.id !== currentEmployee?.id)
                    .map((emp) => (
                      <label
                        key={emp.id}
                        className={`flex items-center gap-3 p-2.5 cursor-pointer transition-colors ${
                          form.selectedAttendees.includes(emp.id) ? 'bg-blue-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={form.selectedAttendees.includes(emp.id)}
                          onChange={() => toggleAttendee(emp.id)}
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center text-white text-xs font-semibold">
                          {emp.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-700 truncate">{emp.name}</p>
                          <p className="text-xs text-slate-400 truncate">{emp.email}</p>
                        </div>
                      </label>
                    ))}
                </div>
              </div>
              {googleConnected && (
                <div className="flex items-center gap-2 text-xs text-blue-600 bg-blue-50 rounded-lg px-3 py-2 border border-blue-200">
                  <GoogleIcon className="w-4 h-4" />
                  Este evento será sincronizado com seu Google Agenda (alerta 30min antes).
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => !submitting && setShowForm(false)}
                  disabled={submitting}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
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
