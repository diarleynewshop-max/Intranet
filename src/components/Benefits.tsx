import React, { useState, useEffect, useCallback } from 'react';
import {
  Gift,
  Utensils,
  Bus,
  HeartPulse,
  Award,
  Users,
  Plus,
  FileText,
  CheckCircle2,
  AlertCircle,
  Download,
  Percent,
  Sliders,
  Send,
  X,
  CreditCard,
  Building,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type BenefitRequest,
  type EmployeeDependent,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';

interface BenefitsProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

export function Benefits({ currentEmployee, employees }: BenefitsProps) {
  const [activeTab, setActiveTab] = useState<'vr_va' | 'vt' | 'saude' | 'convenios'>('vr_va');
  const [loading, setLoading] = useState(true);

  // Requests & Dependents
  const [requests, setRequests] = useState<BenefitRequest[]>([]);
  const [dependents, setDependents] = useState<EmployeeDependent[]>([]);

  // VR/VA Split Slider State
  const [vrPercent, setVrPercent] = useState<number>(50);
  const vaPercent = 100 - vrPercent;
  const [savingVrSplit, setSavingVrSplit] = useState(false);

  // VT State
  const [vtBusLines, setVtBusLines] = useState('');
  const [vtNotes, setVtNotes] = useState('');
  const [requestingVt, setRequestingVt] = useState(false);

  // Dependent Modal State
  const [showDependentModal, setShowDependentModal] = useState(false);
  const [depName, setDepName] = useState('');
  const [depKinship, setDepKinship] = useState('filho(a)');
  const [depBirthDate, setDepBirthDate] = useState('');
  const [depCpf, setDepCpf] = useState('');
  const [depHealthPlan, setDepHealthPlan] = useState(true);
  const [depDentalPlan, setDepDentalPlan] = useState(true);
  const [savingDep, setSavingDep] = useState(false);

  const canManageBenefits = hasPermission(currentEmployee?.role, 'manage_benefits');

  // Load Data
  const loadData = useCallback(async () => {
    if (!currentEmployee) return;
    setLoading(true);
    try {
      let reqQuery = supabase
        .from('benefit_requests')
        .select('*, employee:employees(*)')
        .order('created_at', { ascending: false });

      if (!canManageBenefits) {
        reqQuery = reqQuery.eq('employee_id', currentEmployee.id);
      }

      const [{ data: reqData }, { data: depData }] = await Promise.all([
        reqQuery,
        supabase
          .from('employee_dependents')
          .select('*')
          .eq('employee_id', currentEmployee.id)
          .order('created_at', { ascending: false }),
      ]);

      if (reqData) setRequests(reqData as BenefitRequest[]);
      if (depData) setDependents(depData as EmployeeDependent[]);
    } catch (err) {
      console.error('Erro ao carregar benefícios:', err);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee, canManageBenefits]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Submit VR/VA Division
  const handleSaveVrSplit = async () => {
    if (!currentEmployee) return;
    setSavingVrSplit(true);
    try {
      const { error } = await supabase.from('benefit_requests').insert({
        employee_id: currentEmployee.id,
        benefit_type: 'vr_va',
        request_type: 'alteracao_divisao',
        details: { vr_percentage: vrPercent, va_percentage: vaPercent },
        notes: `Solicitação de divisão: ${vrPercent}% VR e ${vaPercent}% VA`,
        status: 'pendente',
      });

      if (error) throw error;
      alert('Solicitação de divisão do VR/VA enviada ao RH/Benefícios!');
      await loadData();
    } catch (err: any) {
      alert('Erro ao enviar solicitação: ' + err.message);
    } finally {
      setSavingVrSplit(false);
    }
  };

  // Submit VT update / 2nd copy
  const handleRequestVt = async (type: 'alteracao_itinerario' | '2a_via_cartao' | 'renuncia_vt') => {
    if (!currentEmployee) return;
    setRequestingVt(true);
    try {
      const { error } = await supabase.from('benefit_requests').insert({
        employee_id: currentEmployee.id,
        benefit_type: 'vt',
        request_type: type,
        details: { bus_lines: vtBusLines },
        notes: vtNotes || `Solicitação de ${type.replace(/_/g, ' ')}`,
        status: 'pendente',
      });

      if (error) throw error;
      alert('Solicitação de Vale Transporte enviada com sucesso!');
      setVtBusLines('');
      setVtNotes('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao solicitar VT: ' + err.message);
    } finally {
      setRequestingVt(false);
    }
  };

  // Add Dependent
  const handleAddDependent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    setSavingDep(true);

    try {
      const { error } = await supabase.from('employee_dependents').insert({
        employee_id: currentEmployee.id,
        name: depName.trim(),
        kinship: depKinship,
        birth_date: depBirthDate,
        cpf: depCpf.trim() || null,
        health_plan_enrolled: depHealthPlan,
        dental_plan_enrolled: depDentalPlan,
      });

      if (error) throw error;

      alert('Dependente cadastrado com sucesso!');
      setShowDependentModal(false);
      setDepName('');
      setDepKinship('filho(a)');
      setDepBirthDate('');
      setDepCpf('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao cadastrar dependente: ' + err.message);
    } finally {
      setSavingDep(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Gift className="w-7 h-7 text-pink-400" />
            Benefícios Corporativos
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Gestão integrada de Vale Refeição, Vale Transporte, Planos de Saúde e Convênios.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#172545] pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('vr_va')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'vr_va'
              ? 'bg-amber-600/20 text-amber-400 border border-amber-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Utensils className="w-4 h-4" />
          <span>Vale Refeição & Alimentação (VR / VA)</span>
        </button>

        <button
          onClick={() => setActiveTab('vt')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'vt'
              ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Bus className="w-4 h-4" />
          <span>Vale Transporte (VT)</span>
        </button>

        <button
          onClick={() => setActiveTab('saude')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'saude'
              ? 'bg-rose-600/20 text-rose-400 border border-rose-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <HeartPulse className="w-4 h-4" />
          <span>Plano de Saúde & Dependentes</span>
        </button>

        <button
          onClick={() => setActiveTab('convenios')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'convenios'
              ? 'bg-purple-600/20 text-purple-400 border border-purple-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Convênios & Parcerias</span>
        </button>
      </div>

      {/* Tab 1: VR / VA */}
      {activeTab === 'vr_va' && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Divisão de Saldo */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl space-y-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-base">Divisão de Saldo Mensal</h3>
                <p className="text-xs text-slate-400">
                  Defina a proporção de recarga entre Vale Refeição e Vale Alimentação.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] space-y-4">
              <div className="flex items-center justify-between text-sm font-bold">
                <span className="text-amber-400">Vale Refeição (VR): {vrPercent}%</span>
                <span className="text-emerald-400">Vale Alimentação (VA): {vaPercent}%</span>
              </div>

              <input
                type="range"
                min="0"
                max="100"
                step="10"
                value={vrPercent}
                onChange={(e) => setVrPercent(parseInt(e.target.value, 10))}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
              />

              <div className="grid grid-cols-2 gap-3 pt-2 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/30 text-amber-300">
                  <p className="text-[10px] text-slate-400 uppercase">Restaurantes & Cafés</p>
                  <p className="font-bold text-sm mt-0.5">{vrPercent}%</p>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-emerald-300">
                  <p className="text-[10px] text-slate-400 uppercase">Supermercados & Feiras</p>
                  <p className="font-bold text-sm mt-0.5">{vaPercent}%</p>
                </div>
              </div>
            </div>

            <button
              onClick={handleSaveVrSplit}
              disabled={savingVrSplit}
              className="w-full py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-amber-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {savingVrSplit ? 'Salvando...' : 'Solicitar Nova Divisão de Saldo'}
            </button>
          </div>

          {/* Regras e Informações */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Utensils className="w-4 h-4 text-amber-400" />
              Regras e Ciclo de Recarga
            </h3>

            <div className="space-y-3 text-xs text-slate-300">
              <div className="p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54]">
                <p className="font-semibold text-white">🗓️ Data de Crédito:</p>
                <p className="text-slate-400 mt-0.5">
                  Os créditos de VR e VA são disponibilizados todo dia 1º de cada mês útil.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54]">
                <p className="font-semibold text-white">💳 Operadora Homologada:</p>
                <p className="text-slate-400 mt-0.5">
                  Cartão multibenefícios com bandeira Elo/Mastercard aceito em ampla rede credenciada nacional.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54]">
                <p className="font-semibold text-white">📲 Aplicativo da Operadora:</p>
                <p className="text-slate-400 mt-0.5">
                  Consulte extrato diário, saldo em tempo real e bloqueio de cartão direto pelo app da operadora.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: VALE TRANSPORTE */}
      {activeTab === 'vt' && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Alteração de Itinerário / Linhas */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-400">
                <Bus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-base">Cadastro de Itinerário</h3>
                <p className="text-xs text-slate-400">
                  Atualize suas linhas de ônibus/metrô utilizadas no deslocamento.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Linhas de Ônibus / Metrô / Trem
                </label>
                <textarea
                  value={vtBusLines}
                  onChange={(e) => setVtBusLines(e.target.value)}
                  rows={3}
                  placeholder="Ex: Linha 501 (Ida/Volta) + Metrô Linha Azul..."
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Observações / Mudança de Endereço
                </label>
                <input
                  type="text"
                  value={vtNotes}
                  onChange={(e) => setVtNotes(e.target.value)}
                  placeholder="Novo endereço residencial..."
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => handleRequestVt('alteracao_itinerario')}
                  disabled={requestingVt || !vtBusLines.trim()}
                  className="flex-1 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/30 transition-all disabled:opacity-50"
                >
                  Salvar Itinerário
                </button>
                <button
                  onClick={() => handleRequestVt('2a_via_cartao')}
                  disabled={requestingVt}
                  className="px-3.5 py-2 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 rounded-xl text-xs font-semibold"
                >
                  Pedir 2ª Via
                </button>
              </div>
            </div>
          </div>

          {/* Termo de Renúncia */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-400" />
              Opção de Renúncia de Vale Transporte
            </h3>

            <p className="text-xs text-slate-300 leading-relaxed">
              Caso utilize transporte próprio (carro/moto) ou não necessite de transporte coletivo, você pode optar pela renúncia formal do benefício, evitando o desconto legal de até 6% em folha de pagamento.
            </p>

            <div className="p-3.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs text-slate-400">
              <p className="font-semibold text-slate-200 mb-1">Declaração de Opção:</p>
              <p className="italic">
                "Declaro para os devidos fins que utilizo meios próprios de locomoção e renuncio expressamente ao benefício do Vale Transporte."
              </p>
            </div>

            <button
              onClick={() => handleRequestVt('renuncia_vt')}
              disabled={requestingVt}
              className="px-4 py-2 bg-red-950/60 hover:bg-red-900/80 border border-red-800/50 text-red-300 rounded-xl text-xs font-semibold transition-all"
            >
              Assinar Termo de Renúncia de VT
            </button>
          </div>
        </div>
      )}

      {/* Tab 3: PLANO DE SAÚDE & DEPENDENTES */}
      {activeTab === 'saude' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h3 className="font-bold text-white text-base">Dependentes Cadastrados</h3>
              <p className="text-xs text-slate-400">
                Inclusão de cônjuge e filhos no Plano de Saúde e Odontológico Corporativo.
              </p>
            </div>

            <button
              onClick={() => setShowDependentModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-rose-600/30 transition-all"
            >
              <Plus className="w-4 h-4" />
              Incluir Dependente
            </button>
          </div>

          {dependents.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-10 text-center shadow-xl">
              <Users className="w-10 h-10 text-slate-600 mx-auto mb-2 opacity-50" />
              <p className="text-xs text-slate-400">Nenhum dependente cadastrado no plano de saúde.</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
              {dependents.map((dep) => (
                <div
                  key={dep.id}
                  className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 shadow-xl space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-white text-sm">{dep.name}</h4>
                      <p className="text-xs text-rose-400 capitalize">{dep.kinship}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
                      Ativo
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-400 space-y-1">
                    <p>
                      Nascimento:{' '}
                      <strong className="text-slate-300">
                        {new Date(dep.birth_date + 'T00:00:00').toLocaleDateString('pt-BR')}
                      </strong>
                    </p>
                    {dep.cpf && (
                      <p>
                        CPF: <strong className="text-slate-300">{dep.cpf}</strong>
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#172545] flex items-center gap-2 text-[10px]">
                    {dep.health_plan_enrolled && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-950/80 text-emerald-300 border border-emerald-800/50">
                        🩺 Saúde
                      </span>
                    )}
                    {dep.dental_plan_enrolled && (
                      <span className="px-2 py-0.5 rounded-md bg-teal-950/80 text-teal-300 border border-teal-800/50">
                        🦷 Odonto
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: CONVÊNIOS & PARCERIAS */}
      {activeTab === 'convenios' && (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/30 text-purple-400 flex items-center justify-center font-bold">
              🏋️
            </div>
            <div>
              <h4 className="font-bold text-white text-base">Gympass / TotalPass</h4>
              <p className="text-xs text-slate-400 mt-1">
                Acesso a milhares de academias e estúdios em todo o Brasil com desconto corporativo de até 70%.
              </p>
            </div>
            <span className="inline-block text-[10px] font-bold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/40">
              Disponível para adesão imediata
            </span>
          </div>

          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/30 text-blue-400 flex items-center justify-center font-bold">
              🛡️
            </div>
            <div>
              <h4 className="font-bold text-white text-base">Seguro de Vida em Grupo</h4>
              <p className="text-xs text-slate-400 mt-1">
                Cobertura completa 24h sem custo adicional para o colaborador e auxílio funeral estendido.
              </p>
            </div>
            <span className="inline-block text-[10px] font-bold text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded border border-blue-800/40">
              100% Subsidiado pela Empresa
            </span>
          </div>

          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center font-bold">
              🎓
            </div>
            <div>
              <h4 className="font-bold text-white text-base">Parcerias Educacionais</h4>
              <p className="text-xs text-slate-400 mt-1">
                Descontos de até 50% em graduação, pós-graduação e cursos de idiomas em faculdades parceiras.
              </p>
            </div>
            <span className="inline-block text-[10px] font-bold text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800/40">
              Descontos para Colaborador e Família
            </span>
          </div>
        </div>
      )}

      {/* Modal: Incluir Dependente */}
      {showDependentModal && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowDependentModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2 text-rose-400">
                <HeartPulse className="w-5 h-5" />
                Incluir Dependente no Plano
              </h2>
              <button onClick={() => setShowDependentModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddDependent} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Nome Completo</label>
                <input
                  type="text"
                  value={depName}
                  onChange={(e) => setDepName(e.target.value)}
                  required
                  placeholder="Nome do dependente"
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Parentesco</label>
                  <select
                    value={depKinship}
                    onChange={(e) => setDepKinship(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                  >
                    <option value="filho(a)">Filho(a)</option>
                    <option value="conjuge">Cônjuge / Companheiro(a)</option>
                    <option value="pai/mae">Pai / Mãe</option>
                    <option value="outro">Outro</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Data de Nascimento</label>
                  <input
                    type="date"
                    value={depBirthDate}
                    onChange={(e) => setDepBirthDate(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">CPF</label>
                <input
                  type="text"
                  value={depCpf}
                  onChange={(e) => setDepCpf(e.target.value)}
                  placeholder="000.000.000-00"
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex gap-4 pt-2">
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={depHealthPlan}
                    onChange={(e) => setDepHealthPlan(e.target.checked)}
                    className="rounded bg-[#070d1e] border-[#1e2d54] text-rose-500"
                  />
                  <span>Plano de Saúde Médico</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={depDentalPlan}
                    onChange={(e) => setDepDentalPlan(e.target.checked)}
                    className="rounded bg-[#070d1e] border-[#1e2d54] text-rose-500"
                  />
                  <span>Plano Odontológico</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowDependentModal(false)}
                  className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingDep}
                  className="px-5 py-2 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-rose-600/30 transition-all disabled:opacity-50"
                >
                  {savingDep ? 'Salvando...' : 'Cadastrar Dependente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
