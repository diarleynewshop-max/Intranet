import React, { useState, useEffect, useCallback } from 'react';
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
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type Company,
  type JobPosting,
  type JobApplication,
  type OffboardingRequest,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';

interface HumanResourcesProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

export function HumanResources({ currentEmployee, employees }: HumanResourcesProps) {
  const [activeTab, setActiveTab] = useState<'vagas' | 'desligamentos'>('vagas');
  const [loading, setLoading] = useState(true);

  // Vagas State
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedJob, setSelectedJob] = useState<JobPosting | null>(null);
  const [searchJob, setSearchJob] = useState('');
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

  // Desligamentos State
  const [offboardings, setOffboardings] = useState<OffboardingRequest[]>([]);
  const [showNewOffboardingModal, setShowNewOffboardingModal] = useState(false);
  const [selectedOffboarding, setSelectedOffboarding] = useState<OffboardingRequest | null>(null);
  const [offboardingEmpId, setOffboardingEmpId] = useState('');
  const [offboardingReason, setOffboardingReason] = useState('');
  const [offboardingLastDay, setOffboardingLastDay] = useState('');
  const [offboardingNotes, setOffboardingNotes] = useState('');
  const [creatingOffboarding, setCreatingOffboarding] = useState(false);

  const canManageRH = hasPermission(currentEmployee?.role, 'manage_rh');

  // Load Data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: jobsData },
        { data: appsData },
        { data: offData },
        { data: compData },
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
          .select('*, employee:employees(*), requester:employees(*)')
          .order('created_at', { ascending: false }),
        supabase.from('companies').select('*').order('name'),
      ]);

      if (jobsData) setJobs(jobsData as JobPosting[]);
      if (appsData) setApplications(appsData as JobApplication[]);
      if (offData) setOffboardings(offData as OffboardingRequest[]);
      if (compData) setCompanies(compData as Company[]);
    } catch (err) {
      console.error('Erro ao carregar dados de RH:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle Apply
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
        // Create notification for RH/creator
        if (applyingJob.created_by) {
          await supabase.from('notifications').insert({
            employee_id: applyingJob.created_by,
            type: 'rh',
            title: `Nova Candidatura Interna: ${applyingJob.title}`,
            subtitle: `${currentEmployee.name} se candidatou para a vaga de ${applyingJob.title}.`,
            target_view: 'rh',
            read: false,
          });
        }

        alert('Candidatura enviada com sucesso! Boa sorte!');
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

  // Update Application Stage
  const handleUpdateStage = async (
    appId: string,
    newStage: JobApplication['stage'],
    applicantId: string,
    jobTitle: string
  ) => {
    try {
      const { error } = await supabase
        .from('job_applications')
        .update({ stage: newStage, updated_at: new Date().toISOString() })
        .eq('id', appId);

      if (error) throw error;

      // Notify candidate
      const stageLabels: Record<string, string> = {
        triagem: 'Triagem Inicial',
        entrevista_gestor: 'Entrevista com o Gestor',
        teste_pratico: 'Teste Prático',
        aprovado: 'Aprovado 🎉',
        reprovado: 'Processo Finalizado',
      };

      await supabase.from('notifications').insert({
        employee_id: applicantId,
        type: 'rh',
        title: `Atualização de Processo Seletivo: ${jobTitle}`,
        subtitle: `Sua candidatura avançou para a etapa: ${stageLabels[newStage] || newStage}.`,
        target_view: 'rh',
        read: false,
      });

      await loadData();
    } catch (err: any) {
      alert('Erro ao atualizar etapa: ' + err.message);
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

  // Toggle Checklist Item
  const handleToggleChecklist = async (
    offboarding: OffboardingRequest,
    key: keyof OffboardingRequest['checklist']
  ) => {
    const updatedChecklist = {
      ...offboarding.checklist,
      [key]: !offboarding.checklist[key],
    };

    // If all checked, can mark as concluido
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
        .eq('id', offboarding.id);

      await loadData();
    } catch (err: any) {
      alert('Erro ao atualizar checklist: ' + err.message);
    }
  };

  const filteredJobs = jobs.filter(
    (j) =>
      j.title.toLowerCase().includes(searchJob.toLowerCase()) ||
      j.department.toLowerCase().includes(searchJob.toLowerCase()) ||
      j.description.toLowerCase().includes(searchJob.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Briefcase className="w-7 h-7 text-blue-400" />
            Recursos Humanos (RH)
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Recrutamento interno, oportunidades de carreira e gestão de desligamentos.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'vagas' && canManageRH && (
            <button
              onClick={() => setShowNewJobModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium shadow-lg shadow-blue-600/30 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              Publicar Vaga Interna
            </button>
          )}

          {activeTab === 'desligamentos' && canManageRH && (
            <button
              onClick={() => setShowNewOffboardingModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-xl font-medium shadow-lg shadow-red-600/30 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              Novo Desligamento
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#172545] pb-2">
        <button
          onClick={() => setActiveTab('vagas')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'vagas'
              ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Vagas & Recrutamento Interno</span>
          <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 text-xs font-bold">
            {jobs.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('desligamentos')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'desligamentos'
              ? 'bg-rose-600/20 text-rose-400 border border-rose-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <UserX className="w-4 h-4" />
          <span>Desligamentos & Offboarding</span>
          {offboardings.filter((o) => o.status === 'pendente').length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 text-xs font-bold">
              {offboardings.filter((o) => o.status === 'pendente').length} pendente(s)
            </span>
          )}
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="text-center py-20 text-slate-500">Carregando dados de RH...</div>
      ) : activeTab === 'vagas' ? (
        /* TAB VAGAS INTERNAS */
        <div className="space-y-6">
          {/* Search bar */}
          <div className="bg-[#0b1428] p-4 rounded-2xl border border-[#172545] flex items-center justify-between gap-4 shadow-xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchJob}
                onChange={(e) => setSearchJob(e.target.value)}
                placeholder="Pesquisar vagas abertas por título, setor ou requisitos..."
                className="w-full pl-10 pr-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Jobs Grid */}
          {filteredJobs.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <Briefcase className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm">Nenhuma vaga interna aberta no momento.</p>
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
                          <h3 className="font-bold text-white text-lg">{job.title}</h3>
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

                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap line-clamp-3">
                        {job.description}
                      </p>

                      {job.requirements && (
                        <div className="p-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs text-slate-400">
                          <strong className="text-slate-300 block mb-0.5">Requisitos desejados:</strong>
                          <p className="line-clamp-2">{job.requirements}</p>
                        </div>
                      )}

                      {job.salary_range && (
                        <p className="text-xs font-semibold text-emerald-400">
                          Faixa Salarial: {job.salary_range}
                        </p>
                      )}
                    </div>

                    <div className="pt-4 mt-4 border-t border-[#172545] flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-[11px] text-slate-400">
                        {canManageRH && <span>{jobApps.length} candidato(s)</span>}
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
                          className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/30 transition-all flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Candidatar-se com 1 Clique
                        </button>
                      )}
                    </div>

                    {/* RH Candidate Manager */}
                    {canManageRH && jobApps.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-[#1e2d54] space-y-2">
                        <p className="text-[11px] font-bold text-slate-300 uppercase">
                          Candidatos Inscritos:
                        </p>
                        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                          {jobApps.map((app) => (
                            <div
                              key={app.id}
                              className="p-2 rounded-lg bg-[#070d1e] border border-[#1e2d54] text-xs flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-200 truncate">
                                  {app.employee?.name}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {app.employee?.department} • Etapa: {app.stage}
                                </p>
                              </div>

                              <select
                                value={app.stage}
                                onChange={(e) =>
                                  handleUpdateStage(
                                    app.id,
                                    e.target.value as any,
                                    app.employee_id,
                                    job.title
                                  )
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
      ) : (
        /* TAB DESLIGAMENTOS & OFFBOARDING */
        <div className="space-y-6">
          {offboardings.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <UserX className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm">Nenhum processo de desligamento em aberto.</p>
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
                        {off.employee?.avatar_url ? (
                          <img
                            src={off.employee.avatar_url}
                            alt={off.employee.name}
                            className="w-12 h-12 rounded-full object-cover border-2 border-red-500/50"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-full bg-red-950 border border-red-800 text-red-300 font-bold flex items-center justify-center text-sm">
                            {off.employee?.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <h3 className="font-bold text-white text-base">{off.employee?.name}</h3>
                          <p className="text-xs text-slate-400">
                            {off.employee?.department} • Último dia trabalhado:{' '}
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
                          {off.status === 'concluido' ? 'Offboarding Concluído' : 'Em Andamento'}
                        </span>
                      </div>
                    </div>

                    {/* Checklist Digital */}
                    <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-300 uppercase tracking-wider">
                          Checklist de Devolução de Ativos & Acessos
                        </span>
                        <span className="text-slate-400 font-semibold">
                          {completedCount} de {totalCount} concluídos
                        </span>
                      </div>

                      <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                        {checklistItems.map(({ key, label }) => {
                          const isChecked = off.checklist[key];
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => canManageRH && handleToggleChecklist(off, key)}
                              disabled={!canManageRH}
                              className={`p-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all ${
                                isChecked
                                  ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                                  : 'bg-[#0b1428] border-[#172545] text-slate-400 hover:text-slate-200'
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
      )}

      {/* Modal: Candidatar-se com 1 clique */}
      {showApplyModal && applyingJob && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowApplyModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-blue-400" />
                Candidatura Interna
              </h2>
              <button onClick={() => setShowApplyModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54]">
              <p className="text-xs text-slate-400">Vaga selecionada:</p>
              <h3 className="font-bold text-white text-base">{applyingJob.title}</h3>
              <p className="text-xs text-blue-400">{applyingJob.department}</p>
            </div>

            <form onSubmit={handleApply} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Carta de Apresentação / Motivação (Opcional)
                </label>
                <textarea
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  rows={4}
                  placeholder="Conte brevemente por que você gostaria de assumir esta oportunidade..."
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowApplyModal(false)}
                  className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingApply}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/30 transition-all disabled:opacity-50"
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
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowNewJobModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-blue-400" />
                Publicar Vaga Interna
              </h2>
              <button onClick={() => setShowNewJobModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Título do Cargo</label>
                <input
                  type="text"
                  value={newJobTitle}
                  onChange={(e) => setNewJobTitle(e.target.value)}
                  placeholder="Ex: Analista Financeiro Pleno"
                  required
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Departamento / Setor</label>
                  <input
                    type="text"
                    value={newJobDept}
                    onChange={(e) => setNewJobDept(e.target.value)}
                    placeholder="Ex: Financeiro"
                    required
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Loja / Empresa (Opcional)</label>
                  <select
                    value={newJobCompanyId}
                    onChange={(e) => setNewJobCompanyId(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="">Todas / Matriz</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Descrição das Atividades</label>
                <textarea
                  value={newJobDesc}
                  onChange={(e) => setNewJobDesc(e.target.value)}
                  rows={3}
                  required
                  placeholder="Principais responsabilidades do cargo..."
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Requisitos & Diferenciais</label>
                <textarea
                  value={newJobReqs}
                  onChange={(e) => setNewJobReqs(e.target.value)}
                  rows={2}
                  placeholder="Ex: Superior cursando, conhecimento em Excel intermediário..."
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Faixa Salarial / Benefícios</label>
                <input
                  type="text"
                  value={newJobSalary}
                  onChange={(e) => setNewJobSalary(e.target.value)}
                  placeholder="Ex: R$ 3.500 - R$ 4.200 + Benefícios"
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewJobModal(false)}
                  className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingJob}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/30 transition-all disabled:opacity-50"
                >
                  {creatingJob ? 'Publicando...' : 'Publicar Vaga'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Novo Desligamento */}
      {showNewOffboardingModal && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowNewOffboardingModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2 text-rose-400">
                <UserX className="w-5 h-5" />
                Registrar Desligamento / Offboarding
              </h2>
              <button onClick={() => setShowNewOffboardingModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOffboarding} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Colaborador</label>
                <select
                  value={offboardingEmpId}
                  onChange={(e) => setOffboardingEmpId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                >
                  <option value="">Selecione o colaborador...</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Motivo do Desligamento</label>
                <input
                  type="text"
                  value={offboardingReason}
                  onChange={(e) => setOffboardingReason(e.target.value)}
                  required
                  placeholder="Ex: Pedido de demissão, Término de contrato, etc."
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Último Dia Trabalhado</label>
                <input
                  type="date"
                  value={offboardingLastDay}
                  onChange={(e) => setOffboardingLastDay(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Observações Internas</label>
                <textarea
                  value={offboardingNotes}
                  onChange={(e) => setOffboardingNotes(e.target.value)}
                  rows={3}
                  placeholder="Informações adicionais para o DP e TI..."
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-rose-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewOffboardingModal(false)}
                  className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingOffboarding}
                  className="px-5 py-2 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-red-600/30 transition-all disabled:opacity-50"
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
