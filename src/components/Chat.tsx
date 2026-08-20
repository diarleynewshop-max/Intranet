import { useEffect, useState, useCallback, useRef } from 'react';
import { Plus, MessageSquare, X, Send, Users, Trash2, Search } from 'lucide-react';
import { supabase, type ChatGroup, type ChatMessage, type Employee, type ChatGroupMember } from '@/lib/supabase';

interface Props {
  currentEmployee: Employee | null;
  employees: Employee[];
}

export function Chat({ currentEmployee, employees }: Props) {
  const [groups, setGroups] = useState<ChatGroup[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [members, setMembers] = useState<ChatGroupMember[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadGroups = useCallback(async () => {
    const { data } = await supabase.from('chat_groups').select('*').order('created_at', { ascending: false });
    setGroups((data || []) as ChatGroup[]);
    setLoading(false);
  }, []);

  const loadMessages = useCallback(async (groupId: string) => {
    const { data: msgs } = await supabase
      .from('chat_messages')
      .select('*, sender:employees(*)')
      .eq('group_id', groupId)
      .order('created_at', { ascending: true });
    setMessages((msgs || []) as ChatMessage[]);

    const { data: mems } = await supabase
      .from('chat_group_members')
      .select('*, employee:employees(*)')
      .eq('group_id', groupId);
    setMembers((mems || []) as ChatGroupMember[]);
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  useEffect(() => {
    if (!selectedGroup) return;

    loadMessages(selectedGroup);

    // Supabase Realtime WebSocket subscription
    const channel = supabase
      .channel(`chat_messages:${selectedGroup}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `group_id=eq.${selectedGroup}`,
        },
        async (payload) => {
          // Fetch sender details for the new message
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

    // Fallback polling interval
    const interval = setInterval(() => loadMessages(selectedGroup), 5000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [selectedGroup, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || selectedMembers.length === 0) return;
    setSubmitting(true);

    const { data: group } = await supabase
      .from('chat_groups')
      .insert({ name: groupName.trim(), created_by: currentEmployee?.id || null })
      .select()
      .single();

    if (group) {
      const allMembers = [...new Set([currentEmployee?.id, ...selectedMembers].filter(Boolean))] as string[];
      const memberRecords = allMembers.map((empId) => ({
        group_id: group.id,
        employee_id: empId,
      }));
      await supabase.from('chat_group_members').insert(memberRecords);
      setSelectedGroup(group.id);
    }

    setGroupName('');
    setSelectedMembers([]);
    setShowCreate(false);
    setSubmitting(false);
    loadGroups();
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedGroup) return;
    const msg = newMessage.trim();
    setNewMessage('');
    await supabase.from('chat_messages').insert({
      group_id: selectedGroup,
      sender_id: currentEmployee?.id || null,
      content: msg,
    });
    loadMessages(selectedGroup);
  };

  const handleDeleteGroup = async (groupId: string) => {
    await supabase.from('chat_groups').delete().eq('id', groupId);
    if (selectedGroup === groupId) setSelectedGroup(null);
    loadGroups();
  };

  const toggleMember = (empId: string) => {
    setSelectedMembers((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const getMemberNames = (groupId: string) => {
    // We'd need to query, but for the list view just show member count from the messages
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Chat Corporativo</h1>
          <p className="text-slate-400 text-sm mt-1">Comunicação em tempo real entre equipes e grupos da Órbita.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium text-sm shadow-lg shadow-blue-600/30 transition-all"
        >
          <Plus className="w-4 h-4" />
          Novo Grupo
        </button>
      </div>

      <div className="grid lg:grid-cols-3 gap-4 h-[calc(100vh-220px)] min-h-[500px]">
        {/* Group list */}
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] overflow-hidden flex flex-col shadow-xl">
          <div className="p-4 border-b border-[#172545]">
            <h2 className="font-bold text-white text-xs uppercase tracking-wider">Grupos de Chat</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {loading ? (
              <p className="text-center text-slate-500 py-8 text-xs">Carregando grupos...</p>
            ) : groups.length === 0 ? (
              <div className="text-center py-8">
                <MessageSquare className="w-10 h-10 text-slate-600 mx-auto mb-2 opacity-40" />
                <p className="text-xs text-slate-400">Nenhum grupo ainda.</p>
              </div>
            ) : (
              <div className="space-y-1">
                {groups.map((g) => (
                  <div key={g.id} className="flex items-center group">
                    <button
                      onClick={() => setSelectedGroup(g.id)}
                      className={`flex-1 flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all ${
                        selectedGroup === g.id
                          ? 'bg-gradient-to-r from-blue-600/30 to-indigo-600/30 border border-blue-500/40 text-white'
                          : 'hover:bg-[#121f3f] text-slate-300'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-md ${
                        selectedGroup === g.id ? 'bg-blue-600 border border-blue-400/40' : 'bg-[#070d1e] border border-[#1e2d54]'
                      }`}>
                        {g.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-semibold text-xs truncate">{g.name}</span>
                    </button>
                    <button
                      onClick={() => handleDeleteGroup(g.id)}
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all mr-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Chat area */}
        <div className="lg:col-span-2 bg-[#0b1428] rounded-2xl border border-[#172545] overflow-hidden flex flex-col shadow-xl">
          {!selectedGroup ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
              <MessageSquare className="w-12 h-12 text-slate-600 mb-3 opacity-40" />
              <p className="text-xs text-slate-400">Selecione um grupo para começar a conversar.</p>
            </div>
          ) : (
            <>
              {/* Chat header */}
              <div className="p-4 border-b border-[#172545] bg-[#070d1e] flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-white text-sm">
                    {groups.find((g) => g.id === selectedGroup)?.name}
                  </h3>
                  <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                    <Users className="w-3.5 h-3.5 text-blue-400" />
                    {members.length} membro(s) participante(s)
                  </p>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#030712]/60">
                {messages.length === 0 ? (
                  <div className="text-center text-slate-500 py-8 text-xs">
                    Nenhuma mensagem ainda. Envie a primeira mensagem!
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMe = m.sender_id === currentEmployee?.id;
                    return (
                      <div key={m.id} className={`flex gap-2.5 ${isMe ? 'justify-end' : 'justify-start'}`}>
                        {!isMe && (
                          m.sender?.avatar_url ? (
                            <img
                              src={m.sender.avatar_url}
                              alt={m.sender.name}
                              className="w-7 h-7 rounded-full object-cover border border-blue-400/50 shrink-0 mt-4 shadow-sm"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-[10px] font-bold shrink-0 mt-4 shadow-sm">
                              {m.sender?.name ? m.sender.name.charAt(0).toUpperCase() : '?'}
                            </div>
                          )
                        )}
                        <div className={`max-w-[75%] ${isMe ? 'order-2' : ''}`}>
                          {!isMe && m.sender && (
                            <p className="text-[11px] text-blue-400 font-semibold mb-1 ml-1">{m.sender.name}</p>
                          )}
                          <div
                            className={`px-4 py-2.5 rounded-2xl text-xs leading-relaxed ${
                              isMe
                                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-br-xs shadow-md shadow-blue-600/20 font-medium'
                                : 'bg-[#070d1e] border border-[#1e2d54] text-slate-100 rounded-bl-xs shadow-sm'
                            }`}
                          >
                            {m.content}
                          </div>
                          <p className={`text-[10px] text-slate-500 mt-1 ${isMe ? 'text-right' : 'ml-1'}`}>
                            {new Date(m.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <form onSubmit={handleSendMessage} className="p-4 border-t border-[#172545] bg-[#070d1e] flex gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Escreva sua mensagem..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#0b1428] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-xs focus:outline-none focus:border-blue-500 transition-all"
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim()}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Enviar
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Create group modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4" onClick={() => setShowCreate(false)}>
          <div className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-white">Novo Canal de Conversa</h2>
              <button onClick={() => setShowCreate(false)} className="p-2 rounded-lg hover:bg-[#142347] text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateGroup} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nome do Canal</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  required
                  autoFocus
                  placeholder="Ex: Geral, Vendas Matriz, Diretoria"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Adicionar Membros ({selectedMembers.length} selecionados)
                </label>
                <div className="max-h-48 overflow-y-auto rounded-xl border border-[#1e2d54] bg-[#070d1e] divide-y divide-[#172545]">
                  {employees
                    .filter((e) => e.id !== currentEmployee?.id)
                    .map((emp) => (
                      <label
                        key={emp.id}
                        className={`flex items-center gap-3 p-3 cursor-pointer transition-colors ${
                          selectedMembers.includes(emp.id) ? 'bg-blue-950/50' : 'hover:bg-[#121f3f]'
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
                            className="w-8 h-8 rounded-full object-cover border border-blue-400/50 shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white text-xs font-bold shrink-0">
                            {emp.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-200 truncate">{emp.name}</p>
                          <p className="text-[11px] text-slate-400">{emp.department}</p>
                        </div>
                      </label>
                    ))}
                </div>
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#1e2d54] text-slate-300 text-sm font-medium hover:bg-[#121f3f] transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting || !groupName.trim() || selectedMembers.length === 0}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50"
                >
                  {submitting ? 'Criando...' : 'Criar Grupo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

