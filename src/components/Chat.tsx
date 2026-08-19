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
          <h1 className="text-2xl font-bold text-slate-800">Chat Interno</h1>
          <p className="text-slate-500 mt-1">Converse com sua equipe em grupos de comunicação.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors shadow-md shadow-blue-600/20"
        >
          <Plus className="w-5 h-5" />
          Novo Grupo
        </button>
      </div>

      <div className="grid lg:grid-cols-3 gap-4 h-[calc(100vh-220px)] min-h-[500px]">
        {/* Group list */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200">
            <h2 className="font-semibold text-slate-700 text-sm">Grupos</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {loading ? (
              <p className="text-center text-slate-400 py-8 text-sm">Carregando...</p>
            ) : groups.length === 0 ? (
              <div className="text-center py-8">
                <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-400">Nenhum grupo ainda.</p>
              </div>
            ) : (
              <div className="space-y-1">
                {groups.map((g) => (
                  <div key={g.id} className="flex items-center group">
                    <button
                      onClick={() => setSelectedGroup(g.id)}
                      className={`flex-1 flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                        selectedGroup === g.id ? 'bg-blue-50 text-blue-700' : 'hover:bg-slate-50 text-slate-600'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-semibold shrink-0 ${
                        selectedGroup === g.id ? 'bg-blue-600' : 'bg-slate-400'
                      }`}>
                        {g.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-medium text-sm truncate">{g.name}</span>
                    </button>
                    <button
                      onClick={() => handleDeleteGroup(g.id)}
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-300 hover:text-red-500 transition-all mr-1"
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
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          {!selectedGroup ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
              <MessageSquare className="w-12 h-12 text-slate-300 mb-3" />
              <p className="text-sm">Selecione um grupo para começar a conversar.</p>
            </div>
          ) : (
            <>
              {/* Chat header */}
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-slate-800">
                    {groups.find((g) => g.id === selectedGroup)?.name}
                  </h3>
                  <p className="text-xs text-slate-400 flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    {members.length} membro(s)
                  </p>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
                {messages.length === 0 ? (
                  <div className="text-center text-slate-400 py-8 text-sm">
                    Nenhuma mensagem ainda. Comece a conversa!
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMe = m.sender_id === currentEmployee?.id;
                    return (
                      <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[75%] ${isMe ? 'order-2' : ''}`}>
                          {!isMe && m.sender && (
                            <p className="text-xs text-slate-500 mb-1 ml-1">{m.sender.name}</p>
                          )}
                          <div
                            className={`px-4 py-2.5 rounded-2xl text-sm ${
                              isMe
                                ? 'bg-blue-600 text-white rounded-br-md'
                                : 'bg-white border border-slate-200 text-slate-700 rounded-bl-md'
                            }`}
                          >
                            {m.content}
                          </div>
                          <p className={`text-xs text-slate-400 mt-1 ${isMe ? 'text-right' : 'ml-1'}`}>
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
              <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-200 flex gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Digite sua mensagem..."
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-sm"
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim()}
                  className="px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  <Send className="w-5 h-5" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Create group modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setShowCreate(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-slate-800">Novo Grupo</h2>
              <button onClick={() => setShowCreate(false)} className="p-2 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleCreateGroup} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Nome do Grupo</label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Ex: Equipe de Marketing"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Selecionar Membros ({selectedMembers.length} selecionado{selectedMembers.length !== 1 ? 's' : ''})
                </label>
                <p className="text-xs text-slate-400 mb-2">Você será adicionado automaticamente ao grupo.</p>
                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {employees
                    .filter((e) => e.id !== currentEmployee?.id)
                    .map((emp) => (
                      <label
                        key={emp.id}
                        className={`flex items-center gap-3 p-3 cursor-pointer transition-colors ${
                          selectedMembers.includes(emp.id) ? 'bg-blue-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedMembers.includes(emp.id)}
                          onChange={() => toggleMember(emp.id)}
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center text-white text-xs font-semibold">
                          {emp.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-700 truncate">{emp.name}</p>
                          <p className="text-xs text-slate-400">{emp.department}</p>
                        </div>
                      </label>
                    ))}
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-medium hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting || !groupName.trim() || selectedMembers.length === 0}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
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
