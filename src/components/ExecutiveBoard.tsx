import React, { useState, useEffect, useCallback } from 'react';
import {
  Landmark,
  TrendingUp,
  FileLock2,
  Users,
  Building,
  Receipt,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Plus,
  Search,
  Download,
  FileText,
  Calendar,
  X,
  PieChart,
  BarChart3,
  ShieldCheck,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type Company,
  type PaymentRequest,
  type ExecutiveMinute,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';

interface ExecutiveBoardProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

export function ExecutiveBoard({ currentEmployee, employees }: ExecutiveBoardProps) {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'atas' | 'aprovacoes'>('dashboard');
  const [loading, setLoading] = useState(true);

  // Executive Data State
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [minutes, setMinutes] = useState<ExecutiveMinute[]>([]);

  // New Minute Modal State
  const [showMinuteModal, setShowMinuteModal] = useState(false);
  const [minuteTitle, setMinuteTitle] = useState('');
  const [minuteDate, setMinuteDate] = useState(new Date().toISOString().split('T')[0]);
  const [minuteAttendees, setMinuteAttendees] = useState('');
  const [minuteContent, setMinuteContent] = useState('');
  const [minuteConfidentiality, setMinuteConfidentiality] = useState<
    ExecutiveMinute['confidentiality_level']
  >('restrito_diretoria');
  const [savingMinute, setSavingMinute] = useState(false);

  const canViewExecutive = hasPermission(currentEmployee?.role, 'view_executive');
  const canManageExecutive = hasPermission(currentEmployee?.role, 'manage_executive');

  // Load Data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: payData },
        { data: compData },
        { data: minData },
      ] = await Promise.all([
        supabase.from('payment_requests').select('*, creator:employees(*)'),
        supabase.from('companies').select('*'),
        supabase
          .from('executive_minutes')
          .select('*, creator:employees(*)')
          .order('meeting_date', { ascending: false }),
      ]);

      if (payData) setPayments(payData as PaymentRequest[]);
      if (compData) setCompanies(compData as Company[]);
      if (minData) setMinutes(minData as ExecutiveMinute[]);
    } catch (err) {
      console.error('Erro ao carregar dados da Diretoria:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Create Minute
  const handleCreateMinute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    setSavingMinute(true);

    try {
      const attendeesArr = minuteAttendees
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const { error } = await supabase.from('executive_minutes').insert({
        title: minuteTitle.trim(),
        meeting_date: minuteDate,
        attendees: attendeesArr,
        content: minuteContent.trim(),
        confidentiality_level: minuteConfidentiality,
        created_by: currentEmployee.id,
      });

      if (error) throw error;

      alert('Ata de diretoria arquivada com sucesso!');
      setShowMinuteModal(false);
      setMinuteTitle('');
      setMinuteAttendees('');
      setMinuteContent('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao salvar ata: ' + err.message);
    } finally {
      setSavingMinute(false);
    }
  };

  // KPI Calculations
  const totalFinancialAmount = payments.reduce((acc, p) => acc + (p.total_amount || 0), 0);
  const paidFinancialAmount = payments
    .filter((p) => p.status === 'pago')
    .reduce((acc, p) => acc + (p.total_amount || 0), 0);
  const pendingApprovals = payments.filter((p) => p.status === 'pendente_aprovacao');
  const pendingApprovalAmount = pendingApprovals.reduce((acc, p) => acc + (p.total_amount || 0), 0);

  // Headcount by department
  const headcountByDept: Record<string, number> = {};
  employees.forEach((e) => {
    const dept = e.department || 'Geral';
    headcountByDept[dept] = (headcountByDept[dept] || 0) + 1;
  });

  if (!canViewExecutive) {
    return (
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-2xl max-w-lg mx-auto my-12 space-y-3">
        <Lock className="w-12 h-12 text-red-400 mx-auto opacity-70" />
        <h2 className="text-xl font-bold text-white">Acesso Restrito à Diretoria</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          Este módulo contém informações confidenciais, relatórios executivos e atas de deliberações estratégicas da alta administração.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Landmark className="w-7 h-7 text-indigo-400" />
            Painel da Diretoria & Governança
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Visão consolidada de KPIs operacionais, atas de reunião e aprovações estratégicas.
          </p>
        </div>

        {activeTab === 'atas' && canManageExecutive && (
          <button
            onClick={() => setShowMinuteModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white rounded-xl font-medium shadow-lg shadow-indigo-600/30 transition-all text-sm"
          >
            <Plus className="w-4 h-4" />
            Nova Ata de Reunião
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#172545] pb-2">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'dashboard'
              ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Painel Executivo (KPIs)</span>
        </button>

        <button
          onClick={() => setActiveTab('atas')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'atas'
              ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <FileLock2 className="w-4 h-4" />
          <span>Atas Confidenciais</span>
          <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 text-xs font-bold">
            {minutes.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('aprovacoes')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'aprovacoes'
              ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Aprovações Estratégicas</span>
          {pendingApprovals.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold">
              {pendingApprovals.length}
            </span>
          )}
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="text-center py-20 text-slate-500">Carregando dados executivos...</div>
      ) : activeTab === 'dashboard' ? (
        /* TAB DASHBOARD EXECUTIVO */
        <div className="space-y-6">
          {/* Executive KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl">
              <p className="text-xs text-slate-400 font-semibold">Total Orçado & Contas</p>
              <p className="text-2xl font-extrabold text-white mt-1">
                R$ {totalFinancialAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-emerald-400 mt-1">
                R$ {paidFinancialAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} pagos
              </p>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl">
              <p className="text-xs text-slate-400 font-semibold">Aprovações Pendentes</p>
              <p className="text-2xl font-extrabold text-amber-400 mt-1">
                {pendingApprovals.length} solicitações
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Total: R$ {pendingApprovalAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl">
              <p className="text-xs text-slate-400 font-semibold">Headcount Total</p>
              <p className="text-2xl font-extrabold text-white mt-1">{employees.length} colaboradores</p>
              <p className="text-[11px] text-blue-400 mt-1">
                Em {companies.length} empresas / unidades
              </p>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl">
              <p className="text-xs text-slate-400 font-semibold">Governança & Atas</p>
              <p className="text-2xl font-extrabold text-indigo-400 mt-1">
                {minutes.length} deliberações
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Última reunião este mês</p>
            </div>
          </div>

          {/* Charts & Distribution */}
          <div className="grid md:grid-cols-2 gap-6">
            {/* Headcount por Departamento */}
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-4">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-400" />
                Distribuição de Colaboradores por Setor
              </h3>

              <div className="space-y-2.5">
                {Object.entries(headcountByDept).map(([dept, count]) => {
                  const pct = Math.round((count / employees.length) * 100);
                  return (
                    <div key={dept} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-slate-300">{dept}</span>
                        <span className="text-slate-400">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full bg-[#070d1e] h-2 rounded-full overflow-hidden border border-[#1e2d54]">
                        <div
                          className="bg-gradient-to-r from-blue-500 to-indigo-500 h-full rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Unidades & Lojas */}
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-4">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Building className="w-4 h-4 text-indigo-400" />
                Unidades e Filiais em Operação
              </h3>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {companies.map((c) => {
                  const compEmployees = employees.filter((e) => e.company_id === c.id);
                  return (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54] flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-200">{c.name}</p>
                        <p className="text-[10px] text-slate-400">{c.address || 'Matriz / Loja'}</p>
                      </div>
                      <span className="px-2 py-1 rounded-lg bg-[#0b1428] text-slate-300 font-bold border border-[#1e2d54]">
                        {compEmployees.length} colaboradores
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'atas' ? (
        /* TAB ATAS CONFIDENCIAIS */
        <div className="space-y-4">
          {minutes.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <FileLock2 className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm">Nenhuma ata de diretoria cadastrada.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {minutes.map((m) => (
                <div
                  key={m.id}
                  className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-3"
                >
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="px-2.5 py-0.5 rounded-full bg-red-950/80 text-red-300 border border-red-800/50 text-[10px] font-bold uppercase flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          {m.confidentiality_level.replace(/_/g, ' ')}
                        </span>
                        <span className="text-xs text-slate-400 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {new Date(m.meeting_date + 'T00:00:00').toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                      <h3 className="font-bold text-white text-lg">{m.title}</h3>
                    </div>
                  </div>

                  {m.attendees && m.attendees.length > 0 && (
                    <p className="text-xs text-slate-400">
                      <strong>Participantes:</strong> {m.attendees.join(', ')}
                    </p>
                  )}

                  <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {m.content}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* TAB APROVAÇÕES ESTRATÉGICAS */
        <div className="space-y-4">
          {pendingApprovals.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm">Nenhuma aprovação estratégica pendente no momento.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingApprovals.map((p) => (
                <div
                  key={p.id}
                  className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl flex items-center justify-between gap-4 flex-wrap"
                >
                  <div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase">
                      {p.category}
                    </span>
                    <h4 className="font-bold text-white text-base mt-1">{p.title}</h4>
                    <p className="text-xs text-slate-400">
                      Solicitante: <strong className="text-slate-200">{p.creator?.name}</strong> • Vencimento:{' '}
                      <strong className="text-slate-200">
                        {new Date(p.due_date + 'T00:00:00').toLocaleDateString('pt-BR')}
                      </strong>
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-lg font-extrabold text-emerald-400">
                      R$ {p.total_amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                    <span className="text-[10px] font-semibold text-slate-400">
                      {p.payment_method.toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Nova Ata */}
      {showMinuteModal && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowMinuteModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2 text-indigo-400">
                <FileLock2 className="w-5 h-5" />
                Registrar Ata de Diretoria
              </h2>
              <button onClick={() => setShowMinuteModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMinute} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Título da Reunião</label>
                <input
                  type="text"
                  value={minuteTitle}
                  onChange={(e) => setMinuteTitle(e.target.value)}
                  required
                  placeholder="Ex: Reunião Ordinária de Diretoria - Q3"
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Data da Reunião</label>
                  <input
                    type="date"
                    value={minuteDate}
                    onChange={(e) => setMinuteDate(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Nível de Sigilo</label>
                  <select
                    value={minuteConfidentiality}
                    onChange={(e) => setMinuteConfidentiality(e.target.value as any)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="restrito_diretoria">Restrito à Diretoria</option>
                    <option value="altamente_confidencial">Altamente Confidencial</option>
                    <option value="publico_gerencia">Público para Gerência</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Participantes Presentes (separados por vírgula)
                </label>
                <input
                  type="text"
                  value={minuteAttendees}
                  onChange={(e) => setMinuteAttendees(e.target.value)}
                  placeholder="Ex: Diretor Presidente, Diretor Financeiro, Gerente de RH"
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Deliberações & Pautas da Reunião
                </label>
                <textarea
                  value={minuteContent}
                  onChange={(e) => setMinuteContent(e.target.value)}
                  rows={5}
                  required
                  placeholder="Registro das decisões tomadas e planos de ação..."
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMinuteModal(false)}
                  className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingMinute}
                  className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-600/30 transition-all disabled:opacity-50"
                >
                  {savingMinute ? 'Salvando...' : 'Arquivar Ata'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
