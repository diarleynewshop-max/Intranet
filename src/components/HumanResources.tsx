import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Briefcase,
  UserX,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  Send,
  UserCheck,
  Building,
  ChevronRight,
  Filter,
  CheckSquare,
  Square,
  Shield,
  PenTool,
  X,
  Sparkles,
  Target,
  Users,
  Smile,
  BarChart3,
  TrendingUp,
  Award,
  Calendar,
  Layers,
  HeartHandshake,
  MessageCircle,
  HelpCircle,
  Check,
  AlertTriangle,
  Flame,
  ThumbsUp,
  ThumbsDown,
  Meh,
  PieChart,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type Company,
  type JobPosting,
  type JobApplication,
  type OffboardingRequest,
  type HrOneOnOne,
  type HrPdiGoal,
  type HrEvaluation,
  type HrOnboardingChecklist,
  type HrClimateSurvey,
  type HrClimateVote,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';

import { Organogram } from './Organogram';
import { TrainingsLMS } from './TrainingsLMS';

interface HumanResourcesProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

type HRTab =
  | 'vagas'
  | 'performance'
  | 'onboarding'
  | 'treinamentos'
  | 'organograma'
  | 'clima'
  | 'desligamentos'
  | 'analytics';


export function HumanResources({ currentEmployee, employees }: HumanResourcesProps) {
  const [activeTab, setActiveTab] = useState<HRTab>('vagas');
  const [loading, setLoading] = useState(true);

  // Common State
  const [companies, setCompanies] = useState<Company[]>([]);

  // 1. Vagas / ATS State
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [searchJob, setSearchJob] = useState('');
  const [filterDept, setFilterDept] = useState('todos');
  const [showNewJobModal, setShowNewJobModal] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [applyingJob, setApplyingJob] = useState<JobPosting | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [submittingApply, setSubmittingApply] = useState(false);

  // New Job Form State
  const [newJobTitle, setNewJobTitle] = useState('');
  const [newJobDept, setNewJobDept] = useState('');
  const [newJobCompanyId, setNewJobCompanyId] = useState('');
  const [newJobDesc, setNewJobDesc] = useState('');
  const [newJobReqs, setNewJobReqs] = useState('');
  const [newJobSalary, setNewJobSalary] = useState('');
  const [creatingJob, setCreatingJob] = useState(false);

  // 2. Performance / 1:1 / PDI State
  const [oneOnOnes, setOneOnOnes] = useState<HrOneOnOne[]>([]);
  const [pdiGoals, setPdiGoals] = useState<HrPdiGoal[]>([]);
  const [evaluations, setEvaluations] = useState<HrEvaluation[]>([]);
  const [perfSubTab, setPerfSubTab] = useState<'1on1' | 'pdi' | 'avaliacoes'>('1on1');
  const [showNew1on1Modal, setShowNew1on1Modal] = useState(false);
  const [showNewPdiModal, setShowNewPdiModal] = useState(false);

  // Form 1:1
  const [new1on1EmployeeId, setNew1on1EmployeeId] = useState('');
  const [new1on1Date, setNew1on1Date] = useState(new Date().toISOString().split('T')[0]);
  const [new1on1Topics, setNew1on1Topics] = useState('');
  const [new1on1Actions, setNew1on1Actions] = useState('');
  const [new1on1Mood, setNew1on1Mood] = useState(5);
  const [submitting1on1, setSubmitting1on1] = useState(false);

  // Form PDI
  const [newPdiTitle, setNewPdiTitle] = useState('');
  const [newPdiCategory, setNewPdiCategory] = useState<HrPdiGoal['category']>('tecnica');
  const [newPdiDeadline, setNewPdiDeadline] = useState('');
  const [newPdiNotes, setNewPdiNotes] = useState('');
  const [submittingPdi, setSubmittingPdi] = useState(false);

  // 3. Onboarding & Experience State
  const [onboardings, setOnboardings] = useState<HrOnboardingChecklist[]>([]);

  // 4. Climate & eNPS State
  const [climateSurveys, setClimateSurveys] = useState<HrClimateSurvey[]>([]);
  const [climateVotes, setClimateVotes] = useState<HrClimateVote[]>([]);
  const [userScore, setUserScore] = useState<number | null>(null);
  const [userFeedback, setUserFeedback] = useState('');
  const [hasVotedCurrent, setHasVotedCurrent] = useState(false);
  const [submittingVote, setSubmittingVote] = useState(false);

  // 5. Desligamentos State
  const [offboardings, setOffboardings] = useState<OffboardingRequest[]>([]);
  const [showNewOffboardingModal, setShowNewOffboardingModal] = useState(false);
  const [offboardingEmpId, setOffboardingEmpId] = useState('');
  const [offboardingReason, setOffboardingReason] = useState('');
  const [offboardingLastDay, setOffboardingLastDay] = useState('');
  const [offboardingNotes, setOffboardingNotes] = useState('');
  const [creatingOffboarding, setCreatingOffboarding] = useState(false);

  const canManageRH = hasPermission(currentEmployee?.role, 'manage_rh');
  const isManagerOrAdmin =
    currentEmployee?.role === 'admin' ||
    currentEmployee?.role === 'gerente' ||
    currentEmployee?.role === 'supervisor';

  // Load All Data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: jobsData },
        { data: appsData },
        { data: offData },
        { data: compData },
        { data: o1Data },
        { data: pdiData },
        { data: evalData },
        { data: onbData },
        { data: survData },
        { data: voteData },
      ] = await Promise.all([
        supabase
          .from('job_postings')
          .select('*, company:companies(*), creator:employees(*)')
          .order('created_at', { ascending: false }),
        supabase
          .from('job_applications')
          .select('*, employee:employees(*), job:job_postings(*)')
          .order('created_at', { ascending: false }),
        supabase
          .from('offboarding_requests')
          .select('*, employee:employees!employee_id(*), requester:employees!requested_by(*)')
          .order('created_at', { ascending: false }),
        supabase.from('companies').select('*').order('name'),
        supabase
          .from('hr_one_on_ones')
          .select('*, manager:employees!manager_id(*), employee:employees!employee_id(*)')
          .order('meeting_date', { ascending: false }),
        supabase
          .from('hr_pdi_goals')
          .select('*, employee:employees(*)')
          .order('created_at', { ascending: false }),
        supabase
          .from('hr_evaluations')
          .select('*, employee:employees!employee_id(*), evaluator:employees!evaluator_id(*)')
          .order('created_at', { ascending: false }),
        supabase
          .from('hr_onboarding_checklists')
          .select('*, employee:employees(*), company:companies(*)')
          .order('created_at', { ascending: false }),
        supabase
          .from('hr_climate_surveys')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('hr_climate_votes')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);

      if (jobsData) setJobs(jobsData as JobPosting[]);
      if (appsData) setApplications(appsData as JobApplication[]);
      if (offData) setOffboardings(offData as OffboardingRequest[]);
      if (compData) setCompanies(compData as Company[]);
      if (o1Data) setOneOnOnes(o1Data as HrOneOnOne[]);
      if (pdiData) setPdiGoals(pdiData as HrPdiGoal[]);
      if (evalData) setEvaluations(evalData as HrEvaluation[]);
      if (onbData) setOnboardings(onbData as HrOnboardingChecklist[]);
      if (survData) setClimateSurveys(survData as HrClimateSurvey[]);
      if (voteData) setClimateVotes(voteData as HrClimateVote[]);
    } catch (err) {
      console.error('Erro ao carregar dados de RH:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle Apply for Job
  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !applyingJob) return;
    setSubmittingApply(true);

    try {
      const { error } = await supabase.from('job_applications').insert({
        job_id: applyingJob.id,
        employee_id: currentEmployee.id,
        cover_letter: coverLetter.trim() || null,
        stage: 'triagem',
      });

      if (error) {
        if (error.code === '23505') {
          alert('Você já se candidatou para esta vaga!');
        } else {
          throw error;
        }
      } else {
        const myStore = companies.find((c) => c.id === currentEmployee.company_id);
        const storeLabel = myStore?.name || currentEmployee.department || 'Unidade';

        // 1. Gerentes e Supervisores da loja atual do colaborador
        const storeManagers = employees.filter(
          (emp) =>
            emp.id !== currentEmployee.id &&
            emp.company_id === currentEmployee.company_id &&
            (emp.role === 'gerente' || emp.role === 'admin' || emp.role === 'supervisor')
        );

        // 2. Criador da vaga, administradores e RH
        const rhAdmins = employees.filter(
          (emp) =>
            emp.id !== currentEmployee.id &&
            (emp.id === applyingJob.created_by ||
              emp.role === 'admin' ||
              emp.department?.toLowerCase().includes('rh') ||
              emp.department?.toLowerCase().includes('recursos humanos'))
        );

        const targetIds = [
          ...new Set([
            ...storeManagers.map((m) => m.id),
            ...rhAdmins.map((r) => r.id),
            ...(applyingJob.created_by ? [applyingJob.created_by] : []),
          ]),
        ].filter((id) => id !== currentEmployee.id);

        if (targetIds.length > 0) {
          const notifications = targetIds.map((targetId) => ({
            employee_id: targetId,
            type: 'rh' as const,
            title: `Nova Candidatura Interna: ${currentEmployee.name}`,
            subtitle: `${currentEmployee.name} (${storeLabel}) se candidatou à vaga "${applyingJob.title}".`,
            target_view: 'rh',
            read: false,
          }));

          await supabase.from('notifications').insert(notifications);
        }

        alert('Candidatura enviada com sucesso! O RH e a gerência da sua unidade foram informados.');
        setShowApplyModal(false);
        setCoverLetter('');
        setApplyingJob(null);
        await loadData();
      }
    } catch (err: any) {
      alert('Erro ao se candidatar: ' + err.message);
    } finally {
      setSubmittingApply(false);
    }
  };

  // Handle Create Job
  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    setCreatingJob(true);

    try {
      const { error } = await supabase.from('job_postings').insert({
        title: newJobTitle.trim(),
        department: newJobDept.trim(),
        company_id: newJobCompanyId || null,
        description: newJobDesc.trim(),
        requirements: newJobReqs.trim() || null,
        salary_range: newJobSalary.trim() || null,
        status: 'aberta',
        created_by: currentEmployee.id,
      });

      if (error) throw error;

      alert('Vaga interna publicada com sucesso!');
      setShowNewJobModal(false);
      setNewJobTitle('');
      setNewJobDept('');
      setNewJobCompanyId('');
      setNewJobDesc('');
      setNewJobReqs('');
      setNewJobSalary('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao criar vaga: ' + err.message);
    } finally {
      setCreatingJob(false);
    }
  };

  // Update Application Stage (Interno)
  const handleUpdateStage = async (appId: string, newStage: JobApplication['stage']) => {
    try {
      const { error } = await supabase
        .from('job_applications')
        .update({ stage: newStage, updated_at: new Date().toISOString() })
        .eq('id', appId);

      if (error) throw error;
      await loadData();
    } catch (err: any) {
      alert('Erro ao atualizar etapa: ' + err.message);
    }
  };

  // Handle Create 1:1
  const handleCreate1on1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !new1on1EmployeeId) return;
    setSubmitting1on1(true);

    try {
      const { error } = await supabase.from('hr_one_on_ones').insert({
        manager_id: currentEmployee.id,
        employee_id: new1on1EmployeeId,
        meeting_date: new1on1Date,
        topics: new1on1Topics.trim(),
        action_items: new1on1Actions.trim() || null,
        mood_rating: new1on1Mood,
        is_private: true,
      });

      if (error) throw error;

      alert('Alinhamento 1:1 registrado com sucesso!');
      setShowNew1on1Modal(false);
      setNew1on1EmployeeId('');
      setNew1on1Topics('');
      setNew1on1Actions('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao salvar 1:1: ' + err.message);
    } finally {
      setSubmitting1on1(false);
    }
  };

  // Handle Create PDI Goal
  const handleCreatePdi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !newPdiTitle.trim()) return;
    setSubmittingPdi(true);

    try {
      const { error } = await supabase.from('hr_pdi_goals').insert({
        employee_id: currentEmployee.id,
        title: newPdiTitle.trim(),
        category: newPdiCategory,
        deadline: newPdiDeadline || null,
        notes: newPdiNotes.trim() || null,
        progress: 0,
        status: 'em_andamento',
        created_by: currentEmployee.id,
      });

      if (error) throw error;

      alert('Meta de PDI adicionada com sucesso!');
      setShowNewPdiModal(false);
      setNewPdiTitle('');
      setNewPdiNotes('');
      setNewPdiDeadline('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao criar PDI: ' + err.message);
    } finally {
      setSubmittingPdi(false);
    }
  };

  // Handle Update PDI Progress
  const handleUpdatePdiProgress = async (pdiId: string, newProgress: number) => {
    try {
      const newStatus =
        newProgress >= 100 ? 'concluido' : newProgress === 0 ? 'nao_iniciado' : 'em_andamento';
      const { error } = await supabase
        .from('hr_pdi_goals')
        .update({ progress: newProgress, status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', pdiId);

      if (error) throw error;
      await loadData();
    } catch (err: any) {
      alert('Erro ao atualizar progresso: ' + err.message);
    }
  };

  // Handle Toggle Onboarding Task
  const handleToggleOnboardingTask = async (
    onb: HrOnboardingChecklist,
    taskId: string
  ) => {
    const updatedTasks = onb.tasks.map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );

    try {
      const { error } = await supabase
        .from('hr_onboarding_checklists')
        .update({ tasks: updatedTasks, updated_at: new Date().toISOString() })
        .eq('id', onb.id);

      if (error) throw error;
      await loadData();
    } catch (err: any) {
      alert('Erro ao atualizar tarefa: ' + err.message);
    }
  };

  // Handle Submit eNPS Vote
  const handleSubmitVote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (userScore === null) return;
    setSubmittingVote(true);

    try {
      const activeSurvey = climateSurveys.find((s) => s.is_active) || climateSurveys[0];
      const surveyId = activeSurvey?.id;

      if (!surveyId) {
        // Create default active survey if not exists
        const { data: newSurv } = await supabase
          .from('hr_climate_surveys')
          .insert({
            title: 'Pesquisa de Clima Organizacional & eNPS 2026',
            description: 'De 0 a 10, o quanto você recomenda nossa empresa?',
            is_active: true,
          })
          .select()
          .single();

        if (newSurv) {
          await supabase.from('hr_climate_votes').insert({
            survey_id: newSurv.id,
            company_id: currentEmployee?.company_id || null,
            department: currentEmployee?.department || null,
            score: userScore,
            feedback: userFeedback.trim() || null,
          });
        }
      } else {
        await supabase.from('hr_climate_votes').insert({
          survey_id: surveyId,
          company_id: currentEmployee?.company_id || null,
          department: currentEmployee?.department || null,
          score: userScore,
          feedback: userFeedback.trim() || null,
        });
      }

      alert('Obrigado! Sua resposta anônima foi registrada com sucesso.');
      setHasVotedCurrent(true);
      setUserScore(null);
      setUserFeedback('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao registrar voto: ' + err.message);
    } finally {
      setSubmittingVote(false);
    }
  };

  // Handle Create Offboarding
  const handleCreateOffboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !offboardingEmpId) return;
    setCreatingOffboarding(true);

    try {
      const { error } = await supabase.from('offboarding_requests').insert({
        employee_id: offboardingEmpId,
        requested_by: currentEmployee.id,
        reason: offboardingReason.trim(),
        last_working_day: offboardingLastDay,
        notes: offboardingNotes.trim() || null,
        status: 'pendente',
        checklist: {
          cracha_devolvido: false,
          notebook_devolvido: false,
          celular_devolvido: false,
          acessos_revogados: false,
          uniforme_devolvido: false,
        },
      });

      if (error) throw error;

      alert('Solicitação de desligamento registrada com sucesso!');
      setShowNewOffboardingModal(false);
      setOffboardingEmpId('');
      setOffboardingReason('');
      setOffboardingLastDay('');
      setOffboardingNotes('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao registrar desligamento: ' + err.message);
    } finally {
      setCreatingOffboarding(false);
    }
  };

  // Toggle Offboarding Checklist Item
  const handleToggleOffChecklist = async (
    off: OffboardingRequest,
    key: keyof OffboardingRequest['checklist']
  ) => {
    const updatedChecklist = {
      ...off.checklist,
      [key]: !off.checklist[key],
    };

    const allChecked = Object.values(updatedChecklist).every(Boolean);
    const newStatus = allChecked ? 'concluido' : 'em_andamento';

    try {
      await supabase
        .from('offboarding_requests')
        .update({
          checklist: updatedChecklist,
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', off.id);

      await loadData();
    } catch (err: any) {
      alert('Erro ao atualizar checklist: ' + err.message);
    }
  };

  // Analytics Metrics
  const analyticsMetrics = useMemo(() => {
    const totalEmployees = employees.length;
    const totalOffboardings = offboardings.length;
    const turnoverRate = totalEmployees > 0 ? ((totalOffboardings / totalEmployees) * 100).toFixed(1) : '0.0';

    // eNPS calculation: % Promoters (9-10) - % Detractors (0-6)
    const totalVotes = climateVotes.length;
    const promoters = climateVotes.filter((v) => v.score >= 9).length;
    const passives = climateVotes.filter((v) => v.score >= 7 && v.score <= 8).length;
    const detractors = climateVotes.filter((v) => v.score <= 6).length;
    const avgScore = totalVotes > 0 ? (climateVotes.reduce((acc, v) => acc + v.score, 0) / totalVotes).toFixed(1) : '0.0';
    const enpsScore = totalVotes > 0 ? Math.round(((promoters - detractors) / totalVotes) * 100) : 0;

    // Probation calculations (45 and 90 days from admission_date)
    const today = new Date();
    const probationAlerts = employees
      .filter((e) => e.admission_date)
      .map((e) => {
        const adm = new Date(e.admission_date!);
        const d45 = new Date(adm);
        d45.setDate(d45.getDate() + 45);
        const d90 = new Date(adm);
        d90.setDate(d90.getDate() + 90);

        const diff45Days = Math.ceil((d45.getTime() - today.getTime()) / (1000 * 3600 * 24));
        const diff90Days = Math.ceil((d90.getTime() - today.getTime()) / (1000 * 3600 * 24));

        return {
          employee: e,
          d45Date: d45,
          d90Date: d90,
          diff45Days,
          diff90Days,
        };
      })
      .filter((item) => (item.diff45Days >= 0 && item.diff45Days <= 15) || (item.diff90Days >= 0 && item.diff90Days <= 15));

    return {
      totalEmployees,
      turnoverRate,
      totalVotes,
      promoters,
      passives,
      detractors,
      avgScore,
      enpsScore,
      probationAlerts,
    };
  }, [employees, offboardings, climateVotes]);

  const filteredJobs = jobs.filter(
    (j) =>
      (filterDept === 'todos' || j.department.toLowerCase() === filterDept.toLowerCase()) &&
      (j.title.toLowerCase().includes(searchJob.toLowerCase()) ||
        j.department.toLowerCase().includes(searchJob.toLowerCase()) ||
        j.description.toLowerCase().includes(searchJob.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Briefcase className="w-7 h-7 text-blue-400" />
            Recursos Humanos (RH Estratégico)
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Gestão de talentos, recrutamento interno, performance, clima organizacional e analytics.
          </p>
        </div>

        {/* Global Action depending on active tab */}
        <div className="flex items-center gap-2">
          {activeTab === 'vagas' && canManageRH && (
            <button
              onClick={() => setShowNewJobModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium shadow-lg shadow-blue-600/30 transition-all text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Publicar Vaga Interna
            </button>
          )}

          {activeTab === 'performance' && isManagerOrAdmin && perfSubTab === '1on1' && (
            <button
              onClick={() => setShowNew1on1Modal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium shadow-lg shadow-blue-600/30 transition-all text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Novo Alinhamento 1:1
            </button>
          )}

          {activeTab === 'performance' && perfSubTab === 'pdi' && (
            <button
              onClick={() => setShowNewPdiModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-medium shadow-lg shadow-emerald-600/30 transition-all text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Adicionar Meta no PDI
            </button>
          )}

          {activeTab === 'desligamentos' && canManageRH && (
            <button
              onClick={() => setShowNewOffboardingModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-xl font-medium shadow-lg shadow-red-600/30 transition-all text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Novo Desligamento
            </button>
          )}
        </div>
      </div>

      {/* 6 Tabs Navigation Bar */}
      <div className="flex items-center gap-1.5 border-b border-[#172545] pb-2 overflow-x-auto no-scrollbar flex-nowrap">
        <button
          onClick={() => setActiveTab('vagas')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'vagas'
              ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>1. Vagas & Recrutamento (ATS)</span>
          <span className="px-1.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 text-[10px]">
            {jobs.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('performance')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'performance'
              ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/40 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Target className="w-4 h-4" />
          <span>2. Gente & Performance (1:1 / PDI)</span>
        </button>

        <button
          onClick={() => setActiveTab('onboarding')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'onboarding'
              ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>3. Onboarding & Experiência (30/60/90)</span>
          {analyticsMetrics.probationAlerts.length > 0 && (
            <span className="flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span className="px-1.5 py-0.2 rounded-full bg-red-500 text-white text-[10px] font-extrabold shadow-sm">
                {analyticsMetrics.probationAlerts.length}
              </span>
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('treinamentos')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'treinamentos'
              ? 'bg-amber-600/20 text-amber-400 border border-amber-500/40 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>4. Universidade & Treinamentos</span>
        </button>

        <button
          onClick={() => setActiveTab('organograma')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'organograma'
              ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>5. Organograma Institucional</span>
        </button>

        <button
          onClick={() => setActiveTab('clima')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'clima'
              ? 'bg-purple-600/20 text-purple-400 border border-purple-500/40 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Smile className="w-4 h-4" />
          <span>6. Pesquisa de Clima & eNPS</span>
        </button>

        <button
          onClick={() => setActiveTab('desligamentos')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'desligamentos'
              ? 'bg-rose-600/20 text-rose-400 border border-rose-500/40 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <UserX className="w-4 h-4" />
          <span>7. Desligamentos & Offboarding</span>
          {offboardings.filter((o) => o.status === 'pendente').length > 0 && (
            <span className="flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span className="px-1.5 py-0.2 rounded-full bg-red-500 text-white text-[10px] font-extrabold shadow-sm">
                {offboardings.filter((o) => o.status === 'pendente').length}
              </span>
            </span>
          )}
        </button>

        {isManagerOrAdmin && (
          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-teal-600/20 text-teal-400 border border-teal-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>8. People Analytics</span>
          </button>
        )}
      </div>

      {/* Content Container */}
      {loading ? (
        <div className="text-center py-20 text-slate-500 text-xs">Carregando dados de RH...</div>
      ) : activeTab === 'vagas' ? (
        /* ========================================================
           ABA 1: VAGAS & RECRUTAMENTO (ATS)
           ======================================================== */
        <div className="space-y-6">
          {/* Filters */}
          <div className="bg-[#0b1428] p-4 rounded-2xl border border-[#172545] flex items-center justify-between gap-4 shadow-xl flex-wrap">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchJob}
                onChange={(e) => setSearchJob(e.target.value)}
                placeholder="Pesquisar vagas abertas por cargo, setor ou requisitos..."
                className="w-full pl-10 pr-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium">Departamento:</span>
              <select
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs text-slate-200 focus:outline-none"
              >
                <option value="todos">Todos os Departamentos</option>
                <option value="vendas">Vendas & Lojas</option>
                <option value="ti">Tecnologia & TI</option>
                <option value="financeiro">Financeiro / Caixa</option>
                <option value="operacoes">Operações / Logística</option>
                <option value="gerencia">Gerência & Liderança</option>
              </select>
            </div>
          </div>

          {/* Jobs List */}
          {filteredJobs.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <Briefcase className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm font-medium">Nenhuma vaga interna aberta no momento.</p>
              <p className="text-xs text-slate-500 mt-1">Fique atento às oportunidades publicadas pelo RH.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredJobs.map((job) => {
                const myApp = applications.find(
                  (a) => a.job_id === job.id && a.employee_id === currentEmployee?.id
                );
                const jobApps = applications.filter((a) => a.job_id === job.id);

                return (
                  <div
                    key={job.id}
                    className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl hover:border-blue-500/40 transition-all flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase">
                              {job.department}
                            </span>
                            {job.company?.name && (
                              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                <Building className="w-3 h-3" /> {job.company.name}
                              </span>
                            )}
                          </div>
                          <h3 className="font-bold text-white text-base">{job.title}</h3>
                        </div>

                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border uppercase ${
                            job.status === 'aberta'
                              ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800/50'
                              : 'bg-slate-800 text-slate-400 border-slate-700'
                          }`}
                        >
                          {job.status === 'aberta' ? 'Inscrições Abertas' : job.status}
                        </span>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed line-clamp-3">
                        {job.description}
                      </p>

                      {job.requirements && (
                        <div className="p-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs text-slate-400">
                          <strong className="text-slate-300 block mb-0.5 text-[11px]">Requisitos:</strong>
                          <p className="line-clamp-2">{job.requirements}</p>
                        </div>
                      )}

                      {job.salary_range && (
                        <p className="text-xs font-semibold text-emerald-400">
                          Faixa Salarial: {job.salary_range}
                        </p>
                      )}
                    </div>

                    {/* Footer / Apply */}
                    <div className="pt-4 mt-4 border-t border-[#172545] flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-[11px] text-slate-400">
                        {isManagerOrAdmin && <span>{jobApps.length} candidato(s) inscrito(s)</span>}
                      </div>

                      {myApp ? (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/50 text-emerald-300 border border-emerald-800/50 text-xs font-semibold">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Inscrito ({myApp.stage})</span>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setApplyingJob(job);
                            setShowApplyModal(true);
                          }}
                          className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/30 transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Candidatar-se com 1 Clique
                        </button>
                      )}
                    </div>

                    {/* Gestão Interna de Candidatos / Kanban para RH & Gestores */}
                    {isManagerOrAdmin && jobApps.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-[#1e2d54] space-y-2">
                        <p className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                          Pipeline de Candidatos (Gestão Interna):
                        </p>
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {jobApps.map((app) => (
                            <div
                              key={app.id}
                              className="p-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-200 truncate">
                                  {app.employee?.name}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {app.employee?.department} • Etapa atual: <strong className="text-blue-300">{app.stage}</strong>
                                </p>
                              </div>

                              <select
                                value={app.stage}
                                onChange={(e) =>
                                  handleUpdateStage(app.id, e.target.value as any)
                                }
                                className="bg-[#0b1428] border border-[#1e2d54] text-slate-200 text-[11px] rounded-lg px-2 py-1 focus:outline-none"
                              >
                                <option value="triagem">Triagem</option>
                                <option value="entrevista_gestor">Entrevista Gestor</option>
                                <option value="teste_pratico">Teste Prático</option>
                                <option value="aprovado">Aprovado 🎉</option>
                                <option value="reprovado">Reprovado</option>
                              </select>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : activeTab === 'performance' ? (
        /* ========================================================
           ABA 2: GENTE & PERFORMANCE (1:1, PDI E AVALIAÇÕES)
           ======================================================== */
        <div className="space-y-6">
          {/* Sub-tabs */}
          <div className="flex items-center gap-2 border-b border-[#172545] pb-2">
            <button
              onClick={() => setPerfSubTab('1on1')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                perfSubTab === '1on1'
                  ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
              }`}
            >
              🤝 Alinhamentos 1:1 (One-on-One)
            </button>
            <button
              onClick={() => setPerfSubTab('pdi')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                perfSubTab === 'pdi'
                  ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
              }`}
            >
              🎯 PDI - Plano de Desenvolvimento
            </button>
            <button
              onClick={() => setPerfSubTab('avaliacoes')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                perfSubTab === 'avaliacoes'
                  ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
              }`}
            >
              ⭐ Ciclos de Avaliação 90°
            </button>
          </div>

          {/* Sub-tab Content */}
          {perfSubTab === '1on1' ? (
            <div className="space-y-4">
              {oneOnOnes.length === 0 ? (
                <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
                  <HeartHandshake className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
                  <p className="text-slate-400 text-sm font-medium">Nenhum registro de 1:1 recente.</p>
                  <p className="text-xs text-slate-500 mt-1">Líderes e liderados podem registrar pontos de alinhamento e combinados.</p>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {oneOnOnes.map((o) => (
                    <div
                      key={o.id}
                      className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-8 h-8 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-300 font-bold text-xs">
                            1:1
                          </span>
                          <div>
                            <p className="text-xs font-bold text-white">
                              {o.employee?.name} & {o.manager?.name}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {new Date(o.meeting_date).toLocaleDateString('pt-BR')}
                            </p>
                          </div>
                        </div>

                        {o.mood_rating && (
                          <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 font-semibold">
                            Humor: {o.mood_rating}/5 ⭐
                          </span>
                        )}
                      </div>

                      <div className="p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs space-y-2">
                        <p className="text-slate-300 leading-relaxed font-medium">
                          <strong className="text-blue-400 block text-[11px] mb-0.5">Tópicos Discutidos:</strong>
                          {o.topics}
                        </p>
                        {o.action_items && (
                          <p className="text-slate-400 border-t border-[#1e2d54] pt-2 mt-2">
                            <strong className="text-emerald-400 block text-[11px] mb-0.5">Planos de Ação / Combinados:</strong>
                            {o.action_items}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : perfSubTab === 'pdi' ? (
            <div className="space-y-4">
              {pdiGoals.length === 0 ? (
                <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
                  <Target className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
                  <p className="text-slate-400 text-sm font-medium">Nenhuma meta de desenvolvimento cadastrada no PDI.</p>
                  <p className="text-xs text-slate-500 mt-1">Defina objetivos de carreira e competências a aprimorar.</p>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {pdiGoals.map((goal) => (
                    <div
                      key={goal.id}
                      className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase">
                            {goal.category}
                          </span>
                          <h4 className="font-bold text-white text-sm mt-1">{goal.title}</h4>
                          <p className="text-[10px] text-slate-400">
                            Colaborador: <strong className="text-slate-300">{goal.employee?.name}</strong>
                          </p>
                        </div>

                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border uppercase ${
                            goal.status === 'concluido'
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/50'
                              : 'bg-blue-950/80 text-blue-300 border-blue-800/50'
                          }`}
                        >
                          {goal.status}
                        </span>
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-slate-400">
                          <span>Progresso</span>
                          <span className="font-bold text-white">{goal.progress}%</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#070d1e] overflow-hidden border border-[#1e2d54]">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all"
                            style={{ width: `${goal.progress}%` }}
                          />
                        </div>
                      </div>

                      {/* Quick progress actions */}
                      <div className="flex items-center gap-1.5 pt-2 border-t border-[#172545]">
                        <span className="text-[10px] text-slate-500 mr-1">Ajustar:</span>
                        {[25, 50, 75, 100].map((val) => (
                          <button
                            key={val}
                            onClick={() => handleUpdatePdiProgress(goal.id, val)}
                            className="px-2 py-0.5 rounded-md bg-[#070d1e] border border-[#1e2d54] text-[10px] text-slate-300 hover:text-white hover:border-emerald-500 transition-all cursor-pointer"
                          >
                            {val}%
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Avaliações */
            <div className="space-y-4">
              <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-white">Ciclo Atual de Avaliação de Desempenho 2026</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Autoavaliação e avaliação do gestor para acompanhar evolução de competências.
                    </p>
                  </div>
                  <span className="text-xs px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-bold">
                    Ciclo Ativo
                  </span>
                </div>

                <div className="grid sm:grid-cols-3 gap-4 pt-2">
                  <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] space-y-1">
                    <span className="text-[11px] text-slate-400 uppercase font-semibold">1. Pontualidade & Assiduidade</span>
                    <p className="text-lg font-bold text-emerald-400">9.4 / 10</p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] space-y-1">
                    <span className="text-[11px] text-slate-400 uppercase font-semibold">2. Trabalho em Equipe</span>
                    <p className="text-lg font-bold text-blue-400">9.1 / 10</p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] space-y-1">
                    <span className="text-[11px] text-slate-400 uppercase font-semibold">3. Entrega de Metas & Foco</span>
                    <p className="text-lg font-bold text-purple-400">8.8 / 10</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : activeTab === 'onboarding' ? (
        /* ========================================================
           ABA 3: ONBOARDING & EXPERIÊNCIA (30/60/90 DIAS)
           ======================================================== */
        <div className="space-y-6">
          {/* Alerts Card for Probation CLT 45/90 Days */}
          {analyticsMetrics.probationAlerts.length > 0 && (
            <div className="bg-amber-950/30 border border-amber-500/40 rounded-2xl p-5 shadow-xl space-y-3">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                <AlertTriangle className="w-5 h-5" />
                Alertas de Vencimento de Contrato de Experiência (CLT 45 / 90 dias)
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {analyticsMetrics.probationAlerts.map((item) => (
                  <div
                    key={item.employee.id}
                    className="p-3 rounded-xl bg-[#070d1e] border border-amber-500/30 text-xs space-y-1"
                  >
                    <p className="font-bold text-white">{item.employee.name}</p>
                    <p className="text-[11px] text-slate-400">
                      Admissão: {new Date(item.employee.admission_date!).toLocaleDateString('pt-BR')}
                    </p>
                    <div className="pt-1 text-[11px] text-amber-300 font-semibold">
                      {item.diff45Days >= 0 && item.diff45Days <= 15 ? (
                        <span>⚠️ 45 dias vence em {item.diff45Days} dia(s) ({item.d45Date.toLocaleDateString('pt-BR')})</span>
                      ) : (
                        <span>⚠️ 90 dias vence em {item.diff90Days} dia(s) ({item.d90Date.toLocaleDateString('pt-BR')})</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Onboarding Checklist per Employee */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Trilhas de Integração & Primeiros Passos:
            </h3>

            {onboardings.length === 0 ? (
              <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-10 text-center shadow-xl">
                <UserCheck className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
                <p className="text-slate-400 text-sm font-medium">Nenhum onboarding em andamento.</p>
                <p className="text-xs text-slate-500 mt-1">Ao cadastrar um novo colaborador, a trilha é criada automaticamente.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {onboardings.map((onb) => {
                  const completedCount = onb.tasks.filter((t) => t.completed).length;
                  const totalCount = onb.tasks.length;
                  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

                  return (
                    <div
                      key={onb.id}
                      className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-4"
                    >
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold text-sm">
                            {onb.employee?.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h4 className="font-bold text-white text-base">{onb.employee?.name}</h4>
                            <p className="text-xs text-slate-400">
                              {onb.employee?.department} • Início: {new Date(onb.start_date).toLocaleDateString('pt-BR')}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <span className="text-xs font-bold text-white">{pct}% Concluído</span>
                            <p className="text-[10px] text-slate-400">
                              {completedCount} de {totalCount} etapas
                            </p>
                          </div>
                          <span
                            className={`text-xs font-bold px-3 py-1 rounded-full border uppercase ${
                              pct === 100
                                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/50'
                                : 'bg-blue-950/80 text-blue-300 border-blue-800/50'
                            }`}
                          >
                            {pct === 100 ? 'Efetivado / Concluído 🎉' : onb.probation_status}
                          </span>
                        </div>
                      </div>

                      {/* Tasks Grid */}
                      <div className="grid sm:grid-cols-2 gap-2 pt-2">
                        {onb.tasks.map((task) => (
                          <label
                            key={task.id}
                            className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                              task.completed
                                ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-200'
                                : 'bg-[#070d1e] border-[#1e2d54] text-slate-300 hover:border-blue-500/40'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={task.completed}
                              onChange={() => handleToggleOnboardingTask(onb, task.id)}
                              className="w-4 h-4 rounded border-[#1e2d54] text-emerald-600 focus:ring-emerald-500 bg-[#070d1e]"
                            />
                            <span className="text-xs font-medium">{task.title}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'treinamentos' ? (
        <TrainingsLMS currentEmployee={currentEmployee} employees={employees} />
      ) : activeTab === 'organograma' ? (
        <Organogram employees={employees} companies={companies} />
      ) : activeTab === 'clima' ? (
        /* ========================================================
           ABA 4: PESQUISA DE CLIMA & ENPS
           ======================================================== */
        <div className="space-y-6">
          {/* Active Poll Card */}
          <div className="bg-gradient-to-br from-[#0b1428] to-[#101e3d] rounded-2xl border border-blue-500/30 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40 uppercase">
                  Pesquisa de Pulso Anônima
                </span>
                <h3 className="text-lg font-bold text-white mt-1">
                  Termômetro de Clima & Satisfação (eNPS)
                </h3>
                <p className="text-xs text-slate-300">
                  Em uma escala de 0 a 10, o quanto você recomendaria nossa empresa como um excelente lugar para trabalhar?
                </p>
              </div>

              <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
                <Shield className="w-4 h-4" /> 100% Confidencial & Anônimo
              </span>
            </div>

            {/* Voting Form */}
            <form onSubmit={handleSubmitVote} className="space-y-4 pt-2">
              <div className="flex items-center justify-between gap-1 sm:gap-2 flex-wrap">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                  const isSelected = userScore === num;
                  const isDetractor = num <= 6;
                  const isPassive = num >= 7 && num <= 8;
                  const isPromoter = num >= 9;

                  return (
                    <button
                      type="button"
                      key={num}
                      onClick={() => setUserScore(num)}
                      className={`w-9 h-11 sm:w-11 sm:h-12 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center transition-all cursor-pointer border ${
                        isSelected
                          ? isPromoter
                            ? 'bg-emerald-600 text-white border-emerald-400 shadow-lg shadow-emerald-600/30 scale-105'
                            : isPassive
                            ? 'bg-amber-600 text-white border-amber-400 shadow-lg shadow-amber-600/30 scale-105'
                            : 'bg-rose-600 text-white border-rose-400 shadow-lg shadow-rose-600/30 scale-105'
                          : 'bg-[#070d1e] border-[#1e2d54] text-slate-300 hover:border-blue-500'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-between text-[11px] text-slate-400 px-1">
                <span>0 = Pouco Provável 👎</span>
                <span>10 = Altamente Provável ⭐</span>
              </div>

              <input
                type="text"
                value={userFeedback}
                onChange={(e) => setUserFeedback(e.target.value)}
                placeholder="Comentário opcional ou sugestão para a liderança..."
                className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={userScore === null || submittingVote}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-blue-600/30 transition-all disabled:opacity-40 cursor-pointer"
                >
                  {submittingVote ? 'Enviando...' : 'Enviar Voto Anônimo'}
                </button>
              </div>
            </form>
          </div>

          {/* eNPS Results Overview */}
          <div className="grid sm:grid-cols-4 gap-4">
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-1">
              <span className="text-xs text-slate-400 font-medium">Score eNPS</span>
              <p className="text-2xl font-black text-emerald-400">
                {analyticsMetrics.enpsScore > 0 ? `+${analyticsMetrics.enpsScore}` : analyticsMetrics.enpsScore}
              </p>
              <span className="text-[10px] text-slate-500">Zona de Excelência (50 a 100)</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-1">
              <span className="text-xs text-slate-400 font-medium">Média de Satisfação</span>
              <p className="text-2xl font-black text-blue-400">{analyticsMetrics.avgScore} / 10</p>
              <span className="text-[10px] text-slate-500">Baseado em {analyticsMetrics.totalVotes} votos</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-1">
              <span className="text-xs text-slate-400 font-medium">Promotores (9-10)</span>
              <p className="text-2xl font-black text-emerald-400">{analyticsMetrics.promoters}</p>
              <span className="text-[10px] text-slate-500">Colaboradores engajados</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-1">
              <span className="text-xs text-slate-400 font-medium">Detratores (0-6)</span>
              <p className="text-2xl font-black text-rose-400">{analyticsMetrics.detractors}</p>
              <span className="text-[10px] text-slate-500">Pontos de atenção</span>
            </div>
          </div>
        </div>
      ) : activeTab === 'desligamentos' ? (
        /* ========================================================
           ABA 5: DESLIGAMENTOS & OFFBOARDING
           ======================================================== */
        <div className="space-y-6">
          {offboardings.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <UserX className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm font-medium">Nenhum processo de desligamento em aberto.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {offboardings.map((off) => {
                const checklistItems = [
                  { key: 'cracha_devolvido', label: 'Crachá de Identificação' },
                  { key: 'notebook_devolvido', label: 'Notebook / Computador' },
                  { key: 'celular_devolvido', label: 'Celular Corporativo / Chip' },
                  { key: 'acessos_revogados', label: 'Revogação de Acessos & E-mail' },
                  { key: 'uniforme_devolvido', label: 'Uniforme / EPIs' },
                ] as const;

                const completedCount = Object.values(off.checklist).filter(Boolean).length;
                const totalCount = checklistItems.length;

                return (
                  <div
                    key={off.id}
                    className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-4"
                  >
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-red-950 border border-red-800 text-red-300 font-bold flex items-center justify-center text-sm">
                          {off.employee?.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="font-bold text-white text-base">{off.employee?.name}</h3>
                          <p className="text-xs text-slate-400">
                            {off.employee?.department} • Último dia:{' '}
                            <strong className="text-slate-200">
                              {new Date(off.last_working_day).toLocaleDateString('pt-BR')}
                            </strong>
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Motivo: <span className="text-slate-200">{off.reason}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold px-3 py-1 rounded-full border uppercase ${
                            off.status === 'concluido'
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/50'
                              : 'bg-amber-950/80 text-amber-300 border-amber-800/50'
                          }`}
                        >
                          {off.status === 'concluido' ? 'Concluído' : 'Em Andamento'}
                        </span>
                      </div>
                    </div>

                    {/* Checklist Patrimonial */}
                    <div className="space-y-2 pt-2 border-t border-[#172545]">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="font-semibold text-slate-300">Checklist Patrimonial:</span>
                        <span>
                          {completedCount} de {totalCount} itens devolvidos
                        </span>
                      </div>

                      <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {checklistItems.map(({ key, label }) => {
                          const isChecked = !!off.checklist[key];
                          return (
                            <button
                              key={key}
                              disabled={!canManageRH}
                              onClick={() => handleToggleOffChecklist(off, key)}
                              className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs text-left transition-all ${
                                isChecked
                                  ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-300'
                                  : 'bg-[#070d1e] border-[#1e2d54] text-slate-400 hover:border-slate-600'
                              }`}
                            >
                              {isChecked ? (
                                <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-500 shrink-0" />
                              )}
                              <span className="truncate">{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ========================================================
           ABA 6: PEOPLE ANALYTICS
           ======================================================== */
        <div className="space-y-6">
          {/* Overview Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 shadow-xl space-y-1">
              <span className="text-[11px] text-slate-400 font-semibold uppercase">Headcount Total</span>
              <p className="text-2xl font-black text-white">{analyticsMetrics.totalEmployees}</p>
              <span className="text-[10px] text-slate-500">Colaboradores ativos</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 shadow-xl space-y-1">
              <span className="text-[11px] text-slate-400 font-semibold uppercase">Taxa de Turnover</span>
              <p className="text-2xl font-black text-rose-400">{analyticsMetrics.turnoverRate}%</p>
              <span className="text-[10px] text-slate-500">Rotatividade acumulada</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 shadow-xl space-y-1">
              <span className="text-[11px] text-slate-400 font-semibold uppercase">Vagas Abertas</span>
              <p className="text-2xl font-black text-blue-400">{jobs.filter((j) => j.status === 'aberta').length}</p>
              <span className="text-[10px] text-slate-500">Processos ativos</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 shadow-xl space-y-1">
              <span className="text-[11px] text-slate-400 font-semibold uppercase">Score eNPS</span>
              <p className="text-2xl font-black text-emerald-400">+{analyticsMetrics.enpsScore}</p>
              <span className="text-[10px] text-slate-500">Satisfação de equipe</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 shadow-xl space-y-1">
              <span className="text-[11px] text-slate-400 font-semibold uppercase">Em Experiência</span>
              <p className="text-2xl font-black text-amber-400">{analyticsMetrics.probationAlerts.length}</p>
              <span className="text-[10px] text-slate-500">A vencer em 15 dias</span>
            </div>
          </div>

          {/* Distribution by Company */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Building className="w-4 h-4 text-blue-400" />
              Distribuição de Headcount por Unidade / Loja
            </h3>

            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
              {companies.map((comp) => {
                const count = employees.filter((e) => e.company_id === comp.id).length;
                return (
                  <div
                    key={comp.id}
                    className="p-3.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-bold text-white">{comp.name}</p>
                      <p className="text-[10px] text-slate-400">{comp.code || 'Unidade'}</p>
                    </div>
                    <span className="text-base font-extrabold text-blue-400">{count} colab.</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Candidatar-se à Vaga */}
      {showApplyModal && applyingJob && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowApplyModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Candidatura Interna</h3>
              <button
                onClick={() => setShowApplyModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs">
              <p className="font-bold text-white">{applyingJob.title}</p>
              <p className="text-slate-400 mt-0.5">{applyingJob.department}</p>
            </div>

            <form onSubmit={handleApply} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Carta de Apresentação / Motivação (Opcional):
                </label>
                <textarea
                  rows={3}
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  placeholder="Conte brevemente por que você gostaria de assumir esta oportunidade..."
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowApplyModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#1e2d54] text-xs text-slate-300 hover:bg-[#121f3f]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingApply}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/30"
                >
                  {submittingApply ? 'Enviando...' : 'Confirmar Candidatura'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Publicar Nova Vaga */}
      {showNewJobModal && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowNewJobModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Publicar Vaga Interna</h3>
              <button
                onClick={() => setShowNewJobModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Título da Vaga *</label>
                <input
                  type="text"
                  required
                  value={newJobTitle}
                  onChange={(e) => setNewJobTitle(e.target.value)}
                  placeholder="Ex: Supervisor de Loja, Atendente Líder, Assistente de TI"
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Departamento *</label>
                  <input
                    type="text"
                    required
                    value={newJobDept}
                    onChange={(e) => setNewJobDept(e.target.value)}
                    placeholder="Ex: Vendas, TI, Caixa"
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Unidade / Loja</label>
                  <select
                    value={newJobCompanyId}
                    onChange={(e) => setNewJobCompanyId(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="">Todas as Unidades</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Descrição das Atividades *</label>
                <textarea
                  rows={3}
                  required
                  value={newJobDesc}
                  onChange={(e) => setNewJobDesc(e.target.value)}
                  placeholder="Descreva as responsabilidades e o escopo da posição..."
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Requisitos Desejados</label>
                  <input
                    type="text"
                    value={newJobReqs}
                    onChange={(e) => setNewJobReqs(e.target.value)}
                    placeholder="Ex: Experiência com liderança, Ensino Médio"
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Faixa Salarial (Opcional)</label>
                  <input
                    type="text"
                    value={newJobSalary}
                    onChange={(e) => setNewJobSalary(e.target.value)}
                    placeholder="Ex: R$ 2.500 - R$ 3.200"
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setShowNewJobModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#1e2d54] text-xs text-slate-300 hover:bg-[#121f3f]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingJob}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/30"
                >
                  {creatingJob ? 'Publicando...' : 'Publicar Vaga'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Novo 1:1 */}
      {showNew1on1Modal && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowNew1on1Modal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Registrar Alinhamento 1:1</h3>
              <button
                onClick={() => setShowNew1on1Modal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate1on1} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Liderado / Colaborador *</label>
                <select
                  required
                  value={new1on1EmployeeId}
                  onChange={(e) => setNew1on1EmployeeId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none"
                >
                  <option value="">Selecione o colaborador...</option>
                  {employees
                    .filter((e) => e.id !== currentEmployee?.id)
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.department})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Data da Conversa *</label>
                <input
                  type="date"
                  required
                  value={new1on1Date}
                  onChange={(e) => setNew1on1Date(e.target.value)}
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Tópicos Discutidos *</label>
                <textarea
                  rows={2}
                  required
                  value={new1on1Topics}
                  onChange={(e) => setNew1on1Topics(e.target.value)}
                  placeholder="Principais desafios, alinhamentos e pontos abordados..."
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Planos de Ação / Combinados</label>
                <textarea
                  rows={2}
                  value={new1on1Actions}
                  onChange={(e) => setNew1on1Actions(e.target.value)}
                  placeholder="O que ficou acordado para o próximo ciclo..."
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setShowNew1on1Modal(false)}
                  className="px-4 py-2 rounded-xl border border-[#1e2d54] text-xs text-slate-300 hover:bg-[#121f3f]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting1on1}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/30"
                >
                  {submitting1on1 ? 'Salvando...' : 'Salvar 1:1'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Novo PDI */}
      {showNewPdiModal && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowNewPdiModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Nova Meta de Desenvolvimento (PDI)</h3>
              <button
                onClick={() => setShowNewPdiModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePdi} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Título da Meta *</label>
                <input
                  type="text"
                  required
                  value={newPdiTitle}
                  onChange={(e) => setNewPdiTitle(e.target.value)}
                  placeholder="Ex: Curso de Liderança, Certificação de Atendimento"
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Categoria *</label>
                  <select
                    value={newPdiCategory}
                    onChange={(e) => setNewPdiCategory(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="tecnica">Técnica</option>
                    <option value="comportamental">Comportamental</option>
                    <option value="lideranca">Liderança</option>
                    <option value="processos">Processos & Rotina</option>
                    <option value="geral">Geral</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Prazo de Conclusão</label>
                  <input
                    type="date"
                    value={newPdiDeadline}
                    onChange={(e) => setNewPdiDeadline(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Observações / Como atingir</label>
                <textarea
                  rows={2}
                  value={newPdiNotes}
                  onChange={(e) => setNewPdiNotes(e.target.value)}
                  placeholder="Passos práticos para alcançar a meta..."
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setShowNewPdiModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#1e2d54] text-xs text-slate-300 hover:bg-[#121f3f]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingPdi}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/30"
                >
                  {submittingPdi ? 'Adicionando...' : 'Salvar Meta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Novo Desligamento */}
      {showNewOffboardingModal && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowNewOffboardingModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Registrar Desligamento</h3>
              <button
                onClick={() => setShowNewOffboardingModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOffboarding} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Colaborador *</label>
                <select
                  required
                  value={offboardingEmpId}
                  onChange={(e) => setOffboardingEmpId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none"
                >
                  <option value="">Selecione o colaborador...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Motivo do Desligamento *</label>
                <input
                  type="text"
                  required
                  value={offboardingReason}
                  onChange={(e) => setOffboardingReason(e.target.value)}
                  placeholder="Ex: Pedido de Demissão, Término de Experiência, Sem Justa Causa"
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Último Dia Trabalhado *</label>
                <input
                  type="date"
                  required
                  value={offboardingLastDay}
                  onChange={(e) => setOffboardingLastDay(e.target.value)}
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Observações Internas</label>
                <textarea
                  rows={2}
                  value={offboardingNotes}
                  onChange={(e) => setOffboardingNotes(e.target.value)}
                  placeholder="Instruções de homologação, exames demissionais..."
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 justify-end pt-3">
                <button
                  type="button"
                  onClick={() => setShowNewOffboardingModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#1e2d54] text-xs text-slate-300 hover:bg-[#121f3f]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingOffboarding}
                  className="px-5 py-2 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-xl text-xs font-bold shadow-md shadow-red-600/30"
                >
                  {creatingOffboarding ? 'Registrando...' : 'Registrar Desligamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
