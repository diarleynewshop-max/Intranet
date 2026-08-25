import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Video,
  Users,
  Calendar,
  Clock,
  MapPin,
  Shield,
  Lock,
  Plus,
  Tv,
  Wifi,
  Wind,
  Presentation,
  CheckCircle2,
  AlertCircle,
  X,
  ExternalLink,
  Copy,
  Check,
  Search,
  Trash2,
  Building2,
  CalendarCheck,
  Layers,
  Sparkles,
  PhoneCall,
  Laptop,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type Company,
  type VirtualMeetingRoom,
  type PhysicalMeetingRoom,
  type PhysicalRoomReservation,
  roleLabels,
  roleColors,
} from '@/lib/supabase';
import {
  hasPermission,
  canAccessMeetingRoom,
  roleHierarchyScore,
} from '@/lib/permissions';

interface MeetingRoomsProps {
  currentEmployee: Employee | null;
  employees?: Employee[];
  companies?: Company[];
}

type TabType = 'virtual' | 'physical' | 'my_reservations';

const AMENITY_ICONS: Record<string, { label: string; icon: typeof Tv }> = {
  tv: { label: 'Smart TV', icon: Tv },
  projetor: { label: 'Projetor HD', icon: Presentation },
  ar_condicionado: { label: 'Ar Condicionado', icon: Wind },
  wifi: { label: 'Wi-Fi Dedicado', icon: Wifi },
  videoconferencia: { label: 'Equipamento de Vídeo', icon: Video },
  notebook: { label: 'Ponto de Rede / Conexão', icon: Laptop },
};

