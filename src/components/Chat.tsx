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
  UserPlus,
  Filter,
  ChevronLeft,
  Video,
} from 'lucide-react';
import {
  supabase,
  type ChatGroup,
  type ChatMessage,
  type Employee,
  type ChatGroupMember,
} from '@/lib/supabase';

interface Props {
  currentEmployee: Employee | null;
  employees: Employee[];
  initialTargetEmployee?: Employee | null;
  onResetInitialTarget?: () => void;
}

const QUICK_EMOJIS = ['👍', '👏', '🎉', '❤️', '🚀', '🔥', '✅', '🙌'];

export function Chat({
  currentEmployee,
  employees,
  initialTargetEmployee,
  onResetInitialTarget,
}: Props) {
  const [groups, setGroups] = useState<ChatGroup[]>([]);
  const [allMembers, setAllMembers] = useState<ChatGroupMember[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<ChatGroupMember[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);

  // Filter & Search State
  const [activeTab, setActiveTab] = useState<'all' | 'direct' | 'group'>('all');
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

  // Load Groups and all memberships for the current user
  const loadChatData = useCallback(async () => {
    if (!currentEmployee) return;
    try {
      // 1. Fetch group memberships of current employee
      const { data: myMemberships } = await supabase
        .from('chat_group_members')
        .select('group_id')
        .eq('employee_id', currentEmployee.id);

      const groupIds = (myMemberships || []).map((m) => m.group_id);

      // If user has groups or wants to see all accessible
      let groupsQuery = supabase.from('chat_groups').select('*');
      if (groupIds.length > 0) {
        groupsQuery = groupsQuery.in('id', groupIds);
      } else {
        // Fallback or empty
        groupsQuery = groupsQuery.eq('created_by', currentEmployee.id);
      }

      const [{ data: groupsData }, { data: membersData }] = await Promise.all([
        groupsQuery.order('created_at', { ascending: false }),
        supabase
          .from('chat_group_members')
          .select('*, employee:employees(*)')
          .in('group_id', groupIds.length > 0 ? groupIds : ['00000000-0000-0000-0000-000000000000']),
      ]);

      setGroups((groupsData || []) as ChatGroup[]);
      setAllMembers((membersData || []) as ChatGroupMember[]);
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

  // Handle deep link / direct chat opening from outside (e.g. Birthday card or Employee directory)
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
            content: payload.new.content,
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

  // Start or open a direct 1:1 chat with a specific employee
  const startDirectChat = async (targetEmployee: Employee) => {
    if (!currentEmployee) return;

    setSubmitting(true);
    try {
      // Check if a direct chat between current user and target already exists
      const targetMemberships = allMembers.filter(
        (m) => m.employee_id === targetEmployee.id
      );

      const myGroupIds = allMembers
        .filter((m) => m.employee_id === currentEmployee.id)
        .map((m) => m.group_id);

      // Find direct group that has both members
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

      // If not found, create new direct chat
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

      // Add both members
      const memberInserts = [
        { group_id: newGroup.id, employee_id: currentEmployee.id },
        { group_id: newGroup.id, employee_id: targetEmployee.id },
      ];

      // If chatting with self (notes), deduplicate
      const uniqueInserts =
        currentEmployee.id === targetEmployee.id
          ? [memberInserts[0]]
          : memberInserts;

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

      const allMemberIds = [
        ...new Set([currentEmployee.id, ...selectedMembers]),
      ];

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
          content: msgContent,
        })
        .select('*, sender:employees(*)')
        .single();

      if (error) throw error;

      // Local optimistic update if not received yet
      if (insertedMsg) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === insertedMsg.id)) return prev;
          return [...prev, insertedMsg as ChatMessage];
        });
      }

      // If 1:1 conversation, send notification to the other participant
      const currentGroup = groups.find((g) => g.id === selectedGroupId);
      if (currentGroup?.is_direct) {
        const otherMember = selectedGroupMembers.find(
          (m) => m.employee_id !== currentEmployee.id
        );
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

  const handleStartVideoCall = async () => {
    if (!selectedGroupId || !currentEmployee) return;
    const slug = `orbita-chat-${selectedGroupId.slice(0, 12)}`;
    const meetingUrl = `https://meet.jit.si/${slug}#userInfo.displayName="${encodeURIComponent(currentEmployee.name)}"`;
    const callMsg = `🎥 Iniciei uma chamada de vídeo no Órbita Meet!\nClique no link para entrar na sala: ${meetingUrl}`;
    await handleSendMessage(undefined, callMsg);
    window.open(meetingUrl, '_blank');
  };

  const handleDeleteGroup = async (groupId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Deseja realmente excluir ou sair desta conversa?')) return;
    try {
      await supabase.from('chat_groups').delete().eq('id', groupId);
      if (selectedGroupId === groupId) setSelectedGroupId(null);
      await loadChatData();
    } catch (err: any) {
      alert('Erro ao excluir: ' + err.message);
    }
  };

  const toggleMember = (empId: string) => {
    setSelectedMembers((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  // Helper to get Direct Chat partner info
  const getDirectChatPartner = (group: ChatGroup): Employee | null => {
    if (!group.is_direct) return null;
    const groupMems = allMembers.filter((m) => m.group_id === group.id);
    const other = groupMems.find((m) => m.employee_id !== currentEmployee?.id);
    if (other && other.employee) return other.employee;
    // If chatting with self
    const self = groupMems.find((m) => m.employee_id === currentEmployee?.id);
    return self?.employee || null;
  };

  // Filtered groups list for sidebar
  const filteredGroups = useMemo(() => {
    return groups.filter((g) => {
      // Tab filter
      if (activeTab === 'direct' && !g.is_direct) return false;
      if (activeTab === 'group' && g.is_direct) return false;

      // Search filter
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
  }, [groups, activeTab, searchQuery, allMembers, currentEmployee]);

  // Selected Group details
  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) || null,
    [groups, selectedGroupId]
  );

  const selectedPartner = useMemo(() => {
    if (!selectedGroup || !selectedGroup.is_direct) return null;
    return getDirectChatPartner(selectedGroup);
  }, [selectedGroup, allMembers, currentEmployee]);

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <MessageSquare className="w-7 h-7 text-blue-400" />
              Chat Corporativo
            </h1>
            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Ao Vivo
            </span>
          </div>
          <p className="text-slate-400 text-sm mt-1">
            Mensagens diretas privadas e canais de equipe integrados em tempo real.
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
          Nova Conversa / Grupo
        </button>
      </div>

      {/* Main Container */}
      <div className="grid lg:grid-cols-12 gap-4 h-[calc(100vh-210px)] min-h-[560px]">
        {/* Left Sidebar: Conversations & Direct Messages (Hidden on mobile when chat is active) */}
        <div
          className={`${
            selectedGroupId ? 'hidden lg:flex' : 'flex'
          } lg:col-span-4 bg-[#0b1428] rounded-2xl border border-[#172545] overflow-hidden flex-col shadow-xl h-full`}
        >
          {/* Search & Tabs */}
          <div className="p-3 border-b border-[#172545] space-y-2.5 bg-[#070d1e]/80">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar conversa ou colega..."
                className="w-full pl-9 pr-3 py-1.5 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1 bg-[#0b1428] p-1 rounded-xl border border-[#1e2d54]">
              <button
                onClick={() => setActiveTab('all')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'all'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Todas
              </button>
              <button
                onClick={() => setActiveTab('direct')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                  activeTab === 'direct'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <User className="w-3 h-3" />
                Diretas (1:1)
              </button>
              <button
                onClick={() => setActiveTab('group')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                  activeTab === 'group'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Hash className="w-3 h-3" />
                Grupos
              </button>
            </div>
          </div>

          {/* List of Conversations */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {loading ? (
              <p className="text-center text-slate-500 py-12 text-xs">Carregando conversas...</p>
            ) : filteredGroups.length === 0 ? (
              <div className="text-center py-12 px-4">
                <MessageSquare className="w-10 h-10 text-slate-600 mx-auto mb-2 opacity-40" />
                <p className="text-xs text-slate-400 font-medium">Nenhuma conversa encontrada.</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Clique no botão acima para iniciar uma conversa com um colega ou criar um canal.
                </p>
                <button
                  onClick={() => {
                    setModalMode('direct');
                    setShowNewChatModal(true);
                  }}
                  className="mt-4 px-3 py-1.5 bg-blue-600/20 text-blue-400 border border-blue-500/30 rounded-xl text-xs font-medium hover:bg-blue-600/30 transition-colors inline-flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Iniciar Conversa
                </button>
              </div>
            ) : (
              filteredGroups.map((g) => {
                const isSelected = selectedGroupId === g.id;
                const isDirect = !!g.is_direct;
                const partner = isDirect ? getDirectChatPartner(g) : null;

                return (
                  <div
                    key={g.id}
                    onClick={() => setSelectedGroupId(g.id)}
                    className={`group relative flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition-all border ${
                      isSelected
                        ? 'bg-gradient-to-r from-blue-600/25 to-indigo-600/25 border-blue-500/50 shadow-md'
                        : 'bg-[#070d1e]/40 border-transparent hover:bg-[#121f3f] hover:border-[#1e2d54]'
                    }`}
                  >
                    {/* Avatar */}
                    {isDirect ? (
                      partner?.avatar_url ? (
                        <div className="relative shrink-0">
                          <img
                            src={partner.avatar_url}
                            alt={partner.name}
                            className="w-10 h-10 rounded-full object-cover border border-blue-400/40 shadow-sm"
                          />
                          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-[#0b1428]" />
                        </div>
                      ) : (
                        <div className="relative shrink-0">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold shadow-sm">
                            {partner ? partner.name.charAt(0).toUpperCase() : '?'}
                          </div>
                          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-[#0b1428]" />
                        </div>
                      )
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-[#070d1e] border border-[#1e2d54] flex items-center justify-center text-blue-400 shrink-0 shadow-sm group-hover:border-blue-500/40">
                        <Hash className="w-5 h-5" />
                      </div>
                    )}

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
                          <span className="truncate">
                            {partner?.position || partner?.department || 'Colaborador'}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-slate-400">
                            <Users className="w-3 h-3 text-blue-400" />
                            Canal de Grupo
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Delete / Leave button on hover */}
                    <button
                      onClick={(e) => handleDeleteGroup(g.id, e)}
                      title="Excluir conversa"
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Area: Active Chat Window (Hidden on mobile when NO chat is selected) */}
        <div
          className={`${
            !selectedGroupId ? 'hidden lg:flex' : 'flex'
          } lg:col-span-8 bg-[#0b1428] rounded-2xl border border-[#172545] overflow-hidden flex-col shadow-xl h-full`}
        >
          {!selectedGroup ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#070d1e]/40">
              <div className="w-16 h-16 rounded-3xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4 shadow-lg">
                <MessageSquare className="w-8 h-8 opacity-80" />
              </div>
              <h3 className="text-base font-bold text-white mb-1">Seu Chat Corporativo Órbita</h3>
              <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
                Selecione uma conversa ao lado ou inicie um bate-papo privado com qualquer colega de trabalho.
              </p>
              <button
                onClick={() => {
                  setModalMode('direct');
                  setShowNewChatModal(true);
                }}
                className="mt-5 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/30 transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Nova Mensagem Direta
              </button>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="p-3.5 px-4 sm:px-5 border-b border-[#172545] bg-[#070d1e] flex items-center justify-between shrink-0 shadow-sm">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  {/* Mobile Back to List Button */}
                  <button
                    type="button"
                    onClick={() => setSelectedGroupId(null)}
                    className="lg:hidden p-1.5 -ml-1 rounded-xl text-slate-300 hover:bg-[#142347] active:scale-95 transition-all shrink-0"
                    title="Voltar para a lista"
                  >
                    <ChevronLeft className="w-5 h-5 text-blue-400" />
                  </button>

                  {selectedGroup.is_direct ? (
                    selectedPartner?.avatar_url ? (
                      <img
                        src={selectedPartner.avatar_url}
                        alt={selectedPartner.name}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-blue-400/50 shadow-sm shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold shadow-sm shrink-0">
                        {selectedPartner ? selectedPartner.name.charAt(0).toUpperCase() : '?'}
                      </div>
                    )
                  ) : (
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shadow-sm shrink-0">
                      <Hash className="w-5 h-5" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <h3 className="font-bold text-white text-sm flex items-center gap-1.5 sm:gap-2 truncate">
                      <span className="truncate">
                        {selectedGroup.is_direct
                          ? selectedPartner?.name || selectedGroup.name
                          : selectedGroup.name}
                      </span>
                      {selectedGroup.is_direct && (
                        <span className="hidden sm:inline-block text-[10px] font-normal px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30 shrink-0">
                          Privada
                        </span>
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
                          {selectedGroupMembers.length} membro(s) no canal
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Video Call Button */}
                  <button
                    onClick={handleStartVideoCall}
                    title="Iniciar chamada de vídeo no Órbita Meet"
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 hover:text-blue-200 border border-blue-500/40 rounded-xl text-xs font-semibold transition-all shadow-sm active:scale-95"
                  >
                    <Video className="w-3.5 h-3.5 text-blue-400" />
                    <span className="hidden sm:inline">Vídeo</span>
                  </button>

                  {/* Delete / Clear button */}
                  <button
                    onClick={(e) => handleDeleteGroup(selectedGroup.id, e)}
                    title="Excluir conversa"
                    className="p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Chat Messages Body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#030712]/70">
                {messages.length === 0 ? (
                  <div className="text-center text-slate-500 py-16 text-xs space-y-2">
                    <Sparkles className="w-8 h-8 text-blue-400/40 mx-auto" />
                    <p className="font-medium text-slate-400">
                      Nenhuma mensagem enviada ainda.
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Quebre o gelo e mande a primeira mensagem ou um emoji!
                    </p>
                  </div>
                ) : (
                  messages.map((m, idx) => {
                    const isMe = m.sender_id === currentEmployee?.id;
                    const prevMsg = messages[idx - 1];
                    const isSequence = prevMsg && prevMsg.sender_id === m.sender_id;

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

                        <div className={`max-w-[72%] ${isMe ? 'order-2' : ''}`}>
                          {!isMe && !isSequence && m.sender && !selectedGroup.is_direct && (
                            <p className="text-[11px] text-blue-400 font-semibold mb-1 ml-1">
                              {m.sender.name}
                            </p>
                          )}

                          <div
                            className={`px-4 py-2.5 rounded-2xl text-xs leading-relaxed break-words ${
                              isMe
                                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-br-xs shadow-md shadow-blue-600/20 font-medium'
                                : 'bg-[#0b1428] border border-[#1e2d54] text-slate-100 rounded-bl-xs shadow-sm'
                            }`}
                          >
                            {m.content}
                          </div>

                          <p
                            className={`text-[10px] text-slate-500 mt-1 flex items-center gap-1 ${
                              isMe ? 'justify-end' : 'ml-1'
                            }`}
                          >
                            {new Date(m.created_at).toLocaleTimeString('pt-BR', {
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

              {/* Quick Emojis Bar */}
              <div className="px-4 py-1.5 bg-[#070d1e] border-t border-[#172545] flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[11px] text-slate-500 font-medium mr-1 shrink-0 flex items-center gap-1">
                  <Smile className="w-3.5 h-3.5 text-blue-400" /> Reações rápidas:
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

              {/* Input Form */}
              <form
                onSubmit={(e) => handleSendMessage(e)}
                className="p-3 bg-[#070d1e] border-t border-[#172545] flex gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Escreva sua mensagem... (Pressione Enter para enviar)"
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#0b1428] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-xs focus:outline-none focus:border-blue-500 transition-all shadow-inner"
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim()}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-blue-600/30 transition-all disabled:opacity-40 flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  Enviar
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Modal: Nova Conversa / Criar Grupo */}
      {showNewChatModal && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowNewChatModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-blue-400" />
                Iniciar Comunicação
              </h2>
              <button
                onClick={() => setShowNewChatModal(false)}
                className="p-1.5 rounded-lg hover:bg-[#142347] text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="flex items-center gap-2 border-b border-[#172545] pb-2">
              <button
                onClick={() => setModalMode('direct')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  modalMode === 'direct'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-400 hover:bg-[#121f3f] hover:text-slate-200'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                Conversa Direta (1:1)
              </button>
              <button
                onClick={() => setModalMode('group')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  modalMode === 'group'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-400 hover:bg-[#121f3f] hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Criar Novo Grupo / Canal
              </button>
            </div>

            {/* Tab 1: Conversa Direta (1:1) */}
            {modalMode === 'direct' ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">
                  Selecione um colega de trabalho para iniciar uma conversa privada individual:
                </p>

                {/* Contact search */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={contactSearch}
                    onChange={(e) => setContactSearch(e.target.value)}
                    placeholder="Pesquisar por nome, cargo ou departamento..."
                    className="w-full pl-9 pr-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>

                {/* Contacts List */}
                <div className="max-h-60 overflow-y-auto space-y-1.5 rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2">
                  {filteredContacts.length === 0 ? (
                    <p className="text-center text-slate-500 py-6 text-xs">
                      Nenhum colega encontrado com esse nome.
                    </p>
                  ) : (
                    filteredContacts.map((emp) => (
                      <div
                        key={emp.id}
                        onClick={() => startDirectChat(emp)}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-[#121f3f] border border-transparent hover:border-[#1e2d54] cursor-pointer transition-all group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {emp.avatar_url ? (
                            <img
                              src={emp.avatar_url}
                              alt={emp.name}
                              className="w-9 h-9 rounded-full object-cover border border-blue-400/40 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold shrink-0">
                              {emp.name.charAt(0).toUpperCase()}
                            </div>
                          )}

                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white group-hover:text-blue-300 truncate">
                              {emp.name}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {emp.position || emp.department} {emp.department && `• ${emp.department}`}
                            </p>
                          </div>
                        </div>

                        <span className="text-[11px] text-blue-400 font-semibold px-2.5 py-1 rounded-lg bg-blue-600/10 border border-blue-500/20 group-hover:bg-blue-600 group-hover:text-white transition-all shrink-0">
                          Conversar
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              /* Tab 2: Novo Grupo */
              <form onSubmit={handleCreateGroup} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Nome do Grupo / Canal
                  </label>
                  <input
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    required
                    placeholder="Ex: Equipe de Vendas Matriz, Gestores, Projetos TI"
                    className="w-full px-4 py-2 bg-[#070d1e] border border-[#1e2d54] text-slate-100 rounded-xl placeholder-slate-500 text-xs focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Participantes ({selectedMembers.length} selecionados)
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
                    className="px-4 py-2 rounded-xl border border-[#1e2d54] text-slate-300 text-xs font-medium hover:bg-[#121f3f] transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !groupName.trim() || selectedMembers.length === 0}
                    className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Criando...' : 'Criar Grupo'}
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
