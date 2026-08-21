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
  Lock,
  Download,
  Check,
  BookOpen,
  FileCheck,
  Eye,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type Company,
  type RiskMatrixItem,
  type NonConformity,
  type AuditChecklist,
  type GrisStandardProcedure,
  type GrisProcedureAcknowledgment,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';
import { WhistleblowerModal } from './WhistleblowerModal';

interface RiskManagementProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

type RiskTab = 'matriz' | 'nao_conformidades' | 'auditorias' | 'pops' | 'denuncias';

export function RiskManagement({ currentEmployee, employees }: RiskManagementProps) {
  const [activeTab, setActiveTab] = useState<RiskTab>('matriz');
  const [loading, setLoading] = useState(true);

  // GRIS State
  const [risks, setRisks] = useState<RiskMatrixItem[]>([]);
  const [nonConformities, setNonConformities] = useState<NonConformity[]>([]);
  const [audits, setAudits] = useState<AuditChecklist[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);

  // POPs State
  const [procedures, setProcedures] = useState<GrisStandardProcedure[]>([]);
  const [acknowledgments, setAcknowledgments] = useState<GrisProcedureAcknowledgment[]>([]);
  const [showNewPopModal, setShowNewPopModal] = useState(false);
  const [popCode, setPopCode] = useState('');
  const [popTitle, setPopTitle] = useState('');
  const [popCategory, setPopCategory] = useState<GrisStandardProcedure['category']>('operacoes');
  const [popSummary, setPopSummary] = useState('');
  const [popDocUrl, setPopDocUrl] = useState('');
  const [savingPop, setSavingPop] = useState(false);

  // Whistleblower Modal State
  const [showWhistleblowerModal, setShowWhistleblowerModal] = useState(false);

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
        { data: popData },
        { data: ackData },
      ] = await Promise.all([
        supabase.from('risk_matrix').select('*, owner:employees(*)').order('created_at', { ascending: false }),
        supabase.from('non_conformities').select('*, company:companies(*), responsible:employees(*)').order('created_at', { ascending: false }),
        supabase.from('audit_checklists').select('*, company:companies(*), auditor:employees(*)').order('created_at', { ascending: false }),
        supabase.from('companies').select('*').order('name'),
        supabase.from('gris_standard_procedures').select('*, creator:employees(*)').order('code'),
        currentEmployee
          ? supabase.from('gris_procedure_acknowledgments').select('*').eq('employee_id', currentEmployee.id)
          : Promise.resolve({ data: [] }),
      ]);

      if (rData) setRisks(rData as RiskMatrixItem[]);
      if (ncData) setNonConformities(ncData as NonConformity[]);
      if (aData) setAudits(aData as AuditChecklist[]);
      if (compData) setCompanies(compData as Company[]);
      if (ackData) setAcknowledgments(ackData as GrisProcedureAcknowledgment[]);

      if (popData && popData.length > 0) {
        setProcedures(popData as GrisStandardProcedure[]);
      } else {
        // Fallback default POPs
        setProcedures([
          {
            id: 'pop-1',
            code: 'POP-OP-001',
            title: 'Procedimento de Abertura & Fechamento de Loja',
            category: 'operacoes',
            version: '2.1',
            document_url: 'https://placeholder.pdf',
            summary: 'Diretrizes obrigatórias de segurança, conferência de alarmes, gavetas de dinheiro e luzes.',
            is_mandatory: true,
            created_at: new Date().toISOString(),
          },
          {
            id: 'pop-2',
            code: 'POP-CX-004',
            title: 'Manual de Recebimento de Mercadorias e Quebras',
            category: 'lojas',
            version: '1.4',
            document_url: 'https://placeholder.pdf',
            summary: 'Passo a passo de conferência de notas fiscais, volumes e reporte imediato de avarias.',
            is_mandatory: true,
            created_at: new Date().toISOString(),
          },
          {
            id: 'pop-3',
            code: 'POP-TI-009',
            title: 'Política de Segurança da Informação & Senhas',
            category: 'ti',
            version: '3.0',
            document_url: 'https://placeholder.pdf',
            summary: 'Regras de bloqueio de tela, complexidade de senhas e uso de e-mail corporativo.',
            is_mandatory: true,
            created_at: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      console.error('Erro ao carregar dados de GRIS:', err);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Acknowledge POP
  const handleAcknowledgePop = async (popId: string) => {
    if (!currentEmployee) return;
    try {
      await supabase.from('gris_procedure_acknowledgments').insert({
        procedure_id: popId,
        employee_id: currentEmployee.id,
      });

      setAcknowledgments((prev) => [
        ...prev,
        {
          id: 'temp-' + Date.now(),
          procedure_id: popId,
          employee_id: currentEmployee.id,
          acknowledged_at: new Date().toISOString(),
        } as GrisProcedureAcknowledgment,
      ]);

      alert('Confirmação de leitura e ciência registrada com sucesso!');
    } catch (err: any) {
      alert('Erro ao confirmar leitura: ' + err.message);
    }
  };

  // Create POP
  const handleCreatePop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !popCode.trim() || !popTitle.trim()) return;

    setSavingPop(true);
    try {
      const { data, error } = await supabase
        .from('gris_standard_procedures')
        .insert({
          code: popCode.trim().toUpperCase(),
          title: popTitle.trim(),
          category: popCategory,
          summary: popSummary.trim() || null,
          document_url: popDocUrl.trim() || 'https://placeholder.pdf',
          created_by: currentEmployee.id,
        })
        .select('*, creator:employees(*)')
        .single();

      if (error) throw error;

      setProcedures((prev) => [...prev, data as GrisStandardProcedure]);
      setShowNewPopModal(false);
      setPopCode('');
      setPopTitle('');
      setPopSummary('');
      alert('Procedimento Operacional Padrão publicado com sucesso!');
    } catch (err: any) {
      alert('Erro ao publicar POP: ' + err.message);
    } finally {
      setSavingPop(false);
    }
  };

  // Create Risk
  const handleCreateRisk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !riskTitle.trim()) return;

    setSavingRisk(true);
    try {
      const { data, error } = await supabase
        .from('risk_matrix')
        .insert({
          title: riskTitle.trim(),
          category: riskCategory,
          impact: riskImpact,
          probability: riskProb,
          mitigation_plan: riskMitigation.trim(),
          owner_id: currentEmployee.id,
          status: 'ativo',
        })
        .select('*, owner:employees(*)')
        .single();

      if (error) throw error;

      setRisks((prev) => [data as RiskMatrixItem, ...prev]);
      setShowRiskModal(false);
      setRiskTitle('');
      setRiskMitigation('');
      alert('Risco registrado na Matriz de Riscos Corporativos!');
    } catch (err: any) {
      alert('Erro ao registrar risco: ' + err.message);
    } finally {
      setSavingRisk(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-[#172545] pb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <ShieldAlert className="w-7 h-7 text-amber-400" />
            GRIS — Gestão de Riscos, Compliance & Prevenção de Perdas
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Mapeamento preventivo, planos 5W2H, auditoria em lojas, repositório de POPs e linha ética.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => setShowWhistleblowerModal(true)}
            className="px-4 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-amber-600/30 flex items-center gap-2 transition-all"
          >
            <Lock className="w-4 h-4" />
            Canal de Denúncias Anônimo
          </button>

          {canManageRisks && activeTab === 'matriz' && (
            <button
              onClick={() => setShowRiskModal(true)}
              className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-xs font-semibold shadow-lg shadow-blue-600/30 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Mapear Novo Risco
            </button>
          )}

          {canManageRisks && activeTab === 'pops' && (
            <button
              onClick={() => setShowNewPopModal(true)}
              className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-xs font-semibold shadow-lg shadow-blue-600/30 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Novo Procedimento (POP)
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#172545] pb-2 overflow-x-auto no-scrollbar flex-nowrap">
        <button
          onClick={() => setActiveTab('matriz')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'matriz'
              ? 'bg-amber-600/20 text-amber-400 border border-amber-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Target className="w-4 h-4" />
          <span>Matriz de Riscos (Impacto x Probabilidade)</span>
        </button>

        <button
          onClick={() => setActiveTab('pops')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'pops'
              ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Biblioteca de POPs & Políticas</span>
        </button>

        <button
          onClick={() => setActiveTab('nao_conformidades')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'nao_conformidades'
              ? 'bg-rose-600/20 text-rose-400 border border-rose-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Não Conformidades & Planos 5W2H</span>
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
          <span>Checklists de Auditoria em Lojas</span>
        </button>
      </div>

      {/* TAB: MATRIZ DE RISCOS */}
      {activeTab === 'matriz' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {risks.map((r) => (
              <div
                key={r.id}
                className="bg-[#0b1428] border border-[#172545] rounded-2xl p-5 shadow-xl space-y-4 hover:border-amber-500/30 transition-all"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      {r.category}
                    </span>
                    <h4 className="text-base font-bold text-white mt-2">{r.title}</h4>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      r.impact === 'critico' || r.impact === 'alto'
                        ? 'bg-red-500/10 text-red-400 border border-red-500/30'
                        : 'bg-blue-500/10 text-blue-400'
                    }`}
                  >
                    Impacto {r.impact}
                  </span>
                </div>

                <div className="bg-[#070d1e] p-3 rounded-xl border border-[#1e2d54] text-xs text-slate-300">
                  <span className="font-semibold text-slate-400 block mb-1">Plano de Mitigação:</span>
                  {r.mitigation_plan || 'Monitoramento preventivo periódico.'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: POPS & POLÍTICAS */}
      {activeTab === 'pops' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {procedures.map((pop) => {
              const isAcknowledged = acknowledgments.some((a) => a.procedure_id === pop.id);
              return (
                <div
                  key={pop.id}
                  className="bg-[#0b1428] border border-[#172545] rounded-2xl p-5 shadow-xl flex flex-col justify-between space-y-4 hover:border-blue-500/40 transition-all"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                        {pop.code} (v{pop.version})
                      </span>
                      {pop.is_mandatory && (
                        <span className="px-2 py-0.5 bg-rose-500/10 text-rose-400 rounded text-[10px] font-bold border border-rose-500/20 uppercase">
                          Obrigatório
                        </span>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-white">{pop.title}</h4>
                    <p className="text-xs text-slate-400">{pop.summary}</p>
                  </div>

                  <div className="pt-3 border-t border-[#172545] space-y-2">
                    {isAcknowledged ? (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold bg-emerald-500/10 p-2 rounded-xl border border-emerald-500/20 justify-center">
                        <Check className="w-4 h-4" />
                        Leitura & Ciência Confirmadas
                      </div>
                    ) : (
                      <button
                        onClick={() => handleAcknowledgePop(pop.id)}
                        className="w-full py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/30 flex items-center justify-center gap-1.5 transition-all"
                      >
                        <FileCheck className="w-4 h-4" />
                        Declarar Leitura & Ciência
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: NÃO CONFORMIDADES */}
      {activeTab === 'nao_conformidades' && (
        <div className="space-y-4">
          {nonConformities.map((nc) => (
            <div key={nc.id} className="p-4 bg-[#0b1428] border border-[#172545] rounded-2xl flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-white">{nc.title}</h4>
                <p className="text-xs text-slate-400 mt-1">{nc.description}</p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30">
                {nc.severity}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* TAB: AUDITORIAS */}
      {activeTab === 'auditorias' && (
        <div className="space-y-4">
          {audits.map((a) => (
            <div key={a.id} className="p-4 bg-[#0b1428] border border-[#172545] rounded-2xl flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-white">{a.title}</h4>
                <p className="text-xs text-slate-400 mt-1">
                  Data: {new Date(a.audit_date).toLocaleDateString('pt-BR')} • Score: {a.score}%
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                {a.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* MODAL: NOVO POP */}
      {showNewPopModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <h3 className="text-lg font-bold text-white">Publicar Procedimento Operacional Padrão</h3>
              <button onClick={() => setShowNewPopModal(false)} className="p-2 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePop} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Código do POP *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: POP-OP-012"
                    value={popCode}
                    onChange={(e) => setPopCode(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 uppercase font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Categoria *</label>
                  <select
                    value={popCategory}
                    onChange={(e) => setPopCategory(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100"
                  >
                    <option value="operacoes">Operações</option>
                    <option value="lojas">Lojas</option>
                    <option value="financeiro">Financeiro</option>
                    <option value="rh">RH</option>
                    <option value="ti">TI</option>
                    <option value="seguranca">Segurança</option>
                    <option value="compliance">Compliance</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Título do Procedimento *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Regras de Manuseio de Valores e Fechamento de Caixa"
                  value={popTitle}
                  onChange={(e) => setPopTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Resumo das Diretrizes</label>
                <textarea
                  rows={3}
                  placeholder="Explique resumidamente o objetivo do POP..."
                  value={popSummary}
                  onChange={(e) => setPopSummary(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowNewPopModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPop}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-semibold rounded-xl shadow-lg shadow-blue-600/30"
                >
                  {savingPop ? 'Publicando...' : 'Publicar POP'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVO RISCO */}
      {showRiskModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <h3 className="text-lg font-bold text-white">Mapear Risco na Matriz</h3>
              <button onClick={() => setShowRiskModal(false)} className="p-2 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRisk} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Descrição do Risco *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Falha no link de internet em dias de pico"
                  value={riskTitle}
                  onChange={(e) => setRiskTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Categoria</label>
                  <select
                    value={riskCategory}
                    onChange={(e) => setRiskCategory(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                  >
                    <option value="operacional">Operacional</option>
                    <option value="financeiro">Financeiro</option>
                    <option value="ti_seguranca">TI</option>
                    <option value="juridico">Jurídico</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Impacto</label>
                  <select
                    value={riskImpact}
                    onChange={(e) => setRiskImpact(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                  >
                    <option value="baixo">Baixo</option>
                    <option value="medio">Médio</option>
                    <option value="alto">Alto</option>
                    <option value="critico">Crítico</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Probabilidade</label>
                  <select
                    value={riskProb}
                    onChange={(e) => setRiskProb(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                  >
                    <option value="baixa">Baixa</option>
                    <option value="media">Média</option>
                    <option value="alta">Alta</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Plano de Mitigação / Ação</label>
                <textarea
                  rows={3}
                  placeholder="O que será feito para evitar ou minimizar este risco..."
                  value={riskMitigation}
                  onChange={(e) => setRiskMitigation(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowRiskModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingRisk}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-semibold rounded-xl shadow-lg shadow-blue-600/30"
                >
                  {savingRisk ? 'Salvando...' : 'Salvar Risco'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CANAL DE DENÚNCIAS */}
      <WhistleblowerModal
        isOpen={showWhistleblowerModal}
        onClose={() => setShowWhistleblowerModal(false)}
      />
    </div>
  );
}
