import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Megaphone, Trash2, X, AlertCircle, Search, MessageSquare, Send, ThumbsUp, Heart, Sparkles, PartyPopper, Lightbulb } from 'lucide-react';
import { supabase, type Announcement, type Employee, type AnnouncementComment, type AnnouncementReaction, priorityLabels, priorityColors } from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';
import { CampaignBanner } from './CampaignBanner';

interface Props {
  currentEmployee: Employee | null;
}

const EMOJI_OPTIONS = [
  { emoji: '👍', label: 'Curtir', Icon: ThumbsUp },
  { emoji: '❤️', label: 'Amei', Icon: Heart },
  { emoji: '👏', label: 'Parabéns', Icon: Sparkles },
  { emoji: '🎉', label: 'Festa', Icon: PartyPopper },
  { emoji: '💡', label: 'Ideia', Icon: Lightbulb },
];

export function Announcements({ currentEmployee }: Props) {
  const [items, setItems] = useState<Announcement[]>([]);
  const [commentsMap, setCommentsMap] = useState<Record<string, AnnouncementComment[]>>({});
  const [reactionsMap, setReactionsMap] = useState<Record<string, AnnouncementReaction[]>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedPriority, setSelectedPriority] = useState<string>('todos');

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<'alta' | 'media' | 'baixa'>('media');
  const [submitting, setSubmitting] = useState(false);

  const canCreate = hasPermission(currentEmployee?.role, 'create_announcements');
  const canDelete = hasPermission(currentEmployee?.role, 'delete_announcements');

  const load = useCallback(async () => {
    setLoading(true);
    const { data: annData } = await supabase
      .from('announcements')
      .select('*, author:employees(*)')
      .order('created_at', { ascending: false });
    const loadedAnn = (annData || []) as Announcement[];
    setItems(loadedAnn);

    if (loadedAnn.length > 0) {
      const ids = loadedAnn.map((a) => a.id);
      
      // Load comments
      const { data: comData } = await supabase
        .from('announcement_comments')
        .select('*, author:employees(*)')
        .in('announcement_id', ids)
        .order('created_at', { ascending: true });

      const cMap: Record<string, AnnouncementComment[]> = {};
      (comData || []).forEach((c: any) => {
        if (!cMap[c.announcement_id]) cMap[c.announcement_id] = [];
        cMap[c.announcement_id].push(c);
      });
      setCommentsMap(cMap);

      // Load reactions
      const { data: reactData } = await supabase
        .from('announcement_reactions')
        .select('*')
        .in('announcement_id', ids);

      const rMap: Record<string, AnnouncementReaction[]> = {};
      (reactData || []).forEach((r: any) => {
        if (!rMap[r.announcement_id]) rMap[r.announcement_id] = [];
        rMap[r.announcement_id].push(r);
      });
      setReactionsMap(rMap);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSubmitting(true);
    await supabase.from('announcements').insert({
      title: title.trim(),
      content: content.trim(),
      priority,
      author_id: currentEmployee?.id || null,
    });
    setTitle('');
    setContent('');
    setPriority('media');
    setShowForm(false);
    setSubmitting(false);
    load();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('announcements').delete().eq('id', id);
    load();
  };

  const handleToggleReaction = async (announcementId: string, emoji: string) => {
    if (!currentEmployee) return;
    const existing = reactionsMap[announcementId]?.find(
      (r) => r.employee_id === currentEmployee.id && r.emoji === emoji
    );

    if (existing) {
      await supabase.from('announcement_reactions').delete().eq('id', existing.id);
    } else {
      await supabase.from('announcement_reactions').insert({
        announcement_id: announcementId,
        employee_id: currentEmployee.id,
        emoji,
      });
    }
    load();
  };

  const handleAddComment = async (announcementId: string) => {
    const text = commentInputs[announcementId]?.trim();
    if (!text) return;

    await supabase.from('announcement_comments').insert({
      announcement_id: announcementId,
      author_id: currentEmployee?.id || null,
      content: text,
    });

    setCommentInputs((prev) => ({ ...prev, [announcementId]: '' }));
    load();
  };

  const filteredItems = items.filter((a) => {
    const matchesSearch =
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.content.toLowerCase().includes(search.toLowerCase());
    const matchesPriority = selectedPriority === 'todos' || a.priority === selectedPriority;
    return matchesSearch && matchesPriority;
  });

  return (
    <div className="space-y-6">
      {/* Campaign Banner */}
      <CampaignBanner currentEmployee={currentEmployee} />

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Megaphone className="w-7 h-7 text-blue-400" />
            Comunicados & Mural Corporativo
          </h1>
          <p className="text-slate-400 text-sm mt-1">Avisos oficiais, notícias e informes corporativos da Órbita.</p>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium shadow-lg shadow-blue-600/30 transition-all text-sm"
          >
            <Plus className="w-4 h-4" />
            Novo Comunicado
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-[#0b1428] p-4 rounded-2xl border border-[#172545] flex items-center justify-between gap-4 flex-wrap shadow-xl">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar comunicados por título ou conteúdo..."
            className="w-full pl-10 pr-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-400">Prioridade:</span>
          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="bg-[#070d1e] border border-[#1e2d54] rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-200 focus:outline-none focus:border-blue-500 transition-all"
          >
            <option value="todos">Todas as prioridades</option>
            <option value="alta">Alta</option>
            <option value="media">Média</option>
            <option value="baixa">Baixa</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-500">Carregando comunicados...</div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
          <Megaphone className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
          <p className="text-slate-400 text-sm">Nenhum comunicado encontrado.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((a) => {
            const comments = commentsMap[a.id] || [];
            const reactions = reactionsMap[a.id] || [];
            const isCommentsExpanded = expandedComments[a.id];

            // Group reactions count
            const reactionCounts: Record<string, number> = {};
            reactions.forEach((r) => {
              reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1;
            });

            return (
              <div key={a.id} className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl hover:border-blue-500/30 transition-all group">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <h3 className="font-bold text-white text-lg">{a.title}</h3>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase ${priorityColors[a.priority]}`}>
                        {priorityLabels[a.priority]}
                      </span>
                    </div>
                    <p className="text-slate-300 whitespace-pre-wrap leading-relaxed text-sm">{a.content}</p>
                    <div className="flex items-center gap-3 mt-3 text-xs text-slate-400">
                      {a.author && (
                        <div className="flex items-center gap-1.5 bg-[#070d1e] px-2.5 py-1 rounded-lg border border-[#172545]">
                          {a.author.avatar_url ? (
                            <img
                              src={a.author.avatar_url}
                              alt={a.author.name}
                              className="w-5 h-5 rounded-full object-cover border border-blue-400/50"
                            />
                          ) : (
                            <div className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[10px] flex items-center justify-center">
                              {a.author.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span className="font-medium text-slate-300">Por {a.author.name}</span>
                        </div>
                      )}
                      <span>{new Date(a.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                  {canDelete && (
                    <button
                      onClick={() => handleDelete(a.id)}
                      className="opacity-0 group-hover:opacity-100 p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Reactions and Comment Bar */}
                <div className="mt-4 pt-3 border-t border-[#172545] flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {/* Reaction buttons */}
                    <div className="flex items-center gap-1 bg-[#070d1e] p-1 rounded-xl border border-[#1e2d54]">
                      {EMOJI_OPTIONS.map(({ emoji, label }) => {
                        const count = reactionCounts[emoji] || 0;
                        const userReacted = reactions.some(
                          (r) => r.employee_id === currentEmployee?.id && r.emoji === emoji
                        );
                        return (
                          <button
                            key={emoji}
                            onClick={() => handleToggleReaction(a.id, emoji)}
                            title={label}
                            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-all ${
                              userReacted
                                ? 'bg-blue-600/30 text-blue-400 border border-blue-500/40'
                                : 'hover:bg-[#121f3f] text-slate-400'
                            }`}
                          >
                            <span>{emoji}</span>
                            {count > 0 && <span className="text-[10px] font-bold">{count}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Toggle comments button */}
                  <button
                    onClick={() => setExpandedComments((prev) => ({ ...prev, [a.id]: !prev[a.id] }))}
                    className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 px-3 py-1.5 rounded-xl hover:bg-[#121f3f] transition-all"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{comments.length} comentário(s)</span>
                  </button>
                </div>

                {/* Comments Section */}
                {isCommentsExpanded && (
                  <div className="mt-3 pt-3 border-t border-[#172545] space-y-3 animate-in fade-in duration-200">
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {comments.length === 0 ? (
                        <p className="text-xs text-slate-500 py-2 text-center">Nenhum comentário ainda. Seja o primeiro!</p>
                      ) : (
                        comments.map((c) => (
                          <div key={c.id} className="bg-[#070d1e] p-3 rounded-xl border border-[#1e2d54] text-xs">
                            <div className="flex items-center justify-between mb-1">
                              <div className="flex items-center gap-1.5">
                                {c.author?.avatar_url ? (
                                  <img
                                    src={c.author.avatar_url}
                                    alt={c.author.name}
                                    className="w-4 h-4 rounded-full object-cover border border-blue-400/40"
                                  />
                                ) : (
                                  <div className="w-4 h-4 rounded-full bg-blue-600 text-white font-bold text-[9px] flex items-center justify-center">
                                    {c.author?.name ? c.author.name.charAt(0).toUpperCase() : '?'}
                                  </div>
                                )}
                                <span className="font-semibold text-slate-200">{c.author?.name || 'Funcionário'}</span>
                              </div>
                              <span className="text-[10px] text-slate-500">
                                {new Date(c.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-slate-300 ml-5">{c.content}</p>
                          </div>
                        ))
                      )}
                    </div>
                    
                    {/* Add comment form */}
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="Escreva um comentário..."
                        value={commentInputs[a.id] || ''}
                        onChange={(e) =>
                          setCommentInputs((prev) => ({ ...prev, [a.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddComment(a.id);
                        }}
                        className="flex-1 bg-[#0b1428] border border-[#1e2d54] text-slate-100 placeholder-slate-500 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-blue-500"
                      />
                      <button
                        onClick={() => handleAddComment(a.id)}
                        className="p-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl transition-all"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-white">Novo Comunicado</h2>
              <button onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-[#142347] text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Título do Comunicado</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Título do aviso oficial"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Conteúdo do Comunicado</label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                  rows={5}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all resize-none"
                  placeholder="Escreva a mensagem..."
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nível de Prioridade</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['alta', 'media', 'baixa'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all border ${
                        priority === p
                          ? 'bg-blue-600 text-white border-blue-500 shadow-md'
                          : 'bg-[#070d1e] text-slate-400 border-[#1e2d54] hover:bg-[#121f3f]'
                      }`}
                    >
                      {priorityLabels[p]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#1e2d54] text-slate-300 text-sm font-medium hover:bg-[#121f3f] transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50"
                >
                  {submitting ? 'Publicando...' : 'Publicar Comunicado'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
