import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  Receipt,
  Tag,
  ExternalLink,
  Copy,
  Check,
  Search,
  Fuel,
  Car,
  Coffee,
  Hotel,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type BenefitRequest,
  type EmployeeDependent,
  type BenefitReimbursement,
  type BenefitPartner,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';

interface BenefitsProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

type BenefitTab = 'vr_va' | 'vt' | 'saude' | 'reembolsos' | 'parceiros' | 'convenios';

const reimbursementIcons: Record<BenefitReimbursement['category'], any> = {
  combustivel_km: Fuel,
  alimentacao: Coffee,
  estacionamento_pedagio: Car,
  hospedagem: Hotel,
  cursos: Award,
  outros: Receipt,
};

const reimbursementLabels: Record<BenefitReimbursement['category'], string> = {
  combustivel_km: 'Combustível / Km Rodado',
  alimentacao: 'Alimentação em Viagem',
  estacionamento_pedagio: 'Estacionamento & Pedágio',
  hospedagem: 'Hospedagem & Hotel',
  cursos: 'Cursos & Capacitação',
  outros: 'Outras Despesas',
};

export function Benefits({ currentEmployee, employees }: BenefitsProps) {
  const [activeTab, setActiveTab] = useState<BenefitTab>('vr_va');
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

  // Reembolsos State
  const [reimbursements, setReimbursements] = useState<BenefitReimbursement[]>([]);
  const [showNewReimbModal, setShowNewReimbModal] = useState(false);
  const [reimbTitle, setReimbTitle] = useState('');
  const [reimbCategory, setReimbCategory] = useState<BenefitReimbursement['category']>('combustivel_km');
  const [reimbAmount, setReimbAmount] = useState('');
  const [reimbKm, setReimbKm] = useState('');
  const [reimbOriginDest, setReimbOriginDest] = useState('');
  const [reimbDate, setReimbDate] = useState(new Date().toISOString().split('T')[0]);
  const [reimbFile, setReimbFile] = useState<File | null>(null);
  const [reimbNotes, setReimbNotes] = useState('');
  const [submittingReimb, setSubmittingReimb] = useState(false);

  // Parceiros State
  const [partners, setPartners] = useState<BenefitPartner[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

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

      let reimbQuery = supabase
        .from('benefit_reimbursements')
        .select('*, employee:employees(*), approver:employees!approved_by(*)')
        .order('created_at', { ascending: false });

      if (!canManageBenefits) {
        reqQuery = reqQuery.eq('employee_id', currentEmployee.id);
        reimbQuery = reimbQuery.eq('employee_id', currentEmployee.id);
      }

      const [{ data: reqData }, { data: depData }, { data: remData }, { data: partData }] =
        await Promise.all([
          reqQuery,
          supabase
            .from('employee_dependents')
            .select('*')
            .eq('employee_id', currentEmployee.id)
            .order('created_at', { ascending: false }),
          reimbQuery,
          supabase.from('benefit_partners').select('*').order('name'),
        ]);

      if (reqData) setRequests(reqData as BenefitRequest[]);
      if (depData) setDependents(depData as EmployeeDependent[]);
      if (remData) setReimbursements(remData as BenefitReimbursement[]);

      if (partData && partData.length > 0) {
        setPartners(partData as BenefitPartner[]);
      } else {
        // Fallback default partners
        setPartners([
          {
            id: 'part-1',
            name: 'TotalPass & Gympass',
            category: 'saude',
            discount_description: 'Até 70% de desconto em mensalidades de academias parceiras.',
            coupon_code: 'ORBITAFIT2026',
            website_url: 'https://totalpass.com.br',
            rules: 'Válido para colaboradores e até 3 dependentes diretos.',
            active: true,
            created_at: new Date().toISOString(),
          },
          {
            id: 'part-2',
            name: 'Universidade & Pós Estácio / Descomplica',
            category: 'educacao',
            discount_description: 'Bolsas de até 50% em graduação e pós-graduação EAD e presencial.',
            coupon_code: 'ORBITAEDU50',
            website_url: 'https://estacio.br',
            rules: 'Apresentar declaração de vínculo empregatício emitida pelo RH.',
            active: true,
            created_at: new Date().toISOString(),
          },
          {
            id: 'part-3',
            name: 'Rede de Farmácias Pacheco & Drogasil',
            category: 'saude',
            discount_description: 'Desconto em medicamentos tarjados de até 35% e perfumaria.',
            coupon_code: 'ORBITAFARMA',
            website_url: 'https://drogasil.com.br',
            rules: 'Informar CPF no caixa da farmácia.',
            active: true,
            created_at: new Date().toISOString(),
          },
        ]);
      }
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

  // Submit VT Request
  const handleRequestVt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !vtBusLines.trim()) return;

    setRequestingVt(true);
    try {
      const { error } = await supabase.from('benefit_requests').insert({
        employee_id: currentEmployee.id,
        benefit_type: 'vt',
        request_type: 'alteracao_itinerario',
        details: { bus_lines: vtBusLines },
        notes: vtNotes.trim() || null,
        status: 'pendente',
      });

      if (error) throw error;
      alert('Solicitação de Vale Transporte enviada com sucesso!');
      setVtBusLines('');
      setVtNotes('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao enviar solicitação de VT: ' + err.message);
    } finally {
      setRequestingVt(false);
    }
  };

  // Submit Dependent
  const handleSaveDependent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !depName.trim()) return;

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
      setDepBirthDate('');
      setDepCpf('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao cadastrar dependente: ' + err.message);
    } finally {
      setSavingDep(false);
    }
  };

  // Submit Reimbursement
  const handleSubmitReimbursement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !reimbTitle.trim() || !reimbAmount) return;

    setSubmittingReimb(true);
    try {
      let fileUrl = null;
      if (reimbFile) {
        const fileExt = reimbFile.name.split('.').pop();
        const filePath = `reimbursements/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage.from('forms').upload(filePath, reimbFile);
        if (!uploadErr) {
          const { data: urlData } = supabase.storage.from('forms').getPublicUrl(filePath);
          fileUrl = urlData.publicUrl;
        }
      }

      const { data, error } = await supabase
        .from('benefit_reimbursements')
        .insert({
          employee_id: currentEmployee.id,
          company_id: currentEmployee.company_id || null,
          title: reimbTitle.trim(),
          category: reimbCategory,
          amount: parseFloat(reimbAmount),
          km_distance: reimbKm ? parseFloat(reimbKm) : null,
          origin_dest: reimbOriginDest.trim() || null,
          expense_date: reimbDate,
          receipt_url: fileUrl,
          notes: reimbNotes.trim() || null,
          status: 'pendente',
        })
        .select('*, employee:employees(*)')
        .single();

      if (error) throw error;

      setReimbursements((prev) => [data as BenefitReimbursement, ...prev]);
      setShowNewReimbModal(false);
      setReimbTitle('');
      setReimbAmount('');
      setReimbKm('');
      setReimbOriginDest('');
      setReimbFile(null);
      setReimbNotes('');
      alert('Solicitação de reembolso enviada para aprovação do gestor e financeiro!');
    } catch (err: any) {
      alert('Erro ao enviar reembolso: ' + err.message);
    } finally {
      setSubmittingReimb(false);
    }
  };

  // Copy Coupon Code
  const handleCopyCoupon = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-[#172545] pb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Gift className="w-7 h-7 text-pink-400" />
            Benefícios, Reembolsos & Convênios
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Gestão de VR/VA, vale transporte, planos de saúde, reembolsos de despesas e clube de parceiros.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'saude' && (
            <button
              onClick={() => setShowDependentModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white rounded-xl font-medium shadow-lg shadow-pink-600/30 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              Incluir Dependente
            </button>
          )}

          {activeTab === 'reembolsos' && (
            <button
              onClick={() => setShowNewReimbModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-medium shadow-lg shadow-emerald-600/30 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              Solicitar Reembolso
            </button>
          )}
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
          <span>Vale Refeição / Alimentação</span>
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
              ? 'bg-pink-600/20 text-pink-400 border border-pink-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <HeartPulse className="w-4 h-4" />
          <span>Plano de Saúde & Dependentes</span>
        </button>

        <button
          onClick={() => setActiveTab('reembolsos')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'reembolsos'
              ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Reembolsos de Despesas</span>
          {reimbursements.filter((r) => r.status === 'pendente').length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold">
              {reimbursements.filter((r) => r.status === 'pendente').length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('parceiros')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'parceiros'
              ? 'bg-purple-600/20 text-purple-400 border border-purple-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Tag className="w-4 h-4" />
          <span>Clube de Vantagens & Cupons</span>
        </button>

        <button
          onClick={() => setActiveTab('convenios')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'convenios'
              ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Guia de Convênios Gerais</span>
        </button>
      </div>

      {/* TAB 1: VR / VA */}
      {activeTab === 'vr_va' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 space-y-6 shadow-xl">
            <div>
              <h3 className="font-bold text-white text-lg flex items-center gap-2">
                <Sliders className="w-5 h-5 text-amber-400" />
                Simulador de Divisão Flexível de Saldo (VR x VA)
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Ajuste a porcentagem mensal do seu cartão Caju / Sodexo / Flash
              </p>
            </div>

            <div className="p-6 bg-[#070d1e] rounded-2xl border border-[#1e2d54] space-y-6 text-center">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
                  <span className="text-xs font-semibold text-amber-400 uppercase">Vale Refeição (VR)</span>
                  <p className="text-3xl font-extrabold text-white mt-1">{vrPercent}%</p>
                  <span className="text-[11px] text-slate-400 mt-1 block">Restaurantes e Delivery</span>
                </div>

                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <span className="text-xs font-semibold text-emerald-400 uppercase">Vale Alimentação (VA)</span>
                  <p className="text-3xl font-extrabold text-white mt-1">{vaPercent}%</p>
                  <span className="text-[11px] text-slate-400 mt-1 block">Supermercados e Açougues</span>
                </div>
              </div>

              <div className="space-y-2">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="10"
                  value={vrPercent}
                  onChange={(e) => setVrPercent(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer h-2 bg-[#172545] rounded-lg"
                />
                <div className="flex justify-between text-[11px] text-slate-500 font-mono font-semibold">
                  <span>100% VA</span>
                  <span>50% / 50%</span>
                  <span>100% VR</span>
                </div>
              </div>

              <button
                onClick={handleSaveVrSplit}
                disabled={savingVrSplit}
                className="w-full py-3 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-xl font-semibold text-sm shadow-lg shadow-amber-600/30 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                {savingVrSplit ? 'Enviando Solicitação...' : 'Confirmar Solicitação de Divisão'}
              </button>
            </div>
          </div>

          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 space-y-4 shadow-xl">
            <h3 className="font-bold text-white text-base">Regras & Política de Recarga</h3>
            <ul className="space-y-3 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>As recargas ocorrem sempre no <strong>1º dia útil de cada mês</strong>.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Solicitações de alteração devem ser feitas até o dia 20 para o mês seguinte.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Cartão aceito em estabelecimentos cadastrados na bandeira Mastercard.</span>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* TAB: REEMBOLSOS */}
      {activeTab === 'reembolsos' && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Total Solicitado</span>
              <p className="text-2xl font-bold text-white font-mono mt-1">
                R${' '}
                {reimbursements
                  .reduce((acc, r) => acc + (r.amount || 0), 0)
                  .toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Pendentes de Aprovação</span>
              <p className="text-2xl font-bold text-amber-400 mt-1">
                {reimbursements.filter((r) => r.status === 'pendente').length} solicitações
              </p>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Reembolsos Pagos</span>
              <p className="text-2xl font-bold text-emerald-400 mt-1">
                {reimbursements.filter((r) => r.status === 'pago').length} concluídos
              </p>
            </div>
          </div>

          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Receipt className="w-5 h-5 text-emerald-400" />
              Histórico de Reembolsos de Despesas
            </h3>

            {reimbursements.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">
                Nenhum reembolso solicitado até o momento.
              </div>
            ) : (
              <div className="grid gap-3">
                {reimbursements.map((r) => {
                  const Icon = reimbursementIcons[r.category] || Receipt;
                  return (
                    <div
                      key={r.id}
                      className="p-4 bg-[#070d1e] border border-[#1e2d54] rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-emerald-500/30 transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-400 border border-emerald-500/20">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-white text-sm">{r.title}</h4>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                r.status === 'pago'
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                  : r.status === 'rejeitado'
                                  ? 'bg-red-500/10 text-red-400 border border-red-500/30'
                                  : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                              }`}
                            >
                              {r.status === 'pago' ? 'Pago' : r.status === 'rejeitado' ? 'Rejeitado' : 'Pendente'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {reimbursementLabels[r.category]} • Despesa em:{' '}
                            {new Date(r.expense_date).toLocaleDateString('pt-BR')}
                            {r.km_distance && ` • ${r.km_distance} km (${r.origin_dest || ''})`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <span className="text-base font-mono font-extrabold text-emerald-400">
                          R$ {r.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                        {r.receipt_url && (
                          <a
                            href={r.receipt_url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-2 bg-[#0b1428] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 hover:text-emerald-400 rounded-xl text-xs font-semibold transition-all"
                            title="Ver Comprovante"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: CLUBE DE PARCEIROS & CUPONS */}
      {activeTab === 'parceiros' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-purple-950/40 via-[#0b1428] to-indigo-950/30 border border-purple-500/30 rounded-2xl p-6 shadow-xl flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400 shrink-0">
                <Tag className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Clube de Vantagens Corporativo</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Descontos exclusivos em saúde, farmácias, faculdades e academias parceiras.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {partners.map((p) => (
              <div
                key={p.id}
                className="bg-[#0b1428] border border-[#172545] rounded-2xl p-5 shadow-xl flex flex-col justify-between space-y-4 hover:border-purple-500/40 transition-all group"
              >
                <div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-purple-500/10 text-purple-400 border border-purple-500/20">
                    {p.category}
                  </span>
                  <h4 className="text-base font-bold text-white group-hover:text-purple-300 transition-colors mt-2">
                    {p.name}
                  </h4>
                  <p className="text-xs text-slate-300 font-medium mt-1">{p.discount_description}</p>
                  {p.rules && <p className="text-[11px] text-slate-500 mt-2 italic">{p.rules}</p>}
                </div>

                <div className="pt-3 border-t border-[#172545] space-y-3">
                  {p.coupon_code && (
                    <div className="flex items-center justify-between bg-[#070d1e] p-2.5 rounded-xl border border-[#1e2d54]">
                      <span className="font-mono text-xs font-bold text-purple-300">{p.coupon_code}</span>
                      <button
                        onClick={() => handleCopyCoupon(p.coupon_code!)}
                        className="px-2.5 py-1 bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 rounded-lg text-[10px] font-bold text-purple-300 flex items-center gap-1 transition-all"
                      >
                        {copiedCode === p.coupon_code ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedCode === p.coupon_code ? 'Copiado!' : 'Copiar Cupom'}
                      </button>
                    </div>
                  )}

                  {p.website_url && (
                    <a
                      href={p.website_url}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-2 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Acessar Site do Parceiro
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: VT */}
      {activeTab === 'vt' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 space-y-5 shadow-xl">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Bus className="w-5 h-5 text-blue-400" />
              Solicitação / Alteração de Itinerário de VT
            </h3>

            <form onSubmit={handleRequestVt} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Linhas de Ônibus / Metrô Utilizadas *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Linha 485 (Terminal -> Shopping) + Metrô Linha 1"
                  value={vtBusLines}
                  onChange={(e) => setVtBusLines(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Justificativa / Endereço Residencial (Opcional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Mudança de residência ou alteração de linhas..."
                  value={vtNotes}
                  onChange={(e) => setVtNotes(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={requestingVt}
                className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-semibold text-sm shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50"
              >
                {requestingVt ? 'Enviando...' : 'Enviar Solicitação de VT'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB: SAÚDE & DEPENDENTES */}
      {activeTab === 'saude' && (
        <div className="space-y-6">
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Users className="w-5 h-5 text-pink-400" />
              Dependentes Cadastrados no Plano
            </h3>

            {dependents.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">
                Nenhum dependente vinculado ao seu plano de saúde/odonto.
              </div>
            ) : (
              <div className="grid gap-3">
                {dependents.map((dep) => (
                  <div
                    key={dep.id}
                    className="p-4 bg-[#070d1e] border border-[#1e2d54] rounded-2xl flex items-center justify-between"
                  >
                    <div>
                      <h4 className="font-bold text-white text-sm">{dep.name}</h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Parentesco: {dep.kinship} • Nasc: {new Date(dep.birth_date).toLocaleDateString('pt-BR')}
                        {dep.cpf && ` • CPF: ${dep.cpf}`}
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      Ativo no Plano
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: NOVO REEMBOLSO */}
      {showNewReimbModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <h3 className="text-lg font-bold text-white">Solicitar Reembolso de Despesas</h3>
              <button onClick={() => setShowNewReimbModal(false)} className="p-2 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReimbursement} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Título / Descrição Curta *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Combustível visita Loja Centro"
                  value={reimbTitle}
                  onChange={(e) => setReimbTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Categoria *</label>
                  <select
                    value={reimbCategory}
                    onChange={(e) => setReimbCategory(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="combustivel_km">Combustível / Km</option>
                    <option value="alimentacao">Alimentação</option>
                    <option value="estacionamento_pedagio">Pedágio / Estacionamento</option>
                    <option value="hospedagem">Hospedagem</option>
                    <option value="cursos">Cursos</option>
                    <option value="outros">Outros</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Valor (R$) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0,00"
                    value={reimbAmount}
                    onChange={(e) => setReimbAmount(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              {reimbCategory === 'combustivel_km' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Km Rodado</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="Ex: 45.5"
                      value={reimbKm}
                      onChange={(e) => setReimbKm(e.target.value)}
                      className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Origem / Destino</label>
                    <input
                      type="text"
                      placeholder="Matriz -> Loja 03"
                      value={reimbOriginDest}
                      onChange={(e) => setReimbOriginDest(e.target.value)}
                      className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Comprovante / Cupom Fiscal</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setReimbFile(e.target.files?.[0] || null)}
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-300"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowNewReimbModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingReimb}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-semibold rounded-xl shadow-lg shadow-emerald-600/30"
                >
                  {submittingReimb ? 'Enviando...' : 'Enviar Reembolso'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVO DEPENDENTE */}
      {showDependentModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <h3 className="text-lg font-bold text-white">Incluir Novo Dependente</h3>
              <button onClick={() => setShowDependentModal(false)} className="p-2 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDependent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nome Completo *</label>
                <input
                  type="text"
                  required
                  value={depName}
                  onChange={(e) => setDepName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Parentesco *</label>
                  <select
                    value={depKinship}
                    onChange={(e) => setDepKinship(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500"
                  >
                    <option value="filho(a)">Filho(a)</option>
                    <option value="conjuge">Cônjuge / Companheiro(a)</option>
                    <option value="enteado(a)">Enteado(a)</option>
                    <option value="outro">Outro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Data de Nascimento *</label>
                  <input
                    type="date"
                    required
                    value={depBirthDate}
                    onChange={(e) => setDepBirthDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">CPF do Dependente</label>
                <input
                  type="text"
                  placeholder="000.000.000-00"
                  value={depCpf}
                  onChange={(e) => setDepCpf(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowDependentModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingDep}
                  className="px-5 py-2 bg-gradient-to-r from-pink-600 to-rose-600 text-white text-xs font-semibold rounded-xl shadow-lg shadow-pink-600/30"
                >
                  {savingDep ? 'Salvando...' : 'Salvar Dependente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
