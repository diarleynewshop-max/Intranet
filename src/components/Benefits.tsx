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
  ShieldCheck,
  Info,
  Layers,
  Lock,
  Sparkles,
  HelpCircle,
  FileCheck2,
  Calendar,
  AlertTriangle,
  UserCheck,
  Trash2,
  Edit3,
  ToggleLeft,
  ToggleRight,
  Filter,
  CheckSquare,
  XCircle,
  Clock,
  Briefcase,
  Smile,
  Zap,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type BenefitRequest,
  type EmployeeDependent,
  type BenefitReimbursement,
  type CompanyBenefit,
  type EmployeeBenefit,
  type BenefitCategory,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';

interface BenefitsProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

type TabType = 'meus_beneficios' | 'catalogo' | 'reembolsos' | 'solicitacoes' | 'gestao_rh';
type RhSubTab = 'pedidos' | 'catalogo_rh' | 'atribuicoes';

const categoryIcons: Record<BenefitCategory, any> = {
  alimentacao: Utensils,
  transporte: Bus,
  saude: HeartPulse,
  odonto: Smile,
  bem_estar: Zap,
  educacao: Award,
  seguro: ShieldCheck,
  outro: Gift,
};

const categoryLabels: Record<BenefitCategory, string> = {
  alimentacao: 'Alimentação & Refeição',
  transporte: 'Transporte & Mobilidade',
  saude: 'Saúde & Medicina',
  odonto: 'Odontologia',
  bem_estar: 'Bem-Estar & Fitness',
  educacao: 'Educação & Treinamento',
  seguro: 'Seguro & Proteção',
  outro: 'Outros Benefícios',
};

