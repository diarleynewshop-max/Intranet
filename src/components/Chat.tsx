import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  Plus,
  MessageSquare,
  X,
  Send,
  Users,
  Trash2,
  Search,
  User,
  Sparkles,
  Smile,
  Mail,
  CheckCheck,
  Hash,
  ChevronLeft,
  Video,
  Calendar,
  CalendarCheck,
  Clock,
  MapPin,
  FileText,
  Download,
  AlertTriangle,
  Share2,
} from 'lucide-react';
import {
  supabase,
  type ChatGroup,
  type ChatMessage,
  type Employee,
  type ChatGroupMember,
  type PhysicalMeetingRoom,
  type PhysicalRoomReservation,
} from '@/lib/supabase';
import { useI18n } from '@/lib/i18n';

interface Props {
  currentEmployee: Employee | null;
  employees: Employee[];
  initialTargetEmployee?: Employee | null;
  onResetInitialTarget?: () => void;
  onOpenVideoRoom?: (slugOrUrl: string, title?: string) => void;
}

const QUICK_EMOJIS = ['👍', '👏', '🎉', '❤️', '🚀', '🔥', '✅', '🙌'];

export function Chat({
  currentEmployee,
  employees,
  initialTargetEmployee,
  onResetInitialTarget,
  onOpenVideoRoom,
}: Props) {
  const { t, locale } = useI18n();
  const [groups, setGroups] = useState<ChatGroup[]>([]);
  const [allMembers, setAllMembers] = useState<ChatGroupMember[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<ChatGroupMember[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);

  // Meeting & Availability State
  const [physicalRooms, setPhysicalRooms] = useState<PhysicalMeetingRoom[]>([]);
  const [reservations, setReservations] = useState<PhysicalRoomReservation[]>([]);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [meetingSubmitting, setMeetingSubmitting] = useState(false);
  const [meetingError, setMeetingError] = useState<string | null>(null);

  // Schedule Meeting Form
  const [meetingForm, setMeetingForm] = useState({
    title: '',
    date: new Date().toISOString().split('T')[0],
    start_time: '15:00',
    end_time: '16:00',
    room_id: 'virtual', // 'virtual' or UUID of physical room
    meeting_minutes: '', // ATA Prévia / Pauta da Reunião
    description: '',
    requires_coffee_break: false,
    requires_it_support: false,
  });

  // Filter & Search State
  const [activeTab, setActiveTab] = useState<'all' | 'direct' | 'group' | 'busy'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [modalMode, setModalMode] = useState<'direct' | 'group'>('direct');
  const [contactSearch, setContactSearch] = useState('');
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  // Helper: Export .ICS Calendar Event
  const exportICS = (
    title: string,
    startIso: string,
    endIso: string,
    location: string,
    description?: string,
    virtualUrl?: string
  ) => {
    const formatICSDate = (d: Date) => d.toISOString().replace(/-|:|\.\d\d\d/g, '');
    const start = formatICSDate(new Date(startIso));
    const end = formatICSDate(new Date(endIso));
    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Órbita Intranet//Salas de Reunião//PT',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:orbita-chat-meeting-${Date.now()}@orbita.com`,
      `SUMMARY:${title}`,
      `DESCRIPTION:${(description || 'Reunião agendada via Chat Órbita').replace(/\n/g, '\\n')}${
        virtualUrl ? `\\n\\nLink Vídeo: ${virtualUrl}` : ''
      }`,
      `LOCATION:${location || 'Órbita Meet'}`,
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
    link.setAttribute('download', `reuniao-${title.toLowerCase().replace(/[^a-z0-9]/g, '-')}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Helper: Copy Formatted Invite
  const copyMeetingInvite = (
    title: string,
    startIso: string,
    endIso: string,
    location: string,
    minutes?: string,
    virtualUrl?: string
  ) => {
    const sDate = new Date(startIso);
    const eDate = new Date(endIso);
    const text = [
      `📅 *REUNIÃO AGENDADA — ÓRBITA*`,
      `📌 *Assunto:* ${title}`,
      `🗓️ *Data:* ${sDate.toLocaleDateString('pt-BR')}`,
      `⏰ *Horário:* ${sDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} às ${eDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
      `📍 *Local:* ${location}`,
      virtualUrl ? `💻 *Link Órbita Meet:* ${virtualUrl}` : null,
      minutes ? `\n📋 *ATA Prévia / Pauta:*\n${minutes}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(text);
    alert('Convite e ATA da reunião copiados com sucesso!');
  };

  // Load Groups, Memberships, Rooms & Reservations
  const loadChatData = useCallback(async () => {
    if (!currentEmployee) return;
    try {
      const { data: myMemberships } = await supabase
        .from('chat_group_members')
        .select('group_id')
        .eq('employee_id', currentEmployee.id);

      const groupIds = (myMemberships || []).map((m) => m.group_id);

      let groupsQuery = supabase.from('chat_groups').select('*');
      if (groupIds.length > 0) {
        groupsQuery = groupsQuery.in('id', groupIds);
      } else {
        groupsQuery = groupsQuery.eq('created_by', currentEmployee.id);
      }

      const [
        { data: groupsData },
        { data: membersData },
        { data: roomsData },
        { data: resData },
      ] = await Promise.all([
        groupsQuery.order('created_at', { ascending: false }),
        supabase
          .from('chat_group_members')
          .select('*, employee:employees(*)')
          .in('group_id', groupIds.length > 0 ? groupIds : ['00000000-0000-0000-0000-000000000000']),
        supabase.from('physical_meeting_rooms').select('*, company:companies(*)').order('name', { ascending: true }),
        supabase.from('physical_room_reservations').select('*').neq('status', 'cancelled'),
      ]);

      setGroups((groupsData || []) as ChatGroup[]);
      setAllMembers((membersData || []) as ChatGroupMember[]);
      if (roomsData) setPhysicalRooms(roomsData as PhysicalMeetingRoom[]);
      if (resData) setReservations(resData as PhysicalRoomReservation[]);
    } catch (err) {
      console.error('Erro ao carregar dados do chat:', err);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee]);

  // Load messages for currently selected group
  const loadMessages = useCallback(async (groupId: string) => {
    try {
      const [{ data: msgs }, { data: mems }] = await Promise.all([
        supabase
          .from('chat_messages')
          .select('*, sender:employees(*)')
          .eq('group_id', groupId)
          .order('created_at', { ascending: true }),
        supabase
          .from('chat_group_members')
          .select('*, employee:employees(*)')
          .eq('group_id', groupId),
      ]);

      setMessages((msgs || []) as ChatMessage[]);
      setSelectedGroupMembers((mems || []) as ChatGroupMember[]);
    } catch (err) {
      console.error('Erro ao carregar mensagens:', err);
    }
  }, []);

  useEffect(() => {
    loadChatData();
  }, [loadChatData]);

  // Check if a specific employee is currently in an active meeting
  const getEmployeeCurrentMeeting = useCallback(
    (employeeId: string) => {
      const now = Date.now();
      return reservations.find((res) => {
        if (res.status === 'cancelled' || res.status === 'completed') return false;
        const isParticipant =
          res.organizer_id === employeeId || (res.attendee_ids && res.attendee_ids.includes(employeeId));
        if (!isParticipant) return false;
        const s = new Date(res.start_time).getTime();
        const e = new Date(res.end_time).getTime();
        return now >= s && now < e;
      });
    },
    [reservations]
  );

  // Check for scheduling conflict for an employee at a given time
  const checkEmployeeScheduleConflict = useCallback(
    (employeeId: string, startIso: string, endIso: string) => {
      const targetStart = new Date(startIso).getTime();
      const targetEnd = new Date(endIso).getTime();

      return reservations.find((res) => {
        if (res.status === 'cancelled' || res.status === 'completed') return false;
        const isParticipant =
          res.organizer_id === employeeId || (res.attendee_ids && res.attendee_ids.includes(employeeId));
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

  // Start or open a direct 1:1 chat with a specific employee
  const startDirectChat = async (targetEmployee: Employee) => {
    if (!currentEmployee) return;

    setSubmitting(true);
    try {
      const targetMemberships = allMembers.filter((m) => m.employee_id === targetEmployee.id);
      const myGroupIds = allMembers
        .filter((m) => m.employee_id === currentEmployee.id)
        .map((m) => m.group_id);

      const existingDirectGroup = groups.find((g) => {
        if (!g.is_direct) return false;
        const isCommonGroup = myGroupIds.includes(g.id);
        const hasTarget = targetMemberships.some((tm) => tm.group_id === g.id);
        return isCommonGroup && hasTarget;
      });

      if (existingDirectGroup) {
        setSelectedGroupId(existingDirectGroup.id);
        setShowNewChatModal(false);
        setSubmitting(false);
        return;
      }

      const { data: newGroup, error: groupErr } = await supabase
        .from('chat_groups')
        .insert({
          name: targetEmployee.name,
          is_direct: true,
          created_by: currentEmployee.id,
        })
        .select()
        .single();

      if (groupErr || !newGroup) throw groupErr;

      const memberInserts = [
        { group_id: newGroup.id, employee_id: currentEmployee.id },
        { group_id: newGroup.id, employee_id: targetEmployee.id },
      ];

      const uniqueInserts =
        currentEmployee.id === targetEmployee.id ? [memberInserts[0]] : memberInserts;

      await supabase.from('chat_group_members').insert(uniqueInserts);
      await loadChatData();
      setSelectedGroupId(newGroup.id);
      setShowNewChatModal(false);
    } catch (err: any) {
      alert('Erro ao iniciar conversa: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle deep link / direct chat opening from outside
  useEffect(() => {
    if (initialTargetEmployee && currentEmployee && !loading) {
      startDirectChat(initialTargetEmployee);
      onResetInitialTarget?.();
    }
  }, [initialTargetEmployee, currentEmployee, loading]);

  // Realtime subscription for selected group messages
  useEffect(() => {
    if (!selectedGroupId) return;

    loadMessages(selectedGroupId);

    const channel = supabase
      .channel(`chat_messages:${selectedGroupId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `group_id=eq.${selectedGroupId}`,
        },
        async (payload) => {
          const { data: senderData } = await supabase
            .from('employees')
            .select('*')
            .eq('id', payload.new.sender_id)
            .maybeSingle();

          const newMsg: ChatMessage = {
            id: payload.new.id,
            group_id: payload.new.group_id,
            sender_id: payload.new.sender_id,
            message: payload.new.message || payload.new.content || '',
            message_type: payload.new.message_type || 'text',
            meeting_reservation_id: payload.new.meeting_reservation_id,
            metadata: payload.new.metadata,
            attachment_url: payload.new.attachment_url,
            attachment_name: payload.new.attachment_name,
            created_at: payload.new.created_at,
            sender: senderData as Employee | undefined,
          };

          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedGroupId, loadMessages]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Create a new Group / Channel
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || selectedMembers.length === 0 || !currentEmployee) return;
    setSubmitting(true);

    try {
      const { data: group, error } = await supabase
        .from('chat_groups')
        .insert({
          name: groupName.trim(),
          is_direct: false,
          created_by: currentEmployee.id,
        })
        .select()
        .single();

      if (error || !group) throw error;

      const allMemberIds = [...new Set([currentEmployee.id, ...selectedMembers])];
      const memberRecords = allMemberIds.map((empId) => ({
        group_id: group.id,
        employee_id: empId,
      }));

      await supabase.from('chat_group_members').insert(memberRecords);

      setGroupName('');
      setSelectedMembers([]);
      setShowNewChatModal(false);
      await loadChatData();
      setSelectedGroupId(group.id);
    } catch (err: any) {
      alert('Erro ao criar grupo: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Send message
  const handleSendMessage = async (e?: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    const textToSend = customText !== undefined ? customText : newMessage;
    if (!textToSend.trim() || !selectedGroupId || !currentEmployee) return;

    const msgContent = textToSend.trim();
    if (customText === undefined) setNewMessage('');

    try {
      const { data: insertedMsg, error } = await supabase
        .from('chat_messages')
        .insert({
          group_id: selectedGroupId,
          sender_id: currentEmployee.id,
          message: msgContent,
          message_type: 'text',
        })
        .select('*, sender:employees(*)')
        .single();

      if (error) throw error;

      if (insertedMsg) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === insertedMsg.id)) return prev;
          return [...prev, insertedMsg as ChatMessage];
        });
      }

      // If 1:1 conversation, send notification
      const currentGroup = groups.find((g) => g.id === selectedGroupId);
      if (currentGroup?.is_direct) {
        const otherMember = selectedGroupMembers.find((m) => m.employee_id !== currentEmployee.id);
        if (otherMember) {
          await supabase.from('notifications').insert({
            employee_id: otherMember.employee_id,
            type: 'chat',
            title: `Nova mensagem de ${currentEmployee.name}`,
            subtitle: msgContent.length > 60 ? msgContent.slice(0, 57) + '...' : msgContent,
            target_view: 'chat',
            read: false,
          });
        }
      }
    } catch (err: any) {
      console.error('Erro ao enviar mensagem:', err);
    }
  };

  // Submit Schedule Meeting from Chat
  const handleScheduleMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !selectedGroupId) return;
    if (!meetingForm.title.trim()) {
      setMeetingError('Por favor, informe o assunto da reunião.');
      return;
    }

    const startDateTime = new Date(`${meetingForm.date}T${meetingForm.start_time}:00`);
    const endDateTime = new Date(`${meetingForm.date}T${meetingForm.end_time}:00`);

    if (endDateTime <= startDateTime) {
      setMeetingError('O horário de término deve ser posterior ao horário de início.');
      return;
    }

    // Determine target attendees from chat
    const attendeeIds = selectedGroupMembers
      .map((m) => m.employee_id)
      .filter((id) => id !== currentEmployee.id);

    // Check for conflicts for all participants
    for (const attId of attendeeIds) {
      const conflict = checkEmployeeScheduleConflict(attId, startDateTime.toISOString(), endDateTime.toISOString());
      if (conflict) {
        const emp = employees.find((e) => e.id === attId);
        const startTimeStr = new Date(conflict.start_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const endTimeStr = new Date(conflict.end_time).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        setMeetingError(
          `Conflito de Agenda: ${emp?.name || 'O participante'} já possui a reunião "${conflict.title}" das ${startTimeStr} às ${endTimeStr}.`
        );
        return;
      }
    }

    setMeetingSubmitting(true);
    setMeetingError(null);

    try {
      const isVirtual = meetingForm.room_id === 'virtual';
      const selectedPhysicalRoom = isVirtual
        ? null
        : physicalRooms.find((r) => r.id === meetingForm.room_id) || null;

      const randomCode = Math.random().toString(36).substring(2, 7);
      const virtualRoomUrl = `https://meet.jit.si/orbita-reuniao-${Date.now().toString(36)}-${randomCode}`;

      // 1. Create reservation in physical_room_reservations
      const { data: newRes, error: resError } = await supabase
        .from('physical_room_reservations')
        .insert([
          {
            room_id: selectedPhysicalRoom ? selectedPhysicalRoom.id : null,
            company_id: selectedPhysicalRoom ? selectedPhysicalRoom.company_id : currentEmployee.company_id,
            organizer_id: currentEmployee.id,
            title: meetingForm.title.trim(),
            description: meetingForm.description.trim() || null,
            meeting_minutes: meetingForm.meeting_minutes.trim() || null,
            meeting_type: isVirtual ? 'virtual' : 'hibrida',
            chat_group_id: selectedGroupId,
            start_time: startDateTime.toISOString(),
            end_time: endDateTime.toISOString(),
            status: 'confirmed',
            attendees_count: attendeeIds.length + 1,
            attendee_ids: attendeeIds,
            requires_it_support: meetingForm.requires_it_support,
            requires_coffee_break: meetingForm.requires_coffee_break,
            virtual_room_url: virtualRoomUrl,
            check_in_status: 'pending',
          },
        ])
        .select('*')
        .single();

      if (resError) throw resError;

      // 2. Post the structured meeting invite message to the chat
      const locationLabel = selectedPhysicalRoom
        ? `${selectedPhysicalRoom.name} (${selectedPhysicalRoom.company?.name || 'Matriz'})`
        : 'Vídeo Chamada Online — Órbita Meet';

      const attendeeNames = selectedGroupMembers
        .map((m) => employees.find((e) => e.id === m.employee_id)?.name)
        .filter(Boolean);

      const meetingMetadata = {
        title: meetingForm.title.trim(),
        start_time: startDateTime.toISOString(),
        end_time: endDateTime.toISOString(),
        location: locationLabel,
        virtual_room_url: virtualRoomUrl,
        meeting_minutes: meetingForm.meeting_minutes.trim() || null,
        description: meetingForm.description.trim() || null,
        attendee_names: attendeeNames,
        requires_coffee_break: meetingForm.requires_coffee_break,
        requires_it_support: meetingForm.requires_it_support,
      };

      const { data: insertedMsg, error: msgError } = await supabase
        .from('chat_messages')
        .insert({
          group_id: selectedGroupId,
          sender_id: currentEmployee.id,
          message: `📅 Reunião Agendada: ${meetingForm.title.trim()}`,
          message_type: 'meeting_invite',
          meeting_reservation_id: newRes?.id || null,
          metadata: meetingMetadata,
        })
        .select('*, sender:employees(*)')
        .single();

      if (msgError) throw msgError;

      if (insertedMsg) {
        setMessages((prev) => [...prev, insertedMsg as ChatMessage]);
      }

      // 3. Notifications to invitees
      const notifInserts = attendeeIds.map((empId) => ({
        employee_id: empId,
        title: `📅 Reunião Agendada via Chat: ${meetingForm.title.trim()}`,
        message: `${currentEmployee.name} marcou uma reunião com você para ${new Date(startDateTime).toLocaleDateString('pt-BR')} às ${meetingForm.start_time}.`,
        type: 'meeting',
        link: '/meeting-rooms',
        read: false,
      }));

      if (notifInserts.length > 0) {
        await supabase.from('notifications').insert(notifInserts);
      }

      setShowScheduleModal(false);
      setMeetingForm({
        title: '',
        date: new Date().toISOString().split('T')[0],
        start_time: '15:00',
        end_time: '16:00',
        room_id: 'virtual',
        meeting_minutes: '',
        description: '',
        requires_coffee_break: false,
        requires_it_support: false,
      });

      await loadChatData();
      alert('Reunião agendada com sucesso! O convite e a ATA prévia foram enviados no chat e sincronizados na agenda.');
    } catch (err: any) {
      setMeetingError(err.message || 'Erro ao agendar reunião.');
    } finally {
      setMeetingSubmitting(false);
    }
  };

  // Delete / Clear Chat
  const handleDeleteGroup = async (groupId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Deseja realmente remover esta conversa?')) return;
    try {
      await supabase.from('chat_groups').delete().eq('id', groupId);
      setGroups((prev) => prev.filter((g) => g.id !== groupId));
      if (selectedGroupId === groupId) setSelectedGroupId(null);
    } catch (err: any) {
      alert('Erro ao excluir: ' + err.message);
    }
  };

  // Instant Video Call
  const handleStartVideoCall = () => {
    const slug = `orbita-chat-${selectedGroupId?.slice(0, 8)}-${Math.random().toString(36).substring(2, 6)}`;
    const meetUrl = `https://meet.jit.si/${slug}#userInfo.displayName="${encodeURIComponent(
      currentEmployee?.name || 'Colaborador'
    )}"`;

    handleSendMessage(
      undefined,
      `📹 Iniciei uma chamada de vídeo agora! Clique no link para entrar: ${meetUrl}`
    );
    if (onOpenVideoRoom) {
      onOpenVideoRoom(meetUrl, `Meet: ${selectedGroup?.name || 'Reunião'}`);
    } else {
      window.open(meetUrl, '_blank');
    }
  };

  // Toggle member in group creation
  const toggleMember = (empId: string) => {
    setSelectedMembers((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  // Partner for Direct 1:1 chat
  const getDirectChatPartner = (group: ChatGroup) => {
    if (!group.is_direct) return null;
    const members = allMembers.filter((m) => m.group_id === group.id);
    const otherMember = members.find((m) => m.employee_id !== currentEmployee?.id);
    if (!otherMember) {
      return employees.find((e) => e.id === currentEmployee?.id) || null;
    }
    return otherMember.employee || employees.find((e) => e.id === otherMember.employee_id) || null;
  };

  // Filtered Groups
  const filteredGroups = useMemo(() => {
    return groups.filter((g) => {
      if (activeTab === 'direct' && !g.is_direct) return false;
      if (activeTab === 'group' && g.is_direct) return false;
      if (activeTab === 'busy') {
        if (!g.is_direct) return false;
        const partner = getDirectChatPartner(g);
        if (!partner || !getEmployeeCurrentMeeting(partner.id)) return false;
      }
      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase();
      if (g.is_direct) {
        const partner = getDirectChatPartner(g);
        return (
          partner?.name.toLowerCase().includes(q) ||
          partner?.department.toLowerCase().includes(q) ||
          partner?.position?.toLowerCase().includes(q)
        );
      } else {
        return g.name.toLowerCase().includes(q);
      }
    });
  }, [groups, activeTab, searchQuery, allMembers, currentEmployee, getEmployeeCurrentMeeting]);

  // Selected Group details
  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) || null,
    [groups, selectedGroupId]
  );

  const selectedPartner = useMemo(() => {
    if (!selectedGroup || !selectedGroup.is_direct) return null;
    return getDirectChatPartner(selectedGroup);
  }, [selectedGroup, allMembers, currentEmployee]);

  // Check if current partner is currently in a meeting
  const partnerCurrentMeeting = useMemo(() => {
    if (!selectedPartner) return null;
    return getEmployeeCurrentMeeting(selectedPartner.id);
  }, [selectedPartner, getEmployeeCurrentMeeting]);

  // Contacts list for New Direct Chat modal
  const filteredContacts = useMemo(() => {
    return employees
      .filter((e) => e.id !== currentEmployee?.id)
      .filter((e) => {
        if (!contactSearch.trim()) return true;
        const q = contactSearch.toLowerCase();
        return (
          e.name.toLowerCase().includes(q) ||
          e.department.toLowerCase().includes(q) ||
          e.position?.toLowerCase().includes(q) ||
          e.email.toLowerCase().includes(q)
        );
      });
  }, [employees, currentEmployee, contactSearch]);

  // Render meeting card for messages
  const renderMeetingCard = (m: ChatMessage) => {
    if (!m.metadata) return null;
    return (
      <div className="bg-gradient-to-br from-[#0c1938] via-[#09132b] to-[#060c1c] border border-blue-500/40 rounded-2xl p-3 sm:p-4 shadow-xl space-y-3 text-slate-200 w-full">
        <div className="flex items-start justify-between gap-2 border-b border-[#1e2d54] pb-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 sm:p-2 bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 rounded-xl shrink-0">
              <CalendarCheck className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <span className="text-[9px] sm:text-[10px] uppercase font-bold tracking-wider text-emerald-400 block">
                {t('chat.meetingCard.badge')}
              </span>
              <h4 className="text-xs sm:text-sm font-bold text-white leading-tight">
                {m.metadata.title}
              </h4>
            </div>
          </div>
        </div>

        <div className="space-y-1 text-xs text-slate-300">
          <div className="flex items-center gap-2 text-slate-300">
            <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span className="text-[11px] sm:text-xs">
              {new Date(m.metadata.start_time).toLocaleDateString(locale, {
                weekday: 'short',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              })}
            </span>
          </div>

          <div className="flex items-center gap-2 text-amber-300 font-mono font-bold text-[11px] sm:text-xs">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {new Date(m.metadata.start_time).toLocaleTimeString(locale, {
                hour: '2-digit',
                minute: '2-digit',
              })}{' '}
              {t('chat.meetingCard.at')}{' '}
              {new Date(m.metadata.end_time).toLocaleTimeString(locale, {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>

          <div className="flex items-center gap-2 text-slate-300 text-[11px] sm:text-xs">
            <MapPin className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="truncate">{m.metadata.location}</span>
          </div>
        </div>

        {/* ATA PRÉVIA / PAUTA */}
        {m.metadata.meeting_minutes && (
          <div className="bg-[#070d1e] border border-[#1e2d54] rounded-xl p-2.5 space-y-1 text-xs">
            <div className="flex items-center gap-1 font-bold text-blue-300 text-[11px]">
              <FileText className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span>{t('chat.meetingCard.minutesLabel')}</span>
            </div>
            <p className="text-slate-300 text-[11px] whitespace-pre-wrap leading-relaxed pl-4">
              {m.metadata.meeting_minutes}
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#172545]">
          {m.metadata.virtual_room_url && (
            <button
              type="button"
              onClick={() => {
                if (onOpenVideoRoom && m.metadata?.virtual_room_url) {
                  onOpenVideoRoom(m.metadata.virtual_room_url, m.metadata.title);
                } else if (m.metadata?.virtual_room_url) {
                  window.open(m.metadata.virtual_room_url, '_blank');
                }
              }}
              className="flex-1 py-1.5 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold text-center flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/30 transition-all cursor-pointer active:scale-95"
            >
              <Video className="w-3.5 h-3.5" />
              {t('chat.meetingCard.joinMeeting')}
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              exportICS(
                m.metadata?.title || 'Reunião',
                m.metadata?.start_time || new Date().toISOString(),
                m.metadata?.end_time || new Date().toISOString(),
                m.metadata?.location || '',
                m.metadata?.description || '',
                m.metadata?.virtual_room_url || ''
              )
            }
            className="py-1.5 px-2.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 hover:text-white rounded-xl text-xs font-semibold transition flex items-center gap-1 cursor-pointer active:scale-95"
            title="Salvar no Google Agenda / Outlook"
          >
            <Download className="w-3.5 h-3.5" />
            .ICS
          </button>

          <button
            type="button"
            onClick={() =>
              copyMeetingInvite(
                m.metadata?.title || 'Reunião',
                m.metadata?.start_time || new Date().toISOString(),
                m.metadata?.end_time || new Date().toISOString(),
                m.metadata?.location || '',
                m.metadata?.meeting_minutes || '',
                m.metadata?.virtual_room_url || ''
              )
            }
            className="py-1.5 px-2.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 hover:text-white rounded-xl text-xs font-semibold transition flex items-center gap-1 cursor-pointer active:scale-95"
            title={t('chat.actions.copy')}
          >
            <Share2 className="w-3.5 h-3.5" />
            {t('chat.meetingCard.copyInvite')}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full">
      {/* ========================================================================= */}
      {/* 1. VISÃO MOBILE DEDICADA (< lg) — ESTILO WHATSAPP / SLACK NATIVO          */}
      {/* ========================================================================= */}
      <div className="lg:hidden flex flex-col h-[calc(100dvh-3.75rem-4.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] w-full bg-[#070d1e]">
        {!selectedGroupId ? (
          /* ------------------------------------------------------------------- */
          /* MOBILE VIEW: LISTA DE CONVERSAS & DIRETÓRIO                        */
          /* ------------------------------------------------------------------- */
          <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#070d1e] relative">
            {/* Header Mobile Compacto */}
            <div className="p-3 bg-[#0b1428] border-b border-[#172545] space-y-2.5 shadow-md shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-1.5">
                      {t('chat.title')}
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    </h2>
                    <p className="text-[11px] text-slate-400">{t('chat.subtitle')}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setModalMode('direct');
                    setShowNewChatModal(true);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-semibold text-xs shadow-md shadow-blue-600/30 active:scale-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t('chat.newChat')}</span>
                </button>
              </div>

              {/* Barra de Busca Mobile */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('chat.searchPlaceholder')}
                  className="w-full pl-9 pr-8 py-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Filtros em Chips Deslizáveis */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {[
                  { id: 'all', label: t('chat.tabs.all') },
                  { id: 'direct', label: t('chat.tabs.direct') },
                  { id: 'group', label: t('chat.tabs.group') },
                  { id: 'busy', label: t('chat.tabs.busy') },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-all active:scale-95 ${
                      activeTab === tab.id
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-[#070d1e] text-slate-400 border border-[#1e2d54] hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Lista de Conversas Mobile */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#172545]/60 p-2 space-y-1 pb-20">
              {loading ? (
                <div className="text-center text-slate-500 py-16 text-xs flex flex-col items-center gap-2">
                  <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  <span>{t('chat.messages.loadingChats')}</span>
                </div>
              ) : filteredGroups.length === 0 ? (
                <div className="text-center text-slate-400 py-16 px-4 text-xs space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mx-auto">
                    <MessageSquare className="w-6 h-6 opacity-80" />
                  </div>
                  <p className="font-semibold text-slate-300">{t('chat.messages.noChatsFound')}</p>
                  <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                    {searchQuery
                      ? 'Tente buscar por outro termo ou limpe a pesquisa.'
                      : t('chat.messages.noChatsDesc')}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setModalMode('direct');
                      setShowNewChatModal(true);
                    }}
                    className="mt-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold text-xs inline-flex items-center gap-1.5 shadow-md shadow-blue-600/30"
                  >
                    <Plus className="w-4 h-4" />
                    {t('chat.messages.firstChatBtn')}
                  </button>
                </div>
              ) : (
                filteredGroups.map((g) => {
                  const isDirect = g.is_direct;
                  const partner = isDirect ? getDirectChatPartner(g) : null;
                  const busyMeeting = partner ? getEmployeeCurrentMeeting(partner.id) : null;

                  return (
                    <div
                      key={g.id}
                      onClick={() => setSelectedGroupId(g.id)}
                      className="flex items-center gap-3 p-3 rounded-2xl bg-[#0b1428]/60 hover:bg-[#0b1428] border border-[#172545]/80 active:scale-[0.98] transition-all cursor-pointer shadow-xs"
                    >
                      {/* Avatar com Indicador de Status */}
                      <div className="relative shrink-0">
                        {isDirect ? (
                          partner?.avatar_url ? (
                            <img
                              src={partner.avatar_url}
                              alt={partner.name}
                              className="w-12 h-12 rounded-full object-cover border border-blue-400/50 shadow-sm"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-sm font-bold shadow-sm">
                              {partner ? partner.name.charAt(0).toUpperCase() : '?'}
                            </div>
                          )
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shadow-sm">
                            <Hash className="w-6 h-6" />
                          </div>
                        )}

                        {/* Status Dot */}
                        {isDirect && (
                          busyMeeting ? (
                            <span
                              className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-rose-500 border-2 border-[#070d1e] rounded-full shadow-xs flex items-center justify-center"
                              title={t('chat.status.inMeetingBadge')}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                            </span>
                          ) : (
                            <span
                              className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-emerald-500 border-2 border-[#070d1e] rounded-full shadow-xs"
                              title={t('chat.status.online')}
                            />
                          )
                        )}
                      </div>

                      {/* Informações da Conversa */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="text-sm font-bold text-white truncate">
                            {isDirect ? partner?.name || g.name : g.name}
                          </span>
                          <span className="text-[10px] text-slate-500 shrink-0">
                            {new Date(g.created_at).toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-slate-400">
                          {isDirect ? (
                            busyMeeting ? (
                              <span className="text-rose-400 font-semibold truncate flex items-center gap-1 text-[11px]">
                                🔴 {t('chat.status.inMeetingUntil', { time: new Date(busyMeeting.end_time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })}
                              </span>
                            ) : (
                              <span className="truncate text-slate-400 text-[11px]">
                                {partner?.position || partner?.department || 'Colaborador Órbita'}
                              </span>
                            )
                          ) : (
                            <span className="flex items-center gap-1 text-slate-400 text-[11px]">
                              <Users className="w-3 h-3 text-blue-400" />
                              {t('chat.messages.channelGroup')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Floating Action Button (FAB) no Mobile */}
            <button
              type="button"
              onClick={() => {
                setModalMode('direct');
                setShowNewChatModal(true);
              }}
              aria-label={t('chat.newChat')}
              className="fixed bottom-20 right-4 z-30 w-14 h-14 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xl shadow-blue-600/40 flex items-center justify-center active:scale-90 transition-all cursor-pointer border border-blue-400/40"
            >
              <Plus className="w-7 h-7 stroke-[2.5]" />
            </button>
          </div>
        ) : (
          /* ------------------------------------------------------------------- */
          /* MOBILE VIEW: CONVERSA ATIVA (TELA CHEIA NATIVA)                    */
          /* ------------------------------------------------------------------- */
          <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#030712] relative">
            {/* Top Bar Fixa do Chat Mobile */}
            <div className="p-2.5 px-3 bg-[#0b1428] border-b border-[#172545] flex items-center justify-between shadow-md shrink-0 z-20">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setSelectedGroupId(null)}
                  className="p-1.5 -ml-1 rounded-xl text-blue-400 hover:bg-[#142347] active:scale-90 transition-all shrink-0 cursor-pointer"
                  title="Voltar"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>

                <div className="relative shrink-0">
                  {selectedGroup?.is_direct ? (
                    selectedPartner?.avatar_url ? (
                      <img
                        src={selectedPartner.avatar_url}
                        alt={selectedPartner.name}
                        className="w-10 h-10 rounded-full object-cover border border-blue-400/50 shadow-xs"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold shadow-xs">
                        {selectedPartner ? selectedPartner.name.charAt(0).toUpperCase() : '?'}
                      </div>
                    )
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shadow-xs">
                      <Hash className="w-5 h-5" />
                    </div>
                  )}

                  {selectedGroup?.is_direct && (
                    partnerCurrentMeeting ? (
                      <span
                        className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-rose-500 border-2 border-[#0b1428] rounded-full shadow-xs"
                        title={t('chat.status.inMeetingBadge')}
                      />
                    ) : (
                      <span
                        className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 border-2 border-[#0b1428] rounded-full shadow-xs"
                        title={t('chat.status.online')}
                      />
                    )
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-white text-sm truncate">
                    {selectedGroup?.is_direct
                      ? selectedPartner?.name || selectedGroup?.name
                      : selectedGroup?.name}
                  </h3>

                  <div className="text-[11px] truncate">
                    {selectedGroup?.is_direct ? (
                      partnerCurrentMeeting ? (
                        <span className="text-rose-400 font-semibold flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-ping" />
                          {t('chat.status.inMeetingUntil', { time: new Date(partnerCurrentMeeting.end_time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })}
                        </span>
                      ) : (
                        <span className="text-emerald-400 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          {t('chat.status.online')} {selectedPartner?.department && `• ${selectedPartner.department}`}
                        </span>
                      )
                    ) : (
                      <span className="text-slate-400">
                        {t('chat.messages.membersCount', { count: selectedGroupMembers.length })}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Botões de Ação na Barra Superior Mobile */}
              <div className="flex items-center gap-1 shrink-0">
                {/* Agendar Reunião */}
                <button
                  type="button"
                  onClick={() => {
                    setMeetingError(null);
                    setMeetingForm((prev) => ({
                      ...prev,
                      title: selectedPartner ? `Alinhamento com ${selectedPartner.name}` : `Reunião ${selectedGroup?.name}`,
                    }));
                    setShowScheduleModal(true);
                  }}
                  className="p-2 rounded-xl bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/30 active:scale-90 transition-all cursor-pointer"
                  title={t('chat.actions.scheduleMeetingWithMinutes')}
                >
                  <CalendarCheck className="w-4 h-4" />
                </button>

                {/* Iniciar Video Meet */}
                <button
                  type="button"
                  onClick={handleStartVideoCall}
                  className="p-2 rounded-xl bg-blue-600/20 text-blue-300 border border-blue-500/30 hover:bg-blue-600/30 active:scale-90 transition-all cursor-pointer"
                  title={t('chat.actions.startVideoCall')}
                >
                  <Video className="w-4 h-4" />
                </button>

                {/* Excluir Conversa */}
                {selectedGroup && (
                  <button
                    type="button"
                    onClick={(e) => handleDeleteGroup(selectedGroup.id, e)}
                    className="p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-950/40 active:scale-90 transition-all cursor-pointer"
                    title={t('chat.actions.deleteGroup')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Aviso Compacto se colega estiver em reunião */}
            {selectedGroup?.is_direct && partnerCurrentMeeting && (
              <div className="p-2 px-3 bg-rose-950/60 border-b border-rose-800/40 flex items-center justify-between text-xs text-rose-200 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Clock className="w-3.5 h-3.5 text-rose-400 shrink-0 animate-pulse" />
                  <span className="truncate text-[11px]">
                    {t('chat.status.inMeetingUntil', { time: new Date(partnerCurrentMeeting.end_time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMeetingError(null);
                    setMeetingForm((prev) => ({
                      ...prev,
                      title: `Reunião com ${selectedPartner?.name}`,
                      start_time: new Date(partnerCurrentMeeting.end_time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
                    }));
                    setShowScheduleModal(true);
                  }}
                  className="text-[11px] font-bold text-rose-300 underline hover:text-white shrink-0 ml-2 cursor-pointer"
                >
                  {t('chat.actions.scheduleForLater')}
                </button>
              </div>
            )}

            {/* Área de Mensagens Mobile */}
            <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-[#030712]/90">
              {messages.length === 0 ? (
                <div className="text-center text-slate-500 py-16 text-xs space-y-2">
                  <Sparkles className="w-8 h-8 text-blue-400/40 mx-auto" />
                  <p className="font-medium text-slate-300">{t('chat.messages.emptyConversation')}</p>
                  <p className="text-[11px] text-slate-500">
                    {t('chat.messages.emptyConversationSubtitle')}
                  </p>
                </div>
              ) : (
                messages.map((m, idx) => {
                  const isMe = m.sender_id === currentEmployee?.id;
                  const prevMsg = messages[idx - 1];
                  const isSequence = prevMsg && prevMsg.sender_id === m.sender_id;
                  const isMeetingInvite = m.message_type === 'meeting_invite' || Boolean(m.metadata?.start_time);

                  return (
                    <div
                      key={m.id}
                      className={`flex gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isMe && (
                        <div className="w-6 shrink-0">
                          {!isSequence && (
                            m.sender?.avatar_url ? (
                              <img
                                src={m.sender.avatar_url}
                                alt={m.sender.name}
                                className="w-6 h-6 rounded-full object-cover border border-blue-400/40"
                              />
                            ) : (
                              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-[9px] font-bold">
                                {m.sender?.name ? m.sender.name.charAt(0).toUpperCase() : '?'}
                              </div>
                            )
                          )}
                        </div>
                      )}

                      <div className={`max-w-[85%] ${isMe ? 'order-2' : ''}`}>
                        {!isMe && !isSequence && m.sender && !selectedGroup?.is_direct && (
                          <p className="text-[10px] text-blue-400 font-semibold mb-0.5 ml-1">
                            {m.sender.name}
                          </p>
                        )}

                        {isMeetingInvite ? (
                          renderMeetingCard(m)
                        ) : (
                          <div
                            className={`px-3.5 py-2 rounded-2xl text-xs leading-relaxed break-words ${
                              isMe
                                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-br-xs shadow-md shadow-blue-600/20 font-medium'
                                : 'bg-[#0b1428] border border-[#1e2d54] text-slate-100 rounded-bl-xs shadow-xs'
                            }`}
                          >
                            {m.message || (m as any).content}
                          </div>
                        )}

                        <p
                          className={`text-[9px] text-slate-500 mt-0.5 flex items-center gap-1 ${
                            isMe ? 'justify-end' : 'ml-1'
                          }`}
                        >
                          {new Date(m.created_at).toLocaleTimeString(locale, {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          {isMe && <CheckCheck className="w-3 h-3 text-blue-400" />}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Barra de Reações Rápidas Mobile */}
            <div className="px-2.5 py-1 bg-[#0b1428] border-t border-[#172545] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              <span className="text-[10px] text-slate-500 font-medium shrink-0 flex items-center gap-1">
                <Smile className="w-3 h-3 text-blue-400" />
              </span>
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleSendMessage(undefined, emoji)}
                  className="px-2 py-0.5 rounded-lg text-xs bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-200 active:scale-95 transition-all shrink-0 cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Composer / Campo de Envio Mobile */}
            <form
              onSubmit={(e) => handleSendMessage(e)}
              className="p-2.5 bg-[#0b1428] border-t border-[#172545] flex items-center gap-2 shrink-0 shadow-lg"
            >
              <input
                ref={mobileInputRef}
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={t('chat.messages.mobileInputPlaceholder')}
                className="flex-1 px-3.5 py-2 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-xs focus:outline-none focus:border-blue-500 shadow-inner"
              />
              <button
                type="submit"
                disabled={!newMessage.trim()}
                className="p-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl shadow-md shadow-blue-600/30 transition-all disabled:opacity-40 active:scale-90 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 2. VISÃO DESKTOP (>= lg) — DASHBOARD COMPLETO COM 2 COLUNAS               */}
      {/* ========================================================================= */}
      <div className="hidden lg:block space-y-6">
        {/* Header Desktop */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
                <MessageSquare className="w-7 h-7 text-blue-400" />
                {t('chat.title')}
              </h1>
              <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                {t('meetings.virtual.liveBadge')}
              </span>
            </div>
            <p className="text-slate-400 text-sm mt-1">
              {t('chat.desktopSubtitle')}
            </p>
          </div>

          <button
            onClick={() => {
              setModalMode('direct');
              setShowNewChatModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium text-sm shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t('chat.newChatOrGroup')}
          </button>
        </div>

        {/* Main Container Desktop */}
        <div className="grid grid-cols-12 gap-4 h-[calc(100vh-210px)] min-h-[580px]">
          {/* Left Sidebar: Conversations & Direct Messages */}
          <div className="col-span-4 bg-[#0b1428] rounded-2xl border border-[#172545] overflow-hidden flex flex-col shadow-xl h-full">
            {/* Search & Tabs */}
            <div className="p-3 border-b border-[#172545] space-y-2.5 bg-[#070d1e]/80">
              {/* Search Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('chat.searchChatPlaceholder')}
                  className="w-full pl-9 pr-3 py-1.5 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 bg-[#0b1428] p-1 rounded-xl border border-[#1e2d54]">
                {[
                  { id: 'all', label: t('chat.tabs.all') },
                  { id: 'direct', label: t('chat.tabs.direct') },
                  { id: 'group', label: t('chat.tabs.group') },
                  { id: 'busy', label: t('chat.tabs.busy') },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex-1 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Conversations List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#172545]/60 p-2 space-y-1">
              {loading ? (
                <div className="text-center text-slate-500 py-12 text-xs">
                  {t('chat.messages.loadingChats')}
                </div>
              ) : filteredGroups.length === 0 ? (
                <div className="text-center text-slate-500 py-12 text-xs">
                  {t('chat.messages.noChatsFound')}
                </div>
              ) : (
                filteredGroups.map((g) => {
                  const isSelected = selectedGroupId === g.id;
                  const isDirect = g.is_direct;
                  const partner = isDirect ? getDirectChatPartner(g) : null;
                  const busyMeeting = partner ? getEmployeeCurrentMeeting(partner.id) : null;

                  return (
                    <div
                      key={g.id}
                      onClick={() => setSelectedGroupId(g.id)}
                      className={`flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition-all group ${
                        isSelected
                          ? 'bg-blue-600/20 border border-blue-500/40 text-white shadow-sm'
                          : 'hover:bg-[#070d1e] text-slate-300 border border-transparent'
                      }`}
                    >
                      {/* Avatar with Status Indicator */}
                      <div className="relative shrink-0">
                        {isDirect ? (
                          partner?.avatar_url ? (
                            <img
                              src={partner.avatar_url}
                              alt={partner.name}
                              className="w-10 h-10 rounded-full object-cover border border-blue-400/40 shadow-xs"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold shadow-xs">
                              {partner ? partner.name.charAt(0).toUpperCase() : '?'}
                            </div>
                          )
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shadow-xs">
                            <Hash className="w-5 h-5" />
                          </div>
                        )}

                        {/* Status Dot */}
                        {isDirect && (
                          busyMeeting ? (
                            <span
                              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-rose-500 border-2 border-[#0b1428] rounded-full shadow-xs"
                              title={t('chat.status.inMeetingUntil', { time: new Date(busyMeeting.end_time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })}
                            />
                          ) : (
                            <span
                              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 border-2 border-[#0b1428] rounded-full shadow-xs"
                              title={t('chat.status.online')}
                            />
                          )
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span
                            className={`text-xs font-semibold truncate ${
                              isSelected ? 'text-white font-bold' : 'text-slate-200'
                            }`}
                          >
                            {isDirect ? partner?.name || g.name : g.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                          {isDirect ? (
                            busyMeeting ? (
                              <span className="text-rose-400 font-semibold truncate flex items-center gap-1">
                                🔴 {t('chat.status.inMeetingUntil', { time: new Date(busyMeeting.end_time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })}
                              </span>
                            ) : (
                              <span className="truncate">
                                {partner?.position || partner?.department || t('chat.status.online')}
                              </span>
                            )
                          ) : (
                            <span className="flex items-center gap-1 text-slate-400">
                              <Users className="w-3.5 h-3.5 text-blue-400" />
                              {t('chat.messages.channelGroup')}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Delete button */}
                      <button
                        onClick={(e) => handleDeleteGroup(g.id, e)}
                        title={t('chat.actions.deleteGroup')}
                        className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Area: Active Chat Window Desktop */}
          <div className="col-span-8 bg-[#0b1428] rounded-2xl border border-[#172545] overflow-hidden flex flex-col shadow-xl h-full">
            {!selectedGroup ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#070d1e]/40">
                <div className="w-16 h-16 rounded-3xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4 shadow-lg">
                  <MessageSquare className="w-8 h-8 opacity-80" />
                </div>
                <h3 className="text-base font-bold text-white mb-1">{t('chat.messages.welcomeTitle')}</h3>
                <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
                  {t('chat.messages.welcomeSubtitle')}
                </p>
                <button
                  onClick={() => {
                    setModalMode('direct');
                    setShowNewChatModal(true);
                  }}
                  className="mt-5 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/30 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {t('chat.messages.newDirectBtn')}
                </button>
              </div>
            ) : (
              <>
                {/* Chat Header Desktop */}
                <div className="p-3.5 px-5 border-b border-[#172545] bg-[#070d1e] flex items-center justify-between shrink-0 shadow-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      {selectedGroup.is_direct ? (
                        selectedPartner?.avatar_url ? (
                          <img
                            src={selectedPartner.avatar_url}
                            alt={selectedPartner.name}
                            className="w-10 h-10 rounded-full object-cover border border-blue-400/50 shadow-sm"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold shadow-sm">
                            {selectedPartner ? selectedPartner.name.charAt(0).toUpperCase() : '?'}
                          </div>
                        )
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shadow-sm">
                          <Hash className="w-5 h-5" />
                        </div>
                      )}

                      {selectedGroup.is_direct && (
                        partnerCurrentMeeting ? (
                          <span
                            className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-rose-500 border-2 border-[#070d1e] rounded-full shadow-xs"
                            title={t('chat.status.inMeetingBadge')}
                          />
                        ) : (
                          <span
                            className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-[#070d1e] rounded-full shadow-xs"
                            title={t('chat.status.online')}
                          />
                        )
                      )}
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-bold text-white text-sm flex items-center gap-2 truncate">
                        <span className="truncate">
                          {selectedGroup.is_direct
                            ? selectedPartner?.name || selectedGroup.name
                            : selectedGroup.name}
                        </span>
                        {selectedGroup.is_direct && (
                          partnerCurrentMeeting ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0 flex items-center gap-1 animate-pulse">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                              {t('chat.status.inMeetingUntil', { time: new Date(partnerCurrentMeeting.end_time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })}
                            </span>
                          ) : (
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 shrink-0">
                              {t('chat.status.online')}
                            </span>
                          )
                        )}
                      </h3>

                      <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-0.5 flex-wrap">
                        {selectedGroup.is_direct && selectedPartner ? (
                          <>
                            <span className="text-slate-300 font-medium">
                              {selectedPartner.position || selectedPartner.department}
                            </span>
                            {selectedPartner.department && (
                              <span className="text-slate-500">• {selectedPartner.department}</span>
                            )}
                            {selectedPartner.email && (
                              <span className="text-slate-500 flex items-center gap-1">
                                <Mail className="w-3 h-3 text-blue-400" /> {selectedPartner.email}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="flex items-center gap-1 text-slate-400">
                            <Users className="w-3.5 h-3.5 text-blue-400" />
                            {t('chat.messages.membersCount', { count: selectedGroupMembers.length })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Agendar Reunião Button */}
                    <button
                      onClick={() => {
                        setMeetingError(null);
                        setMeetingForm((prev) => ({
                          ...prev,
                          title: selectedPartner ? `Alinhamento com ${selectedPartner.name}` : `Reunião ${selectedGroup.name}`,
                        }));
                        setShowScheduleModal(true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 hover:text-emerald-200 border border-emerald-500/40 rounded-xl text-xs font-semibold transition-all shadow-sm active:scale-95 cursor-pointer"
                      title={t('chat.actions.scheduleMeetingWithMinutes')}
                    >
                      <CalendarCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{t('chat.actions.scheduleMeeting')}</span>
                    </button>

                    {/* Video Call Instant Button */}
                    <button
                      onClick={handleStartVideoCall}
                      title={t('chat.actions.startVideoCall')}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 hover:text-blue-200 border border-blue-500/40 rounded-xl text-xs font-semibold transition-all shadow-sm active:scale-95 cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5 text-blue-400" />
                      <span>{t('chat.actions.quickMeet')}</span>
                    </button>

                    {/* Delete button */}
                    <button
                      onClick={(e) => handleDeleteGroup(selectedGroup.id, e)}
                      title={t('chat.actions.deleteGroup')}
                      className="p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Busy Warning Banner if target user is in a meeting */}
                {selectedGroup.is_direct && partnerCurrentMeeting && (
                  <div className="p-2.5 px-4 bg-rose-950/40 border-b border-rose-800/40 flex items-center justify-between text-xs text-rose-200">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-rose-400 shrink-0 animate-pulse" />
                      <span>
                        <strong>{selectedPartner?.name}</strong> {t('chat.status.inMeetingUntil', { time: new Date(partnerCurrentMeeting.end_time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })} ("{partnerCurrentMeeting.title}").
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setMeetingError(null);
                        setMeetingForm((prev) => ({
                          ...prev,
                          title: `Reunião com ${selectedPartner?.name}`,
                          start_time: new Date(partnerCurrentMeeting.end_time).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
                        }));
                        setShowScheduleModal(true);
                      }}
                      className="text-[11px] font-bold underline hover:text-white cursor-pointer ml-2"
                    >
                      {t('chat.actions.scheduleForLater')}
                    </button>
                  </div>
                )}

                {/* Chat Messages Body Desktop */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#030712]/70">
                  {messages.length === 0 ? (
                    <div className="text-center text-slate-500 py-16 text-xs space-y-2">
                      <Sparkles className="w-8 h-8 text-blue-400/40 mx-auto" />
                      <p className="font-medium text-slate-400">{t('chat.messages.emptyConversation')}</p>
                      <p className="text-[11px] text-slate-500">
                        {t('chat.messages.emptyConversationSubtitle')}
                      </p>
                    </div>
                  ) : (
                    messages.map((m, idx) => {
                      const isMe = m.sender_id === currentEmployee?.id;
                      const prevMsg = messages[idx - 1];
                      const isSequence = prevMsg && prevMsg.sender_id === m.sender_id;
                      const isMeetingInvite = m.message_type === 'meeting_invite' || Boolean(m.metadata?.start_time);

                      return (
                        <div
                          key={m.id}
                          className={`flex gap-2.5 ${isMe ? 'justify-end' : 'justify-start'}`}
                        >
                          {!isMe && (
                            <div className="w-7 shrink-0">
                              {!isSequence && (
                                m.sender?.avatar_url ? (
                                  <img
                                    src={m.sender.avatar_url}
                                    alt={m.sender.name}
                                    className="w-7 h-7 rounded-full object-cover border border-blue-400/40 shadow-xs"
                                  />
                                ) : (
                                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-[10px] font-bold shadow-xs">
                                    {m.sender?.name ? m.sender.name.charAt(0).toUpperCase() : '?'}
                                  </div>
                                )
                              )}
                            </div>
                          )}

                          <div className={`max-w-[75%] ${isMe ? 'order-2' : ''}`}>
                            {!isMe && !isSequence && m.sender && !selectedGroup.is_direct && (
                              <p className="text-[11px] text-blue-400 font-semibold mb-1 ml-1">
                                {m.sender.name}
                              </p>
                            )}

                            {isMeetingInvite ? (
                              renderMeetingCard(m)
                            ) : (
                              <div
                                className={`px-4 py-2.5 rounded-2xl text-xs leading-relaxed break-words ${
                                  isMe
                                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-br-xs shadow-md shadow-blue-600/20 font-medium'
                                    : 'bg-[#0b1428] border border-[#1e2d54] text-slate-100 rounded-bl-xs shadow-sm'
                                }`}
                              >
                                {m.message || (m as any).content}
                              </div>
                            )}

                            <p
                              className={`text-[10px] text-slate-500 mt-1 flex items-center gap-1 ${
                                isMe ? 'justify-end' : 'ml-1'
                              }`}
                            >
                              {new Date(m.created_at).toLocaleTimeString(locale, {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                              {isMe && <CheckCheck className="w-3 h-3 text-blue-400" />}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Quick Emojis Bar Desktop */}
                <div className="px-4 py-1.5 bg-[#070d1e] border-t border-[#172545] flex items-center gap-1.5 overflow-x-auto">
                  <span className="text-[11px] text-slate-500 font-medium mr-1 shrink-0 flex items-center gap-1">
                    <Smile className="w-3.5 h-3.5 text-blue-400" /> {t('chat.actions.quickReactions')}
                  </span>
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => handleSendMessage(undefined, emoji)}
                      className="px-2 py-1 rounded-lg text-xs bg-[#0b1428] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-200 transition-colors shrink-0 cursor-pointer"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                {/* Input Form Desktop */}
                <form
                  onSubmit={(e) => handleSendMessage(e)}
                  className="p-3 bg-[#070d1e] border-t border-[#172545] flex gap-2"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder={t('chat.messages.inputPlaceholder')}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-[#0b1428] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-xs focus:outline-none focus:border-blue-500 transition-all shadow-inner"
                  />
                  <button
                    type="submit"
                    disabled={!newMessage.trim()}
                    className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-blue-600/30 transition-all disabled:opacity-40 flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {t('chat.messages.sendBtn')}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. MODAIS TOUCH-FRIENDLY COMPARTILHADOS                                   */}
      {/* ========================================================================= */}

      {/* MODAL: AGENDAR REUNIÃO DIRETO DO CHAT COM ATA PRÉVIA */}
      {showScheduleModal && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto animate-fadeIn"
          onClick={() => setShowScheduleModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-t-3xl sm:rounded-3xl w-full max-w-lg p-5 sm:p-7 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#172545] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <CalendarCheck className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">{t('chat.modalSchedule.title')}</h3>
                  <p className="text-[11px] sm:text-xs text-slate-400">
                    {t('chat.modalSchedule.subtitle')}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowScheduleModal(false)}
                className="p-1.5 rounded-xl hover:bg-[#142347] text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {meetingError && (
              <div className="p-3 bg-rose-950/70 border border-rose-800 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{meetingError}</span>
              </div>
            )}

            <form onSubmit={handleScheduleMeeting} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('chat.modalSchedule.fieldTitle')}
                </label>
                <input
                  type="text"
                  required
                  value={meetingForm.title}
                  onChange={(e) => setMeetingForm({ ...meetingForm, title: e.target.value })}
                  placeholder={t('chat.modalSchedule.fieldTitlePlaceholder')}
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">{t('chat.modalSchedule.fieldDate')}</label>
                  <input
                    type="date"
                    required
                    value={meetingForm.date}
                    onChange={(e) => setMeetingForm({ ...meetingForm, date: e.target.value })}
                    className="w-full px-2.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">{t('chat.modalSchedule.fieldStartTime')}</label>
                  <input
                    type="time"
                    required
                    value={meetingForm.start_time}
                    onChange={(e) => setMeetingForm({ ...meetingForm, start_time: e.target.value })}
                    className="w-full px-2.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">{t('chat.modalSchedule.fieldEndTime')}</label>
                  <input
                    type="time"
                    required
                    value={meetingForm.end_time}
                    onChange={(e) => setMeetingForm({ ...meetingForm, end_time: e.target.value })}
                    className="w-full px-2.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('chat.modalSchedule.fieldRoom')}
                </label>
                <select
                  value={meetingForm.room_id}
                  onChange={(e) => setMeetingForm({ ...meetingForm, room_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="virtual">{t('chat.modalSchedule.virtualRoomOption')}</option>
                  {physicalRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      🏢 {r.name} ({r.company?.name || 'Matriz'}) — Cap: {r.capacity}
                    </option>
                  ))}
                </select>
              </div>

              {/* ATA PRÉVIA / PAUTA */}
              <div>
                <label className="block text-xs font-semibold text-blue-300 mb-1 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-400" />
                  {t('chat.modalSchedule.fieldMinutes')}
                </label>
                <textarea
                  rows={3}
                  value={meetingForm.meeting_minutes}
                  onChange={(e) => setMeetingForm({ ...meetingForm, meeting_minutes: e.target.value })}
                  placeholder={t('chat.modalSchedule.fieldMinutesPlaceholder')}
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 leading-relaxed font-mono"
                />
              </div>

              {/* Informações dos Participantes */}
              <div className="bg-[#070d1e] border border-[#1e2d54] rounded-xl p-2.5 space-y-1 text-xs">
                <span className="text-slate-400 font-semibold text-[11px]">{t('chat.modalSchedule.invitedParticipants')}</span>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {selectedGroupMembers.map((m) => {
                    const emp = employees.find((e) => e.id === m.employee_id);
                    return (
                      <span
                        key={m.id}
                        className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-300 border border-blue-500/20 text-[10px] font-medium"
                      >
                        {emp?.name || t('chat.status.online')}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="px-4 py-2 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  {t('chat.modalSchedule.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={meetingSubmitting}
                  className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30 transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  <CalendarCheck className="w-4 h-4" />
                  {meetingSubmitting ? t('chat.modalSchedule.scheduling') : t('chat.modalSchedule.btnSchedule')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Nova Conversa / Criar Grupo */}
      {showNewChatModal && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn"
          onClick={() => setShowNewChatModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-t-3xl sm:rounded-3xl w-full max-w-lg p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-blue-400" />
                {t('chat.modalNew.title')}
              </h2>
              <button
                onClick={() => setShowNewChatModal(false)}
                className="p-1.5 rounded-lg hover:bg-[#142347] text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="flex items-center gap-2 border-b border-[#172545] pb-2">
              <button
                onClick={() => setModalMode('direct')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  modalMode === 'direct'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-400 hover:bg-[#121f3f] hover:text-slate-200'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                {t('chat.modalNew.modeDirect')}
              </button>
              <button
                onClick={() => setModalMode('group')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  modalMode === 'group'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-400 hover:bg-[#121f3f] hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                {t('chat.modalNew.modeGroup')}
              </button>
            </div>

            {/* Tab 1: Conversa Direta (1:1) */}
            {modalMode === 'direct' ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">
                  {t('chat.modalNew.selectColleaguePrompt')}
                </p>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={contactSearch}
                    onChange={(e) => setContactSearch(e.target.value)}
                    placeholder={t('chat.modalNew.searchPlaceholder')}
                    className="w-full pl-9 pr-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>

                <div className="max-h-60 overflow-y-auto space-y-1.5 rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2">
                  {filteredContacts.length === 0 ? (
                    <p className="text-center text-slate-500 py-6 text-xs">
                      {t('chat.modalNew.noColleagueFound')}
                    </p>
                  ) : (
                    filteredContacts.map((emp) => {
                      const busy = getEmployeeCurrentMeeting(emp.id);

                      return (
                        <div
                          key={emp.id}
                          onClick={() => startDirectChat(emp)}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-[#121f3f] border border-transparent hover:border-[#1e2d54] cursor-pointer transition-all group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative shrink-0">
                              {emp.avatar_url ? (
                                <img
                                  src={emp.avatar_url}
                                  alt={emp.name}
                                  className="w-9 h-9 rounded-full object-cover border border-blue-400/40"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold">
                                  {emp.name.charAt(0).toUpperCase()}
                                </div>
                              )}
                              {busy ? (
                                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-rose-500 border-2 border-[#070d1e] rounded-full" />
                              ) : (
                                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-[#070d1e] rounded-full" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white group-hover:text-blue-300 truncate">
                                {emp.name}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate">
                                {emp.position || emp.department} {emp.department && `• ${emp.department}`}
                              </p>
                            </div>
                          </div>

                          {busy ? (
                            <span className="text-[10px] text-rose-400 font-bold px-2 py-0.5 rounded-lg bg-rose-500/10 border border-rose-500/20 shrink-0">
                              {t('chat.status.inMeetingBadge')}
                            </span>
                          ) : (
                            <span className="text-[11px] text-blue-400 font-semibold px-2.5 py-1 rounded-lg bg-blue-600/10 border border-blue-500/20 group-hover:bg-blue-600 group-hover:text-white transition-all shrink-0">
                              {t('chat.modalNew.startChatBtn')}
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              /* Tab 2: Novo Grupo */
              <form onSubmit={handleCreateGroup} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {t('chat.modalNew.groupNameLabel')}
                  </label>
                  <input
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    required
                    placeholder={t('chat.modalNew.groupNamePlaceholder')}
                    className="w-full px-4 py-2 bg-[#070d1e] border border-[#1e2d54] text-slate-100 rounded-xl placeholder-slate-500 text-xs focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {t('chat.modalNew.selectMembersLabel', { count: selectedMembers.length })}
                  </label>
                  <div className="max-h-48 overflow-y-auto rounded-xl border border-[#1e2d54] bg-[#070d1e] divide-y divide-[#172545] p-1">
                    {employees
                      .filter((e) => e.id !== currentEmployee?.id)
                      .map((emp) => (
                        <label
                          key={emp.id}
                          className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                            selectedMembers.includes(emp.id)
                              ? 'bg-blue-950/50 text-white'
                              : 'hover:bg-[#121f3f] text-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selectedMembers.includes(emp.id)}
                            onChange={() => toggleMember(emp.id)}
                            className="w-4 h-4 rounded border-[#1e2d54] text-blue-600 focus:ring-blue-500 bg-[#070d1e]"
                          />
                          {emp.avatar_url ? (
                            <img
                              src={emp.avatar_url}
                              alt={emp.name}
                              className="w-7 h-7 rounded-full object-cover border border-blue-400/40 shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                              {emp.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold truncate">{emp.name}</p>
                            <p className="text-[10px] text-slate-400 truncate">{emp.department}</p>
                          </div>
                        </label>
                      ))}
                  </div>
                </div>

                <div className="flex gap-3 justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewChatModal(false)}
                    className="px-4 py-2 rounded-xl border border-[#1e2d54] text-slate-300 text-xs font-medium hover:bg-[#121f3f] transition-all cursor-pointer"
                  >
                    {t('chat.modalNew.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !groupName.trim() || selectedMembers.length === 0}
                    className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? t('chat.modalNew.creating') : t('chat.modalNew.btnCreateGroup')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

