import React, { useState, useEffect, useCallback } from 'react';
import {
  GraduationCap,
  PlayCircle,
  FileText,
  CheckCircle2,
  Clock,
  Award,
  Plus,
  Search,
  Filter,
  Sparkles,
  BookOpen,
  X,
  ExternalLink,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type RhTraining,
  type RhTrainingEnrollment,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';

interface TrainingsLMSProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

const categoryLabels: Record<RhTraining['category'], string> = {
  onboarding: 'Integração & Boas-Vindas',
  vendas: 'Vendas & Atendimento ao Cliente',
  lideranca: 'Liderança & Gestão de Equipes',
  seguranca: 'Segurança do Trabalho & EPIs',
  sistemas: 'Sistemas & Ferramentas Órbita',
  institucional: 'Cultura & Valores Corporativos',
};

export function TrainingsLMS({ currentEmployee, employees }: TrainingsLMSProps) {
  const [trainings, setTrainings] = useState<RhTraining[]>([]);
  const [enrollments, setEnrollments] = useState<RhTrainingEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('todos');

  // New Training Modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<RhTraining['category']>('onboarding');
  const [newDesc, setNewDesc] = useState('');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newDocUrl, setNewDocUrl] = useState('');
  const [newDuration, setNewDuration] = useState(30);
  const [saving, setSaving] = useState(false);

  // Active Training Viewer Modal
  const [viewingTraining, setViewingTraining] = useState<RhTraining | null>(null);

  const canManageTrainings = hasPermission(currentEmployee?.role, 'manage_trainings');

  const loadData = useCallback(async () => {
    if (!currentEmployee) return;
    setLoading(true);
    try {
      const [{ data: trainData }, { data: enrollData }] = await Promise.all([
        supabase.from('rh_trainings').select('*, creator:employees(*)').order('created_at', { ascending: false }),
        supabase.from('rh_training_enrollments').select('*').eq('employee_id', currentEmployee.id),
      ]);

      if (trainData && trainData.length > 0) {
        setTrainings(trainData as RhTraining[]);
      } else {
        // Fallback default sample corporate courses
        setTrainings([
          {
            id: 'sample-t1',
            title: 'Boas-Vindas à Órbita: Nossa História e Cultura',
            category: 'onboarding',
            description: 'Conheça nossos princípios, valores, diretrizes de conduta e visão de futuro.',
            duration_minutes: 25,
            cover_url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=600&auto=format&fit=crop&q=80',
            video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
            created_at: new Date().toISOString(),
          },
          {
            id: 'sample-t2',
            title: 'Atendimento de Alto Impacto & Encantamento de Clientes',
            category: 'vendas',
            description: 'Técnicas de atendimento consultivo, escuta ativa e resolução ágil de dúvidas no balcão.',
            duration_minutes: 45,
            cover_url: 'https://images.unsplash.com/photo-1556740758-90de374c12ad?w=600&auto=format&fit=crop&q=80',
            created_at: new Date().toISOString(),
          },
          {
            id: 'sample-t3',
            title: 'Uso Correto de EPIs e Prevenção de Acidentes de Trabalho',
            category: 'seguranca',
            description: 'Normas regulamentadoras de segurança, guarda de equipamentos e prevenção de riscos em loja.',
            duration_minutes: 30,
            cover_url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=600&auto=format&fit=crop&q=80',
            created_at: new Date().toISOString(),
          },
        ]);
      }

      if (enrollData) setEnrollments(enrollData as RhTrainingEnrollment[]);
    } catch (err) {
      console.error('Erro ao carregar treinamentos:', err);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Complete Training Handler
  const handleCompleteTraining = async (trainingId: string) => {
    if (!currentEmployee) return;
    try {
      const existing = enrollments.find((e) => e.training_id === trainingId);
      if (existing) {
        await supabase
          .from('rh_training_enrollments')
          .update({ progress_percent: 100, completed: true, completed_at: new Date().toISOString() })
          .eq('id', existing.id);
      } else {
        await supabase.from('rh_training_enrollments').insert({
          training_id: trainingId,
          employee_id: currentEmployee.id,
          progress_percent: 100,
          completed: true,
          completed_at: new Date().toISOString(),
        });
      }

      setEnrollments((prev) => {
        const found = prev.find((e) => e.training_id === trainingId);
        if (found) {
          return prev.map((e) => (e.training_id === trainingId ? { ...e, progress_percent: 100, completed: true } : e));
        }
        return [
          ...prev,
          {
            id: 'temp-' + Date.now(),
            training_id: trainingId,
            employee_id: currentEmployee.id,
            progress_percent: 100,
            completed: true,
            created_at: new Date().toISOString(),
          },
        ];
      });

      alert('🎉 Parabéns! Você concluiu este treinamento com sucesso.');
    } catch (err: any) {
      alert('Erro ao concluir treinamento: ' + err.message);
    }
  };

  // Create Training
  const handleCreateTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !newTitle.trim() || !newDesc.trim()) return;

    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('rh_trainings')
        .insert({
          title: newTitle.trim(),
          category: newCategory,
          description: newDesc.trim(),
          video_url: newVideoUrl.trim() || null,
          doc_url: newDocUrl.trim() || null,
          duration_minutes: newDuration,
          created_by: currentEmployee.id,
        })
        .select('*, creator:employees(*)')
        .single();

      if (error) throw error;

      setTrainings((prev) => [data as RhTraining, ...prev]);
      setShowNewModal(false);
      setNewTitle('');
      setNewDesc('');
      setNewVideoUrl('');
      setNewDocUrl('');
      alert('Curso/Treinamento publicado com sucesso na Universidade Corporativa!');
    } catch (err: any) {
      alert('Erro ao criar treinamento: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const filteredTrainings = trainings.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.description.toLowerCase().includes(search.toLowerCase());
    const matchesCat = categoryFilter === 'todos' || t.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar cursos, vídeos e manuais de capacitação..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap w-full md:w-auto">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-blue-500"
          >
            <option value="todos">Todas as Trilhas</option>
            <option value="onboarding">Integração</option>
            <option value="vendas">Vendas & Atendimento</option>
            <option value="lideranca">Liderança</option>
            <option value="seguranca">Segurança & EPIs</option>
            <option value="sistemas">Sistemas</option>
          </select>

          {canManageTrainings && (
            <button
              onClick={() => setShowNewModal(true)}
              className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-blue-600/20 transition-all flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Curso
            </button>
          )}
        </div>
      </div>

      {/* Courses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredTrainings.map((t) => {
          const isCompleted = enrollments.some((e) => e.training_id === t.id && e.completed);
          return (
            <div
              key={t.id}
              className="bg-[#0b1428] border border-[#172545] rounded-2xl overflow-hidden hover:border-blue-500/40 transition-all shadow-xl flex flex-col group"
            >
              <div className="h-36 relative overflow-hidden bg-slate-800">
                {t.cover_url ? (
                  <img
                    src={t.cover_url}
                    alt={t.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-900/40 to-indigo-900/40 text-blue-400">
                    <GraduationCap className="w-12 h-12" />
                  </div>
                )}
                <span className="absolute top-3 left-3 px-2.5 py-1 bg-black/70 backdrop-blur-xs text-[10px] font-bold text-white rounded-lg uppercase tracking-wider">
                  {categoryLabels[t.category] || t.category}
                </span>

                {isCompleted && (
                  <span className="absolute top-3 right-3 px-2.5 py-1 bg-emerald-500/90 backdrop-blur-xs text-[10px] font-bold text-white rounded-lg flex items-center gap-1 shadow-lg">
                    <CheckCircle2 className="w-3 h-3" />
                    Concluído
                  </span>
                )}
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <h4 className="text-base font-bold text-white group-hover:text-blue-300 transition-colors">
                    {t.title}
                  </h4>
                  <p className="text-xs text-slate-400 line-clamp-2 mt-1.5">{t.description}</p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#172545]">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-blue-400" />
                      {t.duration_minutes} minutos
                    </span>
                    <span className="flex items-center gap-1 text-purple-300 font-semibold">
                      <Award className="w-3.5 h-3.5" />
                      Certificado
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setViewingTraining(t)}
                      className="flex-1 py-2 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-200 transition-all flex items-center justify-center gap-1.5"
                    >
                      <PlayCircle className="w-4 h-4 text-blue-400" />
                      Acessar Conteúdo
                    </button>
                    {!isCompleted && (
                      <button
                        onClick={() => handleCompleteTraining(t.id)}
                        className="p-2 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 rounded-xl text-xs font-semibold transition-all"
                        title="Marcar como Concluído"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal View Training */}
      {viewingTraining && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl space-y-6 animate-scaleUp my-8">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">{viewingTraining.title}</h3>
                  <span className="text-xs text-slate-400">
                    {categoryLabels[viewingTraining.category]} • {viewingTraining.duration_minutes} min
                  </span>
                </div>
              </div>
              <button
                onClick={() => setViewingTraining(null)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">{viewingTraining.description}</p>

            {viewingTraining.video_url && (
              <div className="rounded-2xl overflow-hidden aspect-video bg-black border border-[#1e2d54]">
                <iframe
                  src={viewingTraining.video_url}
                  title={viewingTraining.title}
                  className="w-full h-full"
                  allowFullScreen
                />
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
              <button
                type="button"
                onClick={() => setViewingTraining(null)}
                className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] text-slate-300 text-xs font-semibold rounded-xl"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  handleCompleteTraining(viewingTraining.id);
                  setViewingTraining(null);
                }}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-lg shadow-emerald-600/30"
              >
                <CheckCircle2 className="w-4 h-4" />
                Concluir & Obter Certificado
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal New Training */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 animate-scaleUp my-8">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <h3 className="text-lg font-bold text-white">Criar Novo Curso / Treinamento</h3>
              <button onClick={() => setShowNewModal(false)} className="p-2 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTraining} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Título do Curso *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Treinamento de Abertura e Fechamento de Caixa"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Trilha / Categoria</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="onboarding">Integração</option>
                    <option value="vendas">Vendas</option>
                    <option value="lideranca">Liderança</option>
                    <option value="seguranca">Segurança</option>
                    <option value="sistemas">Sistemas</option>
                    <option value="institucional">Institucional</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Duração (Minutos)</label>
                  <input
                    type="number"
                    min={5}
                    value={newDuration}
                    onChange={(e) => setNewDuration(Number(e.target.value))}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Descrição dos Objetivos *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Resuma o que o colaborador aprenderá..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Link do Vídeo (YouTube/Vimeo Embed)</label>
                <input
                  type="url"
                  placeholder="https://www.youtube.com/embed/..."
                  value={newVideoUrl}
                  onChange={(e) => setNewVideoUrl(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-semibold rounded-xl shadow-lg shadow-blue-600/30"
                >
                  {saving ? 'Publicando...' : 'Publicar Treinamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
