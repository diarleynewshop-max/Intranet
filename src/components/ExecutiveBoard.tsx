import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Landmark,
  FileLock2,
  Receipt,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Plus,
  Calendar,
  X,
  BarChart3,
  ShieldCheck,
  Clock,
  Sliders,
  PenLine,
  Building2,
  Trash2,
  Target,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type Company,
  type PaymentRequest,
  type ExecutiveMinute,
  type StoreBudgetLimit,
  type PaymentRequestQuote,
  type EmployeeSignature,
  type ExecutiveOkr,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';
import { SignaturePad } from '@/components/SignaturePad';

interface ExecutiveBoardProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

export function ExecutiveBoard({ currentEmployee, employees }: ExecutiveBoardProps) {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'okrs' | 'limites' | 'aprovacoes' | 'atas'>('dashboard');
  const [loading, setLoading] = useState(true);

  // Store Filter for Executive View
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('todos');

  // Executive Data State
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [minutes, setMinutes] = useState<ExecutiveMinute[]>([]);
  const [budgetLimits, setBudgetLimits] = useState<StoreBudgetLimit[]>([]);
  const [okrs, setOkrs] = useState<ExecutiveOkr[]>([]);
  const [selectedCycle, setSelectedCycle] = useState('2026-Q3');

  // OKR Modal State
  const [showOkrModal, setShowOkrModal] = useState(false);
  const [editingOkr, setEditingOkr] = useState<ExecutiveOkr | null>(null);
  const [okrTitle, setOkrTitle] = useState('');
  const [okrCategory, setOkrCategory] = useState<ExecutiveOkr['category']>('financeiro');
  const [okrTarget, setOkrTarget] = useState('');
  const [okrCurrent, setOkrCurrent] = useState('');
  const [okrUnit, setOkrUnit] = useState('%');
  const [savingOkr, setSavingOkr] = useState(false);


  // Modals State
  const [showMinuteModal, setShowMinuteModal] = useState(false);
  const [minuteTitle, setMinuteTitle] = useState('');
  const [minuteDate, setMinuteDate] = useState(new Date().toISOString().split('T')[0]);
  const [minuteAttendees, setMinuteAttendees] = useState('');
  const [minuteContent, setMinuteContent] = useState('');
  const [minuteConfidentiality, setMinuteConfidentiality] = useState<
    ExecutiveMinute['confidentiality_level']
  >('restrito_diretoria');
  const [savingMinute, setSavingMinute] = useState(false);

  // Limit Modal State
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [limitCompanyId, setLimitCompanyId] = useState('');
  const [limitCategory, setLimitCategory] = useState('materiais');
  const [limitPurpose, setLimitPurpose] = useState('');
  const [limitAmount, setLimitAmount] = useState('');
  const [savingLimit, setSavingLimit] = useState(false);

  // Approval Modal State
  const [approvalPayment, setApprovalPayment] = useState<PaymentRequest | null>(null);
  const [approvalMode, setApprovalMode] = useState<'aprovar' | 'recusar'>('aprovar');
  const [savedSignature, setSavedSignature] = useState<EmployeeSignature | null>(null);
  const [useSavedSignature, setUseSavedSignature] = useState(true);
  const [customSignature, setCustomSignature] = useState<string | null>(null);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [approving, setApproving] = useState(false);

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
        { data: limitData },
      ] = await Promise.all([
        supabase.from('payment_requests').select(`
          *,
          creator:employees!created_by(*),
          splits:payment_request_splits(*, company:companies(*)),
          quotes:payment_request_quotes(*)
        `).order('created_at', { ascending: false }),
        supabase.from('companies').select('*').order('name'),
        supabase
          .from('executive_minutes')
          .select('*, creator:employees(*)')
          .order('meeting_date', { ascending: false }),
        supabase.from('store_budget_limits').select('*, company:companies(*)').order('created_at', { ascending: false }),
        supabase.from('executive_okrs').select('*, owner:employees(*), company:companies(*)').order('created_at', { ascending: false }),
      ]);

      if (payData) setPayments(payData as PaymentRequest[]);
      if (compData) {
        setCompanies(compData as Company[]);
        if (!limitCompanyId && compData.length > 0) {
          setLimitCompanyId(compData[0].id);
        }
      }
      if (minData) setMinutes(minData as ExecutiveMinute[]);
      if (limitData) setBudgetLimits(limitData as StoreBudgetLimit[]);
      
      const okrData = (arguments[0] as any)?.data || [];
      const { data: realOkrs } = await supabase.from('executive_okrs').select('*, owner:employees(*), company:companies(*)').order('created_at', { ascending: false });
      if (realOkrs && realOkrs.length > 0) {
        setOkrs(realOkrs as ExecutiveOkr[]);
      } else {
        setOkrs([
          {
            id: 'okr-1',
            cycle: '2026-Q3',
            title: 'Aumentar Faturamento Global das Lojas em 18%',
            category: 'financeiro',
            target_value: 18,
            current_value: 12.5,
            unit: '%',
            progress_percent: 70,
            status: 'no_prazo',
            created_at: new Date().toISOString(),
          },
          {
            id: 'okr-2',
            cycle: '2026-Q3',
            title: 'Expansão de Rede: Abertura de 2 Novas Filiais',
            category: 'expansao',
            target_value: 2,
            current_value: 1,
            unit: 'lojas',
            progress_percent: 50,
            status: 'no_prazo',
            created_at: new Date().toISOString(),
          },
          {
            id: 'okr-3',
            cycle: '2026-Q3',
            title: 'Redução de Tempo Médio de Atendimento no Suporte TI',
            category: 'operacoes',
            target_value: 15,
            current_value: 14,
            unit: 'min',
            progress_percent: 90,
            status: 'concluido',
            created_at: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      console.error('Erro ao carregar dados da Diretoria:', err);
    } finally {
      setLoading(false);
    }
  }, [limitCompanyId]);

  const resetOkrForm = () => {
    setEditingOkr(null);
    setOkrTitle('');
    setOkrCategory('financeiro');
    setOkrTarget('');
    setOkrCurrent('');
    setOkrUnit('%');
  };

  const closeOkrModal = () => {
    setShowOkrModal(false);
    resetOkrForm();
  };

  const openCreateOkr = () => {
    resetOkrForm();
    setShowOkrModal(true);
  };

  const openEditOkr = (okr: ExecutiveOkr) => {
    setEditingOkr(okr);
    setOkrTitle(okr.title);
    setOkrCategory(okr.category);
    setOkrTarget(String(okr.target_value));
    setOkrCurrent(String(okr.current_value));
    setOkrUnit(okr.unit);
    setShowOkrModal(true);
  };

  // Create OKR
  const handleCreateOkr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingOkr) {
      await handleEditOkr(e);
      return;
    }
    if (!okrTitle.trim() || !okrTarget) return;

    setSavingOkr(true);
    try {
      const { data, error } = await supabase
        .from('executive_okrs')
        .insert({
          cycle: selectedCycle,
          title: okrTitle.trim(),
          category: okrCategory,
          target_value: parseFloat(okrTarget),
          current_value: okrCurrent ? parseFloat(okrCurrent) : 0,
          unit: okrUnit,
          progress_percent: okrCurrent && okrTarget ? Math.min(100, Math.round((parseFloat(okrCurrent) / parseFloat(okrTarget)) * 100)) : 0,
          status: 'no_prazo',
        })
        .select('*, owner:employees(*), company:companies(*)')
        .single();

      if (error) throw error;

      setOkrs((prev) => [data as ExecutiveOkr, ...prev]);
      setShowOkrModal(false);
      setOkrTitle('');
      setOkrTarget('');
      setOkrCurrent('');
      alert('OKR Estratégico cadastrado com sucesso!');
    } catch (err: any) {
      alert('Erro ao cadastrar OKR: ' + err.message);
    } finally {
      setSavingOkr(false);
    }
  };

  const handleEditOkr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOkr || !okrTitle.trim() || !okrTarget) return;

    setSavingOkr(true);
    try {
      const targetValue = parseFloat(okrTarget);
      const currentValue = okrCurrent ? parseFloat(okrCurrent) : 0;
      const progressPercent = targetValue > 0
        ? Math.min(100, Math.max(0, Math.round((currentValue / targetValue) * 100)))
        : 0;
      const values = {
        title: okrTitle.trim(),
        category: okrCategory,
        target_value: targetValue,
        current_value: currentValue,
        unit: okrUnit.trim() || '%',
        progress_percent: progressPercent,
        status: progressPercent === 100 ? 'concluido' as const : 'no_prazo' as const,
        updated_at: new Date().toISOString(),
      };

      // Os cards de exemplo ainda nÃ£o existem no banco: ao editÃ¡-los, viram uma meta real.
      const isExample = editingOkr.id.startsWith('okr-');
      const { data, error } = isExample
        ? await supabase
            .from('executive_okrs')
            .insert({ ...values, cycle: editingOkr.cycle })
            .select('*, owner:employees(*), company:companies(*)')
            .single()
        : await supabase
            .from('executive_okrs')
            .update(values)
            .eq('id', editingOkr.id)
            .select('*, owner:employees(*), company:companies(*)')
            .single();

      if (error) throw error;
      setOkrs((prev) => prev.map((okr) => (okr.id === editingOkr.id ? data as ExecutiveOkr : okr)));
      closeOkrModal();
      alert('Meta atualizada com sucesso!');
    } catch (err: any) {
      alert('Erro ao atualizar a meta: ' + err.message);
    } finally {
      setSavingOkr(false);
    }
  };

  const handleDeleteOkr = async (okr: ExecutiveOkr) => {
    if (!window.confirm(`Excluir a meta "${okr.title}"? Esta aÃ§Ã£o nÃ£o pode ser desfeita.`)) return;

    try {
      if (!okr.id.startsWith('okr-')) {
        const { error } = await supabase.from('executive_okrs').delete().eq('id', okr.id);
        if (error) throw error;
      }
      setOkrs((prev) => prev.filter((item) => item.id !== okr.id));
    } catch (err: any) {
      alert('Erro ao excluir a meta: ' + err.message);
    }
  };

  // Update OKR progress
  const handleUpdateOkr = async (okrId: string, delta: number) => {
    const okr = okrs.find((o) => o.id === okrId);
    if (!okr) return;

    const newProgress = Math.min(100, Math.max(0, okr.progress_percent + delta));
    const newStatus = newProgress === 100 ? 'concluido' : 'no_prazo';

    try {
      await supabase
        .from('executive_okrs')
        .update({ progress_percent: newProgress, status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', okrId);

      setOkrs((prev) =>
        prev.map((o) => (o.id === okrId ? { ...o, progress_percent: newProgress, status: newStatus } : o))
      );
    } catch (err) {
      console.error('Erro ao atualizar progresso do OKR:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Realtime subscription for instant updates
  useEffect(() => {
    const channel = supabase
      .channel('executive-live-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_requests' }, () => {
        loadData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'store_budget_limits' }, () => {
        loadData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadData]);

  // Load user signature
  useEffect(() => {
    (async () => {
      if (!currentEmployee) return;
      const { data } = await supabase
        .from('employee_signatures')
        .select('*')
        .eq('employee_id', currentEmployee.id)
        .maybeSingle();

      if (data && data.signature_data) {
        setSavedSignature(data as EmployeeSignature);
        setUseSavedSignature(true);
      } else {
        setUseSavedSignature(false);
      }
    })();
  }, [currentEmployee]);

  // Filtered Payments by Company
  const filteredPayments = useMemo(() => {
    if (selectedCompanyId === 'todos') return payments;
    return payments.filter((p) => {
      return p.splits && p.splits.some((s) => s.company_id === selectedCompanyId);
    });
  }, [payments, selectedCompanyId]);

  // KPI Calculations
  const openBudgetRequests = filteredPayments.filter((p) => p.status === 'pendente_aprovacao');
  const openBudgetAmount = openBudgetRequests.reduce((acc, p) => {
    if (selectedCompanyId === 'todos') return acc + Number(p.total_amount || 0);
    const storeSplit = p.splits?.find((s) => s.company_id === selectedCompanyId);
    return acc + (storeSplit ? Number(storeSplit.amount || 0) : Number(p.total_amount || 0));
  }, 0);

  const approvedBudgetRequests = filteredPayments.filter((p) => p.status === 'aprovado');
  const approvedBudgetAmount = approvedBudgetRequests.reduce((acc, p) => {
    if (selectedCompanyId === 'todos') return acc + Number(p.total_amount || 0);
    const storeSplit = p.splits?.find((s) => s.company_id === selectedCompanyId);
    return acc + (storeSplit ? Number(storeSplit.amount || 0) : Number(p.total_amount || 0));
  }, 0);

  const paidBudgetRequests = filteredPayments.filter((p) => p.status === 'pago');
  const paidBudgetAmount = paidBudgetRequests.reduce((acc, p) => {
    if (selectedCompanyId === 'todos') return acc + Number(p.total_amount || 0);
    const storeSplit = p.splits?.find((s) => s.company_id === selectedCompanyId);
    return acc + (storeSplit ? Number(storeSplit.amount || 0) : Number(p.total_amount || 0));
  }, 0);

  const totalBudgetAmount = openBudgetAmount + approvedBudgetAmount + paidBudgetAmount;

  // Monthly spent per limit
  const currentMonthLimits = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    return budgetLimits.map((limit) => {
      // Sum all requests in current month for this company and category
      const monthSpend = payments
        .filter((p) => {
          const pDate = new Date(p.created_at);
          const isThisMonth = pDate.getFullYear() === currentYear && pDate.getMonth() === currentMonth;
          const isCategory = limit.category === 'geral' || p.category === limit.category;
          const isCompany = p.splits?.some((s) => s.company_id === limit.company_id);
          const isNotRejected = p.status !== 'rejeitado' && p.status !== 'cancelado';
          return isThisMonth && isCategory && isCompany && isNotRejected;
        })
        .reduce((acc, p) => {
          const split = p.splits?.find((s) => s.company_id === limit.company_id);
          return acc + (split ? Number(split.amount || 0) : Number(p.total_amount || 0));
        }, 0);

      const percentage = limit.monthly_limit > 0 ? (monthSpend / Number(limit.monthly_limit)) * 100 : 0;
      const isExceeded = monthSpend > Number(limit.monthly_limit);
      const isNearThreshold = percentage >= Number(limit.alert_threshold_percentage || 80);

      return {
        ...limit,
        monthSpend,
        percentage,
        isExceeded,
        isNearThreshold,
      };
    });
  }, [budgetLimits, payments]);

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

  // Create Budget Limit
  const handleCreateLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !limitCompanyId || !limitAmount || !limitPurpose.trim()) return;
    setSavingLimit(true);

    try {
      const { error } = await supabase.from('store_budget_limits').insert({
        company_id: limitCompanyId,
        category: limitCategory,
        purpose_name: limitPurpose.trim(),
        monthly_limit: Number(limitAmount),
        alert_threshold_percentage: 80.0,
        requires_board_approval: true,
        active: true,
        created_by: currentEmployee.id,
      });

      if (error) throw error;

      alert('Teto orçamentário configurado com sucesso!');
      setShowLimitModal(false);
      setLimitPurpose('');
      setLimitAmount('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao configurar teto orçamentário: ' + err.message);
    } finally {
      setSavingLimit(false);
    }
  };

  // Delete Limit
  const handleDeleteLimit = async (id: string) => {
    if (!confirm('Deseja remover este teto orçamentário?')) return;
    await supabase.from('store_budget_limits').delete().eq('id', id);
    loadData();
  };

  const openApproval = (payment: PaymentRequest, mode: 'aprovar' | 'recusar') => {
    setApprovalMode(mode);
    setApprovalNotes('');
    setApprovalPayment(payment);
  };

  // Executive Direct Approval
  const handleDirectApprove = async () => {
    if (!approvalPayment || !currentEmployee) return;
    const finalSig = useSavedSignature ? savedSignature?.signature_data : customSignature;

    if (!finalSig) {
      alert('Por favor assine digitalmente para autorizar este orçamento.');
      return;
    }

    setApproving(true);
    try {
      await supabase
        .from('payment_requests')
        .update({
          status: 'aprovado',
          approved_by: currentEmployee.id,
          approved_at: new Date().toISOString(),
          approval_signature: finalSig,
          approval_notes: approvalNotes.trim() || 'Aprovado pela Diretoria Executiva',
          locked: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', approvalPayment.id);

      await supabase.from('payment_request_logs').insert({
        payment_request_id: approvalPayment.id,
        employee_id: currentEmployee.id,
        action: 'aprovacao',
        title: 'Aprovado pela Diretoria',
        description: `${currentEmployee.name} aprovou formalmente o orçamento em deliberação executiva.`,
      });

      // Notify payer
      if (approvalPayment.payer_id) {
        await supabase.from('notifications').insert({
          employee_id: approvalPayment.payer_id,
          type: 'payment',
          title: `Orçamento Aprovado pela Diretoria: ${approvalPayment.title}`,
          subtitle: `Autorizado por ${currentEmployee.name}. Liberado para liquidação!`,
          target_view: 'payments',
          read: false,
          metadata: { payment_id: approvalPayment.id, action: 'pay' },
        });
      }

      alert('Orçamento autorizado e assinado com sucesso!');
      setApprovalPayment(null);
      loadData();
    } catch (err: any) {
      alert('Erro ao aprovar: ' + err.message);
    } finally {
      setApproving(false);
    }
  };

  const handleDirectReject = async () => {
    if (!approvalPayment || !currentEmployee) return;
    if (!approvalNotes.trim()) {
      alert('Informe o motivo da recusa.');
      return;
    }

    setApproving(true);
    try {
      const { error } = await supabase
        .from('payment_requests')
        .update({
          status: 'rejeitado',
          rejection_reason: approvalNotes.trim(),
          locked: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', approvalPayment.id);

      if (error) throw error;

      await supabase.from('payment_request_logs').insert({
        payment_request_id: approvalPayment.id,
        employee_id: currentEmployee.id,
        action: 'rejeicao',
        title: 'Orçamento recusado pela Diretoria',
        description: `${currentEmployee.name} recusou o orçamento. Motivo: ${approvalNotes.trim()}`,
      });

      if (approvalPayment.created_by) {
        await supabase.from('notifications').insert({
          employee_id: approvalPayment.created_by,
          type: 'payment',
          title: `Orçamento recusado pela Diretoria: ${approvalPayment.title}`,
          subtitle: `Motivo: ${approvalNotes.trim()}`,
          target_view: 'payments',
          read: false,
          metadata: { payment_id: approvalPayment.id, action: 'rejected' },
        });
      }

      alert('Orçamento recusado.');
      setApprovalPayment(null);
      loadData();
    } catch (err: any) {
      alert('Erro ao recusar: ' + err.message);
    } finally {
      setApproving(false);
    }
  };

  if (!canViewExecutive) {
    return (
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-2xl max-w-lg mx-auto my-12 space-y-3">
        <Lock className="w-12 h-12 text-red-400 mx-auto opacity-70" />
        <h2 className="text-xl font-bold text-white">Acesso Restrito à Diretoria</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          Este módulo contém informações confidenciais, relatórios executivos de orçamento, alçadas e atas de deliberações estratégicas da alta administração.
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
            Painel da Diretoria, Orçamentos & Governança
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Visão executiva em tempo real: orçamentos em aberto, aprovados, valores pagos e controle de limites por loja.
          </p>
        </div>

        {/* Global Store Filter */}
        <div className="flex items-center gap-2 bg-[#0b1428] border border-[#172545] p-2 rounded-2xl">
          <Building2 className="w-4 h-4 text-indigo-400 ml-1" />
          <span className="text-xs text-slate-300 font-semibold">Loja / Unidade:</span>
          <select
            value={selectedCompanyId}
            onChange={(e) => setSelectedCompanyId(e.target.value)}
            className="px-3 py-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-indigo-500 font-bold"
          >
            <option value="todos">🌐 Todas as Lojas (Consolidado)</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.code ? `(${c.code})` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#172545] pb-2 overflow-x-auto no-scrollbar flex-nowrap">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 cursor-pointer ${
            activeTab === 'dashboard'
              ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Visão Geral & Orçamentos</span>
        </button>

        <button
          onClick={() => setActiveTab('okrs')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 cursor-pointer ${
            activeTab === 'okrs'
              ? 'bg-purple-600/20 text-purple-400 border border-purple-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Target className="w-4 h-4" />
          <span>OKRs & Metas Estratégicas</span>
          <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 text-xs font-bold">
            {okrs.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('limites')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 cursor-pointer ${
            activeTab === 'limites'
              ? 'bg-amber-600/20 text-amber-400 border border-amber-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Limites de Custo por Loja (Alçadas)</span>
          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold">
            {budgetLimits.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('aprovacoes')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 cursor-pointer ${
            activeTab === 'aprovacoes'
              ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Aprovações Estratégicas</span>
          {openBudgetRequests.length > 0 && (
            <span className="flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span className="px-1.5 py-0.2 rounded-full bg-red-500 text-white text-xs font-extrabold shadow-sm">
                {openBudgetRequests.length}
              </span>
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('atas')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 cursor-pointer ${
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
      </div>

      {/* Content */}
      {loading ? (
        <div className="text-center py-20 text-slate-500">Carregando dados da Diretoria...</div>
      ) : activeTab === 'dashboard' ? (
        /* TAB 1: VISÃO GERAL & ORÇAMENTOS */
        <div className="space-y-6">
          {/* 3 Real-time Budget Metric Cards (Requisito 6) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
            {/* Card 1: Orçamentos em Aberto */}
            <div className="bg-[#0b1428] rounded-xl sm:rounded-2xl border border-amber-500/30 p-3.5 sm:p-6 shadow-xl relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5 truncate">
                  <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> Em Aberto
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] sm:text-xs font-bold shrink-0">
                  {openBudgetRequests.length}
                </span>
              </div>
              <p className="text-xl sm:text-3xl font-black text-white mt-1.5 sm:mt-3">
                {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(openBudgetAmount)}
              </p>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 sm:mt-1 truncate">
                Aguardando aprovação
              </p>
            </div>

            {/* Card 2: Orçamentos Aprovados */}
            <div className="bg-[#0b1428] rounded-xl sm:rounded-2xl border border-blue-500/30 p-3.5 sm:p-6 shadow-xl relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-bold text-blue-400 uppercase tracking-wider flex items-center gap-1.5 truncate">
                  <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> Aprovados
                </span>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-[10px] sm:text-xs font-bold shrink-0">
                  {approvedBudgetRequests.length}
                </span>
              </div>
              <p className="text-xl sm:text-3xl font-black text-white mt-1.5 sm:mt-3">
                {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(approvedBudgetAmount)}
              </p>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 sm:mt-1 truncate">
                Aguardando pagamento
              </p>
            </div>

            {/* Card 3: Valor Pago */}
            <div className="bg-[#0b1428] rounded-xl sm:rounded-2xl border border-emerald-500/30 p-3.5 sm:p-6 shadow-xl relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5 truncate">
                  <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> Total Pago
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] sm:text-xs font-bold shrink-0">
                  {paidBudgetRequests.length}
                </span>
              </div>
              <p className="text-xl sm:text-3xl font-black text-emerald-400 mt-1.5 sm:mt-3">
                {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(paidBudgetAmount)}
              </p>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 sm:mt-1 truncate">
                Total liquidado
              </p>
            </div>
          </div>

          {/* Quick List of Recent Budgets */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Receipt className="w-5 h-5 text-indigo-400" />
                Orçamentos Recentes ({selectedCompanyId === 'todos' ? 'Todas as Lojas' : companies.find(c => c.id === selectedCompanyId)?.name})
              </h3>
            </div>

            <div className="divide-y divide-[#172545] max-h-80 overflow-y-auto pr-1">
              {filteredPayments.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-6">Nenhum orçamento para esta visualização.</p>
              ) : (
                filteredPayments.slice(0, 10).map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          p.status === 'pago'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : p.status === 'aprovado'
                            ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                            : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        }`}>
                          {p.status === 'pago' ? 'PAGO' : p.status === 'aprovado' ? 'APROVADO' : 'EM ABERTO'}
                        </span>
                        <h4 className="text-sm font-bold text-white">{p.title}</h4>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Solicitante: <strong className="text-slate-200">{p.creator?.name}</strong> • Vencimento: {new Date(p.due_date).toLocaleDateString('pt-BR')}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm font-black text-emerald-400">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(p.total_amount)}
                      </p>
                      {p.quotes && p.quotes.length > 1 && (
                        <span className="text-[10px] text-indigo-400">{p.quotes.length} cotações</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : activeTab === 'okrs' ? (
        /* TAB: OKRS & METAS ESTRATÉGICAS */
        <div className="space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Target className="w-5 h-5 text-purple-400" />
                Objetivos & Resultados-Chave (OKRs Corporativos)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Metas trimestrais de crescimento, expansão, satisfação de clientes e eficiência operacional.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={selectedCycle}
                onChange={(e) => setSelectedCycle(e.target.value)}
                className="px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-bold text-slate-100 focus:outline-none focus:border-purple-500"
              >
                <option value="2026-Q1">Ciclo 2026 — 1º Trimestre (Q1)</option>
                <option value="2026-Q2">Ciclo 2026 — 2º Trimestre (Q2)</option>
                <option value="2026-Q3">Ciclo 2026 — 3º Trimestre (Q3)</option>
                <option value="2026-Q4">Ciclo 2026 — 4º Trimestre (Q4)</option>
                <option value="2026-ANUAL">Meta Anual Consolidada 2026</option>
              </select>

              {canManageExecutive && (
                <button
                  onClick={openCreateOkr}
                  className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl font-bold text-xs shadow-lg shadow-purple-600/30 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Novo OKR Estratégico
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {okrs.map((okr) => (
              <div
                key={okr.id}
                className="bg-[#0b1428] border border-[#172545] rounded-2xl p-5 shadow-xl space-y-4 hover:border-purple-500/40 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-purple-500/10 text-purple-400 border border-purple-500/20">
                      {okr.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        okr.status === 'concluido'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                      }`}
                    >
                      {okr.status === 'concluido' ? 'Concluído 🎉' : 'No Prazo'}
                    </span>
                  </div>

                  <h4 className="text-base font-bold text-white mt-2">{okr.title}</h4>

                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-xs text-slate-400">Meta:</span>
                    <span className="font-mono text-sm font-bold text-white">
                      {okr.current_value} / {okr.target_value} {okr.unit}
                    </span>
                  </div>

                  <div className="space-y-1 mt-2">
                    <div className="flex justify-between text-[11px] text-slate-400">
                      <span>Progresso Atingido</span>
                      <span className="font-bold text-purple-300">{okr.progress_percent}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#070d1e] overflow-hidden border border-[#1e2d54]">
                      <div
                        className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full transition-all"
                        style={{ width: `${okr.progress_percent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {canManageExecutive && (
                  <div className="pt-3 border-t border-[#172545] flex items-center justify-between text-xs">
                    <span className="text-slate-500 text-[11px]">Ajustar:</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleUpdateOkr(okr.id, -10)}
                        className="px-2 py-1 bg-[#070d1e] border border-[#1e2d54] rounded-lg text-slate-300 hover:text-white"
                      >
                        -10%
                      </button>
                      <button
                        onClick={() => handleUpdateOkr(okr.id, +10)}
                        className="px-2 py-1 bg-[#070d1e] border border-[#1e2d54] rounded-lg text-slate-300 hover:text-white"
                      >
                        +10%
                      </button>
                      <button
                        onClick={() => handleUpdateOkr(okr.id, 100 - okr.progress_percent)}
                        className="px-2.5 py-1 bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 rounded-lg font-bold"
                      >
                        100%
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditOkr(okr)}
                        aria-label={`Editar meta: ${okr.title}`}
                        title="Editar meta"
                        className="p-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-lg text-slate-300 hover:text-purple-300 hover:border-purple-500/50"
                      >
                        <PenLine className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOkr(okr)}
                        aria-label={`Excluir meta: ${okr.title}`}
                        title="Excluir meta"
                        className="p-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-lg text-slate-300 hover:text-red-300 hover:border-red-500/50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : activeTab === 'limites' ? (
        /* TAB 2: LIMITES DE CUSTO POR LOJA & ALÇADAS (Requisito 8) */
        <div className="space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Sliders className="w-5 h-5 text-amber-400" />
                Tetos Orçamentários por Loja & Finalidade
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Defina limites máximos de gastos mensais por loja e finalidade (ex: Limpeza + Água + Café = R$ 500/mês). Qualquer orçamento acima do teto exigirá autorização da Diretoria.
              </p>
            </div>

            {canManageExecutive && (
              <button
                onClick={() => setShowLimitModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white rounded-xl font-bold text-xs shadow-lg shadow-amber-600/30 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Definir Novo Teto Orçamentário
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {currentMonthLimits.length === 0 ? (
              <div className="col-span-2 bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
                <Sliders className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
                <p className="text-slate-400 text-sm">Nenhum teto orçamentário configurado ainda.</p>
                <p className="text-xs text-slate-500 mt-1">Clique no botão acima para definir limites de gastos por loja.</p>
              </div>
            ) : (
              currentMonthLimits.map((limit) => (
                <div
                  key={limit.id}
                  className={`bg-[#0b1428] rounded-2xl border p-5 shadow-xl space-y-4 transition-all ${
                    limit.isExceeded
                      ? 'border-red-500/70 shadow-red-950/20'
                      : limit.isNearThreshold
                      ? 'border-amber-500/70 shadow-amber-950/20'
                      : 'border-[#172545]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#121f3f] text-indigo-300 border border-[#1e2d54]">
                        {limit.company?.name || 'Loja'}
                      </span>
                      <h4 className="text-base font-bold text-white mt-1.5">{limit.purpose_name}</h4>
                      <span className="text-xs text-slate-400">Categoria: {limit.category}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {limit.isExceeded ? (
                        <span className="px-2.5 py-1 rounded-full bg-red-950 text-red-400 border border-red-800 text-[10px] font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> LIMITE ESTOURADO
                        </span>
                      ) : limit.isNearThreshold ? (
                        <span className="px-2.5 py-1 rounded-full bg-amber-950 text-amber-400 border border-amber-800 text-[10px] font-bold">
                          ATENÇÃO ({limit.percentage.toFixed(0)}%)
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">
                          DENTRO DO LIMITE
                        </span>
                      )}

                      {canManageExecutive && (
                        <button
                          onClick={() => handleDeleteLimit(limit.id)}
                          className="p-1.5 text-slate-500 hover:text-red-400 rounded-lg transition-colors"
                          title="Excluir Limite"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-300">
                        Gasto no Mês: <strong className="text-white">R$ {limit.monthSpend.toFixed(2)}</strong>
                      </span>
                      <span className="text-slate-400">
                        Teto: <strong className="text-emerald-400">R$ {Number(limit.monthly_limit).toFixed(2)}</strong>
                      </span>
                    </div>
                    <div className="w-full bg-[#070d1e] h-3 rounded-full overflow-hidden border border-[#1e2d54]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          limit.isExceeded
                            ? 'bg-gradient-to-r from-red-600 to-rose-500'
                            : limit.isNearThreshold
                            ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                            : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                        }`}
                        style={{ width: `${Math.min(limit.percentage, 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : activeTab === 'aprovacoes' ? (
        /* TAB 3: APROVAÇÕES ESTRATÉGICAS */
        <div className="space-y-4">
          {openBudgetRequests.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm">Nenhuma aprovação estratégica pendente no momento.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {openBudgetRequests.map((p) => (
                <div
                  key={p.id}
                  className={`bg-[#0b1428] rounded-2xl border p-5 shadow-xl space-y-3 ${
                    p.exceeds_budget_limit ? 'border-amber-500/60' : 'border-[#172545]'
                  }`}
                >
                  {p.exceeds_budget_limit && (
                    <div className="px-3 py-1 bg-amber-950/80 border border-amber-700/60 rounded-xl text-xs text-amber-300 flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                        Ultrapassou o Teto da Loja — Exige Autorização Especial da Diretoria
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-4 flex-wrap">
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

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-lg font-extrabold text-emerald-400">
                          R$ {p.total_amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </p>
                        <span className="text-[10px] font-semibold text-slate-400">
                          {p.payment_method.toUpperCase()}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openApproval(p, 'recusar')}
                          className="px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Recusar
                        </button>
                        <button
                          onClick={() => openApproval(p, 'aprovar')}
                          className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold shadow transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <PenLine className="w-3.5 h-3.5" /> Aprovar Agora
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Competing quotes preview */}
                  {p.quotes && p.quotes.length > 0 && (
                    <div className="pt-2 border-t border-[#172545] flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] text-slate-400 font-semibold">Cotações:</span>
                      {p.quotes.map((q, idx) => (
                        <span
                          key={idx}
                          className={`text-[10px] px-2.5 py-1 rounded-lg border ${
                            q.is_selected
                              ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700 font-bold'
                              : 'bg-[#070d1e] text-slate-300 border-[#1e2d54]'
                          }`}
                        >
                          {q.supplier_name}: R$ {Number(q.amount).toFixed(2)} {q.is_selected && '★'}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* TAB 4: ATAS CONFIDENCIAIS */
        <div className="space-y-4">
          <div className="flex justify-end">
            {canManageExecutive && (
              <button
                onClick={() => setShowMinuteModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white rounded-xl font-medium shadow transition-all text-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Nova Ata de Reunião
              </button>
            )}
          </div>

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
      )}

      {/* Modal: Definir Teto Orçamentário (Alçada) */}
      {showLimitModal && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowLimitModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#172545]">
              <h2 className="text-base font-bold text-white flex items-center gap-2 text-amber-400">
                <Sliders className="w-5 h-5" />
                Configurar Teto Orçamentário
              </h2>
              <button onClick={() => setShowLimitModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLimit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Loja / Unidade</label>
                <select
                  value={limitCompanyId}
                  onChange={(e) => setLimitCompanyId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Finalidade / Descrição do Limite</label>
                <input
                  type="text"
                  value={limitPurpose}
                  onChange={(e) => setLimitPurpose(e.target.value)}
                  required
                  placeholder="Ex: Compra de produto de limpeza + Água + Café"
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Categoria</label>
                  <select
                    value={limitCategory}
                    onChange={(e) => setLimitCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="materiais">Limpeza & Copa</option>
                    <option value="fornecedor">Fornecedores / Compras</option>
                    <option value="servico">Serviços</option>
                    <option value="manutencao">Manutenção</option>
                    <option value="geral">Geral (Todos os Custos)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Limite Mensal (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={limitAmount}
                    onChange={(e) => setLimitAmount(e.target.value)}
                    required
                    placeholder="500,00"
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-bold text-emerald-400 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowLimitModal(false)}
                  className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingLimit}
                  className="px-5 py-2 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white rounded-xl text-xs font-bold shadow-md transition-all disabled:opacity-50"
                >
                  {savingLimit ? 'Salvando...' : 'Salvar Teto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Direct Executive Approval */}
      {approvalPayment && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setApprovalPayment(null)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#172545]">
              <h2 className="text-base font-bold text-white flex items-center gap-2 text-emerald-400">
                <ShieldCheck className="w-5 h-5" />
                Aprovação Executiva da Diretoria
              </h2>
              <button onClick={() => setApprovalPayment(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs space-y-1">
              <p className="text-white font-bold">{approvalPayment.title}</p>
              <p className="text-slate-400">
                Valor: <strong className="text-emerald-400 font-bold">R$ {approvalPayment.total_amount.toFixed(2)}</strong> • Solicitante: {approvalPayment.creator?.name}
              </p>
            </div>

            {/* Signature */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-300">Assinatura do Diretor</label>
                {savedSignature && (
                  <button
                    type="button"
                    onClick={() => setUseSavedSignature(!useSavedSignature)}
                    className="text-[11px] text-blue-400 font-semibold"
                  >
                    {useSavedSignature ? 'Desenhar outra' : 'Usar assinatura salva'}
                  </button>
                )}
              </div>

              {useSavedSignature && savedSignature ? (
                <div className="bg-white rounded-xl p-2 flex items-center justify-center">
                  <img src={savedSignature.signature_data} alt="Assinatura" className="max-h-16" />
                </div>
              ) : (
                <SignaturePad
                  onSave={(data) => setCustomSignature(data)}
                  onCancel={() => setCustomSignature(null)}
                  initialName={currentEmployee?.name}
                />
              )}

              <input
                type="text"
                value={approvalNotes}
                onChange={(e) => setApprovalNotes(e.target.value)}
                placeholder="Parecer ou notas da Diretoria (Opcional)"
                className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#172545]">
              <button
                type="button"
                onClick={() => setApprovalPayment(null)}
                className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDirectApprove}
                disabled={approving || (!useSavedSignature && !customSignature)}
                className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold shadow-md transition-all disabled:opacity-50 cursor-pointer"
              >
                {approving ? 'Gravando...' : 'Confirmar Aprovação'}
              </button>
            </div>
          </div>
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

      {/* Modal: Novo OKR Estratégico */}
      {showOkrModal && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={closeOkrModal}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#172545]">
              <h2 className="text-base font-bold text-white flex items-center gap-2 text-purple-400">
                <Target className="w-5 h-5" />
                {editingOkr ? 'Editar meta estratégica' : `Novo OKR estratégico (${selectedCycle})`}
              </h2>
              <button onClick={closeOkrModal} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOkr} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Título do Objetivo / Meta *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Aumentar Faturamento Global em 20%"
                  value={okrTitle}
                  onChange={(e) => setOkrTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Categoria</label>
                  <select
                    value={okrCategory}
                    onChange={(e) => setOkrCategory(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                  >
                    <option value="financeiro">Financeiro</option>
                    <option value="expansao">Expansão</option>
                    <option value="clientes">Clientes</option>
                    <option value="pessoas">Pessoas</option>
                    <option value="operacoes">Operações</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Unidade de Medida</label>
                  <input
                    type="text"
                    value={okrUnit}
                    onChange={(e) => setOkrUnit(e.target.value)}
                    placeholder="%, R$, lojas, min..."
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                  >
                  </input>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Meta Alvo *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="Ex: 100"
                    value={okrTarget}
                    onChange={(e) => setOkrTarget(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Valor Atual Inicial</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="Ex: 0"
                    value={okrCurrent}
                    onChange={(e) => setOkrCurrent(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={closeOkrModal}
                  className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingOkr}
                  className="px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-purple-600/30 transition-all disabled:opacity-50"
                >
                  {savingOkr ? 'Salvando...' : editingOkr ? 'Salvar alterações' : 'Criar OKR'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
