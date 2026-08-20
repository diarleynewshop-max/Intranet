import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  ClipboardCheck,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  FileText,
  Building,
  User,
  Calendar,
  X,
  Target,
  Flame,
  Scale,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type Company,
  type RiskMatrixItem,
  type NonConformity,
  type AuditChecklist,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';

interface RiskManagementProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

export function RiskManagement({ currentEmployee, employees }: RiskManagementProps) {
  const [activeTab, setActiveTab] = useState<'matriz' | 'nao_conformidades' | 'auditorias'>('matriz');
  const [loading, setLoading] = useState(true);

  // GRIS State
  const [risks, setRisks] = useState<RiskMatrixItem[]>([]);
  const [nonConformities, setNonConformities] = useState<NonConformity[]>([]);
  const [audits, setAudits] = useState<AuditChecklist[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);

  // Risk Modal State
  const [showRiskModal, setShowRiskModal] = useState(false);
  const [riskTitle, setRiskTitle] = useState('');
  const [riskCategory, setRiskCategory] = useState<RiskMatrixItem['category']>('operacional');
  const [riskImpact, setRiskImpact] = useState<RiskMatrixItem['impact']>('medio');
  const [riskProb, setRiskProb] = useState<RiskMatrixItem['probability']>('media');
  const [riskMitigation, setRiskMitigation] = useState('');
  const [savingRisk, setSavingRisk] = useState(false);

  // Non-Conformity (5W2H) Modal State
  const [showNcModal, setShowNcModal] = useState(false);
  const [ncTitle, setNcTitle] = useState('');
  const [ncStoreId, setNcStoreId] = useState('');
  const [ncSeverity, setNcSeverity] = useState<NonConformity['severity']>('media');
  const [ncDesc, setNcDesc] = useState('');
  const [ncRootCause, setNcRootCause] = useState('');
  const [ncWhat, setNcWhat] = useState('');
  const [ncWhy, setNcWhy] = useState('');
  const [ncWhere, setNcWhere] = useState('');
  const [ncWhen, setNcWhen] = useState('');
  const [ncWho, setNcWho] = useState('');
  const [ncHow, setNcHow] = useState('');
  const [ncHowMuch, setNcHowMuch] = useState('');
  const [ncDeadline, setNcDeadline] = useState('');
  const [savingNc, setSavingNc] = useState(false);

  // Audit Checklist Modal State
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditTitle, setAuditTitle] = useState('');
  const [auditStoreId, setAuditStoreId] = useState('');
  const [auditDate, setAuditDate] = useState(new Date().toISOString().split('T')[0]);
  const [auditItems, setAuditItems] = useState([
    { id: '1', item: 'Extintores de incêndio dentro da validade e desobstruídos', checked: true },
    { id: '2', item: 'CFTV e câmeras de segurança funcionando e gravando', checked: true },
    { id: '3', item: 'Controle de acesso a áreas restritas e cofre', checked: false },
    { id: '4', item: 'EPIs utilizados adequadamente pela equipe', checked: true },
    { id: '5', item: 'Organização e estoque sem avarias ou produtos vencidos', checked: true },
  ]);
  const [auditNotes, setAuditNotes] = useState('');
  const [savingAudit, setSavingAudit] = useState(false);

  const canManageRisks = hasPermission(currentEmployee?.role, 'manage_risks');

  // Load Data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: rData },
        { data: ncData },
        { data: aData },
        { data: compData },
      ] = await Promise.all([
        supabase.from('risk_matrix').select('*, owner:employees(*)').order('created_at', { ascending: false }),
        supabase.from('non_conformities').select('*, company:companies(*), responsible:employees(*)').order('created_at', { ascending: false }),
        supabase.from('audit_checklists').select('*, company:companies(*), auditor:employees(*)').order('created_at', { ascending: false }),
        supabase.from('companies').select('*').order('name'),
      ]);

      if (rData) setRisks(rData as RiskMatrixItem[]);
      if (ncData) setNonConformities(ncData as NonConformity[]);
      if (aData) setAudits(aData as AuditChecklist[]);
      if (compData) setCompanies(compData as Company[]);
    } catch (err) {
      console.error('Erro ao carregar dados do GRIS:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Create Risk
  const handleCreateRisk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    setSavingRisk(true);

    try {
      const { error } = await supabase.from('risk_matrix').insert({
        title: riskTitle.trim(),
        category: riskCategory,
        impact: riskImpact,
        probability: riskProb,
        mitigation_plan: riskMitigation.trim(),
        owner_id: currentEmployee.id,
        status: 'ativo',
      });

      if (error) throw error;

      alert('Risco registrado na matriz corporativa!');
      setShowRiskModal(false);
      setRiskTitle('');
      setRiskMitigation('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao salvar risco: ' + err.message);
    } finally {
      setSavingRisk(false);
    }
  };

  // Create Non-Conformity (5W2H)
  const handleCreateNc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    setSavingNc(true);

    try {
      const { error } = await supabase.from('non_conformities').insert({
        title: ncTitle.trim(),
        store_id: ncStoreId || null,
        severity: ncSeverity,
        description: ncDesc.trim(),
        root_cause: ncRootCause.trim() || null,
        action_plan: {
          what: ncWhat,
          why: ncWhy,
          where: ncWhere,
          when: ncWhen,
          who: ncWho,
          how: ncHow,
          how_much: ncHowMuch,
        },
        deadline: ncDeadline || null,
        status: 'aberto',
        created_by: currentEmployee.id,
      });

      if (error) throw error;

      alert('Plano de Ação 5W2H registrado com sucesso!');
      setShowNcModal(false);
      setNcTitle('');
      setNcDesc('');
      setNcRootCause('');
      setNcWhat('');
      setNcWhy('');
      setNcWhere('');
      setNcWhen('');
      setNcWho('');
      setNcHow('');
      setNcHowMuch('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao registrar 5W2H: ' + err.message);
    } finally {
      setSavingNc(false);
    }
  };

  // Create Audit Checklist
  const handleCreateAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    setSavingAudit(true);

    try {
      const checkedCount = auditItems.filter((i) => i.checked).length;
      const score = Math.round((checkedCount / auditItems.length) * 100);

      const { error } = await supabase.from('audit_checklists').insert({
        title: auditTitle.trim(),
        store_id: auditStoreId || null,
        auditor_id: currentEmployee.id,
        audit_date: auditDate,
        items: auditItems,
        score,
        notes: auditNotes.trim() || null,
        status: 'concluido',
      });

      if (error) throw error;

      alert(`Auditoria finalizada com Score de ${score}%!`);
      setShowAuditModal(false);
      setAuditTitle('');
      setAuditNotes('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao salvar auditoria: ' + err.message);
    } finally {
      setSavingAudit(false);
    }
  };

  const getImpactScore = (impact: string) => {
    switch (impact) {
      case 'critico':
        return 4;
      case 'alto':
        return 3;
      case 'medio':
        return 2;
      default:
        return 1;
    }
  };

  const getProbScore = (prob: string) => {
    switch (prob) {
      case 'quase_certa':
        return 4;
      case 'alta':
        return 3;
      case 'media':
        return 2;
      default:
        return 1;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <ShieldAlert className="w-7 h-7 text-red-400" />
            GRIS — Gestão de Riscos & Auditoria
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Mapeamento de riscos operacionais, não conformidades 5W2H e checklists de vistorias.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'matriz' && canManageRisks && (
            <button
              onClick={() => setShowRiskModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white rounded-xl font-medium shadow-lg shadow-red-600/30 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              Mapear Novo Risco
            </button>
          )}

          {activeTab === 'nao_conformidades' && (
            <button
              onClick={() => setShowNcModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-xl font-medium shadow-lg shadow-amber-600/30 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              Registrar Ocorrência (5W2H)
            </button>
          )}

          {activeTab === 'auditorias' && canManageRisks && (
            <button
              onClick={() => setShowAuditModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-medium shadow-lg shadow-emerald-600/30 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              Nova Vistoria / Auditoria
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#172545] pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('matriz')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'matriz'
              ? 'bg-red-600/20 text-red-400 border border-red-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Flame className="w-4 h-4" />
          <span>Matriz de Riscos</span>
          <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 text-xs font-bold">
            {risks.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('nao_conformidades')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'nao_conformidades'
              ? 'bg-amber-600/20 text-amber-400 border border-amber-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Ocorrências & Planos 5W2H</span>
          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-xs font-bold">
            {nonConformities.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('auditorias')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'auditorias'
              ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>Vistorias & Auditorias em Lojas</span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold">
            {audits.length}
          </span>
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="text-center py-20 text-slate-500">Carregando dados do GRIS...</div>
      ) : activeTab === 'matriz' ? (
        /* TAB MATRIZ DE RISCOS */
        <div className="space-y-6">
          {risks.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <ShieldAlert className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm">Nenhum risco mapeado na matriz corporativa.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {risks.map((r) => {
                const riskLevel = getImpactScore(r.impact) * getProbScore(r.probability);
                const isCritical = riskLevel >= 9;
                const isHigh = riskLevel >= 6 && riskLevel < 9;

                return (
                  <div
                    key={r.id}
                    className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-3 hover:border-red-500/30 transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-bold uppercase">
                            {r.category.replace(/_/g, ' ')}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                              isCritical
                                ? 'bg-red-950/80 text-red-300 border-red-800/60 animate-pulse'
                                : isHigh
                                ? 'bg-amber-950/80 text-amber-300 border-amber-800/60'
                                : 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60'
                            }`}
                          >
                            Nível de Risco: {isCritical ? 'Crítico' : isHigh ? 'Alto' : 'Moderado'}
                          </span>
                        </div>
                        <h3 className="font-bold text-white text-base">{r.title}</h3>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54]">
                        <p className="text-[10px] text-slate-400 uppercase">Impacto:</p>
                        <p className="font-bold text-slate-200 capitalize">{r.impact}</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54]">
                        <p className="text-[10px] text-slate-400 uppercase">Probabilidade:</p>
                        <p className="font-bold text-slate-200 capitalize">
                          {r.probability.replace(/_/g, ' ')}
                        </p>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs text-slate-300">
                      <strong className="text-slate-200 block mb-0.5">Plano de Mitigação:</strong>
                      <p>{r.mitigation_plan}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : activeTab === 'nao_conformidades' ? (
        /* TAB 5W2H */
        <div className="space-y-4">
          {nonConformities.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <AlertTriangle className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm">Nenhuma não conformidade registrada.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {nonConformities.map((nc) => (
                <div
                  key={nc.id}
                  className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-4"
                >
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold uppercase">
                          Severidade: {nc.severity}
                        </span>
                        {nc.company?.name && (
                          <span className="text-xs text-slate-400 flex items-center gap-1">
                            <Building className="w-3.5 h-3.5" /> {nc.company.name}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-white text-base">{nc.title}</h3>
                    </div>

                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full border uppercase ${
                        nc.status === 'resolvido'
                          ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/50'
                          : 'bg-amber-950/80 text-amber-300 border-amber-800/50'
                      }`}
                    >
                      {nc.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{nc.description}</p>

                  {/* 5W2H Action Plan Table */}
                  <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] space-y-2.5">
                    <p className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                      Plano de Ação 5W2H
                    </p>
                    <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
                      <div className="p-2 rounded-lg bg-[#0b1428] border border-[#172545]">
                        <span className="text-[10px] text-blue-400 font-bold block">WHAT (O quê):</span>
                        <span className="text-slate-200">{nc.action_plan?.what || 'N/A'}</span>
                      </div>
                      <div className="p-2 rounded-lg bg-[#0b1428] border border-[#172545]">
                        <span className="text-[10px] text-blue-400 font-bold block">WHY (Por quê):</span>
                        <span className="text-slate-200">{nc.action_plan?.why || 'N/A'}</span>
                      </div>
                      <div className="p-2 rounded-lg bg-[#0b1428] border border-[#172545]">
                        <span className="text-[10px] text-blue-400 font-bold block">WHERE (Onde):</span>
                        <span className="text-slate-200">{nc.action_plan?.where || 'N/A'}</span>
                      </div>
                      <div className="p-2 rounded-lg bg-[#0b1428] border border-[#172545]">
                        <span className="text-[10px] text-blue-400 font-bold block">WHEN (Quando):</span>
                        <span className="text-slate-200">{nc.action_plan?.when || 'N/A'}</span>
                      </div>
                      <div className="p-2 rounded-lg bg-[#0b1428] border border-[#172545]">
                        <span className="text-[10px] text-blue-400 font-bold block">WHO (Quem):</span>
                        <span className="text-slate-200">{nc.action_plan?.who || 'N/A'}</span>
                      </div>
                      <div className="p-2 rounded-lg bg-[#0b1428] border border-[#172545]">
                        <span className="text-[10px] text-blue-400 font-bold block">HOW (Como):</span>
                        <span className="text-slate-200">{nc.action_plan?.how || 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* TAB AUDITORIAS & VISTORIAS */
        <div className="space-y-4">
          {audits.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <ClipboardCheck className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm">Nenhuma auditoria ou vistoria realizada.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {audits.map((a) => (
                <div
                  key={a.id}
                  className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-white text-base">{a.title}</h3>
                      <p className="text-xs text-slate-400">
                        {a.company?.name || 'Unidade'} • Realizada em{' '}
                        {new Date(a.audit_date + 'T00:00:00').toLocaleDateString('pt-BR')}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-xl font-extrabold text-emerald-400">{a.score}%</span>
                      <p className="text-[10px] text-slate-400">Conformidade</p>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[#172545]">
                    {a.items?.map((item: any, idx: number) => (
                      <div key={idx} className="flex items-center gap-2 text-xs">
                        {item.checked ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                        )}
                        <span className={item.checked ? 'text-slate-300' : 'text-red-300'}>
                          {item.item}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Mapear Risco */}
      {showRiskModal && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowRiskModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2 text-red-400">
                <Flame className="w-5 h-5" />
                Mapear Novo Risco
              </h2>
              <button onClick={() => setShowRiskModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRisk} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Título do Risco</label>
                <input
                  type="text"
                  value={riskTitle}
                  onChange={(e) => setRiskTitle(e.target.value)}
                  required
                  placeholder="Ex: Falha no link de internet principal das lojas"
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Categoria</label>
                  <select
                    value={riskCategory}
                    onChange={(e) => setRiskCategory(e.target.value as any)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-red-500"
                  >
                    <option value="operacional">Operacional</option>
                    <option value="financeiro">Financeiro</option>
                    <option value="ti_seguranca">TI / Segurança</option>
                    <option value="juridico">Jurídico / LGPD</option>
                    <option value="reputacao">Reputação</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Impacto</label>
                  <select
                    value={riskImpact}
                    onChange={(e) => setRiskImpact(e.target.value as any)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-red-500"
                  >
                    <option value="baixo">Baixo</option>
                    <option value="medio">Médio</option>
                    <option value="alto">Alto</option>
                    <option value="critico">Crítico</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Probabilidade</label>
                  <select
                    value={riskProb}
                    onChange={(e) => setRiskProb(e.target.value as any)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-red-500"
                  >
                    <option value="baixa">Baixa</option>
                    <option value="media">Média</option>
                    <option value="alta">Alta</option>
                    <option value="quase_certa">Quase Certa</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Plano de Mitigação / Contingência
                </label>
                <textarea
                  value={riskMitigation}
                  onChange={(e) => setRiskMitigation(e.target.value)}
                  rows={3}
                  required
                  placeholder="Quais ações serão tomadas para prevenir ou mitigar este risco..."
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-red-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRiskModal(false)}
                  className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingRisk}
                  className="px-5 py-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-red-600/30 transition-all disabled:opacity-50"
                >
                  {savingRisk ? 'Salvando...' : 'Salvar Risco'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: 5W2H */}
      {showNcModal && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowNcModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2 text-amber-400">
                <AlertTriangle className="w-5 h-5" />
                Registrar Não Conformidade & Plano 5W2H
              </h2>
              <button onClick={() => setShowNcModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNc} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Título da Ocorrência</label>
                <input
                  type="text"
                  value={ncTitle}
                  onChange={(e) => setNcTitle(e.target.value)}
                  required
                  placeholder="Ex: Divergência de estoque no inventário físico"
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Loja / Unidade</label>
                  <select
                    value={ncStoreId}
                    onChange={(e) => setNcStoreId(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="">Geral / Matriz</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Severidade</label>
                  <select
                    value={ncSeverity}
                    onChange={(e) => setNcSeverity(e.target.value as any)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="baixa">Baixa</option>
                    <option value="media">Média</option>
                    <option value="alta">Alta</option>
                    <option value="grave">Grave / Crítica</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Descrição do Problema</label>
                <textarea
                  value={ncDesc}
                  onChange={(e) => setNcDesc(e.target.value)}
                  rows={2}
                  required
                  placeholder="Relato detalhado do fato ocorrido..."
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              {/* 5W2H Grid */}
              <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] space-y-3">
                <p className="text-xs font-bold text-amber-400 uppercase">Definição do Plano 5W2H</p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">WHAT (O que será feito?)</label>
                    <input
                      type="text"
                      value={ncWhat}
                      onChange={(e) => setNcWhat(e.target.value)}
                      className="w-full px-3 py-1.5 bg-[#0b1428] border border-[#172545] rounded-lg text-xs text-slate-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">WHY (Por que será feito?)</label>
                    <input
                      type="text"
                      value={ncWhy}
                      onChange={(e) => setNcWhy(e.target.value)}
                      className="w-full px-3 py-1.5 bg-[#0b1428] border border-[#172545] rounded-lg text-xs text-slate-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">WHERE (Onde será feito?)</label>
                    <input
                      type="text"
                      value={ncWhere}
                      onChange={(e) => setNcWhere(e.target.value)}
                      className="w-full px-3 py-1.5 bg-[#0b1428] border border-[#172545] rounded-lg text-xs text-slate-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">WHEN (Quando / Prazo?)</label>
                    <input
                      type="text"
                      value={ncWhen}
                      onChange={(e) => setNcWhen(e.target.value)}
                      className="w-full px-3 py-1.5 bg-[#0b1428] border border-[#172545] rounded-lg text-xs text-slate-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">WHO (Quem executará?)</label>
                    <input
                      type="text"
                      value={ncWho}
                      onChange={(e) => setNcWho(e.target.value)}
                      className="w-full px-3 py-1.5 bg-[#0b1428] border border-[#172545] rounded-lg text-xs text-slate-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">HOW (Como será feito?)</label>
                    <input
                      type="text"
                      value={ncHow}
                      onChange={(e) => setNcHow(e.target.value)}
                      className="w-full px-3 py-1.5 bg-[#0b1428] border border-[#172545] rounded-lg text-xs text-slate-100 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNcModal(false)}
                  className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingNc}
                  className="px-5 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-amber-600/30 transition-all disabled:opacity-50"
                >
                  {savingNc ? 'Salvando...' : 'Salvar Plano 5W2H'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Auditoria / Vistoria */}
      {showAuditModal && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowAuditModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2 text-emerald-400">
                <ClipboardCheck className="w-5 h-5" />
                Vistoria de Auditoria Operacional
              </h2>
              <button onClick={() => setShowAuditModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAudit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Título da Vistoria</label>
                <input
                  type="text"
                  value={auditTitle}
                  onChange={(e) => setAuditTitle(e.target.value)}
                  required
                  placeholder="Ex: Auditoria Periódica de Segurança e Estoque"
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Loja / Unidade</label>
                  <select
                    value={auditStoreId}
                    onChange={(e) => setAuditStoreId(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">Selecione a loja...</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Data</label>
                  <input
                    type="date"
                    value={auditDate}
                    onChange={(e) => setAuditDate(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Items checklist */}
              <div className="p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54] space-y-2">
                <p className="text-xs font-bold text-slate-300 uppercase">Itens de Verificação</p>
                {auditItems.map((item, idx) => (
                  <label key={item.id} className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => {
                        const updated = [...auditItems];
                        updated[idx].checked = e.target.checked;
                        setAuditItems(updated);
                      }}
                      className="rounded bg-[#0b1428] border-[#1e2d54] text-emerald-500"
                    />
                    <span>{item.item}</span>
                  </label>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Parecer do Auditor</label>
                <textarea
                  value={auditNotes}
                  onChange={(e) => setAuditNotes(e.target.value)}
                  rows={2}
                  placeholder="Observações da vistoria..."
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAuditModal(false)}
                  className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAudit}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-emerald-600/30 transition-all disabled:opacity-50"
                >
                  {savingAudit ? 'Finalizando...' : 'Finalizar Vistoria'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
