import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Megaphone, Trash2, X, AlertCircle, Search, MessageSquare, Send, ThumbsUp, Heart, Sparkles, PartyPopper, Lightbulb } from 'lucide-react';
import { supabase, type Announcement, type Employee, type AnnouncementComment, type AnnouncementReaction, priorityLabels, priorityColors } from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';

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
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Comunicados</h1>
          <p className="text-slate-500 mt-1">Avisos e notícias oficiais da empresa.</p>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors shadow-md shadow-blue-600/20"
          >
            <Plus className="w-5 h-5" />
            Novo Comunicado
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center justify-between gap-4 flex-wrap">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar comunicados..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Prioridade:</span>
          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="todos">Todas</option>
            <option value="alta">Alta</option>
            <option value="media">Média</option>
            <option value="baixa">Baixa</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-400">Carregando...</div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Megaphone className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">Nenhum comunicado encontrado.</p>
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
              <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-5 hover:shadow-md transition-shadow group">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <h3 className="font-semibold text-slate-800 text-lg">{a.title}</h3>
                      <span className={`text-xs px-2.5 py-0.5 rounded-full border ${priorityColors[a.priority]}`}>
                        {priorityLabels[a.priority]}
                      </span>
                    </div>
                    <p className="text-slate-600 whitespace-pre-wrap leading-relaxed">{a.content}</p>
                    <div className="flex items-center gap-3 mt-3 text-xs text-slate-400">
                      {a.author && <span>Por {a.author.name}</span>}
                      <span>{new Date(a.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                  {canDelete && (
                    <button
                      onClick={() => handleDelete(a.id)}
                      className="opacity-0 group-hover:opacity-100 p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Reactions and Comment Bar */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2">
                  {/* Emoji Reactions */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {EMOJI_OPTIONS.map(({ emoji, label }) => {
                      const count = reactionCounts[emoji] || 0;
                      const hasReacted = reactions.some(
                        (r) => r.employee_id === currentEmployee?.id && r.emoji === emoji
                      );
                      return (
                        <button
                          key={emoji}
                          onClick={() => handleToggleReaction(a.id, emoji)}
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border flex items-center gap-1 transition-all ${
                            hasReacted
                              ? 'bg-blue-50 border-blue-300 text-blue-700'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                          title={label}
                        >
                          <span>{emoji}</span>
                          {count > 0 && <span className="font-semibold">{count}</span>}
                        </button>
                      );
                    })}
                  </div>

                  {/* Comment toggle button */}
                  <button
                    onClick={() =>
                      setExpandedComments((prev) => ({ ...prev, [a.id]: !prev[a.id] }))
                    }
                    className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-blue-600 font-medium px-2 py-1 rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>{comments.length} comentário(s)</span>
                  </button>
                </div>

                {/* Expanded Comments Section */}
                {isCommentsExpanded && (
                  <div className="mt-4 pt-3 bg-slate-50 rounded-xl p-3 space-y-3">
                    {/* List of comments */}
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {comments.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">Nenhum comentário ainda. Seja o primeiro a comentar!</p>
                      ) : (
                        comments.map((c) => (
                          <div key={c.id} className="bg-white p-2.5 rounded-lg border border-slate-200/80 text-xs">
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-semibold text-slate-700">{c.author?.name || 'Funcionário'}</span>
                              <span className="text-[10px] text-slate-400">
                                {new Date(c.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-slate-600">{c.content}</p>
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
                        className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:border-blue-500"
                      />
                      <button
                        onClick={() => handleAddComment(a.id)}
                        className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors"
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
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-slate-800">Novo Comunicado</h2>
              <button onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Título</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Título do comunicado"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Conteúdo</label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                  rows={5}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
                  placeholder="Escreva o conteúdo do comunicado..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Prioridade</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['alta', 'media', 'baixa'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`px-3 py-2 rounded-xl text-sm font-medium border transition-all ${
                        priority === p ? priorityColors[p] + ' ring-2 ring-offset-1 ring-current' : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      {p === 'alta' && <AlertCircle className="w-4 h-4 inline mr-1" />}
                      {priorityLabels[p]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-medium hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Publicando...' : 'Publicar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