const categoryColors: Record<BenefitCategory, { bg: string; text: string; border: string }> = {
  alimentacao: { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/20' },
  transporte: { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/20' },
  saude: { bg: 'bg-pink-500/10', text: 'text-pink-400', border: 'border-pink-500/20' },
  odonto: { bg: 'bg-cyan-500/10', text: 'text-cyan-400', border: 'border-cyan-500/20' },
  bem_estar: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/20' },
  educacao: { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/20' },
  seguro: { bg: 'bg-indigo-500/10', text: 'text-indigo-400', border: 'border-indigo-500/20' },
  outro: { bg: 'bg-slate-500/10', text: 'text-slate-400', border: 'border-slate-500/20' },
};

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

// Fallback Padrão inicial
const DEFAULT_COMPANY_BENEFITS: CompanyBenefit[] = [
  {
    id: 'b0000000-0000-0000-0000-000000000001',
    title: 'Vale Refeição / Alimentação (VR)',
    category: 'alimentacao',
    provider: 'Libercard',
    description:
      'Nosso vale refeição é oferecido pela empresa Libercard. Pode ser utilizado em supermercados credenciados, restaurantes, padarias e lanchonetes. ATENÇÃO: NÃO É PERMITIDA A COMPRA DE BEBIDAS ALCOÓLICAS, CIGARROS OU QUALQUER OUTRO PRODUTO QUE NÃO SEJA GÊNERO ALIMENTÍCIO!',
    company_value: 'R$ 14,10 por dia útil trabalhado',
    legal_basis: 'Valor estabelecido pela Convenção Coletiva de Trabalho (CCT) do Comércio Varejista.',
    convention_link: 'https://www.sindcomerciarios.org.br/convencoes-coletivas',
    payroll_deduction_rule: 'Desconto em folha de 6% sobre o valor total do benefício fornecido no mês.',
    deduction_calculation_example:
      'Exemplo: Escala 6x1 = R$ 14,10 x 6 dias x 4 semanas = R$ 338,40 total de crédito. Desconto em folha de 6%: R$ 338,40 x 0,06 = R$ 20,30 descontados na carteira de trabalho (CTPS).',
    allows_employee_request: true,
    active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 'b0000000-0000-0000-0000-000000000002',
    title: 'Plano de Saúde Coparticipativo',
    category: 'saude',
    provider: 'Hapvida / NotreDame Intermédica',
    description:
      'Cobertura médica ambulatorial, hospitalar e obstetrícia em rede própria e credenciada. Acomodação em enfermaria com ampla cobertura de consultas e exames especializados.',
    company_value: 'Empresa subsidia 70% da mensalidade base do titular.',
    legal_basis: 'Benefício corporativo sob política interna de retenção e saúde ocupacional.',
    convention_link: 'https://www.hapvida.com.br/guia-medico',
    payroll_deduction_rule:
      'Desconto em folha de 30% da mensalidade do titular + coparticipação em consultas e exames simples (R$ 18,00 por consulta eletiva).',
    deduction_calculation_example:
      'Exemplo: Mensalidade base R$ 180,00 -> Desconto do titular em folha: R$ 54,00/mês + coparticipações de atendimentos realizados.',
    allows_employee_request: true,
    active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 'b0000000-0000-0000-0000-000000000003',
    title: 'TotalPass - Academias & Bem-Estar',
    category: 'bem_estar',
    provider: 'TotalPass (Rede Smart Fit e Bio Ritmo)',
    description:
      'Acesso a mais de 10.000 academias e estúdios de musculação, natação, crossfit e yoga em todo o Brasil, além de treinos online no aplicativo.',
    company_value: 'Acesso liberado com planos a partir de R$ 69,90/mês (desconto corporativo de até 70%).',
    legal_basis: 'Convênio corporativo de qualidade de vida e bem-estar físico.',
    convention_link: 'https://totalpass.com.br/planos',
    payroll_deduction_rule:
      'Desconto integral da modalidade escolhida diretamente no contracheque (mensalidade TP1 de R$ 69,90).',
    deduction_calculation_example:
      'Exemplo: Ao aderir ao plano TP1 (R$ 69,90/mês), o valor fixo de R$ 69,90 é descontado no fechamento da folha.',
    prerequisite_benefit_id: 'b0000000-0000-0000-0000-000000000002',
    prerequisite_name: 'Plano de Saúde Coparticipativo (Hapvida)',
    allows_employee_request: true,
    active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 'b0000000-0000-0000-0000-000000000004',
    title: 'Vale Transporte (VT)',
    category: 'transporte',
    provider: 'Sindiônibus / Metrô / Cartão Transporte',
    description:
      'Fornecimento de passagens para o deslocamento residência-trabalho e vice-versa, conforme a legislação vigente (Lei 7.418/85).',
    company_value: 'Crédito integral das passagens necessárias para os dias úteis da escala.',
    legal_basis: 'Lei Federal nº 7.418/1985 e Decreto nº 95.247/1987.',
    convention_link: 'http://www.planalto.gov.br/ccivil_03/leis/l7418.htm',
    payroll_deduction_rule:
      'Desconto legal de 6% sobre o salário-base do colaborador, limitado ao valor total das passagens fornecidas.',
    deduction_calculation_example:
      'Exemplo: Salário R$ 1.600,00 -> 6% = R$ 96,00. Se o gasto de VT for R$ 220,00, desconta R$ 96,00. Se o gasto for R$ 80,00, desconta apenas R$ 80,00.',
    allows_employee_request: true,
    active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 'b0000000-0000-0000-0000-000000000005',
    title: 'Plano Odontológico Integral',
    category: 'odonto',
    provider: 'Unimed Odonto',
    description:
      'Cobertura odontológica completa com mais de 200 procedimentos cobertos pelo Rol ANS: restaurações, canal, extrações, profilaxia, raio-x e emergência 24h.',
    company_value: '100% subsidiado pela empresa para o colaborador titular.',
    legal_basis: 'Acordo Coletivo de Trabalho.',
    convention_link: 'https://www.unimedodonto.com.br',
    payroll_deduction_rule:
      'Isento de desconto para o titular. Inclusão de dependentes com desconto de R$ 24,90 por dependente/mês.',
    deduction_calculation_example:
      'Exemplo: Titular = R$ 0,00. Com 1 dependente (filho) = Desconto de R$ 24,90/mês na folha.',
    allows_employee_request: true,
    active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 'b0000000-0000-0000-0000-000000000006',
    title: 'Seguro de Vida em Grupo',
    category: 'seguro',
    provider: 'MetLife Seguros',
    description:
      'Cobertura para morte natural/acidental, invalidez permanente total ou parcial por acidente e assistência funeral estendida à família.',
    company_value: '100% pago pela empresa para todos os colaboradores CLT.',
    legal_basis: 'Apólice corporativa e CCT.',
    payroll_deduction_rule: 'Totalmente gratuito para o funcionário (Custeio integral da empresa).',
    deduction_calculation_example: 'Exemplo: Desconto R$ 0,00 no contracheque.',
    allows_employee_request: false,
    active: true,
    created_at: new Date().toISOString(),
  },
];

export function Benefits({ currentEmployee, employees }: BenefitsProps) {
  const [activeTab, setActiveTab] = useState<TabType>('meus_beneficios');
  const [rhSubTab, setRhSubTab] = useState<RhSubTab>('pedidos');
  const [loading, setLoading] = useState(true);

  // Benefícios
  const [companyBenefits, setCompanyBenefits] = useState<CompanyBenefit[]>(DEFAULT_COMPANY_BENEFITS);
  const [myBenefits, setMyBenefits] = useState<EmployeeBenefit[]>([]);
  const [allEmployeeBenefits, setAllEmployeeBenefits] = useState<EmployeeBenefit[]>([]);
  const [requests, setRequests] = useState<BenefitRequest[]>([]);
  const [dependents, setDependents] = useState<EmployeeDependent[]>([]);
  const [reimbursements, setReimbursements] = useState<BenefitReimbursement[]>([]);

  // Filtros
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('todas');
  const [searchFilter, setSearchFilter] = useState<string>('');

  // Modais de Solicitação / Visualização
  const [selectedBenefitForModal, setSelectedBenefitForModal] = useState<CompanyBenefit | null>(null);
  const [requestNotes, setRequestNotes] = useState('');
  const [requestDetails, setRequestDetails] = useState<Record<string, any>>({});
  const [submittingRequest, setSubmittingRequest] = useState(false);

  // Modal de Detalhes do Benefício
  const [viewingBenefit, setViewingBenefit] = useState<CompanyBenefit | null>(null);

  // Modal de Reembolso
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

  // Modal RH: Criar / Editar Benefício
  const [showBenefitFormModal, setShowBenefitFormModal] = useState(false);
  const [editingBenefit, setEditingBenefit] = useState<CompanyBenefit | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<BenefitCategory>('alimentacao');
  const [formProvider, setFormProvider] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCompanyValue, setFormCompanyValue] = useState('');
  const [formLegalBasis, setFormLegalBasis] = useState('');
  const [formConventionLink, setFormConventionLink] = useState('');
  const [formDeductionRule, setFormDeductionRule] = useState('');
  const [formDeductionExample, setFormDeductionExample] = useState('');
  const [formPrereqId, setFormPrereqId] = useState<string>('');
  const [formAllowsRequest, setFormAllowsRequest] = useState(true);
  const [formActive, setFormActive] = useState(true);
  const [savingBenefit, setSavingBenefit] = useState(false);

  // Modal RH: Aprovação / Recusa de Pedido
  const [reviewingRequest, setReviewingRequest] = useState<BenefitRequest | null>(null);
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  // Modal RH: Atribuição Direta para Colaborador
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignEmpId, setAssignEmpId] = useState('');
  const [assignBenefitId, setAssignBenefitId] = useState('');
  const [savingAssign, setSavingAssign] = useState(false);

  // Divisão VR / VA Slider para quem tem VR ativo
  const [vrPercent, setVrPercent] = useState<number>(50);
  const vaPercent = 100 - vrPercent;
  const [savingVrSplit, setSavingVrSplit] = useState(false);

  const canManageBenefits = hasPermission(currentEmployee?.role, 'manage_benefits');
  const isManagerOrAdmin =
    currentEmployee?.role === 'admin' ||
    currentEmployee?.role === 'gerente' ||
    currentEmployee?.role === 'supervisor';

  // Load Data
  const loadData = useCallback(async () => {
    if (!currentEmployee) return;
    setLoading(true);
    try {
      // 1. Carregar Catálogo de Benefícios da Empresa
      const { data: compBenData, error: compBenErr } = await supabase
        .from('company_benefits')
        .select('*')
        .order('created_at', { ascending: true });

      if (!compBenErr && compBenData && compBenData.length > 0) {
        setCompanyBenefits(compBenData as CompanyBenefit[]);
      } else {
        setCompanyBenefits(DEFAULT_COMPANY_BENEFITS);
      }

      // 2. Carregar Benefícios do Colaborador Logado
      const { data: myBenData } = await supabase
        .from('employee_benefits')
        .select('*, benefit:company_benefits(*)')
        .eq('employee_id', currentEmployee.id)
        .eq('status', 'ativo');

      if (myBenData && myBenData.length > 0) {
        setMyBenefits(myBenData as EmployeeBenefit[]);
      } else {
        // Mock inicial: Colaborador possui VR Libercard ativo por padrão
        const vrBenefit =
          compBenData?.find((b) => b.category === 'alimentacao') || DEFAULT_COMPANY_BENEFITS[0];
        setMyBenefits([
          {
            id: 'mock-my-vr',
            employee_id: currentEmployee.id,
            benefit_id: vrBenefit.id,
            status: 'ativo',
            opt_in_date: currentEmployee.admission_date || new Date().toISOString().split('T')[0],
            custom_details: { vr_percentage: 50, va_percentage: 50 },
            created_at: new Date().toISOString(),
            benefit: vrBenefit,
          },
        ]);
      }

      // 3. Se for RH/Gestor, carregar todos os benefícios de todos os colaboradores
      if (canManageBenefits || isManagerOrAdmin) {
        const { data: allBenData } = await supabase
          .from('employee_benefits')
          .select('*, employee:employees(*), benefit:company_benefits(*)')
          .order('created_at', { ascending: false });
        if (allBenData) setAllEmployeeBenefits(allBenData as EmployeeBenefit[]);
      }

      // 4. Carregar Solicitações de Benefícios
      let reqQuery = supabase
        .from('benefit_requests')
        .select('*, employee:employees(*), benefit:company_benefits(*)')
        .order('created_at', { ascending: false });

      if (!canManageBenefits && !isManagerOrAdmin) {
        reqQuery = reqQuery.eq('employee_id', currentEmployee.id);
      }
      const { data: reqData } = await reqQuery;
      if (reqData) setRequests(reqData as BenefitRequest[]);

      // 5. Carregar Dependentes
      const { data: depData } = await supabase
        .from('employee_dependents')
        .select('*')
        .eq('employee_id', currentEmployee.id)
        .order('created_at', { ascending: false });
      if (depData) setDependents(depData as EmployeeDependent[]);

      // 6. Carregar Reembolsos
      let reimbQuery = supabase
        .from('benefit_reimbursements')
        .select('*, employee:employees(*), approver:employees!approved_by(*)')
        .order('created_at', { ascending: false });

      if (!canManageBenefits && !isManagerOrAdmin) {
        reimbQuery = reimbQuery.eq('employee_id', currentEmployee.id);
      }
      const { data: remData } = await reimbQuery;
      if (remData) setReimbursements(remData as BenefitReimbursement[]);
    } catch (err) {
      console.error('Erro ao carregar módulo de benefícios:', err);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee, canManageBenefits, isManagerOrAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Map de IDs de benefícios ativos do colaborador
  const activeBenefitIds = useMemo(() => {
    return new Set(myBenefits.filter((b) => b.status === 'ativo').map((b) => b.benefit_id));
  }, [myBenefits]);

  // Helper para verificar se colaborador cumpre pré-requisito
  const checkPrerequisiteEligibility = (benefit: CompanyBenefit) => {
    if (!benefit.prerequisite_benefit_id) return { eligible: true, prereqName: null };
    const hasPrereq = activeBenefitIds.has(benefit.prerequisite_benefit_id);
    const prereqBenefit = companyBenefits.find((b) => b.id === benefit.prerequisite_benefit_id);
    return {
      eligible: hasPrereq,
      prereqName: benefit.prerequisite_name || prereqBenefit?.title || 'Plano Base Obrigatório',
    };
  };

  // Helper para enviar notificações
  const sendNotifications = async (
    targetUserIds: string[],
    title: string,
    subtitle: string,
    type: 'benefit' | 'dp' | 'payment' = 'benefit'
  ) => {
    try {
      const uniqueIds = Array.from(new Set(targetUserIds.filter((id) => id && id !== currentEmployee?.id)));
      if (uniqueIds.length === 0) return;

      const records = uniqueIds.map((targetId) => ({
        employee_id: targetId,
        type,
        title,
        subtitle,
        target_view: 'benefits',
        read: false,
        created_at: new Date().toISOString(),
      }));

      await supabase.from('notifications').insert(records);
    } catch (err) {
      console.warn('Aviso ao enviar notificação:', err);
    }
  };

  // 1. SOLICITAR BENEFÍCIO (Colaborador)
  const handleOpenRequestModal = (benefit: CompanyBenefit) => {
    setSelectedBenefitForModal(benefit);
    setRequestNotes('');
    setRequestDetails({});
  };

  const handleSubmitBenefitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !selectedBenefitForModal) return;

    // Verificar pré-requisito antes de submeter
    const { eligible, prereqName } = checkPrerequisiteEligibility(selectedBenefitForModal);
    if (!eligible) {
      alert(`Atenção: Para solicitar ${selectedBenefitForModal.title}, é obrigatório possuir ${prereqName} ativo!`);
      return;
    }

    setSubmittingRequest(true);
    try {
      const requestPayload = {
        employee_id: currentEmployee.id,
        benefit_id: selectedBenefitForModal.id,
        benefit_name: selectedBenefitForModal.title,
        benefit_type: selectedBenefitForModal.category,
        request_type: 'adesao',
        details: requestDetails,
        notes: requestNotes.trim() || `Solicitação de adesão ao benefício ${selectedBenefitForModal.title}`,
        status: 'pendente',
      };

      const { data, error } = await supabase
        .from('benefit_requests')
        .insert(requestPayload)
        .select('*, employee:employees(*), benefit:company_benefits(*)')
        .single();

      if (error) {
        // Fallback local se a tabela ainda não tiver todos os campos
        const localReq: BenefitRequest = {
          id: 'req-' + Date.now(),
          employee_id: currentEmployee.id,
          benefit_id: selectedBenefitForModal.id,
          benefit_name: selectedBenefitForModal.title,
          benefit_type: selectedBenefitForModal.category,
          request_type: 'adesao',
          details: requestDetails,
          notes: requestNotes.trim() || `Solicitação de adesão ao benefício ${selectedBenefitForModal.title}`,
          status: 'pendente',
          created_at: new Date().toISOString(),
          employee: currentEmployee,
          benefit: selectedBenefitForModal,
        };
        setRequests((prev) => [localReq, ...prev]);
      } else if (data) {
        setRequests((prev) => [data as BenefitRequest, ...prev]);
      }

      // Notificar Gerente do Funcionário + Equipe de RH e DP (Requisito 3)
      const managers = employees.filter(
        (e) =>
          (e.role === 'gerente' || e.role === 'supervisor') &&
          (e.department === currentEmployee.department || e.company_id === currentEmployee.company_id)
      );
      const rhDpTeam = employees.filter(
        (e) =>
          e.role === 'admin' ||
          e.department?.toLowerCase().includes('rh') ||
          e.department?.toLowerCase().includes('dp') ||
          e.department?.toLowerCase().includes('recursos humanos')
      );

      const notifyIds = [...managers.map((m) => m.id), ...rhDpTeam.map((r) => r.id)];

      await sendNotifications(
        notifyIds,
        `Nova Solicitação de Benefício: ${selectedBenefitForModal.title}`,
        `${currentEmployee.name} (${currentEmployee.department}) solicitou adesão ao benefício ${selectedBenefitForModal.title}.`,
        'benefit'
      );

      alert(`Solicitação de adesão ao ${selectedBenefitForModal.title} enviada com sucesso ao seu Gerente e ao RH!`);
      setSelectedBenefitForModal(null);
      await loadData();
    } catch (err: any) {
      alert('Erro ao enviar solicitação: ' + err.message);
    } finally {
      setSubmittingRequest(false);
    }
  };

  // 2. APROVAÇÃO / RECUSA PELO RH OU GESTOR
  const handleReviewRequest = async (status: 'aprovado' | 'recusado') => {
    if (!currentEmployee || !reviewingRequest) return;
    setSavingReview(true);
    try {
      const { error } = await supabase
        .from('benefit_requests')
        .update({
          status,
          reviewed_by: currentEmployee.id,
          reviewer_feedback: reviewFeedback.trim() || (status === 'aprovado' ? 'Aprovado pelo RH' : 'Recusado pelo RH'),
          updated_at: new Date().toISOString(),
        })
        .eq('id', reviewingRequest.id);

      // Se aprovado, criar ou ativar registro em employee_benefits
      if (status === 'aprovado' && reviewingRequest.benefit_id) {
        await supabase
          .from('employee_benefits')
          .upsert({
            employee_id: reviewingRequest.employee_id,
            benefit_id: reviewingRequest.benefit_id,
            status: 'ativo',
            opt_in_date: new Date().toISOString().split('T')[0],
            notes: 'Aprovado na solicitação #' + reviewingRequest.id,
            assigned_by: currentEmployee.id,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'employee_id,benefit_id' });
      }

      // Notificar o colaborador solicitante
      await sendNotifications(
        [reviewingRequest.employee_id],
        status === 'aprovado' ? '✅ Benefício Aprovado!' : '❌ Solicitação de Benefício Recusada',
        status === 'aprovado'
          ? `Sua solicitação de ${reviewingRequest.benefit_name || 'benefício'} foi aprovada e já está ativa no seu perfil.`
          : `Sua solicitação de ${reviewingRequest.benefit_name || 'benefício'} foi recusada: ${reviewFeedback || 'Sem justificativa adicional'}.`,
        'benefit'
      );

      alert(`Solicitação ${status === 'aprovado' ? 'aprovada com sucesso' : 'recusada'}! Colaborador notificado.`);
      setReviewingRequest(null);
      setReviewFeedback('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao processar solicitação: ' + err.message);
    } finally {
      setSavingReview(false);
    }
  };

  // 3. SALVAR BENEFÍCIO CORPORATIVO (RH CRUD)
  const handleOpenBenefitForm = (benefit?: CompanyBenefit) => {
    if (benefit) {
      setEditingBenefit(benefit);
      setFormTitle(benefit.title);
      setFormCategory(benefit.category);
      setFormProvider(benefit.provider);
      setFormDescription(benefit.description);
      setFormCompanyValue(benefit.company_value);
      setFormLegalBasis(benefit.legal_basis || '');
      setFormConventionLink(benefit.convention_link || '');
      setFormDeductionRule(benefit.payroll_deduction_rule);
      setFormDeductionExample(benefit.deduction_calculation_example || '');
      setFormPrereqId(benefit.prerequisite_benefit_id || '');
      setFormAllowsRequest(benefit.allows_employee_request);
      setFormActive(benefit.active);
    } else {
      setEditingBenefit(null);
      setFormTitle('');
      setFormCategory('alimentacao');
      setFormProvider('');
      setFormDescription('');
      setFormCompanyValue('');
      setFormLegalBasis('');
      setFormConventionLink('');
      setFormDeductionRule('');
      setFormDeductionExample('');
      setFormPrereqId('');
      setFormAllowsRequest(true);
      setFormActive(true);
    }
    setShowBenefitFormModal(true);
  };

  const handleSaveCompanyBenefit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formProvider.trim() || !formDescription.trim() || !formDeductionRule.trim()) {
      alert('Preencha os campos obrigatórios do benefício!');
      return;
    }

    setSavingBenefit(true);
    try {
      const selectedPrereq = companyBenefits.find((b) => b.id === formPrereqId);

      const payload = {
        title: formTitle.trim(),
        category: formCategory,
        provider: formProvider.trim(),
        description: formDescription.trim(),
        company_value: formCompanyValue.trim(),
        legal_basis: formLegalBasis.trim() || null,
        convention_link: formConventionLink.trim() || null,
        payroll_deduction_rule: formDeductionRule.trim(),
        deduction_calculation_example: formDeductionExample.trim() || null,
        prerequisite_benefit_id: formPrereqId || null,
        prerequisite_name: selectedPrereq ? selectedPrereq.title : null,
        allows_employee_request: formAllowsRequest,
        active: formActive,
        updated_at: new Date().toISOString(),
      };

      if (editingBenefit) {
        const { error } = await supabase.from('company_benefits').update(payload).eq('id', editingBenefit.id);
        if (error) throw error;
        alert('Benefício atualizado com sucesso!');
      } else {
        const { error } = await supabase.from('company_benefits').insert(payload);
        if (error) throw error;
        alert('Novo benefício cadastrado no catálogo corporativo!');
      }

      setShowBenefitFormModal(false);
      await loadData();
    } catch (err: any) {
      alert('Erro ao salvar benefício: ' + err.message);
    } finally {
      setSavingBenefit(false);
    }
  };

  // Alternar Ativação do Benefício pelo RH
  const handleToggleBenefitActive = async (benefit: CompanyBenefit) => {
    try {
      const { error } = await supabase
        .from('company_benefits')
        .update({ active: !benefit.active })
        .eq('id', benefit.id);

      if (error) throw error;
      await loadData();
    } catch (err: any) {
      alert('Erro ao alterar status do benefício: ' + err.message);
    }
  };

  // 4. ATRIBUIÇÃO DIRETA DE BENEFÍCIO POR COLABORADOR (RH)
  const handleDirectAssignBenefit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignEmpId || !assignBenefitId || !currentEmployee) return;

    setSavingAssign(true);
    try {
      const { error } = await supabase.from('employee_benefits').upsert(
        {
          employee_id: assignEmpId,
          benefit_id: assignBenefitId,
          status: 'ativo',
          opt_in_date: new Date().toISOString().split('T')[0],
          notes: 'Atribuição direta realizada pelo RH',
          assigned_by: currentEmployee.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'employee_id,benefit_id' }
      );

      if (error) throw error;

      const benObj = companyBenefits.find((b) => b.id === assignBenefitId);
      await sendNotifications(
        [assignEmpId],
        `Benefício Atribuído: ${benObj?.title || 'Novo Benefício'}`,
        `O setor de RH atribuiu o benefício ${benObj?.title} à sua conta. Acesse a aba de benefícios para conferir os detalhes.`,
        'benefit'
      );

      alert('Benefício atribuído ao colaborador com sucesso!');
      setShowAssignModal(false);
      setAssignEmpId('');
      setAssignBenefitId('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao atribuir benefício: ' + err.message);
    } finally {
      setSavingAssign(false);
    }
  };

  // Remover Atribuição de Colaborador
  const handleRemoveEmployeeBenefit = async (empBenefitId: string) => {
    if (!confirm('Deseja realmente desativar este benefício para o colaborador?')) return;
    try {
      const { error } = await supabase.from('employee_benefits').delete().eq('id', empBenefitId);
      if (error) throw error;
      alert('Benefício desvinculado com sucesso!');
      await loadData();
    } catch (err: any) {
      alert('Erro ao desvincular: ' + err.message);
    }
  };

  // 5. SOLICITAR REEMBOLSO (DP + Financeiro notificados - Requisito 5)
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

      // Notificar DP + Financeiro (Requisito 5)
      const dpFinanceTeam = employees.filter(
        (e) =>
          e.role === 'admin' ||
          e.department?.toLowerCase().includes('financeiro') ||
          e.department?.toLowerCase().includes('dp') ||
          e.department?.toLowerCase().includes('contabilidade') ||
          e.department?.toLowerCase().includes('departamento pessoal')
      );

      const formattedValue = parseFloat(reimbAmount).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
      });

      await sendNotifications(
        dpFinanceTeam.map((u) => u.id),
        `Novo Reembolso Solicitado: R$ ${formattedValue}`,
        `${currentEmployee.name} solicitou reembolso de ${reimbTitle.trim()} (${reimbursementLabels[reimbCategory]}). Pendente de análise pelo DP/Financeiro.`,
        'dp'
      );

      setReimbursements((prev) => [data as BenefitReimbursement, ...prev]);
      setShowNewReimbModal(false);
      setReimbTitle('');
      setReimbAmount('');
      setReimbKm('');
      setReimbOriginDest('');
      setReimbFile(null);
      setReimbNotes('');
      alert('Solicitação de reembolso enviada com sucesso para o DP e Financeiro!');
    } catch (err: any) {
      alert('Erro ao enviar reembolso: ' + err.message);
    } finally {
      setSubmittingReimb(false);
    }
  };

  // Salvar Divisão Flexível de VR/VA
  const handleSaveVrSplit = async () => {
    if (!currentEmployee) return;
    setSavingVrSplit(true);
    try {
      const { error } = await supabase.from('benefit_requests').insert({
        employee_id: currentEmployee.id,
        benefit_type: 'alimentacao',
        request_type: 'alteracao_divisao_vr_va',
        details: { vr_percentage: vrPercent, va_percentage: vaPercent },
        notes: `Solicitação de divisão de saldo: ${vrPercent}% VR e ${vaPercent}% VA`,
        status: 'pendente',
      });

      if (error) throw error;

      // Notificar DP e RH
      const dpTeam = employees.filter(
        (e) =>
          e.role === 'admin' ||
          e.department?.toLowerCase().includes('dp') ||
          e.department?.toLowerCase().includes('rh')
      );
      await sendNotifications(
        dpTeam.map((u) => u.id),
        `Alteração de Saldo VR/VA: ${currentEmployee.name}`,
        `${currentEmployee.name} solicitou ajuste na divisão do cartão para ${vrPercent}% VR / ${vaPercent}% VA.`,
        'benefit'
      );

      alert('Solicitação de divisão do VR/VA enviada ao RH/DP!');
      await loadData();
    } catch (err: any) {
      alert('Erro ao enviar solicitação: ' + err.message);
    } finally {
      setSavingVrSplit(false);
    }
  };

  // Filtragem do Catálogo
  const filteredCatalog = useMemo(() => {
    return companyBenefits.filter((b) => {
      if (!b.active && !canManageBenefits) return false;
      const matchCategory = selectedCategoryFilter === 'todas' || b.category === selectedCategoryFilter;
      const matchSearch =
        searchFilter === '' ||
        b.title.toLowerCase().includes(searchFilter.toLowerCase()) ||
        b.provider.toLowerCase().includes(searchFilter.toLowerCase()) ||
        b.description.toLowerCase().includes(searchFilter.toLowerCase());
      return matchCategory && matchSearch;
    });
  }, [companyBenefits, selectedCategoryFilter, searchFilter, canManageBenefits]);

  const pendingRequestsCount = requests.filter((r) => r.status === 'pendente').length;
  const pendingReimbursementsCount = reimbursements.filter((r) => r.status === 'pendente').length;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Superior */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-[#172545] pb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Gift className="w-7 h-7 text-pink-400" />
            Benefícios & Reembolsos
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Gestão transparente de benefícios corporativos, regras de uso, descontos em folha e prestação de contas.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {activeTab === 'reembolsos' && (
            <button
              onClick={() => setShowNewReimbModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-medium shadow-lg shadow-emerald-600/30 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              Solicitar Reembolso
            </button>
          )}

          {canManageBenefits && activeTab === 'gestao_rh' && rhSubTab === 'catalogo_rh' && (
            <button
              onClick={() => handleOpenBenefitForm()}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white rounded-xl font-medium shadow-lg shadow-pink-600/30 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              Novo Benefício Corporativo
            </button>
          )}

          {canManageBenefits && activeTab === 'gestao_rh' && rhSubTab === 'atribuicoes' && (
            <button
              onClick={() => setShowAssignModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium shadow-lg shadow-blue-600/30 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              Atribuir a Colaborador
            </button>
          )}
        </div>
      </div>

      {/* Navegação por Abas Principais */}
      <div className="flex items-center gap-2 border-b border-[#172545] pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('meus_beneficios')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'meus_beneficios'
              ? 'bg-pink-600/20 text-pink-400 border border-pink-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Gift className="w-4 h-4" />
          <span>Meus Benefícios Ativos</span>
          <span className="px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-300 text-xs font-bold">
            {myBenefits.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('catalogo')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'catalogo'
              ? 'bg-purple-600/20 text-purple-400 border border-purple-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Catálogo & Solicitação</span>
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
          {pendingReimbursementsCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold">
              {pendingReimbursementsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('solicitacoes')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'solicitacoes'
              ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Minhas Solicitações</span>
          {requests.filter((r) => r.employee_id === currentEmployee?.id).length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-xs font-bold">
              {requests.filter((r) => r.employee_id === currentEmployee?.id).length}
            </span>
          )}
        </button>

        {canManageBenefits && (
          <button
            onClick={() => setActiveTab('gestao_rh')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ml-auto ${
              activeTab === 'gestao_rh'
                ? 'bg-amber-600/20 text-amber-400 border border-amber-500/40 shadow-md'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Gestão RH / DP</span>
            {pendingRequestsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold animate-pulse">
                {pendingRequestsCount} pendente(s)
              </span>
            )}
          </button>
        )}
      </div>

      {/* ==================================================================== */}
      {/* ABA 1: MEUS BENEFÍCIOS ATIVOS (VISÃO DO COLABORADOR) */}
      {/* ==================================================================== */}
      {activeTab === 'meus_beneficios' && (
        <div className="space-y-6">
          {/* Banner de Boas-Vindas e Resumo do Colaborador */}
          <div className="p-6 bg-gradient-to-r from-[#0b1428] via-[#111e3b] to-[#0b1428] border border-[#1e2d54] rounded-2xl shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400 shrink-0">
                <Gift className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  Benefícios de {currentEmployee?.name || 'Colaborador'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Aqui estão listados apenas os benefícios que você já possui ativos em sua carteira corporativa.
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveTab('catalogo')}
              className="px-4 py-2 bg-[#070d1e] hover:bg-[#152347] border border-[#1e2d54] text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-2 transition-all shrink-0"
            >
              <Plus className="w-4 h-4 text-pink-400" />
              Explorar Outros Benefícios Disponíveis
            </button>
          </div>

          {/* Cards dos Benefícios Ativos */}
          {myBenefits.length === 0 ? (
            <div className="p-12 bg-[#0b1428] border border-[#172545] rounded-3xl text-center space-y-4">
              <Gift className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-lg font-bold text-white">Nenhum benefício ativo no momento</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Você ainda não possui benefícios cadastrados. Acesse o catálogo da empresa para conferir os benefícios
                disponíveis e solicitar adesão.
              </p>
              <button
                onClick={() => setActiveTab('catalogo')}
                className="px-6 py-2.5 bg-gradient-to-r from-pink-600 to-rose-600 text-white text-xs font-bold rounded-xl shadow-lg shadow-pink-600/30"
              >
                Ver Catálogo de Benefícios
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {myBenefits.map((empBen) => {
                const ben = empBen.benefit;
                if (!ben) return null;
                const Icon = categoryIcons[ben.category] || Gift;
                const color = categoryColors[ben.category] || categoryColors.outro;

                return (
                  <div
                    key={empBen.id}
                    className="bg-[#0b1428] border border-[#172545] hover:border-[#2a3d6d] rounded-2xl p-6 shadow-xl space-y-5 transition-all flex flex-col justify-between"
                  >
                    <div>
                      {/* Top Header Card */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className={`p-3 rounded-xl ${color.bg} ${color.border} ${color.text} border`}>
                            <Icon className="w-6 h-6" />
                          </div>
                          <div>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${color.bg} ${color.text} border ${color.border}`}>
                              {categoryLabels[ben.category]}
                            </span>
                            <h4 className="text-lg font-bold text-white mt-1">{ben.title}</h4>
                            <p className="text-xs text-slate-400 font-medium">Fornecedor / Operadora: <span className="text-slate-200 font-semibold">{ben.provider}</span></p>
                          </div>
                        </div>

                        <span className="px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold rounded-full flex items-center gap-1 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Ativo
                        </span>
                      </div>

                      {/* Como Funciona / Regras Detalhadas */}
                      <div className="mt-4 p-4 bg-[#070d1e] rounded-xl border border-[#1e2d54] space-y-3">
                        <div>
                          <span className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1.5 mb-1">
                            <Info className="w-3.5 h-3.5 text-pink-400" />
                            Como Funciona & Regras de Uso
                          </span>
                          <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                            {ben.description}
                          </p>
                        </div>

                        {/* Valor Fornecido pela Empresa */}
                        <div className="pt-2 border-t border-[#172545] flex items-center justify-between text-xs">
                          <span className="text-slate-400">Valor Fornecido pela Empresa:</span>
                          <span className="text-emerald-400 font-bold font-mono">{ben.company_value}</span>
                        </div>

                        {/* Regra de Desconto em Folha */}
                        <div className="pt-2 border-t border-[#172545] space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400">Desconto em Folha:</span>
                            <span className="text-amber-400 font-bold">{ben.payroll_deduction_rule}</span>
                          </div>
                          {ben.deduction_calculation_example && (
                            <div className="p-2.5 bg-amber-500/5 border border-amber-500/20 rounded-lg text-[11px] text-amber-300 font-mono">
                              <span className="font-bold block text-amber-400 mb-0.5">Cálculo Prático:</span>
                              {ben.deduction_calculation_example}
                            </div>
                          )}
                        </div>

                        {/* Base Legal / Convenção Coletiva */}
                        {ben.legal_basis && (
                          <div className="pt-2 border-t border-[#172545] flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">Base Legal / CCT:</span>
                            <div className="flex items-center gap-2">
                              <span className="text-slate-300 truncate max-w-[200px]">{ben.legal_basis}</span>
                              {ben.convention_link && (
                                <a
                                  href={ben.convention_link}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-pink-400 hover:text-pink-300 flex items-center gap-1 font-semibold underline"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  Ver Documento
                                </a>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Bloco Especial se for VR/VA: Divisão de Saldo Flexível */}
                      {ben.category === 'alimentacao' && (
                        <div className="mt-4 p-4 bg-[#070d1e]/80 rounded-xl border border-amber-500/20 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                              <Sliders className="w-4 h-4" />
                              Divisão de Saldo (VR x VA)
                            </span>
                            <span className="text-[11px] text-slate-400">Ajuste Mensal</span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-center">
                            <div className="p-2 bg-amber-500/10 rounded-lg border border-amber-500/20">
                              <span className="text-[10px] text-amber-400 font-bold block">VR (Restaurantes)</span>
                              <span className="text-lg font-extrabold text-white">{vrPercent}%</span>
                            </div>
                            <div className="p-2 bg-emerald-500/10 rounded-lg border border-emerald-500/20">
                              <span className="text-[10px] text-emerald-400 font-bold block">VA (Supermercados)</span>
                              <span className="text-lg font-extrabold text-white">{vaPercent}%</span>
                            </div>
                          </div>

                          <input
                            type="range"
                            min="0"
                            max="100"
                            step="10"
                            value={vrPercent}
                            onChange={(e) => setVrPercent(Number(e.target.value))}
                            className="w-full accent-amber-500 cursor-pointer h-2 bg-[#172545] rounded-lg"
                          />

                          <button
                            onClick={handleSaveVrSplit}
                            disabled={savingVrSplit}
                            className="w-full py-2 bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {savingVrSplit ? 'Enviando...' : 'Solicitar Ajuste na Divisão'}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="pt-4 border-t border-[#172545] flex items-center justify-between text-xs text-slate-400">
                      <span>Vigência desde: {new Date(empBen.opt_in_date).toLocaleDateString('pt-BR')}</span>
                      <button
                        onClick={() => setViewingBenefit(ben)}
                        className="text-pink-400 hover:text-pink-300 font-semibold flex items-center gap-1"
                      >
                        <Info className="w-3.5 h-3.5" />
                        Ver Regulamento Completo
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* ABA 2: CATÁLOGO & SOLICITAÇÃO DE BENEFÍCIOS */}
      {/* ==================================================================== */}
      {activeTab === 'catalogo' && (
        <div className="space-y-6">
          {/* Header e Filtros */}
          <div className="p-6 bg-[#0b1428] border border-[#172545] rounded-2xl shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Layers className="w-5 h-5 text-purple-400" />
                  Catálogo Corporativo de Benefícios
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Conheça todas as vantagens oferecidas pela empresa e faça sua solicitação online.
                </p>
              </div>

              {/* Busca */}
              <div className="relative min-w-[240px]">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  placeholder="Buscar benefício ou parceiro..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            {/* Categorias Filtro */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-2 border-t border-[#172545]">
              <button
                onClick={() => setSelectedCategoryFilter('todas')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all ${
                  selectedCategoryFilter === 'todas'
                    ? 'bg-purple-600 text-white shadow-md'
                    : 'bg-[#070d1e] text-slate-400 hover:text-slate-200 border border-[#1e2d54]'
                }`}
              >
                Todas as Categorias
              </button>
              {Object.keys(categoryLabels).map((catKey) => (
                <button
                  key={catKey}
                  onClick={() => setSelectedCategoryFilter(catKey)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all ${
                    selectedCategoryFilter === catKey
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'bg-[#070d1e] text-slate-400 hover:text-slate-200 border border-[#1e2d54]'
                  }`}
                >
                  {categoryLabels[catKey as BenefitCategory]}
                </button>
              ))}
            </div>
          </div>

          {/* Grid de Benefícios Disponíveis */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCatalog.map((ben) => {
              const Icon = categoryIcons[ben.category] || Gift;
              const color = categoryColors[ben.category] || categoryColors.outro;
              const isAlreadyActive = activeBenefitIds.has(ben.id);
              const { eligible, prereqName } = checkPrerequisiteEligibility(ben);

              return (
                <div
                  key={ben.id}
                  className={`bg-[#0b1428] border rounded-2xl p-6 shadow-xl flex flex-col justify-between space-y-5 transition-all ${
                    isAlreadyActive
                      ? 'border-emerald-500/40 bg-[#0b1428]/90'
                      : 'border-[#172545] hover:border-purple-500/40'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Top Tag & Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className={`p-3 rounded-xl ${color.bg} ${color.border} ${color.text} border`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      {isAlreadyActive ? (
                        <span className="px-2.5 py-0.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold rounded-full flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Já Ativo
                        </span>
                      ) : (
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${color.bg} ${color.text} border ${color.border}`}>
                          {categoryLabels[ben.category]}
                        </span>
                      )}
                    </div>

                    <div>
                      <h4 className="text-base font-bold text-white">{ben.title}</h4>
                      <p className="text-xs text-slate-400 mt-0.5 font-medium">Fornecedor: <span className="text-slate-200">{ben.provider}</span></p>
                    </div>

                    {/* Descrição Curta */}
                    <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">
                      {ben.description}
                    </p>

                    {/* Valor e Desconto */}
                    <div className="p-3 bg-[#070d1e] rounded-xl border border-[#1e2d54] space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Valor Fornecido:</span>
                        <span className="text-emerald-400 font-bold">{ben.company_value}</span>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-[#172545]">
                        <span className="text-slate-400">Desconto em Folha:</span>
                        <span className="text-amber-400 font-bold text-[11px] truncate max-w-[140px]" title={ben.payroll_deduction_rule}>
                          {ben.payroll_deduction_rule}
                        </span>
                      </div>
                    </div>

                    {/* Alerta de Pré-Requisito Obrigatório (Requisito 4) */}
                    {ben.prerequisite_benefit_id && (
                      <div
                        className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                          eligible
                            ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                        }`}
                      >
                        {eligible ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <span className="font-bold block text-[11px] uppercase tracking-wide">
                            {eligible ? 'Pré-requisito Cumprido' : '⚠️ Pré-requisito Obrigatório'}
                          </span>
                          <p className="text-[11px] opacity-90 mt-0.5">
                            {eligible
                              ? `Você já possui o pré-requisito (${prereqName}) ativo.`
                              : `Exige ter o benefício ${prereqName} ativo para solicitar.`}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Botões de Ação */}
                  <div className="pt-4 border-t border-[#172545] space-y-2">
                    {isAlreadyActive ? (
                      <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-center text-xs text-emerald-300 font-semibold flex items-center justify-center gap-1.5">
                        <Check className="w-4 h-4" />
                        Benefício Ativo no seu Perfil
                      </div>
                    ) : ben.allows_employee_request ? (
                      <button
                        onClick={() => handleOpenRequestModal(ben)}
                        disabled={!eligible}
                        className={`w-full py-2.5 rounded-xl font-bold text-xs shadow-lg transition-all flex items-center justify-center gap-2 ${
                          eligible
                            ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-purple-600/30'
                            : 'bg-[#152347] text-slate-500 cursor-not-allowed border border-[#1e2d54]'
                        }`}
                      >
                        {eligible ? (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            Solicitar Adesão
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            Requer {prereqName}
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="p-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-center text-xs text-slate-400">
                        Atribuição Automática pela Empresa
                      </div>
                    )}

                    <button
                      onClick={() => setViewingBenefit(ben)}
                      className="w-full py-2 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1"
                    >
                      <Info className="w-3.5 h-3.5 text-purple-400" />
                      Ver Regras & Cálculo Completo
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* ABA 3: REEMBOLSOS DE DESPESAS (DP + FINANCEIRO NOTIFICADOS) */}
      {/* ==================================================================== */}
      {activeTab === 'reembolsos' && (
        <div className="space-y-6">
          {/* Métricas / Cards de Totais */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Total em Reembolsos</span>
              <p className="text-2xl font-bold text-white font-mono mt-1">
                R${' '}
                {reimbursements
                  .reduce((acc, r) => acc + (r.amount || 0), 0)
                  .toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Pendentes de Validação (DP/Fin)</span>
              <p className="text-2xl font-bold text-amber-400 mt-1">
                {reimbursements.filter((r) => r.status === 'pendente').length} solicitações
              </p>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Reembolsos Pagos</span>
              <p className="text-2xl font-bold text-emerald-400 mt-1">
                {reimbursements.filter((r) => r.status === 'pago').length} quitados
              </p>
            </div>
          </div>

          {/* Histórico */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-400" />
                Histórico de Solicitações de Reembolso
              </h3>
              <p className="text-xs text-slate-400">
                Notificação e validação direta pelas equipes de <strong className="text-slate-200">DP e Financeiro</strong>.
              </p>
            </div>

            {reimbursements.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm space-y-3">
                <Receipt className="w-10 h-10 text-slate-600 mx-auto" />
                <p>Nenhum reembolso solicitado até o momento.</p>
                <button
                  onClick={() => setShowNewReimbModal(true)}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold"
                >
                  Criar Primeiro Reembolso
                </button>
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
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                r.status === 'pago'
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                  : r.status === 'rejeitado'
                                  ? 'bg-red-500/10 text-red-400 border border-red-500/30'
                                  : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                              }`}
                            >
                              {r.status === 'pago'
                                ? 'Pago'
                                : r.status === 'rejeitado'
                                ? 'Rejeitado'
                                : 'Em Análise DP/Financeiro'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {r.employee?.name && <strong className="text-slate-300">{r.employee.name} • </strong>}
                            {reimbursementLabels[r.category]} • Data:{' '}
                            {new Date(r.expense_date).toLocaleDateString('pt-BR')}
                            {r.km_distance && ` • ${r.km_distance} km (${r.origin_dest || ''})`}
                          </p>
                          {r.notes && <p className="text-[11px] text-slate-500 mt-1 italic">{r.notes}</p>}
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
                            className="p-2 bg-[#0b1428] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 hover:text-emerald-400 rounded-xl text-xs font-semibold transition-all flex items-center gap-1"
                            title="Ver Comprovante"
                          >
                            <Download className="w-4 h-4" />
                            <span className="hidden sm:inline">Comprovante</span>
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

      {/* ==================================================================== */}
      {/* ABA 4: MINHAS SOLICITAÇÕES (ACOMPANHAMENTO DO COLABORADOR) */}
      {/* ==================================================================== */}
      {activeTab === 'solicitacoes' && (
        <div className="bg-[#0b1428] border border-[#172545] rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-400" />
              Acompanhamento de Solicitações de Benefícios
            </h3>
            <span className="text-xs text-slate-400">Notificações em tempo real sobre o parecer do RH</span>
          </div>

          {requests.filter((r) => r.employee_id === currentEmployee?.id).length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-sm">
              Você não possui nenhuma solicitação de benefício pendente ou recente.
            </div>
          ) : (
            <div className="grid gap-3">
              {requests
                .filter((r) => r.employee_id === currentEmployee?.id)
                .map((req) => (
                  <div
                    key={req.id}
                    className="p-4 bg-[#070d1e] border border-[#1e2d54] rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h4 className="font-bold text-white text-sm">
                          {req.benefit_name || req.benefit?.title || 'Solicitação de Benefício'}
                        </h4>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            req.status === 'aprovado' || req.status === 'atendido'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                              : req.status === 'recusado'
                              ? 'bg-red-500/10 text-red-400 border border-red-500/30'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                          }`}
                        >
                          {req.status === 'aprovado' || req.status === 'atendido'
                            ? 'Aprovado / Ativo'
                            : req.status === 'recusado'
                            ? 'Recusado'
                            : 'Em Análise pelo RH / Gestor'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        Tipo: <strong className="text-slate-300 uppercase">{req.request_type}</strong> • Solicitado em:{' '}
                        {new Date(req.created_at).toLocaleDateString('pt-BR')}
                      </p>
                      {req.notes && <p className="text-xs text-slate-300 mt-1">Obs: {req.notes}</p>}
                      {req.reviewer_feedback && (
                        <div className="mt-2 p-2.5 bg-[#0b1428] rounded-xl border border-[#172545] text-xs text-slate-300">
                          <strong className="text-pink-400">Parecer do RH: </strong>
                          {req.reviewer_feedback}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* ABA 5: GESTÃO RH / DP (ADMINS & RH) */}
      {/* ==================================================================== */}
      {canManageBenefits && activeTab === 'gestao_rh' && (
        <div className="space-y-6">
          {/* Sub-Navegação RH */}
          <div className="flex items-center gap-2 border-b border-[#172545] pb-2">
            <button
              onClick={() => setRhSubTab('pedidos')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                rhSubTab === 'pedidos'
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
                  : 'bg-[#070d1e] text-slate-400 hover:text-white border border-[#1e2d54]'
              }`}
            >
              Aprovações Pendentes ({pendingRequestsCount})
            </button>
            <button
              onClick={() => setRhSubTab('catalogo_rh')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                rhSubTab === 'catalogo_rh'
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
                  : 'bg-[#070d1e] text-slate-400 hover:text-white border border-[#1e2d54]'
              }`}
            >
              Catálogo de Benefícios da Empresa ({companyBenefits.length})
            </button>
            <button
              onClick={() => setRhSubTab('atribuicoes')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                rhSubTab === 'atribuicoes'
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
                  : 'bg-[#070d1e] text-slate-400 hover:text-white border border-[#1e2d54]'
              }`}
            >
              Matriz de Benefícios por Colaborador
            </button>
          </div>

          {/* SUBTAB RH 1: PEDIDOS PENDENTES DE APROVAÇÃO */}
          {rhSubTab === 'pedidos' && (
            <div className="bg-[#0b1428] border border-[#172545] rounded-2xl p-6 shadow-xl space-y-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-amber-400" />
                Fila de Aprovação de Benefícios (RH & Gerência)
              </h3>

              {requests.length === 0 ? (
                <div className="p-12 text-center text-slate-400 text-sm">
                  Nenhuma solicitação de benefício registrada.
                </div>
              ) : (
                <div className="grid gap-3">
                  {requests.map((req) => (
                    <div
                      key={req.id}
                      className="p-5 bg-[#070d1e] border border-[#1e2d54] rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2.5">
                          <h4 className="font-bold text-white text-sm">
                            {req.employee?.name || 'Colaborador'}
                          </h4>
                          <span className="text-xs text-slate-400">
                            ({req.employee?.department || 'Setor'} - {req.employee?.position || 'Cargo'})
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              req.status === 'aprovado' || req.status === 'atendido'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                : req.status === 'recusado'
                                ? 'bg-red-500/10 text-red-400 border border-red-500/30'
                                : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>

                        <p className="text-xs text-slate-300">
                          Benefício Solicitado:{' '}
                          <strong className="text-pink-400">
                            {req.benefit_name || req.benefit?.title || req.benefit_type}
                          </strong>{' '}
                          • Tipo: <span className="uppercase text-slate-400">{req.request_type}</span>
                        </p>
                        {req.notes && <p className="text-xs text-slate-400">Justificativa: {req.notes}</p>}
                        {req.reviewer_feedback && (
                          <p className="text-[11px] text-slate-400 italic">Parecer: {req.reviewer_feedback}</p>
                        )}
                      </div>

                      {req.status === 'pendente' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => {
                              setReviewingRequest(req);
                              setReviewFeedback('');
                            }}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30 transition-all flex items-center gap-1.5"
                          >
                            <Check className="w-4 h-4" />
                            Avaliar Pedido
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUBTAB RH 2: CATÁLOGO CORPORATIVO (CRUD PELO RH) */}
          {rhSubTab === 'catalogo_rh' && (
            <div className="bg-[#0b1428] border border-[#172545] rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <FileText className="w-5 h-5 text-pink-400" />
                    Benefícios Cadastrados no Sistema
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Preencha as regras de cada benefício, regras de desconto na carteira e pré-requisitos.
                  </p>
                </div>

                <button
                  onClick={() => handleOpenBenefitForm()}
                  className="px-4 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-pink-600/30 flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar Novo Benefício
                </button>
              </div>

              <div className="grid gap-4">
                {companyBenefits.map((ben) => {
                  const Icon = categoryIcons[ben.category] || Gift;
                  const color = categoryColors[ben.category] || categoryColors.outro;

                  return (
                    <div
                      key={ben.id}
                      className="p-5 bg-[#070d1e] border border-[#1e2d54] rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-[#2a3d6d] transition-all"
                    >
                      <div className="flex items-start gap-4">
                        <div className={`p-3 rounded-xl ${color.bg} ${color.border} ${color.text} border shrink-0 mt-1`}>
                          <Icon className="w-6 h-6" />
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-bold text-white text-base">{ben.title}</h4>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${color.bg} ${color.text} border ${color.border}`}>
                              {categoryLabels[ben.category]}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                ben.active
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-slate-500/10 text-slate-400 border border-slate-500/30'
                              }`}
                            >
                              {ben.active ? 'Ativo na Empresa' : 'Inativo'}
                            </span>
                          </div>

                          <p className="text-xs text-slate-300">
                            Fornecedor: <strong className="text-slate-100">{ben.provider}</strong> • Valor:{' '}
                            <strong className="text-emerald-400">{ben.company_value}</strong>
                          </p>

                          <p className="text-xs text-slate-400 line-clamp-2">{ben.description}</p>

                          <div className="flex items-center gap-4 text-xs text-slate-400 pt-1 flex-wrap">
                            <span>Desconto: <strong className="text-amber-400">{ben.payroll_deduction_rule}</strong></span>
                            {ben.prerequisite_name && (
                              <span className="text-pink-300">
                                Pré-requisito: <strong>{ben.prerequisite_name}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleToggleBenefitActive(ben)}
                          className="p-2.5 bg-[#0b1428] hover:bg-[#152347] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300 transition-all"
                          title={ben.active ? 'Desativar Benefício' : 'Ativar Benefício'}
                        >
                          {ben.active ? (
                            <ToggleRight className="w-5 h-5 text-emerald-400" />
                          ) : (
                            <ToggleLeft className="w-5 h-5 text-slate-500" />
                          )}
                        </button>

                        <button
                          onClick={() => handleOpenBenefitForm(ben)}
                          className="px-3.5 py-2 bg-[#0b1428] hover:bg-[#152347] border border-[#1e2d54] rounded-xl text-xs font-bold text-slate-200 transition-all flex items-center gap-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-pink-400" />
                          Editar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUBTAB RH 3: MATRIZ DE BENEFÍCIOS POR COLABORADOR */}
          {rhSubTab === 'atribuicoes' && (
            <div className="bg-[#0b1428] border border-[#172545] rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Users className="w-5 h-5 text-blue-400" />
                    Atribuição Individual de Benefícios
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Veja quais benefícios cada colaborador possui ativo e adicione ou remova individualmente.
                  </p>
                </div>

                <button
                  onClick={() => setShowAssignModal(true)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-blue-600/30 flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Vincular Benefício a Funcionário
                </button>
              </div>

              {allEmployeeBenefits.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-sm">
                  Nenhuma atribuição direta registrada no banco de dados.
                </div>
              ) : (
                <div className="grid gap-3">
                  {allEmployeeBenefits.map((eb) => (
                    <div
                      key={eb.id}
                      className="p-4 bg-[#070d1e] border border-[#1e2d54] rounded-2xl flex items-center justify-between gap-4"
                    >
                      <div>
                        <h4 className="font-bold text-white text-sm">
                          {eb.employee?.name || 'Colaborador'} ({eb.employee?.department || 'Setor'})
                        </h4>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Benefício Ativo:{' '}
                          <strong className="text-pink-400">{eb.benefit?.title || 'Benefício'}</strong> • Desde:{' '}
                          {new Date(eb.opt_in_date).toLocaleDateString('pt-BR')}
                        </p>
                      </div>

                      <button
                        onClick={() => handleRemoveEmployeeBenefit(eb.id)}
                        className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-xl text-xs font-semibold transition-all flex items-center gap-1"
                        title="Desvincular Benefício"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span className="hidden sm:inline">Desvincular</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: FORMULÁRIO DE SOLICITAÇÃO DE BENEFÍCIO (COLABORADOR) */}
      {/* ==================================================================== */}
      {selectedBenefitForModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">Solicitar Adesão a Benefício</h3>
                <p className="text-xs text-slate-400 mt-0.5">{selectedBenefitForModal.title}</p>
              </div>
              <button
                onClick={() => setSelectedBenefitForModal(null)}
                className="p-2 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitBenefitRequest} className="space-y-4">
              <div className="p-4 bg-[#070d1e] rounded-2xl border border-[#1e2d54] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Fornecedor:</span>
                  <span className="text-white font-bold">{selectedBenefitForModal.provider}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Valor Fornecido:</span>
                  <span className="text-emerald-400 font-bold">{selectedBenefitForModal.company_value}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Desconto em Folha:</span>
                  <span className="text-amber-400 font-bold">{selectedBenefitForModal.payroll_deduction_rule}</span>
                </div>
              </div>

              {/* Se for Transporte (VT), campo de linhas de ônibus */}
              {selectedBenefitForModal.category === 'transporte' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Linhas de Ônibus / Metrô Utilizadas *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Linha 042 (Terminal Centro) + Metrô Linha Sul"
                    value={requestDetails.bus_lines || ''}
                    onChange={(e) => setRequestDetails({ ...requestDetails, bus_lines: e.target.value })}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-purple-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Observações / Justificativa (Opcional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Informações adicionais para o RH ou Gerente..."
                  value={requestNotes}
                  onChange={(e) => setRequestNotes(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-purple-500 resize-none"
                />
              </div>

              <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-[11px] text-purple-300 flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Ao enviar, seu <strong>Gerente Direto</strong> e o setor de <strong>RH/DP</strong> serão
                  automaticamente notificados para homologar sua adesão.
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setSelectedBenefitForModal(null)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingRequest}
                  className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-bold rounded-xl shadow-lg shadow-purple-600/30"
                >
                  {submittingRequest ? 'Enviando...' : 'Confirmar Solicitação de Adesão'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: VER DETALHES COMPLETOS DO BENEFÍCIO (REGULAMENTO) */}
      {/* ==================================================================== */}
      {viewingBenefit && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl space-y-6 animate-scaleUp max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-pink-500/10 text-pink-400 border border-pink-500/20">
                  {categoryLabels[viewingBenefit.category]}
                </span>
                <h3 className="text-xl font-bold text-white mt-1">{viewingBenefit.title}</h3>
                <p className="text-xs text-slate-400">Fornecedor / Operadora: {viewingBenefit.provider}</p>
              </div>
              <button onClick={() => setViewingBenefit(null)} className="p-2 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Como Funciona */}
              <div className="p-4 bg-[#070d1e] rounded-2xl border border-[#1e2d54] space-y-2">
                <span className="font-bold text-white text-sm flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-pink-400" />
                  Como Funciona & Instruções de Uso
                </span>
                <p className="text-slate-300 leading-relaxed whitespace-pre-line text-sm">
                  {viewingBenefit.description}
                </p>
              </div>

              {/* Valores & Desconto em Folha */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="p-4 bg-[#070d1e] rounded-2xl border border-[#1e2d54] space-y-1">
                  <span className="text-slate-400 font-semibold block">Valor Fornecido pela Empresa:</span>
                  <p className="text-base font-bold text-emerald-400">{viewingBenefit.company_value}</p>
                </div>

                <div className="p-4 bg-[#070d1e] rounded-2xl border border-[#1e2d54] space-y-1">
                  <span className="text-slate-400 font-semibold block">Regra de Desconto em Folha:</span>
                  <p className="text-base font-bold text-amber-400">{viewingBenefit.payroll_deduction_rule}</p>
                </div>
              </div>

              {/* Exemplo de Cálculo Explicativo */}
              {viewingBenefit.deduction_calculation_example && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl space-y-1">
                  <span className="text-amber-400 font-bold block">💡 Exemplo Prático de Desconto na CTPS:</span>
                  <p className="text-amber-200 font-mono leading-relaxed">
                    {viewingBenefit.deduction_calculation_example}
                  </p>
                </div>
              )}

              {/* Base Legal & Convenção Coletiva */}
              {viewingBenefit.legal_basis && (
                <div className="p-4 bg-[#070d1e] rounded-2xl border border-[#1e2d54] space-y-2">
                  <span className="text-slate-400 font-semibold block">Base Legal & Convenção Coletiva:</span>
                  <p className="text-slate-200 font-medium">{viewingBenefit.legal_basis}</p>
                  {viewingBenefit.convention_link && (
                    <a
                      href={viewingBenefit.convention_link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-pink-400 hover:text-pink-300 font-bold underline mt-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Visualizar Convenção Coletiva Oficial
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-4 border-t border-[#172545]">
              <button
                onClick={() => setViewingBenefit(null)}
                className="px-5 py-2.5 bg-[#070d1e] hover:bg-[#121f3f] text-slate-200 text-xs font-bold rounded-xl border border-[#1e2d54]"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL RH: CADASTRO / EDIÇÃO DE BENEFÍCIO */}
      {/* ==================================================================== */}
      {showBenefitFormModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl space-y-6 animate-scaleUp max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {editingBenefit ? 'Editar Benefício Corporativo' : 'Cadastrar Novo Benefício (RH)'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Preencha detalhadamente as regras de uso, desconto e convenção coletiva.
                </p>
              </div>
              <button onClick={() => setShowBenefitFormModal(false)} className="p-2 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCompanyBenefit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nome do Benefício *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: VR - Vale Refeição"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Categoria *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as BenefitCategory)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500"
                  >
                    <option value="alimentacao">Alimentação & Refeição</option>
                    <option value="transporte">Transporte & Mobilidade</option>
                    <option value="saude">Saúde & Medicina</option>
                    <option value="odonto">Odontologia</option>
                    <option value="bem_estar">Bem-Estar & Fitness (TotalPass/Gympass)</option>
                    <option value="educacao">Educação & Treinamento</option>
                    <option value="seguro">Seguro & Proteção</option>
                    <option value="outro">Outros</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Fornecedor / Empresa Parceira *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Libercard, Hapvida, TotalPass"
                    value={formProvider}
                    onChange={(e) => setFormProvider(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Valor Fornecido pela Empresa *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: R$ 14,10 por dia trabalhado"
                    value={formCompanyValue}
                    onChange={(e) => setFormCompanyValue(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Como Funciona & Regras de Uso (Texto Completo) *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Ex: Nosso vale refeição é oferecido pela Libercard. Pode ser usado em supermercados e restaurantes. NÃO PODE COMPRAR BEBIDA ALCOÓLICA, CIGARRO OU QUALQUER OUTRO PRODUTO QUE NÃO SEJA COMIDA!"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500 resize-none leading-relaxed"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Regra de Desconto em Folha *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Desconto de 6% do valor total ganho"
                    value={formDeductionRule}
                    onChange={(e) => setFormDeductionRule(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Benefício Pré-requisito / Dependência (Opcional)
                  </label>
                  <select
                    value={formPrereqId}
                    onChange={(e) => setFormPrereqId(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500"
                  >
                    <option value="">Nenhum (Livre para qualquer funcionário)</option>
                    {companyBenefits
                      .filter((b) => !editingBenefit || b.id !== editingBenefit.id)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          Exige: {b.title} ({b.provider})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Exemplo de Cálculo Explicativo do Desconto
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Escala 6x1 = 14,10 x 6(dias) x 4(semanas) = 338,40 x 0,06 = R$ 20,30 de desconto na CTPS"
                  value={formDeductionExample}
                  onChange={(e) => setFormDeductionExample(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500 font-mono text-xs resize-none"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Base Legal / Convenção Coletiva
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Estabelecido pela Convenção Coletiva do Comércio"
                    value={formLegalBasis}
                    onChange={(e) => setFormLegalBasis(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Link do Documento / Convenção Coletiva
                  </label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={formConventionLink}
                    onChange={(e) => setFormConventionLink(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formAllowsRequest}
                    onChange={(e) => setFormAllowsRequest(e.target.checked)}
                    className="w-4 h-4 rounded accent-pink-600"
                  />
                  <span>Permitir solicitação direta pelo colaborador</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formActive}
                    onChange={(e) => setFormActive(e.target.checked)}
                    className="w-4 h-4 rounded accent-emerald-600"
                  />
                  <span>Benefício Ativo</span>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowBenefitFormModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingBenefit}
                  className="px-5 py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 text-white text-xs font-bold rounded-xl shadow-lg shadow-pink-600/30"
                >
                  {savingBenefit ? 'Salvando...' : editingBenefit ? 'Salvar Alterações' : 'Cadastrar Benefício'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL RH: AVALIAR SOLICITAÇÃO (APROVAR / RECUSAR) */}
      {/* ==================================================================== */}
      {reviewingRequest && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <h3 className="text-base font-bold text-white">Avaliar Solicitação de Benefício</h3>
              <button onClick={() => setReviewingRequest(null)} className="p-2 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-[#070d1e] rounded-2xl border border-[#1e2d54] space-y-1.5 text-xs">
              <p className="text-slate-300">
                Colaborador: <strong className="text-white">{reviewingRequest.employee?.name}</strong>
              </p>
              <p className="text-slate-300">
                Benefício: <strong className="text-pink-400">{reviewingRequest.benefit_name}</strong>
              </p>
              {reviewingRequest.notes && (
                <p className="text-slate-400 mt-1 italic">Obs: {reviewingRequest.notes}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Parecer / Justificativa do RH (Opcional)
              </label>
              <textarea
                rows={3}
                placeholder="Ex: Aprovado conforme convenção coletiva..."
                value={reviewFeedback}
                onChange={(e) => setReviewFeedback(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={savingReview}
                onClick={() => handleReviewRequest('recusado')}
                className="py-2.5 bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/40 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
              >
                <XCircle className="w-4 h-4" />
                Recusar Pedido
              </button>
              <button
                type="button"
                disabled={savingReview}
                onClick={() => handleReviewRequest('aprovado')}
                className="py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Aprovar Benefício
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL RH: ATRIBUIÇÃO DIRETA A COLABORADOR */}
      {/* ==================================================================== */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <h3 className="text-base font-bold text-white">Vincular Benefício a Funcionário</h3>
              <button onClick={() => setShowAssignModal(false)} className="p-2 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleDirectAssignBenefit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Selecionar Colaborador *</label>
                <select
                  required
                  value={assignEmpId}
                  onChange={(e) => setAssignEmpId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="">Selecione um funcionário...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.department || 'Sem setor'} - {emp.position || 'Sem cargo'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Benefício a Atribuir *</label>
                <select
                  required
                  value={assignBenefitId}
                  onChange={(e) => setAssignBenefitId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="">Selecione o benefício...</option>
                  {companyBenefits.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({b.provider})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAssign}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-600/30"
                >
                  {savingAssign ? 'Salvando...' : 'Confirmar Vínculo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: NOVO REEMBOLSO */}
      {/* ==================================================================== */}
      {showNewReimbModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">Solicitar Reembolso de Despesas</h3>
                <p className="text-xs text-slate-400 mt-0.5">Notificação enviada ao DP & Financeiro</p>
              </div>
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

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Observações (Opcional)</label>
                <textarea
                  rows={2}
                  placeholder="Detalhes adicionais da despesa..."
                  value={reimbNotes}
                  onChange={(e) => setReimbNotes(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500 resize-none"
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
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-600/30"
                >
                  {submittingReimb ? 'Enviando...' : 'Enviar Reembolso ao DP/Financeiro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
