import React, { useState, useEffect, useCallback } from 'react';
import { Award, CheckCircle2, Clock, Sparkles, BookOpen, ShieldCheck, Printer, Calendar } from 'lucide-react';
import { supabase, type Employee, type RhTraining, type RhTrainingEnrollment } from '@/lib/supabase';
import { CertificateModal } from './CertificateModal';
import { DEFAULT_CORPORATE_TRAININGS } from './TrainingsLMS';

interface EmployeeAchievementsProps {
  currentEmployee: Employee;
  onNavigateToTrainings?: () => void;
}

export function EmployeeAchievements({ currentEmployee, onNavigateToTrainings }: EmployeeAchievementsProps) {
  const [completedEnrollments, setCompletedEnrollments] = useState<(RhTrainingEnrollment & { training?: RhTraining })[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTrainingForCert, setSelectedTrainingForCert] = useState<RhTraining | null>(null);

  const fetchAchievements = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Ler do localStorage primeiro (resiliência offline/imediata)
      let localCompleted: RhTrainingEnrollment[] = [];
      try {
        const raw = localStorage.getItem(`orbita_lms_enrollments_${currentEmployee.id}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            localCompleted = parsed.filter((e: any) => e.completed || e.progress_percent === 100);
          }
        }
      } catch (e) {
        console.warn('Erro ao ler conquistas locais:', e);
      }

      // 2. Buscar do Supabase
      const { data: remoteData, error } = await supabase
        .from('rh_training_enrollments')
        .select('*, training:rh_trainings(*)')
        .eq('employee_id', currentEmployee.id)
        .eq('completed', true)
        .order('completed_at', { ascending: false });

      const mergedMap = new Map<string, RhTrainingEnrollment & { training?: RhTraining }>();

      // Adicionar locais primeiro
      localCompleted.forEach((item: any) => {
        // Encontrar metadata do curso padrão se não vier
        const matchedDefault = DEFAULT_CORPORATE_TRAININGS.find((t) => t.id === item.training_id || t.title.toLowerCase().includes('liderança'));
        const fullTraining = item.training || matchedDefault;
        mergedMap.set(item.training_id, {
          ...item,
          training: fullTraining,
        });
      });

      // Mesclar com dados remotos
      if (!error && remoteData) {
        remoteData.forEach((item: any) => {
          const current = mergedMap.get(item.training_id);
          const matchedDefault = DEFAULT_CORPORATE_TRAININGS.find((t) => t.id === item.training_id);
          mergedMap.set(item.training_id, {
            ...item,
            training: item.training || current?.training || matchedDefault,
          });
        });
      }

      const finalAchievements = Array.from(mergedMap.values()).filter((e) => e.completed || e.progress_percent === 100);
      setCompletedEnrollments(finalAchievements);
    } catch (err) {
      console.warn('Erro ao carregar conquistas do colaborador:', err);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee.id]);

  useEffect(() => {
    fetchAchievements();

    const handleAchievementEvent = (e: any) => {
      if (!e.detail || e.detail.employeeId === currentEmployee.id) {
        fetchAchievements();
      }
    };

    window.addEventListener('orbita_achievement_updated', handleAchievementEvent);
    window.addEventListener('storage', fetchAchievements);

    return () => {
      window.removeEventListener('orbita_achievement_updated', handleAchievementEvent);
      window.removeEventListener('storage', fetchAchievements);
    };
  }, [fetchAchievements, currentEmployee.id]);

  const totalHours = Math.round(
    completedEnrollments.reduce((acc, curr) => acc + (curr.training?.duration_minutes || 30), 0) / 60
  );

  return (
    <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#172545]/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-400/30 flex items-center justify-center text-amber-400 shadow-lg">
            <Award className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <span>Minhas Conquistas & Certificados</span>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-extrabold">
                {completedEnrollments.length} 🏆
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Cursos concluídos, avaliações aprovadas e certificados oficiais emitidos no Órbita.
            </p>
          </div>
        </div>

        {onNavigateToTrainings && (
          <button
            type="button"
            onClick={onNavigateToTrainings}
            className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20 flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Ver Todos os Cursos</span>
          </button>
        )}
      </div>

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <div className="p-2.5 sm:p-4 rounded-xl sm:rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-0.5 sm:space-y-1">
          <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider block truncate">
            Concluídos
          </span>
          <div className="flex items-baseline gap-1 sm:gap-2">
            <span className="text-lg sm:text-2xl font-bold text-amber-300">{completedEnrollments.length}</span>
            <span className="text-[10px] sm:text-xs text-slate-400 truncate">cursos</span>
          </div>
        </div>

        <div className="p-2.5 sm:p-4 rounded-xl sm:rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-0.5 sm:space-y-1">
          <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider block truncate">
            Horas
          </span>
          <div className="flex items-baseline gap-1 sm:gap-2">
            <span className="text-lg sm:text-2xl font-bold text-blue-400">{totalHours > 0 ? totalHours : completedEnrollments.length}h</span>
            <span className="text-[10px] sm:text-xs text-slate-400 truncate">estudo</span>
          </div>
        </div>

        <div className="p-2.5 sm:p-4 rounded-xl sm:rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-0.5 sm:space-y-1">
          <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider block truncate">
            Certificados
          </span>
          <div className="flex items-baseline gap-1 sm:gap-2">
            <span className="text-lg sm:text-2xl font-bold text-emerald-400">{completedEnrollments.length}</span>
            <span className="text-[10px] sm:text-xs text-slate-400 truncate">válidos</span>
          </div>
        </div>
      </div>

      {/* Completed Courses / Trophy List */}
      {loading ? (
        <div className="text-center py-6 text-xs text-slate-400">Carregando conquistas...</div>
      ) : completedEnrollments.length === 0 ? (
        <div className="text-center py-8 bg-[#070d1e]/60 rounded-2xl border border-dashed border-[#1e2d54] space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-slate-500">
            <Award className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-slate-300">Nenhum certificado conquistado ainda</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Acesse a Universidade Corporativa em RH para realizar os cursos da sua função e conquistar seus primeiros troféus!
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {completedEnrollments.map((enr) => {
            const training = enr.training || {
              id: enr.training_id,
              title: 'Treinamento Corporativo',
              category: 'operacional',
              description: 'Curso corporativo concluído com êxito.',
              duration_minutes: 30,
              created_at: enr.created_at,
            };

            const certDate = enr.completed_at
              ? new Date(enr.completed_at).toLocaleDateString('pt-BR')
              : new Date().toLocaleDateString('pt-BR');

            return (
              <div
                key={enr.id}
                className="p-4 rounded-2xl bg-gradient-to-br from-[#070d1e] to-[#0c162d] border border-amber-500/30 shadow-lg space-y-3 relative overflow-hidden group hover:border-amber-400/60 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0 shadow-md">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-white text-sm leading-snug line-clamp-1 group-hover:text-amber-300 transition-colors">
                        {training.title}
                      </h4>
                      <span className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <Calendar className="w-3 h-3 text-slate-500" /> Concluído em {certDate}
                        {enr.score !== undefined && enr.score !== null && (
                          <span className="text-emerald-400 font-semibold">• Nota: {enr.score}%</span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#172545]/60 text-xs">
                  <span className="text-[10px] font-mono text-slate-500 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    {enr.certificate_code || 'ORB-VALIDADO'}
                  </span>

                  <button
                    type="button"
                    onClick={() => setSelectedTrainingForCert(training as RhTraining)}
                    className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Visualizar Certificado</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Certificate Modal */}
      {selectedTrainingForCert && (
        <CertificateModal
          isOpen={Boolean(selectedTrainingForCert)}
          onClose={() => setSelectedTrainingForCert(null)}
          training={selectedTrainingForCert}
          enrollment={completedEnrollments.find((e) => e.training_id === selectedTrainingForCert.id)}
          employee={currentEmployee}
        />
      )}
    </div>
  );
}
