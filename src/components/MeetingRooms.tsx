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
  Coffee,
  Download,
  Tablet,
  Share2,
  BarChart3,
  Timer,
  UserPlus,
  UserCheck,
  Radio,
  FileText,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type Company,
  type VirtualMeetingRoom,
  type PhysicalMeetingRoom,
  type PhysicalRoomReservation,
  type ExternalGuest,
  roleLabels,
  roleColors,
} from '@/lib/supabase';
import {
  hasPermission,
  canAccessMeetingRoom,
} from '@/lib/permissions';
import { useI18n } from '@/lib/i18n';
import { getVirtualRoomDisplay } from '@/lib/translations/meetings';

interface MeetingRoomsProps {
  currentEmployee: Employee | null;
  employees?: Employee[];
  companies?: Company[];
  initialActiveSlug?: string | null;
  initialActiveName?: string | null;
  initialTab?: TabType;
  onClearInitialRoom?: () => void;
}

type TabType = 'virtual' | 'physical' | 'my_reservations' | 'metrics';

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
  initialActiveSlug,
  initialActiveName,
  initialTab,
  onClearInitialRoom,
}: MeetingRoomsProps) {
  const { t, locale } = useI18n();
  const [activeTab, setActiveTab] = useState<TabType>(initialTab || 'virtual');
  const [loading, setLoading] = useState(true);

  // Data States
  const [virtualRooms, setVirtualRooms] = useState<VirtualMeetingRoom[]>([]);
  const [physicalRooms, setPhysicalRooms] = useState<PhysicalMeetingRoom[]>([]);
  const [reservations, setReservations] = useState<PhysicalRoomReservation[]>([]);
  const [companies, setCompanies] = useState<Company[]>(externalCompanies);

  // Active Video Call State (Órbita Meet)
  const [activeVideoRoom, setActiveVideoRoom] = useState<VirtualMeetingRoom | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Door Display (Totem / Tablet Mode) State
  const [activeDoorRoom, setActiveDoorRoom] = useState<PhysicalMeetingRoom | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Direct In-App Video Deep Link Handler
  useEffect(() => {
    if (initialActiveSlug) {
      const existing = virtualRooms.find((r) => r.slug === initialActiveSlug);
      if (existing) {
        setActiveVideoRoom(existing);
      } else {
        setActiveVideoRoom({
          id: `dynamic-${initialActiveSlug}`,
          name: initialActiveName || 'Reunião Órbita Meet',
          slug: initialActiveSlug,
          category: 'agenda',
          is_permanent: false,
          min_role_level: 'todos',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          description: 'Sala de reunião virtual Órbita Meet sincronizada.',
        });
      }
      if (initialTab) {
        setActiveTab(initialTab);
      }
      onClearInitialRoom?.();
    }
  }, [initialActiveSlug, initialActiveName, initialTab, virtualRooms, onClearInitialRoom]);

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

  // Form States - Reserva Avançada
  const [resForm, setResForm] = useState({
    room_id: '',
    title: '',
    description: '',
    meeting_minutes: '', // ATA Prévia / Pauta da Reunião
    date: new Date().toISOString().split('T')[0],
    start_time: '09:00',
    end_time: '10:00',
    attendees_count: 2,
    attendee_ids: [] as string[],
    external_guests: [] as ExternalGuest[],
    requires_it_support: false,
    it_support_notes: '',
    requires_coffee_break: false,
    coffee_break_notes: '',
    generate_virtual_room: true,
    notes: '',
  });

  // Modal ATA da Reunião
  const [showMinutesModal, setShowMinutesModal] = useState(false);
  const [editingMinutesReservation, setEditingMinutesReservation] = useState<PhysicalRoomReservation | null>(null);
  const [minutesText, setMinutesText] = useState('');
  const [savingMinutes, setSavingMinutes] = useState(false);

  // Temporary state for adding an external guest
  const [tempGuest, setTempGuest] = useState<ExternalGuest>({
    name: '',
    document: '',
    company: '',
  });
  const [attendeeSearch, setAttendeeSearch] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canManage = hasPermission(currentEmployee?.role, 'manage_meeting_rooms');

  // Check if an employee is currently in an active meeting or has an overlapping reservation
  const isEmployeeBusyAtTime = useCallback(
    (empId: string, date: string, startTime: string, endTime: string) => {
      const targetStart = new Date(`${date}T${startTime}:00`).getTime();
      const targetEnd = new Date(`${date}T${endTime}:00`).getTime();

      return reservations.find((res) => {
        if (res.status === 'cancelled') return false;
        const isParticipant =
          res.organizer_id === empId || (res.attendee_ids && res.attendee_ids.includes(empId));
        if (!isParticipant) return false;
        const s = new Date(res.start_time).getTime();
        const e = new Date(res.end_time).getTime();
        return (
          (targetStart >= s && targetStart < e) ||
          (targetEnd > s && targetEnd <= e) ||
          (targetStart <= s && targetEnd >= e)
        );
      });
    },
    [reservations]
  );

  // Live timer for Door Display and status calculations
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Unified Load Data (Loads physical rooms, virtual rooms, reservations, AND calendar events)
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [
        { data: vRooms, error: vErr },
        { data: pRooms, error: pErr },
        { data: resData, error: rErr },
        { data: compData, error: cErr },
        { data: eventsData, error: eErr },
        { data: attendeesData, error: aErr },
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
        supabase.from('events').select('*, creator:employees(*)').order('start_time', { ascending: true }),
        supabase.from('event_attendees').select('*, employee:employees(*)'),
      ]);

      if (vErr) console.warn('Aviso ao carregar salas virtuais:', vErr.message);
      if (pErr) console.warn('Aviso ao carregar salas físicas:', pErr.message);
      if (rErr) console.warn('Aviso ao carregar reservas:', rErr.message);

      // Merge reservations and calendar events into a unified list
      const existingReservations = (resData || []) as PhysicalRoomReservation[];
      const dynamicReservations: PhysicalRoomReservation[] = [];

      (eventsData || []).forEach((ev: any) => {
        const alreadyLinked = existingReservations.some(
          (r) =>
            (r.notes && r.notes.includes(`[EVENT_ID:${ev.id}]`)) ||
            (ev.description && ev.description.includes(`[RES_ID:${r.id}]`)) ||
            (r.title === ev.title && r.start_time === ev.start_time)
        );

        if (!alreadyLinked) {
          const evAttendees = (attendeesData || [])
            .filter((a: any) => a.event_id === ev.id)
            .map((a: any) => a.employee_id);

          const isMeet =
            ev.location &&
            (ev.location.includes('http') ||
              ev.location.includes('meet.jit.si') ||
              ev.location.toLowerCase().includes('meet'));

          dynamicReservations.push({
            id: ev.id,
            organizer_id: ev.created_by,
            organizer: ev.creator || employees.find((e) => e.id === ev.created_by),
            title: ev.title.replace(/^📅 Reunião:\s*/, ''),
            description: ev.description,
            virtual_room_url: isMeet && ev.location.startsWith('http') ? ev.location : null,
            start_time: ev.start_time,
            end_time:
              ev.end_time ||
              new Date(new Date(ev.start_time).getTime() + 60 * 60 * 1000).toISOString(),
            status: 'confirmed',
            attendees_count: evAttendees.length + 1,
            attendee_ids: evAttendees,
            meeting_type: isMeet ? 'virtual' : 'presencial',
            meeting_minutes: ev.description,
            check_in_status: 'pending',
            created_at: ev.created_at || new Date().toISOString(),
            updated_at: ev.updated_at || new Date().toISOString(),
            notes: `[EVENT_ID:${ev.id}]`,
          });
        }
      });

      const unifiedReservations = [...existingReservations, ...dynamicReservations];
      setReservations(unifiedReservations);

      // Merge virtual rooms with all meetings that have Órbita Meet URLs
      const existingVR = (vRooms || []) as VirtualMeetingRoom[];
      const dynamicVR: VirtualMeetingRoom[] = [];
      const now = new Date().getTime();
      const ONE_HOUR_MS = 60 * 60 * 1000;

      unifiedReservations.forEach((r) => {
        if (r.virtual_room_url && r.virtual_room_url.includes('meet.jit.si/')) {
          const slug = r.virtual_room_url
            .split('meet.jit.si/')[1]
            .split('#')[0]
            .split('?')[0];

          // Horário de término da reunião: r.end_time ou 1h após start_time
          const endTimeMs = r.end_time
            ? new Date(r.end_time).getTime()
            : new Date(r.start_time).getTime() + ONE_HOUR_MS;

          // A sala dinâmica da agenda expira exatamente 1 hora após o término da reunião
          const expiresAtMs = endTimeMs + ONE_HOUR_MS;
          const expiresAtIso = new Date(expiresAtMs).toISOString();

          // Se a reunião terminou há mais de 1 hora, a sala não aparece mais no Órbita Meet
          if (now > expiresAtMs) {
            return;
          }

          if (
            slug &&
            !existingVR.some((v) => v.slug === slug) &&
            !dynamicVR.some((v) => v.slug === slug)
          ) {
            dynamicVR.push({
              id: `dynamic-${slug}`,
              name: `📅 ${r.title}`,
              slug,
              category: 'agenda',
              is_permanent: false,
              min_role_level: 'todos',
              description: `Reunião Órbita Meet: ${r.title} (${new Date(r.start_time).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })})`,
              created_at: r.start_time,
              updated_at: r.updated_at || r.start_time,
              expires_at: expiresAtIso,
            });
          }
        }
      });

      setVirtualRooms([...existingVR, ...dynamicVR]);
      if (pRooms) setPhysicalRooms(pRooms as PhysicalMeetingRoom[]);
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
  }, [employees]);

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
    const targetRoom = room || physicalRooms[0];
    if (targetRoom) {
      setSelectedPhysicalRoom(targetRoom);
      setResForm((prev) => ({
        ...prev,
        room_id: targetRoom.id,
      }));
    }
    setFormError(null);
    setShowReservationModal(true);
  };

  // Toggle Attendee in Reservation Form
  const handleToggleAttendee = (empId: string) => {
    setResForm((prev) => {
      const exists = prev.attendee_ids.includes(empId);
      const nextIds = exists
        ? prev.attendee_ids.filter((id) => id !== empId)
        : [...prev.attendee_ids, empId];
      return {
        ...prev,
        attendee_ids: nextIds,
        attendees_count: Math.max(1, nextIds.length + 1 + prev.external_guests.length),
      };
    });
  };

  // Add External Guest
  const handleAddExternalGuest = () => {
    if (!tempGuest.name.trim()) return;
    setResForm((prev) => {
      const nextGuests = [...prev.external_guests, { ...tempGuest, name: tempGuest.name.trim() }];
      return {
        ...prev,
        external_guests: nextGuests,
        attendees_count: Math.max(1, prev.attendee_ids.length + 1 + nextGuests.length),
      };
    });
    setTempGuest({ name: '', document: '', company: '' });
  };

  // Remove External Guest
  const handleRemoveExternalGuest = (index: number) => {
    setResForm((prev) => {
      const nextGuests = prev.external_guests.filter((_, i) => i !== index);
      return {
        ...prev,
        external_guests: nextGuests,
        attendees_count: Math.max(1, prev.attendee_ids.length + 1 + nextGuests.length),
      };
    });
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
      const virtualRoomUrl = resForm.generate_virtual_room
        ? `https://meet.jit.si/orbita-reuniao-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`
        : null;

      const { data: newRes, error } = await supabase
        .from('physical_room_reservations')
        .insert([
          {
            room_id: resForm.room_id,
            company_id: room.company_id,
            organizer_id: currentEmployee.id,
            title: resForm.title.trim(),
            description: resForm.description.trim() || null,
            meeting_minutes: resForm.meeting_minutes.trim() || null,
            start_time: startDateTime.toISOString(),
            end_time: endDateTime.toISOString(),
            status: 'confirmed',
            attendees_count: Number(resForm.attendees_count) || 1,
            attendee_ids: resForm.attendee_ids,
            external_guests: resForm.external_guests,
            requires_it_support: resForm.requires_it_support,
            it_support_notes: resForm.it_support_notes.trim() || null,
            requires_coffee_break: resForm.requires_coffee_break,
            coffee_break_notes: resForm.coffee_break_notes.trim() || null,
            virtual_room_url: virtualRoomUrl,
            notes: resForm.notes.trim() || null,
            check_in_status: 'pending',
          },
        ])
        .select('*')
        .single();

      if (error) throw error;

      // In-app notifications to invitees
      if (resForm.attendee_ids.length > 0) {
        const notifInserts = resForm.attendee_ids
          .filter((id) => id !== currentEmployee.id)
          .map((empId) => ({
            employee_id: empId,
            title: `📅 Convite de Reunião: ${resForm.title.trim()}`,
            message: `${currentEmployee.name} convidou você para a reunião "${resForm.title.trim()}" na ${room.name} em ${new Date(startDateTime).toLocaleDateString('pt-BR')} às ${resForm.start_time}.`,
            type: 'meeting',
            link: '/meeting-rooms',
            read: false,
          }));

        if (notifInserts.length > 0) {
          await supabase.from('notifications').insert(notifInserts);
        }
      }

      setShowReservationModal(false);
      setResForm({
        room_id: '',
        title: '',
        description: '',
        meeting_minutes: '',
        date: new Date().toISOString().split('T')[0],
        start_time: '09:00',
        end_time: '10:00',
        attendees_count: 2,
        attendee_ids: [],
        external_guests: [],
        requires_it_support: false,
        it_support_notes: '',
        requires_coffee_break: false,
        coffee_break_notes: '',
        generate_virtual_room: true,
        notes: '',
      });
      await loadData();
      alert('Reserva de sala confirmada com sucesso! Convites enviados para os participantes.');
    } catch (err: any) {
      setFormError(err.message || 'Erro ao realizar reserva.');
    } finally {
      setSubmitting(false);
    }
  };

  // Check-in Handler
  const handleCheckIn = async (reservation: PhysicalRoomReservation) => {
    try {
      const now = new Date().toISOString();
      const { error } = await supabase
        .from('physical_room_reservations')
        .update({
          checked_in_at: now,
          check_in_status: 'checked_in',
        })
        .eq('id', reservation.id);

      if (error) throw error;
      await loadData();
      alert('Check-in presencial confirmado com sucesso! A sala está oficializada em uso.');
    } catch (err: any) {
      alert('Erro ao realizar check-in: ' + err.message);
    }
  };

  // Quick Book from Door Display / Tablet
  const handleQuickBookDoor = async (room: PhysicalMeetingRoom, durationMinutes: number) => {
    if (!currentEmployee) {
      alert('Faça login no sistema para realizar uma reserva rápida.');
      return;
    }

    const now = new Date();
    const end = new Date(now.getTime() + durationMinutes * 60000);

    try {
      const { error } = await supabase.from('physical_room_reservations').insert([
        {
          room_id: room.id,
          company_id: room.company_id,
          organizer_id: currentEmployee.id,
          title: `Reunião Rápida (${currentEmployee.name})`,
          description: `Reserva express de ${durationMinutes} min iniciada direto pelo Display de Porta.`,
          start_time: now.toISOString(),
          end_time: end.toISOString(),
          status: 'confirmed',
          attendees_count: 2,
          checked_in_at: now.toISOString(),
          check_in_status: 'checked_in',
        },
      ]);

      if (error) throw error;
      await loadData();
      alert(`Sala "${room.name}" reservada com sucesso por ${durationMinutes} minutos!`);
    } catch (err: any) {
      alert('Não foi possível reservar: ' + (err.message || 'Conflito de horário com outra reunião.'));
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

  // Conclude Meeting Early (Liberar Sala)
  const handleConcludeEarly = async (resId: string) => {
    if (!confirm('Deseja encerrar esta reunião agora e liberar a sala para outros colaboradores?')) return;
    try {
      const now = new Date().toISOString();
      const { error } = await supabase
        .from('physical_room_reservations')
        .update({
          end_time: now,
          status: 'completed',
          check_in_status: 'completed',
        })
        .eq('id', resId);

      if (error) throw error;
      await loadData();
      alert('Reunião finalizada com sucesso! A sala já está livre.');
    } catch (err: any) {
      alert('Erro ao finalizar reunião: ' + err.message);
    }
  };

  // Open ATA Modal
  const handleOpenMinutesModal = (res: PhysicalRoomReservation) => {
    setEditingMinutesReservation(res);
    setMinutesText(res.meeting_minutes || '');
    setShowMinutesModal(true);
  };

  // Save ATA da Reunião
  const handleSaveMinutes = async () => {
    if (!editingMinutesReservation) return;
    setSavingMinutes(true);
    try {
      const { error } = await supabase
        .from('physical_room_reservations')
        .update({
          meeting_minutes: minutesText.trim() || null,
        })
        .eq('id', editingMinutesReservation.id);

      if (error) throw error;

      setShowMinutesModal(false);
      setEditingMinutesReservation(null);
      await loadData();
      alert('ATA da reunião salva e sincronizada com sucesso!');
    } catch (err: any) {
      alert('Erro ao salvar ATA: ' + err.message);
    } finally {
      setSavingMinutes(false);
    }
  };

  // Export to .ics (Google Calendar, Outlook, Apple Calendar)
  const handleExportICS = (res: PhysicalRoomReservation) => {
    const formatICSDate = (d: Date) =>
      d.toISOString().replace(/-|:|\.\d\d\d/g, '');

    const start = formatICSDate(new Date(res.start_time));
    const end = formatICSDate(new Date(res.end_time));
    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Órbita Intranet//Salas de Reunião//PT',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:orbita-meeting-${res.id}@orbita.com`,
      `SUMMARY:${res.title}`,
      `DESCRIPTION:${(res.description || 'Reunião agendada via Órbita Intranet').replace(/\n/g, '\\n')}${
        res.virtual_room_url ? `\\n\\nLink Vídeo Híbrido: ${res.virtual_room_url}` : ''
      }`,
      `LOCATION:${res.room?.name || 'Sala de Reunião'} - ${res.company?.name || 'Matriz'} (${res.room?.location_details || ''})`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `reuniao-${res.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Copy Formatted Invitation for WhatsApp / Teams
  const handleCopyFormattedInvite = (res: PhysicalRoomReservation) => {
    const sDate = new Date(res.start_time);
    const eDate = new Date(res.end_time);
    const text = [
      `📅 *CONVITE DE REUNIÃO — ÓRBITA*`,
      `📌 *Assunto:* ${res.title}`,
      `🏢 *Local:* ${res.room?.name || 'Sala de Reunião'} (${res.company?.name || 'Filial'})`,
      res.room?.location_details ? `📍 *Localização:* ${res.room.location_details}` : null,
      `🗓️ *Data:* ${sDate.toLocaleDateString('pt-BR')}`,
      `⏰ *Horário:* ${sDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} às ${eDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
      `👤 *Organizador:* ${res.organizer?.name || 'Colaborador'}`,
      res.attendees_count ? `👥 *Participantes esperados:* ${res.attendees_count}` : null,
      res.virtual_room_url ? `💻 *Link Vídeo Híbrido (Órbita Meet):* ${res.virtual_room_url}` : null,
      res.requires_coffee_break ? `☕ *Coffee Break:* Solicitado` : null,
      res.description ? `📝 *Observações:* ${res.description}` : null,
      res.meeting_minutes ? `\n📋 *ATA Prévia / Pauta:*\n${res.meeting_minutes}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(text);
    alert('Convite formatado copiado! Você pode colar no WhatsApp, E-mail ou Teams.');
  };

  // Active (unexpired) Virtual Rooms
  const activeVirtualRooms = useMemo(() => {
    const now = currentTime.getTime();
    return virtualRooms.filter((room) => {
      if (room.expires_at) {
        const exp = new Date(room.expires_at).getTime();
        if (now > exp) return false;
      }
      return true;
    });
  }, [virtualRooms, currentTime]);

  // Filtered Virtual Rooms
  const filteredVirtualRooms = useMemo(() => {
    return activeVirtualRooms.filter((room) => {
      const matchesSearch =
        room.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (room.description && room.description.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesCategory = categoryFilter === 'todos' || room.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [activeVirtualRooms, searchQuery, categoryFilter]);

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

  // User's Reservations (Organized by me or where I am an attendee)
  const myReservations = useMemo(() => {
    if (!currentEmployee) return [];
    return reservations.filter(
      (res) =>
        res.organizer_id === currentEmployee.id ||
        (res.attendee_ids && res.attendee_ids.includes(currentEmployee.id))
    );
  }, [reservations, currentEmployee]);

  // Today's Reservations for active date
  const selectedDateReservations = useMemo(() => {
    return reservations.filter((res) => {
      const resDate = new Date(res.start_time).toISOString().split('T')[0];
      return resDate === selectedDate && res.status !== 'cancelled';
    });
  }, [reservations, selectedDate]);

  // Active meeting for a room right now
  const getCurrentMeetingForRoom = useCallback(
    (roomId: string) => {
      const now = currentTime.getTime();
      return reservations.find((res) => {
        if (res.room_id !== roomId || res.status === 'cancelled' || res.status === 'completed')
          return false;
        const start = new Date(res.start_time).getTime();
        const end = new Date(res.end_time).getTime();
        return now >= start && now < end;
      });
    },
    [reservations, currentTime]
  );

  // Next meeting for a room today
  const getNextMeetingForRoom = useCallback(
    (roomId: string) => {
      const now = currentTime.getTime();
      return reservations.find((res) => {
        if (res.room_id !== roomId || res.status === 'cancelled' || res.status === 'completed')
          return false;
        const start = new Date(res.start_time).getTime();
        return start > now;
      });
    },
    [reservations, currentTime]
  );

  // Metrics calculation
  const metrics = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const todayRes = reservations.filter(
      (r) => r.start_time.startsWith(todayStr) && r.status !== 'cancelled'
    );
    const confirmedCount = todayRes.length;
    const coffeeCount = todayRes.filter((r) => r.requires_coffee_break).length;
    const itSupportCount = todayRes.filter((r) => r.requires_it_support).length;
    const hybridCount = todayRes.filter((r) => r.virtual_room_url).length;

    // Total hours today
    let totalMinutes = 0;
    todayRes.forEach((r) => {
      const s = new Date(r.start_time).getTime();
      const e = new Date(r.end_time).getTime();
      totalMinutes += Math.max(0, (e - s) / 60000);
    });

    const totalHours = (totalMinutes / 60).toFixed(1);

    return {
      confirmedCount,
      coffeeCount,
      itSupportCount,
      hybridCount,
      totalHours,
    };
  }, [reservations]);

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
                  {t('meetings.title')}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  {t('meetings.connectedBadge')}
                </span>
              </div>
              <p className="text-sm text-slate-400 mt-1">
                {t('meetings.subtitle')}
              </p>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleStartInstantMeeting}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-900/30 transition-all hover:scale-[1.02] cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {t('meetings.actions.instantMeeting')}
            </button>

            <button
              onClick={() => handleOpenReservation()}
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-blue-900/30 transition-all hover:scale-[1.02] cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4" />
              {t('meetings.actions.bookPhysical')}
            </button>

            {canManage && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowCreateVirtualModal(true)}
                  className="flex items-center gap-1.5 px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition cursor-pointer"
                  title="Criar sala virtual"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t('meetings.actions.newVirtual')}
                </button>
                <button
                  onClick={() => setShowCreatePhysicalModal(true)}
                  className="flex items-center gap-1.5 px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition cursor-pointer"
                  title="Cadastrar sala física"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  {t('meetings.actions.newPhysical')}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap items-center gap-2 mt-6 pt-4 border-t border-slate-800/80">
          <button
            onClick={() => setActiveTab('virtual')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              activeTab === 'virtual'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Video className="w-4 h-4" />
            {t('meetings.tabs.virtual')}
            <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-xs bg-black/30 text-slate-200">
              {activeVirtualRooms.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('physical')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              activeTab === 'physical'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Building2 className="w-4 h-4" />
            {t('meetings.tabs.physical')}
            <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-xs bg-black/30 text-slate-200">
              {physicalRooms.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('my_reservations')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              activeTab === 'my_reservations'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Calendar className="w-4 h-4" />
            {t('meetings.tabs.myReservations')}
            {myReservations.length > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-xs bg-indigo-500/40 text-indigo-200 font-bold">
                {myReservations.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('metrics')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              activeTab === 'metrics'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            {t('meetings.tabs.metrics')}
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
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 transition cursor-pointer"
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
                className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-rose-900/40 transition cursor-pointer"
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
                placeholder={t('meetings.virtual.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              <span className="text-xs text-slate-400 font-medium">{t('meetings.virtual.categoryLabel')}</span>
              {[
                { id: 'todos', label: t('meetings.virtual.categories.todos') },
                { id: 'agenda', label: `📅 ${t('meetings.virtual.categories.agenda')}` },
                { id: 'geral', label: t('meetings.virtual.categories.geral') },
                { id: 'setor', label: t('meetings.virtual.categories.setor') },
                { id: 'ti', label: t('meetings.virtual.categories.ti') },
                { id: 'diretoria', label: t('meetings.virtual.categories.diretoria') },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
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
              {t('common.loading')}
            </div>
          ) : filteredVirtualRooms.length === 0 ? (
            <div className="py-16 text-center bg-slate-900/60 border border-slate-800 rounded-2xl p-8">
              <Video className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-base font-bold text-white">{t('meetings.virtual.emptyTitle')}</h3>
              <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
                {t('meetings.virtual.emptyDesc')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredVirtualRooms.map((room) => {
                const hasAccess = canAccessMeetingRoom(currentEmployee?.role, room.min_role_level);
                const isRestricted = room.min_role_level && room.min_role_level !== 'todos';
                const isCurrentActive = activeVideoRoom?.id === room.id;
                const display = getVirtualRoomDisplay(room, t);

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
                            {t('meetings.virtual.openAccess')}
                          </span>
                        )}
                      </div>

                      {/* Room Info */}
                      <h3 className="text-lg font-bold text-white group-hover:text-blue-400 transition-colors">
                        {display.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2 min-h-[32px]">
                        {display.desc || room.description || 'Sala corporativa virtual disponível para reuniões e alinhamentos.'}
                      </p>
                    </div>

                    {/* Action Footer */}
                    <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleCopyLink(room.slug)}
                          className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs transition border border-slate-700 cursor-pointer"
                          title={t('meetings.virtual.copyLink')}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>

                        {canManage && room.is_permanent && (
                          <button
                            onClick={() => handleDeleteVirtualRoom(room.id, room.name)}
                            className="p-2 bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 rounded-xl text-xs transition border border-slate-700 hover:border-rose-800/50 cursor-pointer"
                            title={t('meetings.virtual.deleteRoom')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {hasAccess ? (
                        <button
                          onClick={() => handleEnterVirtualRoom(room)}
                          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-900/30 transition hover:scale-[1.02] cursor-pointer"
                        >
                          <Video className="w-3.5 h-3.5" />
                          {t('meetings.virtual.joinMeeting')}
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
                <span className="text-xs font-medium text-slate-300">{t('meetings.physical.filterCompany')}</span>
                <select
                  value={selectedCompanyId}
                  onChange={(e) => setSelectedCompanyId(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="todos">{t('meetings.physical.allCompanies')} ({physicalRooms.length})</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-medium text-slate-300">{t('calendar.form.fieldDate')}:</span>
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
              className="w-full md:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-900/40 transition cursor-pointer"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              {t('meetings.actions.bookPhysical')}
            </button>
          </div>

          {/* Physical Rooms Grid */}
          {loading ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              {t('common.loading')}
            </div>
          ) : filteredPhysicalRooms.length === 0 ? (
            <div className="py-16 text-center bg-slate-900/60 border border-slate-800 rounded-2xl p-8">
              <Building2 className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-base font-bold text-white">{t('meetings.physical.emptyTitle')}</h3>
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
                const currentMeeting = getCurrentMeetingForRoom(room.id);
                const nextMeeting = getNextMeetingForRoom(room.id);

                return (
                  <div
                    key={room.id}
                    className={`bg-slate-900 border rounded-2xl p-6 shadow-xl space-y-5 transition-all ${
                      currentMeeting
                        ? 'border-amber-500/40 shadow-amber-950/20'
                        : 'border-slate-800 hover:border-blue-500/30'
                    }`}
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-lg font-bold text-white">{room.name}</h3>
                          <span className="px-2 py-0.5 bg-blue-500/20 text-blue-300 text-xs rounded border border-blue-500/30">
                            {t('meetings.physical.capacity', { count: room.capacity })}
                          </span>
                          {currentMeeting ? (
                            <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold rounded-full animate-pulse flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                              {t('meetings.physical.occupiedNow')}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold rounded-full flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                              {t('meetings.physical.availableNow')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-500" />
                          {room.location_details || 'Localização padrão'} •{' '}
                          <strong className="text-slate-300">
                            {room.company?.name || 'Matriz'}
                          </strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setActiveDoorRoom(room)}
                          className="px-3 py-1.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 hover:text-white text-xs font-semibold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                          title={t('meetings.physical.doorDisplay')}
                        >
                          <Tablet className="w-3.5 h-3.5 text-indigo-400" />
                          Totem
                        </button>

                        <button
                          onClick={() => handleOpenReservation(room)}
                          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-sm transition cursor-pointer"
                        >
                          {t('meetings.physical.bookRoom')}
                        </button>
                      </div>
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
                            const isLiveNow =
                              currentTime.getTime() >= new Date(res.start_time).getTime() &&
                              currentTime.getTime() < new Date(res.end_time).getTime();

                            return (
                              <div
                                key={res.id}
                                className={`p-2.5 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition ${
                                  isLiveNow
                                    ? 'bg-amber-950/30 border-amber-600/50 text-amber-200'
                                    : isMine
                                    ? 'bg-blue-950/40 border-blue-700/50 text-blue-200'
                                    : 'bg-slate-900 border-slate-800 text-slate-300'
                                }`}
                              >
                                <div>
                                  <div className="font-semibold text-white flex items-center gap-2 flex-wrap">
                                    <span className="text-amber-400 font-mono">
                                      {startTime} - {endTime}
                                    </span>
                                    • {res.title}
                                    {isLiveNow && (
                                      <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                                        Em andamento
                                      </span>
                                    )}
                                    {isMine && (
                                      <span className="px-1.5 py-0.2 rounded bg-blue-500/30 text-blue-200 text-[10px]">
                                        Minha Reserva
                                      </span>
                                    )}
                                    {res.requires_coffee_break && (
                                      <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[10px] flex items-center gap-0.5">
                                        <Coffee className="w-2.5 h-2.5" /> Café
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-slate-400 mt-0.5">
                                    Organizador: {res.organizer?.name || 'Colaborador'} ({res.attendees_count || 1} pessoas)
                                  </p>
                                </div>

                                <div className="flex items-center gap-1 self-end sm:self-auto">
                                  {res.virtual_room_url && (
                                    <a
                                      href={res.virtual_room_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="p-1.5 bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white rounded-lg transition"
                                      title="Entrar na chamada de vídeo híbrida"
                                    >
                                      <Video className="w-3.5 h-3.5" />
                                    </a>
                                  )}

                                  <button
                                    onClick={() => handleCopyFormattedInvite(res)}
                                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition cursor-pointer"
                                    title="Copiar convite para WhatsApp/Teams"
                                  >
                                    <Share2 className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    onClick={() => handleExportICS(res)}
                                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition cursor-pointer"
                                    title="Exportar para Google Agenda / Outlook (.ics)"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>

                                  {(isMine || canManage) && (
                                    <button
                                      onClick={() => handleCancelReservation(res.id)}
                                      className="p-1.5 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 rounded transition cursor-pointer"
                                      title="Cancelar reserva"
                                    >
                                      <X className="w-3.5 h-3.5" />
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
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MY RESERVATIONS & ATTENDANCES */}
      {activeTab === 'my_reservations' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-blue-400" />
                Minhas Reuniões & Convites ({myReservations.length})
              </h3>
              <button
                onClick={() => handleOpenReservation()}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                + Nova Reserva
              </button>
            </div>

            {myReservations.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                Você ainda não possui nenhuma reunião agendada ou convite ativo.
              </div>
            ) : (
              <div className="divide-y divide-slate-800">
                {myReservations.map((res) => {
                  const sDate = new Date(res.start_time);
                  const eDate = new Date(res.end_time);
                  const isMine = res.organizer_id === currentEmployee?.id;
                  const isLive =
                    currentTime.getTime() >= sDate.getTime() && currentTime.getTime() < eDate.getTime();
                  const isPast = currentTime.getTime() >= eDate.getTime();

                  return (
                    <div
                      key={res.id}
                      className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h4 className="text-base font-bold text-white">{res.title}</h4>
                          <span
                            className={`px-2 py-0.5 text-xs font-semibold rounded ${
                              res.status === 'completed'
                                ? 'bg-slate-800 text-slate-300'
                                : res.status === 'confirmed'
                                ? isLive
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse'
                                  : 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60'
                                : 'bg-rose-950/80 text-rose-300'
                            }`}
                          >
                            {res.status === 'completed'
                              ? 'Concluída'
                              : res.status === 'confirmed'
                              ? isLive
                                ? 'Em Andamento'
                                : 'Confirmada'
                              : 'Cancelada'}
                          </span>

                          {res.check_in_status === 'checked_in' ? (
                            <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold rounded-md flex items-center gap-1">
                              <UserCheck className="w-3 h-3" /> Check-in Realizado
                            </span>
                          ) : (
                            res.status === 'confirmed' &&
                            !isPast && (
                              <span className="px-2 py-0.5 bg-slate-800 text-slate-400 text-[10px] font-medium rounded-md">
                                Aguardando Início
                              </span>
                            )
                          )}

                          {!isMine && (
                            <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-bold rounded-md">
                              Convidado
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                          <span className="flex items-center gap-1 text-slate-300">
                            <Building2 className="w-3.5 h-3.5 text-blue-400" />
                            {res.room?.name || 'Sala'} ({res.company?.name || 'Filial'})
                          </span>

                          <span className="flex items-center gap-1 text-slate-300">
                            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                            {sDate.toLocaleDateString('pt-BR')}
                          </span>

                          <span className="flex items-center gap-1 font-mono text-amber-300 font-bold">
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

                          {res.requires_coffee_break && (
                            <span className="flex items-center gap-1 text-amber-300">
                              <Coffee className="w-3.5 h-3.5" /> Coffee Break
                            </span>
                          )}

                          {res.requires_it_support && (
                            <span className="flex items-center gap-1 text-cyan-300">
                              <Laptop className="w-3.5 h-3.5" /> Apoio de TI
                            </span>
                          )}
                        </div>

                        {res.description && (
                          <p className="text-xs text-slate-400 bg-slate-950/60 p-2.5 rounded-lg border border-slate-800 max-w-2xl">
                            {res.description}
                          </p>
                        )}

                        {res.meeting_minutes && (
                          <div className="bg-slate-950/80 p-3 rounded-xl border border-blue-900/50 text-xs max-w-2xl space-y-1.5 shadow-sm">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-blue-400 flex items-center gap-1.5 text-[11px]">
                                <FileText className="w-3.5 h-3.5 text-blue-400" /> ATA Prévia / Pauta da Reunião:
                              </span>
                              <button
                                onClick={() => handleOpenMinutesModal(res)}
                                className="text-[10px] text-blue-300 hover:text-white font-semibold underline cursor-pointer"
                              >
                                Editar ATA
                              </button>
                            </div>
                            <p className="text-slate-300 whitespace-pre-wrap font-mono text-[11px] pl-5 leading-relaxed">
                              {res.meeting_minutes}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Action buttons */}
                      <div className="flex flex-wrap items-center gap-2">
                        {res.status === 'confirmed' && res.check_in_status !== 'checked_in' && !isPast && (
                          <button
                            onClick={() => handleCheckIn(res)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t('meetings.myReservations.checkIn')}
                          </button>
                        )}

                        {res.virtual_room_url && (
                          <a
                            href={res.virtual_room_url}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5"
                          >
                            <Video className="w-3.5 h-3.5" />
                            {t('meetings.myReservations.joinHybrid')}
                          </a>
                        )}

                        <button
                          onClick={() => handleOpenMinutesModal(res)}
                          className="px-2.5 py-1.5 bg-blue-950/60 hover:bg-blue-900/80 text-blue-300 text-xs font-semibold rounded-xl border border-blue-800/60 transition flex items-center gap-1 cursor-pointer"
                          title={t('meetings.myReservations.editMinutes')}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          {t('meetings.myReservations.editMinutes')}
                        </button>

                        <button
                          onClick={() => handleCopyFormattedInvite(res)}
                          className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700 transition flex items-center gap-1 cursor-pointer"
                          title={t('meetings.myReservations.copyFormattedInvite')}
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          {t('meetings.myReservations.copyFormattedInvite')}
                        </button>

                        <button
                          onClick={() => handleExportICS(res)}
                          className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700 transition flex items-center gap-1 cursor-pointer"
                          title={t('meetings.myReservations.downloadIcs')}
                        >
                          <Download className="w-3.5 h-3.5" />
                          .ICS
                        </button>

                        {isLive && isMine && (
                          <button
                            onClick={() => handleConcludeEarly(res.id)}
                            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded-xl transition cursor-pointer"
                          >
                            {t('meetings.myReservations.endMeeting')}
                          </button>
                        )}

                        {res.status === 'confirmed' && isMine && !isPast && (
                          <button
                            onClick={() => handleCancelReservation(res.id)}
                            className="px-3 py-1.5 bg-rose-950/60 hover:bg-rose-900 text-rose-300 text-xs font-semibold rounded-xl border border-rose-800/60 transition cursor-pointer"
                          >
                            {t('meetings.modals.cancel')}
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

      {/* TAB 4: METRICS & REPORTS */}
      {activeTab === 'metrics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 shadow-lg flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-400 text-[10px] sm:text-xs font-medium gap-1">
                <span className="truncate">{t('meetings.metrics.confirmedBookings')}</span>
                <CalendarCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-400 shrink-0" />
              </div>
              <div>
                <p className="text-base sm:text-2xl font-extrabold text-white mt-1 sm:mt-2">{metrics.confirmedCount}</p>
                <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 truncate">{t('meetings.metrics.confirmedBookings')}</p>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 shadow-lg flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-400 text-[10px] sm:text-xs font-medium gap-1">
                <span className="truncate">{t('meetings.metrics.totalHours')}</span>
                <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 shrink-0" />
              </div>
              <div>
                <p className="text-base sm:text-2xl font-extrabold text-white mt-1 sm:mt-2">{metrics.totalHours}h</p>
                <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 truncate">{t('meetings.metrics.totalHours')}</p>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 shadow-lg flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-400 text-[10px] sm:text-xs font-medium gap-1">
                <span className="truncate">{t('meetings.metrics.coffeeBreak')}</span>
                <Coffee className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
              </div>
              <div>
                <p className="text-base sm:text-2xl font-extrabold text-white mt-1 sm:mt-2">{metrics.coffeeCount}</p>
                <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 truncate">{t('meetings.metrics.coffeeBreak')}</p>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl sm:rounded-2xl p-2.5 sm:p-5 shadow-lg flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-400 text-[10px] sm:text-xs font-medium gap-1">
                <span className="truncate">{t('meetings.metrics.hybridCount')}</span>
                <Video className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-400 shrink-0" />
              </div>
              <div>
                <p className="text-base sm:text-2xl font-extrabold text-white mt-1 sm:mt-2">{metrics.hybridCount}</p>
                <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 truncate">{t('meetings.metrics.hybridCount')}</p>
              </div>
            </div>
          </div>

          {/* Room Capacity & Overview Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-blue-400" />
              {t('meetings.metrics.title')}
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-slate-400 uppercase bg-slate-950/60 border-b border-slate-800">
                  <tr>
                    <th className="p-3">Sala</th>
                    <th className="p-3">Empresa / Filial</th>
                    <th className="p-3">Capacidade</th>
                    <th className="p-3">Recursos</th>
                    <th className="p-3">Status Agora</th>
                    <th className="p-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {physicalRooms.map((room) => {
                    const currentMeeting = getCurrentMeetingForRoom(room.id);
                    return (
                      <tr key={room.id} className="hover:bg-slate-800/40">
                        <td className="p-3 font-bold text-white">{room.name}</td>
                        <td className="p-3">{room.company?.name || t('meetings.totem.defaultBranch')}</td>
                        <td className="p-3">{t('meetings.physical.capacity', { count: room.capacity })}</td>
                        <td className="p-3">
                          <div className="flex gap-1 flex-wrap">
                            {(room.amenities || []).map((a) => (
                              <span key={a} className="px-1.5 py-0.5 bg-slate-800 rounded text-[10px]">
                                {t(`meetings.physical.amenities.${a}`) || a}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="p-3">
                          {currentMeeting ? (
                            <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 rounded font-semibold">
                              {t('meetings.physical.occupiedNow')}: {currentMeeting.title}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded font-semibold">
                              {t('meetings.physical.availableNow')}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => setActiveDoorRoom(room)}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
                          >
                            {t('meetings.physical.doorDisplay')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN MODAL: MODO DISPLAY DE PORTA / TOTEM TABLET */}
      {activeDoorRoom && (
        <div className="fixed inset-0 z-50 bg-[#050b18] text-white flex flex-col justify-between p-6 sm:p-10 animate-fadeIn">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-xl shadow-blue-600/30">
                <Building2 className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight">{activeDoorRoom.name}</h2>
                <p className="text-sm text-slate-400 mt-1">
                  {activeDoorRoom.company?.name || t('meetings.totem.defaultBranch')} • {activeDoorRoom.location_details || t('meetings.totem.defaultLocation')} • {t('meetings.physical.capacity', { count: activeDoorRoom.capacity })}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-right">
                <p className="text-3xl font-mono font-bold text-white tracking-widest">
                  {currentTime.toLocaleTimeString(locale)}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {currentTime.toLocaleDateString(locale, {
                    weekday: 'long',
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
              </div>

              <button
                onClick={() => setActiveDoorRoom(null)}
                className="p-3 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-2xl transition cursor-pointer"
                title={t('meetings.totem.exitMode')}
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Main Status Center */}
          {(() => {
            const currentMeeting = getCurrentMeetingForRoom(activeDoorRoom.id);
            const nextMeeting = getNextMeetingForRoom(activeDoorRoom.id);

            if (currentMeeting) {
              const endTime = new Date(currentMeeting.end_time);
              const remainingMs = Math.max(0, endTime.getTime() - currentTime.getTime());
              const remainingMin = Math.floor(remainingMs / 60000);
              const remainingSec = Math.floor((remainingMs % 60000) / 1000);

              return (
                <div className="my-auto py-8 text-center space-y-6">
                  <div className="inline-flex items-center gap-3 px-6 py-2.5 bg-rose-500/20 border-2 border-rose-500 text-rose-300 rounded-full text-lg font-bold uppercase tracking-wider animate-pulse shadow-lg shadow-rose-900/30">
                    <span className="w-3.5 h-3.5 rounded-full bg-rose-500 animate-ping"></span>
                    {t('meetings.totem.roomOccupied', { time: endTime.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })}
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-4xl sm:text-5xl font-extrabold text-white max-w-4xl mx-auto leading-tight">
                      "{currentMeeting.title}"
                    </h3>
                    <p className="text-xl text-slate-300">
                      {t('meetings.totem.organizedBy')} <strong className="text-white">{currentMeeting.organizer?.name}</strong> • {currentMeeting.attendees_count} {t('meetings.totem.people')}
                    </p>
                  </div>

                  <div className="inline-block bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-2xl">
                    <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">{t('meetings.totem.remainingTime')}</p>
                    <p className="text-5xl font-mono font-black text-amber-400 mt-1">
                      {remainingMin.toString().padStart(2, '0')}:{remainingSec.toString().padStart(2, '0')}
                    </p>
                  </div>

                  <div className="flex justify-center gap-4 pt-2">
                    <button
                      onClick={() => handleConcludeEarly(currentMeeting.id)}
                      className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm rounded-2xl border border-slate-700 transition cursor-pointer"
                    >
                      {t('meetings.totem.endMeetingNow')}
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div className="my-auto py-8 text-center space-y-6">
                <div className="inline-flex items-center gap-3 px-6 py-2.5 bg-emerald-500/20 border-2 border-emerald-500 text-emerald-300 rounded-full text-lg font-bold uppercase tracking-wider shadow-lg shadow-emerald-900/30">
                  <span className="w-3.5 h-3.5 rounded-full bg-emerald-400 animate-ping"></span>
                  {t('meetings.totem.roomFree')}
                </div>

                <div className="space-y-2">
                  <h3 className="text-4xl sm:text-5xl font-black text-white">
                    {t('meetings.totem.freeSpace')}
                  </h3>
                  {nextMeeting ? (
                    <p className="text-lg text-slate-300">
                      {t('meetings.totem.nextMeetingAt')}{' '}
                      <strong className="text-amber-400">
                        {new Date(nextMeeting.start_time).toLocaleTimeString(locale, {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </strong>{' '}
                      ("{nextMeeting.title}")
                    </p>
                  ) : (
                    <p className="text-lg text-slate-400">
                      {t('meetings.totem.noMoreToday')}
                    </p>
                  )}
                </div>

                {/* Quick Booking Buttons */}
                <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
                  <button
                    onClick={() => handleQuickBookDoor(activeDoorRoom, 15)}
                    className="px-8 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-base rounded-2xl shadow-xl shadow-emerald-900/40 transition hover:scale-105 cursor-pointer flex items-center gap-2"
                  >
                    <Sparkles className="w-5 h-5" />
                    {t('meetings.totem.quickBook15')}
                  </button>

                  <button
                    onClick={() => handleQuickBookDoor(activeDoorRoom, 30)}
                    className="px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white font-bold text-base rounded-2xl shadow-xl shadow-blue-900/40 transition hover:scale-105 cursor-pointer flex items-center gap-2"
                  >
                    <Clock className="w-5 h-5" />
                    {t('meetings.totem.quickBook30')}
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Footer - Today's Timeline */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5">
            <h4 className="text-xs uppercase tracking-wider text-slate-400 font-bold mb-3 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-400" />
              {t('meetings.totem.todaySchedule')}
            </h4>

            {(() => {
              const todayStr = currentTime.toISOString().split('T')[0];
              const todayList = reservations.filter(
                (r) =>
                  r.room_id === activeDoorRoom.id &&
                  r.start_time.startsWith(todayStr) &&
                  r.status !== 'cancelled'
              );

              if (todayList.length === 0) {
                return <p className="text-xs text-slate-500">{t('meetings.totem.noMeetingsToday')}</p>;
              }

              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {todayList.map((res) => {
                    const isDone = new Date(res.end_time).getTime() < currentTime.getTime();
                    const isNow =
                      currentTime.getTime() >= new Date(res.start_time).getTime() &&
                      currentTime.getTime() < new Date(res.end_time).getTime();

                    return (
                      <div
                        key={res.id}
                        className={`p-3 rounded-xl border text-xs ${
                          isNow
                            ? 'bg-amber-950/40 border-amber-600 text-amber-200 font-bold'
                            : isDone
                            ? 'bg-slate-950/40 border-slate-800/60 text-slate-500 line-through'
                            : 'bg-slate-850 border-slate-700 text-slate-300'
                        }`}
                      >
                        <p className="font-mono text-amber-400 font-semibold">
                          {new Date(res.start_time).toLocaleTimeString(locale, {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          -{' '}
                          {new Date(res.end_time).toLocaleTimeString(locale, {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        <p className="font-bold truncate mt-0.5">{res.title}</p>
                        <p className="text-[10px] text-slate-400 truncate">{res.organizer?.name}</p>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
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
                {t('meetings.modals.newVirtual.title')}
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
                  {t('meetings.modals.newVirtual.name')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={t('meetings.modals.newVirtual.namePlaceholder')}
                  value={vRoomForm.name}
                  onChange={(e) => setVRoomForm({ ...vRoomForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('meetings.modals.newVirtual.category')}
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
                    <option value="geral">{t('meetings.modals.newVirtual.categoryOptions.geral')}</option>
                    <option value="setor">{t('meetings.modals.newVirtual.categoryOptions.setor')}</option>
                    <option value="ti">{t('meetings.modals.newVirtual.categoryOptions.ti')}</option>
                    <option value="diretoria">{t('meetings.modals.newVirtual.categoryOptions.diretoria')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('meetings.modals.newVirtual.minRole')}
                  </label>
                  <select
                    value={vRoomForm.min_role_level}
                    onChange={(e) =>
                      setVRoomForm({ ...vRoomForm, min_role_level: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="todos">{t('meetings.modals.newVirtual.roleOptions.todos')}</option>
                    <option value="supervisor">{t('meetings.modals.newVirtual.roleOptions.supervisor')}</option>
                    <option value="gerente">{t('meetings.modals.newVirtual.roleOptions.gerente')}</option>
                    <option value="admin">{t('meetings.modals.newVirtual.roleOptions.admin')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('meetings.modals.newVirtual.description')}
                </label>
                <textarea
                  rows={2}
                  placeholder={t('meetings.modals.newVirtual.descPlaceholder')}
                  value={vRoomForm.description}
                  onChange={(e) => setVRoomForm({ ...vRoomForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateVirtualModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  {t('meetings.modals.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-900/40 transition cursor-pointer"
                >
                  {submitting ? t('meetings.modals.saving') : t('meetings.modals.newVirtual.submit')}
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
                {t('meetings.modals.newPhysical.title')}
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
                  {t('meetings.modals.newPhysical.name')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={t('meetings.modals.newPhysical.namePlaceholder')}
                  value={pRoomForm.name}
                  onChange={(e) => setPRoomForm({ ...pRoomForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {t('meetings.modals.newPhysical.company')}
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
                    {t('meetings.modals.newPhysical.capacity')}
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
                  {t('meetings.modals.newPhysical.location')}
                </label>
                <input
                  type="text"
                  placeholder={t('meetings.modals.newPhysical.locationPlaceholder')}
                  value={pRoomForm.location_details}
                  onChange={(e) =>
                    setPRoomForm({ ...pRoomForm, location_details: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">
                  {t('meetings.modals.newPhysical.amenities')}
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
                        <span>{t(`meetings.physical.amenities.${key}`) || item.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreatePhysicalModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  {t('meetings.modals.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-900/40 transition cursor-pointer"
                >
                  {submitting ? t('meetings.modals.saving') : t('meetings.modals.newPhysical.submit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RESERVA DE SALA FÍSICA AVANÇADA */}
      {showReservationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl p-6 sm:p-8 shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-emerald-400" />
                {t('meetings.modals.reservation.title')}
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
                  {t('meetings.modals.reservation.room')}
                </label>
                <select
                  required
                  value={resForm.room_id}
                  onChange={(e) => {
                    const r = physicalRooms.find((room) => room.id === e.target.value);
                    setSelectedPhysicalRoom(r || null);
                    setResForm({ ...resForm, room_id: e.target.value });
                  }}
                  className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  {physicalRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.company?.name || t('meetings.totem.defaultBranch')}) — {t('meetings.physical.capacity', { count: r.capacity })}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('meetings.modals.reservation.subject')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={t('meetings.modals.reservation.subjectPlaceholder')}
                  value={resForm.title}
                  onChange={(e) => setResForm({ ...resForm, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('meetings.modals.reservation.date')}</label>
                  <input
                    type="date"
                    required
                    value={resForm.date}
                    onChange={(e) => setResForm({ ...resForm, date: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('meetings.modals.reservation.start')}</label>
                  <input
                    type="time"
                    required
                    value={resForm.start_time}
                    onChange={(e) => setResForm({ ...resForm, start_time: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">{t('meetings.modals.reservation.end')}</label>
                  <input
                    type="time"
                    required
                    value={resForm.end_time}
                    onChange={(e) => setResForm({ ...resForm, end_time: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* SELEÇÃO DE CONVIDADOS INTERNOS */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5 text-blue-400" />
                    {t('meetings.modals.reservation.internalGuests', { count: resForm.attendee_ids.length })}
                  </label>
                  <span className="text-[11px] text-slate-500">{t('meetings.modals.reservation.bellNotification')}</span>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder={t('meetings.modals.reservation.searchGuestPlaceholder')}
                    value={attendeeSearch}
                    onChange={(e) => setAttendeeSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-800/80 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                  {employees
                    .filter(
                      (emp) =>
                        emp.id !== currentEmployee?.id &&
                        (emp.name.toLowerCase().includes(attendeeSearch.toLowerCase()) ||
                          emp.role.toLowerCase().includes(attendeeSearch.toLowerCase()))
                    )
                    .slice(0, 15)
                    .map((emp) => {
                      const isSelected = resForm.attendee_ids.includes(emp.id);
                      const busy = isEmployeeBusyAtTime(
                        emp.id,
                        resForm.date,
                        resForm.start_time,
                        resForm.end_time
                      );

                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => handleToggleAttendee(emp.id)}
                          className={`w-full flex items-center justify-between p-2 rounded-lg text-xs transition cursor-pointer ${
                            isSelected
                              ? 'bg-blue-600/30 border border-blue-500/50 text-blue-200'
                              : 'bg-slate-800/60 hover:bg-slate-800 border border-slate-700/50 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="font-semibold text-white">{emp.name}</span>
                            <span className="text-slate-400 text-[10px]">({emp.role})</span>
                            {busy && (
                              <span className="text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/30 px-1.5 py-0.5 rounded font-bold animate-pulse">
                                {t('meetings.modals.reservation.inMeeting')}
                              </span>
                            )}
                          </div>
                          {isSelected ? (
                            <Check className="w-3.5 h-3.5 text-blue-400" />
                          ) : (
                            <Plus className="w-3.5 h-3.5 text-slate-500" />
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* VISITANTES EXTERNOS */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-indigo-400" />
                  {t('meetings.modals.reservation.externalGuests')}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder={t('meetings.modals.reservation.guestNamePlaceholder')}
                    value={tempGuest.name}
                    onChange={(e) => setTempGuest({ ...tempGuest, name: e.target.value })}
                    className="px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder={t('meetings.modals.reservation.guestCompanyPlaceholder')}
                    value={tempGuest.company}
                    onChange={(e) => setTempGuest({ ...tempGuest, company: e.target.value })}
                    className="px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder={t('meetings.modals.reservation.guestDocPlaceholder')}
                      value={tempGuest.document}
                      onChange={(e) => setTempGuest({ ...tempGuest, document: e.target.value })}
                      className="flex-1 px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddExternalGuest}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                {resForm.external_guests.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {resForm.external_guests.map((g, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-indigo-950/50 border border-indigo-700/60 rounded-md text-[11px] text-indigo-200"
                      >
                        {g.name} {g.company ? `(${g.company})` : ''}
                        <button
                          type="button"
                          onClick={() => handleRemoveExternalGuest(idx)}
                          className="text-slate-400 hover:text-rose-300"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* SERVIÇOS ADICIONAIS: COFFEE BREAK & TI & HÍBRIDO */}
              <div className="space-y-3 pt-2">
                <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resForm.generate_virtual_room}
                    onChange={(e) =>
                      setResForm({ ...resForm, generate_virtual_room: e.target.checked })
                    }
                    className="rounded text-blue-600"
                  />
                  <span className="font-semibold text-white">
                    {t('meetings.modals.reservation.hybridCall')}
                  </span>
                </label>

                {/* Coffee Break */}
                <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-3 space-y-2">
                  <label className="flex items-center gap-2 text-xs text-amber-300 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resForm.requires_coffee_break}
                      onChange={(e) =>
                        setResForm({ ...resForm, requires_coffee_break: e.target.checked })
                      }
                      className="rounded text-amber-500"
                    />
                    <Coffee className="w-4 h-4" />
                    {t('meetings.modals.reservation.coffeeBreak')}
                  </label>
                  {resForm.requires_coffee_break && (
                    <input
                      type="text"
                      placeholder={t('meetings.modals.reservation.coffeePlaceholder')}
                      value={resForm.coffee_break_notes}
                      onChange={(e) =>
                        setResForm({ ...resForm, coffee_break_notes: e.target.value })
                      }
                      className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500"
                    />
                  )}
                </div>

                {/* Suporte de TI */}
                <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-3 space-y-2">
                  <label className="flex items-center gap-2 text-xs text-cyan-300 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resForm.requires_it_support}
                      onChange={(e) =>
                        setResForm({ ...resForm, requires_it_support: e.target.checked })
                      }
                      className="rounded text-cyan-500"
                    />
                    <Laptop className="w-4 h-4" />
                    {t('meetings.modals.reservation.itSupport')}
                  </label>
                  {resForm.requires_it_support && (
                    <input
                      type="text"
                      placeholder={t('meetings.modals.reservation.itPlaceholder')}
                      value={resForm.it_support_notes}
                      onChange={(e) =>
                        setResForm({ ...resForm, it_support_notes: e.target.value })
                      }
                      className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500"
                    />
                  )}
                </div>
              </div>

              {/* ATA PRÉVIA / PAUTA */}
              <div>
                <label className="block text-xs font-medium text-blue-300 mb-1 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-400" />
                  {t('meetings.modals.reservation.minutesPre')}
                </label>
                <textarea
                  rows={3}
                  placeholder={t('meetings.modals.reservation.minutesPlaceholder')}
                  value={resForm.meeting_minutes}
                  onChange={(e) => setResForm({ ...resForm, meeting_minutes: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-xs text-slate-100 font-mono focus:outline-none focus:border-blue-500 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {t('meetings.modals.reservation.notes')}
                </label>
                <textarea
                  rows={2}
                  placeholder={t('meetings.modals.reservation.notesPlaceholder')}
                  value={resForm.description}
                  onChange={(e) => setResForm({ ...resForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowReservationModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  {t('meetings.modals.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-900/40 transition cursor-pointer"
                >
                  {submitting ? t('meetings.modals.reservation.confirming') : t('meetings.modals.reservation.submit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VISUALIZAR E EDITAR ATA DA REUNIÃO */}
      {showMinutesModal && editingMinutesReservation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fadeIn"
          onClick={() => setShowMinutesModal(false)}
        >
          <div
            className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 sm:p-7 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-600/20 text-blue-400 border border-blue-500/30 rounded-xl">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {t('meetings.modals.minutes.title')}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {editingMinutesReservation.title} • {new Date(editingMinutesReservation.start_time).toLocaleDateString(locale)}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowMinutesModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-300">
                {t('meetings.modals.minutes.instructions')}
              </p>

              <textarea
                rows={10}
                value={minutesText}
                onChange={(e) => setMinutesText(e.target.value)}
                placeholder="Ex:&#10;ATA DE REUNIÃO - [ASSUNTO]&#10;Data: [Data]&#10;Participantes: [Lista]&#10;&#10;1. PONTOS DISCUTIDOS:&#10;- Item 1...&#10;- Item 2...&#10;&#10;2. DECISÕES E DELIBERAÇÕES:&#10;- Decidido que...&#10;&#10;3. PLANO DE AÇÃO:&#10;- [Nome]: Entregar relatório até 05/09..."
                className="w-full p-4 bg-slate-950 border border-slate-700 rounded-xl text-xs font-mono text-slate-100 placeholder-slate-600 focus:outline-none focus:border-blue-500 leading-relaxed"
              />
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(minutesText);
                  alert(t('meetings.modals.minutes.copiedSuccess'));
                }}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {t('meetings.modals.minutes.copyText')}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMinutesModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  {t('meetings.modals.close')}
                </button>
                <button
                  type="button"
                  disabled={savingMinutes}
                  onClick={handleSaveMinutes}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-900/40 transition cursor-pointer"
                >
                  {savingMinutes ? t('meetings.modals.saving') : t('meetings.modals.minutes.submit')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