export function MeetingRooms({
  currentEmployee,
  employees = [],
  companies: externalCompanies = [],
}: MeetingRoomsProps) {
  const [activeTab, setActiveTab] = useState<TabType>('virtual');
  const [loading, setLoading] = useState(true);

  // Data States
  const [virtualRooms, setVirtualRooms] = useState<VirtualMeetingRoom[]>([]);
  const [physicalRooms, setPhysicalRooms] = useState<PhysicalMeetingRoom[]>([]);
  const [reservations, setReservations] = useState<PhysicalRoomReservation[]>([]);
  const [companies, setCompanies] = useState<Company[]>(externalCompanies);

  // Active Video Call State (Órbita Meet)
  const [activeVideoRoom, setActiveVideoRoom] = useState<VirtualMeetingRoom | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('todos');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('todos');
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );

  // Modals
  const [showCreateVirtualModal, setShowCreateVirtualModal] = useState(false);
  const [showCreatePhysicalModal, setShowCreatePhysicalModal] = useState(false);
  const [showReservationModal, setShowReservationModal] = useState(false);
  const [selectedPhysicalRoom, setSelectedPhysicalRoom] = useState<PhysicalMeetingRoom | null>(null);

  // Form States - Nova Sala Virtual
  const [vRoomForm, setVRoomForm] = useState({
    name: '',
    category: 'geral' as VirtualMeetingRoom['category'],
    description: '',
    min_role_level: 'todos',
  });

  // Form States - Nova Sala Física
  const [pRoomForm, setPRoomForm] = useState({
    name: '',
    company_id: '',
    location_details: '',
    capacity: 8,
    amenities: ['tv', 'ar_condicionado', 'wifi'],
    min_role_level: 'todos',
  });

  // Form States - Reserva
  const [resForm, setResForm] = useState({
    room_id: '',
    title: '',
    description: '',
    date: new Date().toISOString().split('T')[0],
    start_time: '09:00',
    end_time: '10:00',
    attendees_count: 2,
    requires_it_support: false,
    notes: '',
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canManage = hasPermission(currentEmployee?.role, 'manage_meeting_rooms');

  // Load Data
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [
        { data: vRooms, error: vErr },
        { data: pRooms, error: pErr },
        { data: resData, error: rErr },
        { data: compData, error: cErr },
      ] = await Promise.all([
        supabase
          .from('virtual_meeting_rooms')
          .select('*, company:companies(*), creator:employees(*)')
          .order('created_at', { ascending: true }),
        supabase
          .from('physical_meeting_rooms')
          .select('*, company:companies(*)')
          .order('name', { ascending: true }),
        supabase
          .from('physical_room_reservations')
          .select('*, room:physical_meeting_rooms(*), organizer:employees(*), company:companies(*)')
          .order('start_time', { ascending: true }),
        supabase.from('companies').select('*').order('name', { ascending: true }),
      ]);

      if (vErr) console.warn('Aviso ao carregar salas virtuais:', vErr.message);
      if (pErr) console.warn('Aviso ao carregar salas físicas:', pErr.message);
      if (rErr) console.warn('Aviso ao carregar reservas:', rErr.message);

      if (vRooms) setVirtualRooms(vRooms as VirtualMeetingRoom[]);
      if (pRooms) setPhysicalRooms(pRooms as PhysicalMeetingRoom[]);
      if (resData) setReservations(resData as PhysicalRoomReservation[]);
      if (compData && compData.length > 0) {
        setCompanies(compData as Company[]);
        setPRoomForm((prev) => ({
          ...prev,
          company_id: prev.company_id || compData[0].id,
        }));
      }
    } catch (err) {
      console.error('Erro ao carregar dados de reuniões:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Realtime subscription for reservations and rooms
  useEffect(() => {
    const channel = supabase
      .channel('meeting-rooms-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'physical_room_reservations' },
        () => {
          loadData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'virtual_meeting_rooms' },
        () => {
          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadData]);

  // Handle Quick Instant Room
  const handleStartInstantMeeting = () => {
    const randomCode = Math.random().toString(36).substring(2, 9);
    const instantSlug = `orbita-instant-${randomCode}`;
    const instantRoom: VirtualMeetingRoom = {
      id: `instant-${randomCode}`,
      name: `Reunião Instantânea #${randomCode.toUpperCase()}`,
      slug: instantSlug,
      category: 'rapida',
      is_permanent: false,
      min_role_level: 'todos',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      description: 'Sala de reunião virtual dinâmica criada para chamada rápida.',
    };
    setActiveVideoRoom(instantRoom);
  };

  // Enter Room Handler with RBAC Check
  const handleEnterVirtualRoom = (room: VirtualMeetingRoom) => {
    const hasAccess = canAccessMeetingRoom(currentEmployee?.role, room.min_role_level);
    if (!hasAccess) {
      alert(
        `Acesso Restrito: Esta sala (${room.name}) requer nível de permissão "${
          roleLabels[room.min_role_level as keyof typeof roleLabels] || room.min_role_level
        }" ou superior.`
      );
      return;
    }
    setActiveVideoRoom(room);
  };

  // Copy Link Handler
  const handleCopyLink = (slug: string) => {
    const userName = encodeURIComponent(currentEmployee?.name || 'Colaborador Órbita');
    const meetingUrl = `https://meet.jit.si/${slug}#userInfo.displayName="${userName}"`;
    navigator.clipboard.writeText(meetingUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  // Create Virtual Room
  const handleCreateVirtualRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vRoomForm.name.trim()) return;
    setSubmitting(true);
    setFormError(null);

    const slug = `orbita-${vRoomForm.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 35)}-${Math.random().toString(36).substring(2, 6)}`;

    try {
      const { error } = await supabase.from('virtual_meeting_rooms').insert([
        {
          name: vRoomForm.name.trim(),
          slug,
          category: vRoomForm.category,
          description: vRoomForm.description.trim() || null,
          min_role_level: vRoomForm.min_role_level,
          created_by: currentEmployee?.id,
          is_permanent: true,
        },
      ]);

      if (error) throw error;

      setShowCreateVirtualModal(false);
      setVRoomForm({
        name: '',
        category: 'geral',
        description: '',
        min_role_level: 'todos',
      });
      await loadData();
    } catch (err: any) {
      setFormError(err.message || 'Erro ao criar sala virtual.');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Virtual Room
  const handleDeleteVirtualRoom = async (id: string, name: string) => {
    if (!confirm(`Deseja realmente remover a sala virtual "${name}"?`)) return;
    try {
      const { error } = await supabase.from('virtual_meeting_rooms').delete().eq('id', id);
      if (error) throw error;
      await loadData();
    } catch (err: any) {
      alert('Erro ao excluir sala: ' + err.message);
    }
  };

  // Create Physical Room
  const handleCreatePhysicalRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pRoomForm.name.trim() || !pRoomForm.company_id) return;
    setSubmitting(true);
    setFormError(null);

    try {
      const { error } = await supabase.from('physical_meeting_rooms').insert([
        {
          name: pRoomForm.name.trim(),
          company_id: pRoomForm.company_id,
          location_details: pRoomForm.location_details.trim() || null,
          capacity: Number(pRoomForm.capacity) || 6,
          amenities: pRoomForm.amenities,
          min_role_level: pRoomForm.min_role_level,
          is_active: true,
        },
      ]);

      if (error) throw error;

      setShowCreatePhysicalModal(false);
      setPRoomForm({
        name: '',
        company_id: companies[0]?.id || '',
        location_details: '',
        capacity: 8,
        amenities: ['tv', 'ar_condicionado', 'wifi'],
        min_role_level: 'todos',
      });
      await loadData();
    } catch (err: any) {
      setFormError(err.message || 'Erro ao cadastrar sala física.');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Reservation Modal for a specific room
  const handleOpenReservation = (room?: PhysicalMeetingRoom) => {
    if (room) {
      setSelectedPhysicalRoom(room);
      setResForm((prev) => ({
        ...prev,
        room_id: room.id,
      }));
    } else if (physicalRooms.length > 0) {
      setSelectedPhysicalRoom(physicalRooms[0]);
      setResForm((prev) => ({
        ...prev,
        room_id: physicalRooms[0].id,
      }));
    }
    setFormError(null);
    setShowReservationModal(true);
  };

  // Submit Room Reservation
  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    if (!resForm.room_id || !resForm.title.trim()) {
      setFormError('Por favor, preencha o assunto e selecione uma sala.');
      return;
    }

    const room = physicalRooms.find((r) => r.id === resForm.room_id);
    if (!room) {
      setFormError('Sala não encontrada.');
      return;
    }

    const startDateTime = new Date(`${resForm.date}T${resForm.start_time}:00`);
    const endDateTime = new Date(`${resForm.date}T${resForm.end_time}:00`);

    if (endDateTime <= startDateTime) {
      setFormError('O horário de término deve ser posterior ao horário de início.');
      return;
    }

    // Client-side conflict pre-validation
    const conflicting = reservations.find((r) => {
      if (r.room_id !== resForm.room_id || r.status === 'cancelled') return false;
      const rStart = new Date(r.start_time);
      const rEnd = new Date(r.end_time);
      return (
        (startDateTime >= rStart && startDateTime < rEnd) ||
        (endDateTime > rStart && endDateTime <= rEnd) ||
        (startDateTime <= rStart && endDateTime >= rEnd)
      );
    });

    if (conflicting) {
      setFormError(
        `Conflito de Horário: A sala já está reservada para "${conflicting.title}" das ${new Date(
          conflicting.start_time
        ).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} às ${new Date(
          conflicting.end_time
        ).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`
      );
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const { error } = await supabase.from('physical_room_reservations').insert([
        {
          room_id: resForm.room_id,
          company_id: room.company_id,
          organizer_id: currentEmployee.id,
          title: resForm.title.trim(),
          description: resForm.description.trim() || null,
          start_time: startDateTime.toISOString(),
          end_time: endDateTime.toISOString(),
          status: 'confirmed',
          attendees_count: Number(resForm.attendees_count) || 1,
          requires_it_support: resForm.requires_it_support,
          notes: resForm.notes.trim() || null,
        },
      ]);

      if (error) throw error;

      setShowReservationModal(false);
      setResForm({
        room_id: '',
        title: '',
        description: '',
        date: new Date().toISOString().split('T')[0],
        start_time: '09:00',
        end_time: '10:00',
        attendees_count: 2,
        requires_it_support: false,
        notes: '',
      });
      await loadData();
      alert('Reserva de sala confirmada com sucesso!');
    } catch (err: any) {
      setFormError(err.message || 'Erro ao realizar reserva.');
    } finally {
      setSubmitting(false);
    }
  };

  // Cancel Reservation
  const handleCancelReservation = async (id: string) => {
    if (!confirm('Deseja realmente cancelar esta reserva de sala?')) return;
    try {
      const { error } = await supabase
        .from('physical_room_reservations')
        .update({ status: 'cancelled' })
        .eq('id', id);

      if (error) throw error;
      await loadData();
    } catch (err: any) {
      alert('Erro ao cancelar reserva: ' + err.message);
    }
  };

  // Filtered Virtual Rooms
  const filteredVirtualRooms = useMemo(() => {
    return virtualRooms.filter((room) => {
      const matchesSearch =
        room.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (room.description && room.description.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCategory = categoryFilter === 'todos' || room.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [virtualRooms, searchQuery, categoryFilter]);

  // Filtered Physical Rooms
  const filteredPhysicalRooms = useMemo(() => {
    return physicalRooms.filter((room) => {
      const matchesCompany =
        selectedCompanyId === 'todos' || room.company_id === selectedCompanyId;
      const matchesSearch =
        room.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (room.location_details &&
          room.location_details.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCompany && matchesSearch;
    });
  }, [physicalRooms, selectedCompanyId, searchQuery]);

  // User's Reservations
  const myReservations = useMemo(() => {
    if (!currentEmployee) return [];
    return reservations.filter((res) => res.organizer_id === currentEmployee.id);
  }, [reservations, currentEmployee]);

  // Today's Reservations for active date
  const selectedDateReservations = useMemo(() => {
    return reservations.filter((res) => {
      const resDate = new Date(res.start_time).toISOString().split('T')[0];
      return resDate === selectedDate && res.status !== 'cancelled';
    });
  }, [reservations, selectedDate]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-[#0e172a] to-blue-950/40 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20 text-white">
              <Video className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-white tracking-tight">
                  Salas de Reunião & Meet
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  Órbita Conectado
                </span>
              </div>
              <p className="text-sm text-slate-400 mt-1">
                Videoconferências corporativas em tempo real e agendamento inteligente de salas físicas.
              </p>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleStartInstantMeeting}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-900/30 transition-all hover:scale-[1.02]"
            >
              <Sparkles className="w-4 h-4" />
              Reunião Instantânea
            </button>

            <button
              onClick={() => handleOpenReservation()}
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-blue-900/30 transition-all hover:scale-[1.02]"
            >
              <CalendarCheck className="w-4 h-4" />
              Reservar Sala Física
            </button>

            {canManage && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowCreateVirtualModal(true)}
                  className="flex items-center gap-1.5 px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition"
                  title="Criar nova sala virtual permanente"
                >
                  <Plus className="w-3.5 h-3.5" />
                  + Sala Virtual
                </button>
                <button
                  onClick={() => setShowCreatePhysicalModal(true)}
                  className="flex items-center gap-1.5 px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition"
                  title="Cadastrar nova sala física de reunião"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  + Sala Física
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mt-6 pt-4 border-t border-slate-800/80">
          <button
            onClick={() => setActiveTab('virtual')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              activeTab === 'virtual'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Video className="w-4 h-4" />
            Salas Virtuais (Órbita Meet)
            <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-xs bg-black/30 text-slate-200">
              {virtualRooms.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('physical')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              activeTab === 'physical'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Building2 className="w-4 h-4" />
            Salas Físicas & Ocupação
            <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-xs bg-black/30 text-slate-200">
              {physicalRooms.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('my_reservations')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              activeTab === 'my_reservations'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Minhas Reservas
            {myReservations.length > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-xs bg-indigo-500/40 text-indigo-200 font-bold">
                {myReservations.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Active Video Meeting Room Frame (Jitsi Meet Embed) */}
      {activeVideoRoom && (
        <div className="bg-slate-900 border-2 border-blue-500/50 rounded-2xl p-4 shadow-2xl space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-emerald-500 animate-ping"></div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <Video className="w-5 h-5 text-blue-400" />
                    {activeVideoRoom.name}
                  </h2>
                  <span className="px-2 py-0.5 text-xs font-semibold rounded bg-blue-500/20 text-blue-300">
                    Ao Vivo
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Conectado como: <strong className="text-slate-200">{currentEmployee?.name}</strong> ({currentEmployee?.email})
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleCopyLink(activeVideoRoom.slug)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 transition"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? 'Link Copiado!' : 'Copiar Convite'}
              </button>

              <a
                href={`https://meet.jit.si/${activeVideoRoom.slug}#userInfo.displayName="${encodeURIComponent(
                  currentEmployee?.name || 'Colaborador'
                )}"`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-950/60 hover:bg-indigo-900/80 text-indigo-300 rounded-lg text-xs font-medium border border-indigo-700/50 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Abrir em Nova Aba
              </a>

              <button
                onClick={() => setActiveVideoRoom(null)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-rose-900/40 transition"
              >
                <PhoneCall className="w-3.5 h-3.5 rotate-[135deg]" />
                Sair da Reunião
              </button>
            </div>
          </div>

          {/* Jitsi Meet Iframe Container */}
          <div className="w-full h-[650px] bg-black rounded-xl overflow-hidden shadow-inner relative border border-slate-800">
            <iframe
              title={`Órbita Meet - ${activeVideoRoom.name}`}
              src={`https://meet.jit.si/${activeVideoRoom.slug}#userInfo.displayName="${encodeURIComponent(
                currentEmployee?.name || 'Colaborador Órbita'
              )}"&userInfo.email="${encodeURIComponent(
                currentEmployee?.email || ''
              )}"&config.prejoinPageEnabled=false&interfaceConfig.SHOW_JITSI_WATERMARK=false&interfaceConfig.HIDE_DEEP_LINKING_LOGO=true`}
              allow="camera; microphone; display-capture; autoplay; clipboard-write; fullscreen"
              className="w-full h-full border-0"
            />
          </div>
        </div>
      )}

      {/* TAB 1: VIRTUAL ROOMS (ÓRBITA MEET) */}
      {activeTab === 'virtual' && (
        <div className="space-y-6">
          {/* Controls / Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-900/90 border border-slate-800 p-4 rounded-xl">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar sala virtual..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              <span className="text-xs text-slate-400 font-medium">Categoria:</span>
              {[
                { id: 'todos', label: 'Todas' },
                { id: 'geral', label: 'Geral' },
                { id: 'setor', label: 'Setoriais' },
                { id: 'ti', label: 'TI & Suporte' },
                { id: 'diretoria', label: 'Diretoria' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    categoryFilter === cat.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Virtual Rooms Grid */}
          {loading ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              Carregando salas virtuais...
            </div>
          ) : filteredVirtualRooms.length === 0 ? (
            <div className="py-16 text-center bg-slate-900/60 border border-slate-800 rounded-2xl p-8">
              <Video className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-base font-bold text-white">Nenhuma sala virtual encontrada</h3>
              <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
                Tente ajustar os filtros ou crie uma nova reunião instantânea no botão acima.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredVirtualRooms.map((room) => {
                const hasAccess = canAccessMeetingRoom(currentEmployee?.role, room.min_role_level);
                const isRestricted = room.min_role_level && room.min_role_level !== 'todos';
                const isCurrentActive = activeVideoRoom?.id === room.id;

                return (
                  <div
                    key={room.id}
                    className={`group bg-gradient-to-b from-slate-900 to-slate-950 border rounded-2xl p-5 shadow-xl transition-all duration-200 flex flex-col justify-between relative overflow-hidden ${
                      isCurrentActive
                        ? 'border-blue-500 shadow-blue-500/20 ring-2 ring-blue-500/20'
                        : hasAccess
                        ? 'border-slate-800 hover:border-slate-700 hover:shadow-2xl'
                        : 'border-slate-800/60 opacity-80'
                    }`}
                  >
                    <div>
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider ${
                            room.category === 'diretoria'
                              ? 'bg-purple-950/80 text-purple-300 border border-purple-800/60'
                              : room.category === 'ti'
                              ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-800/60'
                              : room.category === 'setor'
                              ? 'bg-amber-950/80 text-amber-300 border border-amber-800/60'
                              : 'bg-blue-950/80 text-blue-300 border border-blue-800/60'
                          }`}
                        >
                          {room.category}
                        </span>

                        {isRestricted ? (
                          <div className="flex items-center gap-1 text-[11px] font-medium text-amber-400 bg-amber-950/40 px-2 py-0.5 rounded border border-amber-800/40">
                            <Lock className="w-3 h-3" />
                            {roleLabels[room.min_role_level as keyof typeof roleLabels] || room.min_role_level}+
                          </div>
                        ) : (
                          <span className="text-[11px] text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-800/40">
                            Livre Acesso
                          </span>
                        )}
                      </div>

                      {/* Room Info */}
                      <h3 className="text-lg font-bold text-white group-hover:text-blue-400 transition-colors">
                        {room.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2 min-h-[32px]">
                        {room.description || 'Sala corporativa virtual disponível para reuniões e alinhamentos.'}
                      </p>
                    </div>

                    {/* Action Footer */}
                    <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleCopyLink(room.slug)}
                          className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs transition border border-slate-700"
                          title="Copiar link direto da sala"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>

                        {canManage && room.is_permanent && (
                          <button
                            onClick={() => handleDeleteVirtualRoom(room.id, room.name)}
                            className="p-2 bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 rounded-xl text-xs transition border border-slate-700 hover:border-rose-800/50"
                            title="Excluir sala virtual"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {hasAccess ? (
                        <button
                          onClick={() => handleEnterVirtualRoom(room)}
                          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-900/30 transition hover:scale-[1.02]"
                        >
                          <Video className="w-3.5 h-3.5" />
                          Entrar na Reunião
                        </button>
                      ) : (
                        <div
                          className="flex items-center gap-1.5 px-3 py-2 bg-slate-800/60 text-slate-500 text-xs font-semibold rounded-xl border border-slate-700/50 cursor-not-allowed"
                          title="Seu cargo atual não possui permissão para acessar esta sala."
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Acesso Bloqueado
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PHYSICAL ROOMS & OCCUPANCY */}
      {activeTab === 'physical' && (
        <div className="space-y-6">
          {/* Company & Date Selector Bar */}
          <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-400" />
                <span className="text-xs font-medium text-slate-300">Filial / Empresa:</span>
                <select
                  value={selectedCompanyId}
                  onChange={(e) => setSelectedCompanyId(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="todos">Todas as Filiais ({physicalRooms.length} salas)</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-medium text-slate-300">Data de Consulta:</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <button
              onClick={() => handleOpenReservation()}
              className="w-full md:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-900/40 transition"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              Agendar Nova Reserva
            </button>
          </div>

          {/* Physical Rooms Grid */}
          {loading ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              Carregando salas físicas...
            </div>
          ) : filteredPhysicalRooms.length === 0 ? (
            <div className="py-16 text-center bg-slate-900/60 border border-slate-800 rounded-2xl p-8">
              <Building2 className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-base font-bold text-white">Nenhuma sala física cadastrada</h3>
              <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
                {canManage
                  ? 'Você pode cadastrar salas físicas de reunião para esta empresa clicando em "+ Sala Física".'
                  : 'Nenhuma sala de reunião disponível para a filial selecionada no momento.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {filteredPhysicalRooms.map((room) => {
                const roomReservationsToday = selectedDateReservations.filter(
                  (res) => res.room_id === room.id
                );

                return (
                  <div
                    key={room.id}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-bold text-white">{room.name}</h3>
                          <span className="px-2 py-0.5 bg-blue-500/20 text-blue-300 text-xs rounded border border-blue-500/30">
                            Capacidade: {room.capacity} pessoas
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-500" />
                          {room.location_details || 'Localização padrão'} •{' '}
                          <strong className="text-slate-300">
                            {room.company?.name || 'Matriz'}
                          </strong>
                        </p>
                      </div>

                      <button
                        onClick={() => handleOpenReservation(room)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-sm transition"
                      >
                        Reservar
                      </button>
                    </div>

                    {/* Amenities Badges */}
                    <div className="flex flex-wrap gap-1.5">
                      {(room.amenities || []).map((amenityKey) => {
                        const info = AMENITY_ICONS[amenityKey] || {
                          label: amenityKey,
                          icon: CheckCircle2,
                        };
                        const Icon = info.icon;
                        return (
                          <span
                            key={amenityKey}
                            className="flex items-center gap-1 px-2.5 py-1 bg-slate-800/80 border border-slate-700/60 rounded-lg text-xs text-slate-300"
                          >
                            <Icon className="w-3 h-3 text-blue-400" />
                            {info.label}
                          </span>
                        );
                      })}
                    </div>

                    {/* Occupancy Timeline / Reservations for the date */}
                    <div className="bg-slate-950/80 border border-slate-800/80 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-indigo-400" />
                          Ocupação em {new Date(selectedDate + 'T00:00:00').toLocaleDateString('pt-BR')}:
                        </span>
                        <span>{roomReservationsToday.length} agendamento(s)</span>
                      </div>

                      {roomReservationsToday.length === 0 ? (
                        <div className="py-3 text-center text-xs text-emerald-400 font-medium bg-emerald-950/20 border border-emerald-800/30 rounded-lg">
                          ✨ Sala totalmente livre durante todo este dia!
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {roomReservationsToday.map((res) => {
                            const startTime = new Date(res.start_time).toLocaleTimeString(
                              'pt-BR',
                              { hour: '2-digit', minute: '2-digit' }
                            );
                            const endTime = new Date(res.end_time).toLocaleTimeString('pt-BR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            });
                            const isMine = res.organizer_id === currentEmployee?.id;

                            return (
                              <div
                                key={res.id}
                                className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                                  isMine
                                    ? 'bg-blue-950/40 border-blue-700/50 text-blue-200'
                                    : 'bg-slate-900 border-slate-800 text-slate-300'
                                }`}
                              >
                                <div>
                                  <div className="font-semibold text-white flex items-center gap-2">
                                    <span className="text-amber-400 font-mono">
                                      {startTime} - {endTime}
                                    </span>
                                    • {res.title}
                                    {isMine && (
                                      <span className="px-1.5 py-0.2 rounded bg-blue-500/30 text-blue-200 text-[10px]">
                                        Minha Reserva
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-slate-400 mt-0.5">
                                    Organizador: {res.organizer?.name || 'Colaborador'} ({res.attendees_count || 1} pessoas)
                                  </p>
                                </div>

                                {(isMine || canManage) && (
                                  <button
                                    onClick={() => handleCancelReservation(res.id)}
                                    className="p-1.5 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 rounded transition"
                                    title="Cancelar reserva"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MY RESERVATIONS */}
      {activeTab === 'my_reservations' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-blue-400" />
              Minhas Reservas de Salas Físicas
            </h3>

            {myReservations.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                Você ainda não possui nenhuma reserva de sala registrada.
              </div>
            ) : (
              <div className="divide-y divide-slate-800">
                {myReservations.map((res) => {
                  const sDate = new Date(res.start_time);
                  const eDate = new Date(res.end_time);

                  return (
                    <div
                      key={res.id}
                      className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h4 className="text-base font-bold text-white">{res.title}</h4>
                          <span
                            className={`px-2 py-0.5 text-xs font-semibold rounded ${
                              res.status === 'confirmed'
                                ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {res.status === 'confirmed' ? 'Confirmada' : 'Cancelada'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-2">
                          <span className="flex items-center gap-1 text-slate-300">
                            <Building2 className="w-3.5 h-3.5 text-blue-400" />
                            {res.room?.name || 'Sala'} ({res.company?.name || 'Filial'})
                          </span>

                          <span className="flex items-center gap-1 text-slate-300">
                            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                            {sDate.toLocaleDateString('pt-BR')}
                          </span>

                          <span className="flex items-center gap-1 font-mono text-amber-300">
                            <Clock className="w-3.5 h-3.5" />
                            {sDate.toLocaleTimeString('pt-BR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            -{' '}
                            {eDate.toLocaleTimeString('pt-BR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>

                          <span className="flex items-center gap-1 text-slate-400">
                            <Users className="w-3.5 h-3.5" />
                            {res.attendees_count} participante(s)
                          </span>
                        </div>

                        {res.description && (
                          <p className="text-xs text-slate-400 mt-2 bg-slate-950/60 p-2 rounded-lg border border-slate-800 max-w-xl">
                            {res.description}
                          </p>
                        )}
                      </div>

                      {res.status === 'confirmed' && (
                        <button
                          onClick={() => handleCancelReservation(res.id)}
                          className="px-3 py-1.5 bg-rose-950/60 hover:bg-rose-900 text-rose-300 text-xs font-semibold rounded-xl border border-rose-800/60 transition"
                        >
                          Cancelar Reserva
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: NOVA SALA VIRTUAL */}
      {showCreateVirtualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Video className="w-5 h-5 text-blue-400" />
                Criar Nova Sala Virtual
              </h3>
              <button
                onClick={() => setShowCreateVirtualModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-950/70 border border-rose-800 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateVirtualRoom} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nome da Sala *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Sala Comercial & Vendas, Reunião Semanal..."
                  value={vRoomForm.name}
                  onChange={(e) => setVRoomForm({ ...vRoomForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Categoria
                  </label>
                  <select
                    value={vRoomForm.category}
                    onChange={(e) =>
                      setVRoomForm({
                        ...vRoomForm,
                        category: e.target.value as VirtualMeetingRoom['category'],
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="geral">Geral / Equipe</option>
                    <option value="setor">Setorial</option>
                    <option value="ti">TI & Suporte</option>
                    <option value="diretoria">Diretoria / Confidencial</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Nível de Acesso Mínimo
                  </label>
                  <select
                    value={vRoomForm.min_role_level}
                    onChange={(e) =>
                      setVRoomForm({ ...vRoomForm, min_role_level: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="todos">Livre para Todos</option>
                    <option value="supervisor">Supervisor ou superior</option>
                    <option value="gerente">Gerente ou superior</option>
                    <option value="admin">Apenas Administrador</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Descrição da Finalidade (Opcional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Finalidade e orientações para os participantes..."
                  value={vRoomForm.description}
                  onChange={(e) => setVRoomForm({ ...vRoomForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateVirtualModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-900/40 transition"
                >
                  {submitting ? 'Salvando...' : 'Criar Sala Virtual'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVA SALA FÍSICA */}
      {showCreatePhysicalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-blue-400" />
                Cadastrar Sala Física de Reunião
              </h3>
              <button
                onClick={() => setShowCreatePhysicalModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-950/70 border border-rose-800 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {formError}
              </div>
            )}

            <form onSubmit={handleCreatePhysicalRoom} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nome da Sala *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Sala de Reunião 01, Auditório Matriz..."
                  value={pRoomForm.name}
                  onChange={(e) => setPRoomForm({ ...pRoomForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Filial / Empresa *
                  </label>
                  <select
                    required
                    value={pRoomForm.company_id}
                    onChange={(e) => setPRoomForm({ ...pRoomForm, company_id: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  >
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Capacidade (Pessoas)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={pRoomForm.capacity}
                    onChange={(e) =>
                      setPRoomForm({ ...pRoomForm, capacity: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Localização / Andar
                </label>
                <input
                  type="text"
                  placeholder="Ex: 2º Andar, Bloco B, ao lado da recepção"
                  value={pRoomForm.location_details}
                  onChange={(e) =>
                    setPRoomForm({ ...pRoomForm, location_details: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">
                  Equipamentos & Recursos Disponíveis
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {Object.entries(AMENITY_ICONS).map(([key, item]) => {
                    const isChecked = pRoomForm.amenities.includes(key);
                    return (
                      <label
                        key={key}
                        className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition ${
                          isChecked
                            ? 'bg-blue-950/40 border-blue-600 text-blue-200'
                            : 'bg-slate-800/60 border-slate-700 text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setPRoomForm({
                                ...pRoomForm,
                                amenities: [...pRoomForm.amenities, key],
                              });
                            } else {
                              setPRoomForm({
                                ...pRoomForm,
                                amenities: pRoomForm.amenities.filter((a) => a !== key),
                              });
                            }
                          }}
                          className="rounded text-blue-600"
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreatePhysicalModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-900/40 transition"
                >
                  {submitting ? 'Salvando...' : 'Cadastrar Sala'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RESERVA DE SALA FÍSICA */}
      {showReservationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-emerald-400" />
                Agendar Sala de Reunião
              </h3>
              <button
                onClick={() => setShowReservationModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-950/70 border border-rose-800 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateReservation} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Sala de Reunião *
                </label>
                <select
                  required
                  value={resForm.room_id}
                  onChange={(e) => {
                    const r = physicalRooms.find((room) => room.id === e.target.value);
                    setSelectedPhysicalRoom(r || null);
                    setResForm({ ...resForm, room_id: e.target.value });
                  }}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  {physicalRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.company?.name || 'Matriz'}) — Cap: {r.capacity} pess.
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Assunto da Reunião *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Alinhamento Semanal de Metas, Entrevista..."
                  value={resForm.title}
                  onChange={(e) => setResForm({ ...resForm, title: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Data *
                  </label>
                  <input
                    type="date"
                    required
                    value={resForm.date}
                    onChange={(e) => setResForm({ ...resForm, date: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Início *
                  </label>
                  <input
                    type="time"
                    required
                    value={resForm.start_time}
                    onChange={(e) => setResForm({ ...resForm, start_time: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Término *
                  </label>
                  <input
                    type="time"
                    required
                    value={resForm.end_time}
                    onChange={(e) => setResForm({ ...resForm, end_time: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Nº de Participantes
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={resForm.attendees_count}
                    onChange={(e) =>
                      setResForm({
                        ...resForm,
                        attendees_count: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="flex items-center pt-6">
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resForm.requires_it_support}
                      onChange={(e) =>
                        setResForm({
                          ...resForm,
                          requires_it_support: e.target.checked,
                        })
                      }
                      className="rounded text-blue-600"
                    />
                    <span>Requer apoio da TI para projeção/áudio</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Pauta / Observações Adicionais
                </label>
                <textarea
                  rows={2}
                  placeholder="Informações adicionais para a equipe..."
                  value={resForm.description}
                  onChange={(e) => setResForm({ ...resForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowReservationModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-md shadow-emerald-900/40 transition"
                >
                  {submitting ? 'Verificando...' : 'Confirmar Reserva'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
