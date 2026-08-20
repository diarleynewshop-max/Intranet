import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Search,
  Filter,
  Receipt,
  DollarSign,
  Calendar,
  Building2,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  FileText,
  Upload,
  Download,
  Copy,
  Check,
  X,
  ChevronDown,
  ChevronRight,
  PenLine,
  Send,
  MessageSquare,
  Printer,
  Trash2,
  ExternalLink,
  Users,
  Eye,
  CreditCard,
  QrCode,
  Sparkles,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type Company,
  type PaymentRequest,
  type PaymentRequestSplit,
  type PaymentRequestStakeholder,
  type PaymentRequestComment,
  type PaymentCategory,
  type PaymentMethod,
  type PaymentRequestStatus,
  type EmployeeSignature,
  paymentStatusLabels,
  paymentStatusColors,
  paymentCategoryLabels,
  paymentMethodLabels,
} from '@/lib/supabase';
import { SignaturePad } from '@/components/SignaturePad';
import { hasPermission } from '@/lib/permissions';

interface PaymentsProps {
  currentEmployee: Employee | null;
  employees: Employee[];
  initialSelectedId?: string | null;
}

export function Payments({ currentEmployee, employees, initialSelectedId }: PaymentsProps) {
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [companyFilter, setCompanyFilter] = useState<string>('todos');
  const [tabFilter, setTabFilter] = useState<'all' | 'my_requests' | 'my_approvals' | 'my_payments'>('all');

  // Modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingPayment, setEditingPayment] = useState<PaymentRequest | null>(null);
  const [approvalModalPayment, setApprovalModalPayment] = useState<PaymentRequest | null>(null);
  const [executionModalPayment, setExecutionModalPayment] = useState<PaymentRequest | null>(null);
  const [detailsModalPayment, setDetailsModalPayment] = useState<PaymentRequest | null>(null);

  // Load companies & payments
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Load companies
      const { data: compData } = await supabase.from('companies').select('*').order('name');
      if (compData) setCompanies(compData as Company[]);

      // 2. Load payment requests with relations
      const { data: payData, error: payError } = await supabase
        .from('payment_requests')
        .select(`
          *,
          creator:employees!created_by(*),
          approver:employees!approver_id(*),
          payer:employees!payer_id(*),
          approver_user:employees!approved_by(*),
          payer_user:employees!paid_by(*),
          splits:payment_request_splits(*, company:companies(*)),
          stakeholders:payment_request_stakeholders(*, employee:employees(*)),
          comments:payment_request_comments(*, employee:employees(*))
        `)
        .order('created_at', { ascending: false });

      if (!payError && payData) {
        setPayments(payData as PaymentRequest[]);
      }
    } catch (err) {
      console.error('Erro ao carregar dados de pagamentos:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Deep linking when initialSelectedId is provided (e.g. from notification)
  useEffect(() => {
    if (initialSelectedId && payments.length > 0) {
      const match = payments.find((p) => p.id === initialSelectedId);
      if (match) {
        setDetailsModalPayment(match);
      }
    }
  }, [initialSelectedId, payments]);

  // Filtered Payments
  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      // Text Search
      const searchLower = search.toLowerCase();
      const matchSearch =
        !search.trim() ||
        p.title.toLowerCase().includes(searchLower) ||
        (p.description && p.description.toLowerCase().includes(searchLower)) ||
        (p.pix_key && p.pix_key.toLowerCase().includes(searchLower)) ||
        (p.barcode && p.barcode.includes(searchLower)) ||
        (p.creator?.name && p.creator.name.toLowerCase().includes(searchLower));

      // Status Filter
      const matchStatus = statusFilter === 'todos' || p.status === statusFilter;

      // Company Filter (via splits)
      const matchCompany =
        companyFilter === 'todos' ||
        Boolean(p.splits && p.splits.some((s) => s.company_id === companyFilter));

      // Tab filter
      let matchTab = true;
      if (tabFilter === 'my_requests') {
        matchTab = p.created_by === currentEmployee?.id;
      } else if (tabFilter === 'my_approvals') {
        matchTab = Boolean(
          (p.approver_id === currentEmployee?.id ||
            p.stakeholders?.some((st) => st.employee_id === currentEmployee?.id && st.role_in_payment === 'approver')) &&
            p.status === 'pendente_aprovacao'
        );
      } else if (tabFilter === 'my_payments') {
        matchTab = Boolean(
          (p.payer_id === currentEmployee?.id ||
            p.stakeholders?.some((st) => st.employee_id === currentEmployee?.id && st.role_in_payment === 'payer')) &&
            p.status === 'aprovado'
        );
      }

      return Boolean(matchSearch && matchStatus && matchCompany && matchTab);
    });
  }, [payments, search, statusFilter, companyFilter, tabFilter, currentEmployee]);

  // Metrics
  const metrics = useMemo(() => {
    const pendingApproval = payments.filter((p) => p.status === 'pendente_aprovacao');
    const pendingPayment = payments.filter((p) => p.status === 'aprovado');
    const paid = payments.filter((p) => p.status === 'pago');

    const totalPendingApprovalValue = pendingApproval.reduce((acc, p) => acc + Number(p.total_amount || 0), 0);
    const totalPendingPaymentValue = pendingPayment.reduce((acc, p) => acc + Number(p.total_amount || 0), 0);
    const totalPaidValue = paid.reduce((acc, p) => acc + Number(p.total_amount || 0), 0);

    return {
      pendingApprovalCount: pendingApproval.length,
      pendingApprovalValue: totalPendingApprovalValue,
      pendingPaymentCount: pendingPayment.length,
      pendingPaymentValue: totalPendingPaymentValue,
      paidCount: paid.length,
      paidValue: totalPaidValue,
      totalCount: payments.length,
    };
  }, [payments]);

  // Format currency
  const formatMoney = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
  };

  // Delete payment
  const handleDeletePayment = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Tem certeza que deseja excluir esta solicitação de pagamento?')) return;
    try {
      await supabase.from('payment_requests').delete().eq('id', id);
      loadData();
    } catch (err) {
      console.error('Erro ao excluir:', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-emerald-400 text-xs font-semibold mb-2">
            <Receipt className="w-3.5 h-3.5" />
            <span>Módulo Financeiro & Orçamentos</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Pagamentos & Orçamentos
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Envie orçamentos com rateio por loja, aprove com assinatura digital e acompanhe comprovantes de liquidação.
          </p>
        </div>

        <button
          onClick={() => {
            setEditingPayment(null);
            setShowFormModal(true);
          }}
          className="flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-bold text-sm shadow-lg shadow-emerald-600/30 transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Novo Orçamento / Pagamento
        </button>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0b1428] rounded-2xl p-5 border border-[#172545] shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Pendente Aprovação
            </span>
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-white mt-3">
            {formatMoney(metrics.pendingApprovalValue)}
          </p>
          <p className="text-xs text-amber-400/90 mt-1 font-medium">
            {metrics.pendingApprovalCount} solicitação(ões) aguardando assinatura
          </p>
        </div>

        <div className="bg-[#0b1428] rounded-2xl p-5 border border-[#172545] shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Aguardando Pagamento
            </span>
            <div className="p-2 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-white mt-3">
            {formatMoney(metrics.pendingPaymentValue)}
          </p>
          <p className="text-xs text-blue-400/90 mt-1 font-medium">
            {metrics.pendingPaymentCount} aprovada(s) para liquidação
          </p>
        </div>

        <div className="bg-[#0b1428] rounded-2xl p-5 border border-[#172545] shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Total Pago & Liquidado
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-white mt-3">
            {formatMoney(metrics.paidValue)}
          </p>
          <p className="text-xs text-emerald-400/90 mt-1 font-medium">
            {metrics.paidCount} comprovante(s) emitidos
          </p>
        </div>

        <div className="bg-[#0b1428] rounded-2xl p-5 border border-[#172545] shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Total Geral de Solicitações
            </span>
            <div className="p-2 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-white mt-3">
            {metrics.totalCount}
          </p>
          <p className="text-xs text-purple-400/90 mt-1 font-medium">
            Registradas na plataforma Órbita
          </p>
        </div>
      </div>

      {/* Tabs & Search & Filters */}
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 shadow-xl space-y-4">
        {/* Quick Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[#172545]">
          <button
            onClick={() => setTabFilter('all')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              tabFilter === 'all'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#121f3f]'
            }`}
          >
            Todos os Pagamentos
          </button>
          <button
            onClick={() => setTabFilter('my_requests')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              tabFilter === 'my_requests'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#121f3f]'
            }`}
          >
            Minhas Solicitações
          </button>
          <button
            onClick={() => setTabFilter('my_approvals')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
              tabFilter === 'my_approvals'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#121f3f]'
            }`}
          >
            <PenLine className="w-3.5 h-3.5" />
            Minhas Aprovações Pendentes
          </button>
          <button
            onClick={() => setTabFilter('my_payments')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
              tabFilter === 'my_payments'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-[#121f3f]'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Meus Pagamentos a Efetuar
          </button>
        </div>

        {/* Search and Dropdowns */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, fornecedor, PIX, código de barras..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500 transition-all"
            >
              <option value="todos">Todos os Status</option>
              <option value="pendente_aprovacao">Pendente de Aprovação</option>
              <option value="aprovado">Aprovado (Aguardando Pagamento)</option>
              <option value="pago">Pago & Liquidado</option>
              <option value="rejeitado">Rejeitado</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="w-full px-3 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500 transition-all"
            >
              <option value="todos">Todas as Lojas / Filiais</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.code ? `(${c.code})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Payment Requests List */}
      {loading ? (
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-16 text-center shadow-xl">
          <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-400 text-sm font-medium">Carregando solicitações de pagamento...</p>
        </div>
      ) : filteredPayments.length === 0 ? (
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-16 text-center shadow-xl">
          <Receipt className="w-16 h-16 text-slate-600 mx-auto mb-3 opacity-40" />
          <h3 className="text-lg font-bold text-white">Nenhum pagamento ou orçamento encontrado</h3>
          <p className="text-slate-400 text-xs mt-1 max-w-md mx-auto">
            Não foram encontradas solicitações com os filtros selecionados. Clique no botão acima para cadastrar um novo orçamento.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredPayments.map((payment) => {
            const isApprover =
              payment.approver_id === currentEmployee?.id ||
              currentEmployee?.role === 'admin' ||
              currentEmployee?.role === 'gerente';
            const isPayer =
              payment.payer_id === currentEmployee?.id ||
              currentEmployee?.role === 'admin' ||
              currentEmployee?.role === 'gerente';
            const isCreator = payment.created_by === currentEmployee?.id;
            const canDelete = isCreator || currentEmployee?.role === 'admin';

            // Due date status
            const dueDate = new Date(payment.due_date);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const isOverdue = dueDate < today && payment.status !== 'pago';
            const isDueToday = dueDate.toDateString() === today.toDateString() && payment.status !== 'pago';

            return (
              <div
                key={payment.id}
                onClick={() => setDetailsModalPayment(payment)}
                className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 hover:border-emerald-500/40 hover:shadow-2xl hover:shadow-emerald-950/20 transition-all cursor-pointer group"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left Column: Title, Category, Due Date, Info */}
                  <div className="space-y-2.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                          paymentStatusColors[payment.status]
                        }`}
                      >
                        {payment.status === 'pendente_aprovacao' && <Clock className="w-3 h-3" />}
                        {payment.status === 'aprovado' && <Check className="w-3 h-3" />}
                        {payment.status === 'pago' && <CheckCircle2 className="w-3 h-3" />}
                        {payment.status === 'rejeitado' && <XCircle className="w-3 h-3" />}
                        {paymentStatusLabels[payment.status]}
                      </span>

                      <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#121f3f] text-slate-300 border border-[#1e2d54]">
                        {paymentCategoryLabels[payment.category] || payment.category}
                      </span>

                      <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#121f3f] text-slate-300 border border-[#1e2d54]">
                        Forma: {paymentMethodLabels[payment.payment_method] || payment.payment_method}
                      </span>

                      {isOverdue && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-red-950/80 text-red-400 border border-red-800">
                          <AlertCircle className="w-3 h-3" /> Vencido
                        </span>
                      )}

                      {isDueToday && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-950/80 text-amber-400 border border-amber-800">
                          <Clock className="w-3 h-3" /> Vence Hoje
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-emerald-300 transition-colors">
                        {payment.title}
                      </h3>
                      {payment.description && (
                        <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                          {payment.description}
                        </p>
                      )}
                    </div>

                    {/* Quebra por Loja Tags */}
                    {payment.splits && payment.splits.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        <span className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-blue-400" />
                          Rateio por Loja:
                        </span>
                        {payment.splits.map((s, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-[#070d1e] text-blue-300 border border-blue-900/50 font-medium"
                          >
                            <strong>{s.company?.name || 'Loja'}:</strong> {formatMoney(Number(s.amount))}
                            {s.percentage ? ` (${s.percentage}%)` : ''}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Envolvidos / Stakeholders */}
                    <div className="flex items-center gap-4 text-xs text-slate-400 pt-1 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-500">Solicitante:</span>
                        <span className="font-semibold text-slate-200">
                          {payment.creator?.name || 'Não informado'}
                        </span>
                      </div>

                      {payment.approver && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">Aprovador:</span>
                          <span className="font-semibold text-slate-200 flex items-center gap-1">
                            {payment.approver.name}
                            {payment.approval_signature && (
                              <span title="Assinado Digitalmente">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              </span>
                            )}
                          </span>
                        </div>
                      )}

                      {payment.payer && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">Pagador:</span>
                          <span className="font-semibold text-slate-200 flex items-center gap-1">
                            {payment.payer.name}
                            {payment.status === 'pago' && (
                              <span title="Pago com Comprovante">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              </span>
                            )}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center gap-1 text-slate-400">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        <span>Vencimento: {new Date(payment.due_date).toLocaleDateString('pt-BR')}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Amount & Action Buttons */}
                  <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#172545]">
                    <div className="text-left lg:text-right">
                      <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                        Valor Total
                      </span>
                      <p className="text-xl sm:text-2xl font-black text-emerald-400">
                        {formatMoney(Number(payment.total_amount))}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Action 1: Approve with Digital Signature */}
                      {payment.status === 'pendente_aprovacao' && isApprover && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setApprovalModalPayment(payment);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer"
                        >
                          <PenLine className="w-3.5 h-3.5" />
                          Aprovar (Assinar)
                        </button>
                      )}

                      {/* Action 2: Execute Payment & Attach Comprovante */}
                      {payment.status === 'aprovado' && isPayer && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExecutionModalPayment(payment);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Efetuar Pagamento
                        </button>
                      )}

                      {/* Action 3: View Attached Invoice */}
                      {payment.invoice_url && (
                        <a
                          href={payment.invoice_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-2 rounded-xl bg-[#121f3f] hover:bg-[#1a2d5e] text-blue-400 border border-[#1e2d54] text-xs font-semibold flex items-center gap-1 transition-all"
                          title="Ver Orçamento / Documento Anexo"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Orçamento</span>
                        </a>
                      )}

                      {/* Action 4: View Attached Receipt */}
                      {payment.receipt_url && (
                        <a
                          href={payment.receipt_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-2 rounded-xl bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-400 border border-emerald-800/40 text-xs font-semibold flex items-center gap-1 transition-all"
                          title="Ver Comprovante de Pagamento"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Comprovante</span>
                        </a>
                      )}

                      {/* Delete */}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={(e) => handleDeletePayment(payment.id, e)}
                          className="p-2 rounded-xl text-slate-500 hover:text-red-400 hover:bg-red-950/40 border border-transparent hover:border-red-900/50 transition-all cursor-pointer"
                          title="Excluir Solicitação"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal 1: Form Modal (Create / Edit Request) */}
      {showFormModal && (
        <PaymentFormModal
          currentEmployee={currentEmployee}
          employees={employees}
          companies={companies}
          initialData={editingPayment}
          onClose={() => {
            setShowFormModal(false);
            setEditingPayment(null);
          }}
          onSuccess={() => {
            setShowFormModal(false);
            setEditingPayment(null);
            loadData();
          }}
        />
      )}

      {/* Modal 2: Approval with Digital Signature */}
      {approvalModalPayment && (
        <PaymentApprovalModal
          payment={approvalModalPayment}
          currentEmployee={currentEmployee}
          onClose={() => setApprovalModalPayment(null)}
          onSuccess={() => {
            setApprovalModalPayment(null);
            loadData();
          }}
        />
      )}

      {/* Modal 3: Payment Execution & Comprovante */}
      {executionModalPayment && (
        <PaymentExecutionModal
          payment={executionModalPayment}
          currentEmployee={currentEmployee}
          onClose={() => setExecutionModalPayment(null)}
          onSuccess={() => {
            setExecutionModalPayment(null);
            loadData();
          }}
        />
      )}

      {/* Modal 4: Details & Audit Voucher */}
      {detailsModalPayment && (
        <PaymentDetailsModal
          payment={detailsModalPayment}
          currentEmployee={currentEmployee}
          onClose={() => setDetailsModalPayment(null)}
          onRefresh={loadData}
          onOpenApproval={(p) => {
            setDetailsModalPayment(null);
            setApprovalModalPayment(p);
          }}
          onOpenPayment={(p) => {
            setDetailsModalPayment(null);
            setExecutionModalPayment(p);
          }}
        />
      )}
    </div>
  );
}

// -------------------------------------------------------------
// SUB-COMPONENT: PaymentFormModal (Criação & Edição de Orçamento)
// -------------------------------------------------------------

interface PaymentFormModalProps {
  currentEmployee: Employee | null;
  employees: Employee[];
  companies: Company[];
  initialData: PaymentRequest | null;
  onClose: () => void;
  onSuccess: () => void;
}

function PaymentFormModal({
  currentEmployee,
  employees,
  companies,
  initialData,
  onClose,
  onSuccess,
}: PaymentFormModalProps) {
  const [title, setTitle] = useState(initialData?.title || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [category, setCategory] = useState<PaymentCategory>(initialData?.category || 'fornecedor');
  const [totalAmount, setTotalAmount] = useState<string>(
    initialData ? String(initialData.total_amount) : ''
  );
  const [dueDate, setDueDate] = useState<string>(
    initialData?.due_date || new Date().toISOString().split('T')[0]
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialData?.payment_method || 'pix'
  );

  // Method specific fields
  const [pixKey, setPixKey] = useState(initialData?.pix_key || '');
  const [pixKeyType, setPixKeyType] = useState(initialData?.pix_key_type || 'cnpj');
  const [barcode, setBarcode] = useState(initialData?.barcode || '');
  const [bankInfo, setBankInfo] = useState(initialData?.bank_info || '');

  // File upload
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);

  // People
  const [approverId, setApproverId] = useState<string>(
    initialData?.approver_id || ''
  );
  const [payerId, setPayerId] = useState<string>(
    initialData?.payer_id || ''
  );
  const [selectedStakeholders, setSelectedStakeholders] = useState<string[]>(
    initialData?.stakeholders?.map((s) => s.employee_id) || []
  );

  // Store Split (Quebra por Loja)
  const [splits, setSplits] = useState<{ company_id: string; amount: string; percentage: string }[]>(
    () => {
      if (initialData?.splits && initialData.splits.length > 0) {
        return initialData.splits.map((s) => ({
          company_id: s.company_id,
          amount: String(s.amount),
          percentage: s.percentage ? String(s.percentage) : '',
        }));
      }
      if (companies.length > 0) {
        // Default to first company or current employee's company
        const defaultComp = currentEmployee?.company_id || companies[0]?.id;
        return [{ company_id: defaultComp, amount: '', percentage: '100' }];
      }
      return [];
    }
  );

  const [submitting, setSubmitting] = useState(false);

  // Auto-fill split if single store
  useEffect(() => {
    if (splits.length === 1 && totalAmount) {
      setSplits([{ ...splits[0], amount: totalAmount, percentage: '100' }]);
    }
  }, [totalAmount, splits.length]);

  // Split calculations
  const handleSplitAmountChange = (idx: number, val: string) => {
    const numTotal = Number(totalAmount) || 0;
    const numVal = Number(val) || 0;
    const pct = numTotal > 0 ? ((numVal / numTotal) * 100).toFixed(1) : '0';

    const next = [...splits];
    next[idx] = { ...next[idx], amount: val, percentage: pct };
    setSplits(next);
  };

  const handleDivideEqually = () => {
    const numTotal = Number(totalAmount) || 0;
    if (splits.length === 0 || numTotal <= 0) return;
    const equalVal = (numTotal / splits.length).toFixed(2);
    const equalPct = (100 / splits.length).toFixed(1);

    setSplits(
      splits.map((s) => ({
        ...s,
        amount: equalVal,
        percentage: equalPct,
      }))
    );
  };

  const handleAddSplit = () => {
    const unselected = companies.find((c) => !splits.some((s) => s.company_id === c.id));
    const compId = unselected?.id || companies[0]?.id || '';
    setSplits([...splits, { company_id: compId, amount: '', percentage: '' }]);
  };

  const handleRemoveSplit = (idx: number) => {
    setSplits(splits.filter((_, i) => i !== idx));
  };

  const splitSum = splits.reduce((acc, s) => acc + (Number(s.amount) || 0), 0);
  const totalNum = Number(totalAmount) || 0;
  const isSplitBalanced = Math.abs(splitSum - totalNum) < 0.05;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !totalAmount || !dueDate) {
      alert('Por favor preencha os campos obrigatórios (Título, Valor Total e Vencimento).');
      return;
    }

    if (splits.length > 1 && !isSplitBalanced) {
      alert(
        `A soma dos rateios por loja (R$ ${splitSum.toFixed(2)}) não corresponde ao valor total (R$ ${totalNum.toFixed(2)}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      let uploadedInvoiceUrl = initialData?.invoice_url || null;
      let uploadedInvoiceName = initialData?.invoice_file_name || null;

      // Upload invoice file if selected
      if (invoiceFile) {
        const fileExt = invoiceFile.name.split('.').pop();
        const fileName = `payments/invoices/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage.from('forms').upload(fileName, invoiceFile);
        if (!uploadErr) {
          const { data: urlData } = supabase.storage.from('forms').getPublicUrl(fileName);
          uploadedInvoiceUrl = urlData.publicUrl;
          uploadedInvoiceName = invoiceFile.name;
        } else {
          console.warn('Erro ao fazer upload do orçamento:', uploadErr);
        }
      }

      // 1. Insert or Update payment_requests
      const payload: any = {
        title: title.trim(),
        description: description.trim() || null,
        category,
        total_amount: Number(totalAmount),
        due_date: dueDate,
        payment_method: paymentMethod,
        pix_key: pixKey.trim() || null,
        pix_key_type: pixKeyType || null,
        barcode: barcode.trim() || null,
        bank_info: bankInfo.trim() || null,
        invoice_url: uploadedInvoiceUrl,
        invoice_file_name: uploadedInvoiceName,
        created_by: currentEmployee?.id || null,
        approver_id: approverId || null,
        payer_id: payerId || null,
        status: 'pendente_aprovacao',
        updated_at: new Date().toISOString(),
      };

      let paymentId = initialData?.id;

      if (initialData) {
        await supabase.from('payment_requests').update(payload).eq('id', initialData.id);
      } else {
        const { data: newPay, error: newPayErr } = await supabase
          .from('payment_requests')
          .insert(payload)
          .select('id')
          .single();
        if (newPayErr) throw newPayErr;
        paymentId = newPay.id;
      }

      if (paymentId) {
        // 2. Insert splits (Quebra por Loja)
        await supabase.from('payment_request_splits').delete().eq('payment_request_id', paymentId);
        if (splits.length > 0) {
          const splitRecords = splits
            .filter((s) => s.company_id && Number(s.amount) > 0)
            .map((s) => ({
              payment_request_id: paymentId,
              company_id: s.company_id,
              amount: Number(s.amount),
              percentage: s.percentage ? Number(s.percentage) : null,
            }));
          if (splitRecords.length > 0) {
            await supabase.from('payment_request_splits').insert(splitRecords);
          }
        }

        // 3. Insert stakeholders
        await supabase.from('payment_request_stakeholders').delete().eq('payment_request_id', paymentId);
        const stakeholderSet = new Set<string>();
        if (approverId) stakeholderSet.add(approverId);
        if (payerId) stakeholderSet.add(payerId);
        selectedStakeholders.forEach((id) => stakeholderSet.add(id));

        const stakeholderRecords = Array.from(stakeholderSet).map((empId) => {
          let roleInPayment: 'approver' | 'payer' | 'stakeholder' = 'stakeholder';
          if (empId === approverId) roleInPayment = 'approver';
          else if (empId === payerId) roleInPayment = 'payer';
          return {
            payment_request_id: paymentId,
            employee_id: empId,
            role_in_payment: roleInPayment,
          };
        });

        if (stakeholderRecords.length > 0) {
          await supabase.from('payment_request_stakeholders').insert(stakeholderRecords);
        }

        // 4. Send notifications
        // A. To Approver
        if (approverId && approverId !== currentEmployee?.id) {
          await supabase.from('notifications').insert({
            employee_id: approverId,
            type: 'payment',
            title: `Aprovação de Orçamento: ${title}`,
            subtitle: `${currentEmployee?.name} enviou um orçamento de R$ ${Number(totalAmount).toFixed(2)} para sua aprovação.`,
            target_view: 'payments',
            read: false,
            metadata: { payment_id: paymentId, action: 'approve' },
          });
        }

        // B. To Payer
        if (payerId && payerId !== currentEmployee?.id && payerId !== approverId) {
          await supabase.from('notifications').insert({
            employee_id: payerId,
            type: 'payment',
            title: `Novo Orçamento Registrado: ${title}`,
            subtitle: `Você foi designado como responsável pelo pagamento deste orçamento.`,
            target_view: 'payments',
            read: false,
            metadata: { payment_id: paymentId, action: 'info' },
          });
        }

        // C. To other stakeholders
        const otherNotify = selectedStakeholders.filter(
          (id) => id !== currentEmployee?.id && id !== approverId && id !== payerId
        );
        if (otherNotify.length > 0) {
          const bulk = otherNotify.map((empId) => ({
            employee_id: empId,
            type: 'payment',
            title: `Marcado no Orçamento: ${title}`,
            subtitle: `${currentEmployee?.name} incluiu você no acompanhamento desta solicitação.`,
            target_view: 'payments',
            read: false,
            metadata: { payment_id: paymentId, action: 'info' },
          }));
          await supabase.from('notifications').insert(bulk);
        }
      }

      onSuccess();
    } catch (err: any) {
      console.error('Erro ao salvar orçamento:', err);
      alert('Erro ao salvar orçamento: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div
        className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-3xl p-6 shadow-2xl my-8 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#172545] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                {initialData ? 'Editar Orçamento / Pagamento' : 'Nova Solicitação de Pagamento'}
              </h2>
              <p className="text-xs text-slate-400">
                Preencha os dados, defina o rateio por loja e marque os responsáveis.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#121f3f]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto py-5 space-y-6 pr-1">
          {/* Main Info */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-emerald-400" />
              Informações do Pagamento
            </h4>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Título / Descrição do Orçamento <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="Ex: Pagamento de Fornecedor de Embalagens / Serviço de TI"
                className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Categoria
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PaymentCategory)}
                  className="w-full px-3 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500 transition-all"
                >
                  <option value="fornecedor">Fornecedor</option>
                  <option value="servico">Prestação de Serviços</option>
                  <option value="manutencao">Manutenção / Reparos</option>
                  <option value="reembolso">Reembolso de Despesas</option>
                  <option value="impostos">Impostos & Tributos</option>
                  <option value="aluguel">Aluguel & Condomínio</option>
                  <option value="materiais">Materiais & Insumos</option>
                  <option value="outros">Outros Custos</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Valor Total (R$) <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  required
                  placeholder="0,00"
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm font-bold text-emerald-400 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Data de Vencimento <span className="text-red-400">*</span>
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Observações / Justificativa
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="Detalhes adicionais, fornecedor, número de nota fiscal..."
                className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>
          </div>

          {/* Payment Method & Bank details */}
          <div className="space-y-4 pt-2 border-t border-[#172545]">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              Dados para Pagamento
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Forma de Pagamento
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500 transition-all"
                >
                  <option value="pix">PIX</option>
                  <option value="boleto">Boleto Bancário</option>
                  <option value="transferencia">Transferência (TED/DOC)</option>
                  <option value="cartao">Cartão Corporativo</option>
                  <option value="dinheiro">Dinheiro / Espécie</option>
                  <option value="outro">Outro</option>
                </select>
              </div>

              {paymentMethod === 'pix' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Tipo de Chave PIX
                  </label>
                  <select
                    value={pixKeyType}
                    onChange={(e) => setPixKeyType(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500 transition-all"
                  >
                    <option value="cnpj">CNPJ / CPF</option>
                    <option value="email">E-mail</option>
                    <option value="telefone">Telefone</option>
                    <option value="aleatoria">Chave Aleatória (EVP)</option>
                  </select>
                </div>
              )}
            </div>

            {paymentMethod === 'pix' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Chave PIX
                </label>
                <input
                  type="text"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  placeholder="Insira a chave PIX do favorecido"
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            )}

            {paymentMethod === 'boleto' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Código de Barras / Linha Digitável
                </label>
                <input
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="00000.00000 00000.000000 00000.000000 0 00000000000000"
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            )}

            {paymentMethod === 'transferencia' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Dados Bancários (Banco, Agência, Conta, Favorecido)
                </label>
                <textarea
                  value={bankInfo}
                  onChange={(e) => setBankInfo(e.target.value)}
                  rows={2}
                  placeholder="Banco: Itaú (341) | Ag: 0001 | CC: 12345-6 | Favorecido: Empresa LTDA | CNPJ: ..."
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            )}

            {/* Upload invoice/quote/boleto file */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Anexo do Orçamento / Boleto / Nota Fiscal (PDF ou Imagem)
              </label>
              <div className="flex items-center gap-3">
                <label className="flex-1 flex items-center justify-center gap-2 p-3 bg-[#070d1e] border-2 border-dashed border-[#1e2d54] hover:border-emerald-500/50 rounded-xl cursor-pointer transition-all text-xs text-slate-300">
                  <Upload className="w-4 h-4 text-emerald-400" />
                  <span>
                    {invoiceFile ? invoiceFile.name : initialData?.invoice_file_name || 'Clique para selecionar arquivo'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    className="hidden"
                    onChange={(e) => setInvoiceFile(e.target.files?.[0] || null)}
                  />
                </label>
                {invoiceFile && (
                  <button
                    type="button"
                    onClick={() => setInvoiceFile(null)}
                    className="p-3 bg-red-950/40 text-red-400 rounded-xl hover:bg-red-900/50"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Rateio / Quebra por Loja */}
          <div className="space-y-4 pt-2 border-t border-[#172545]">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-blue-400" />
                Quebra por Loja (Rateio de Custos)
              </h4>
              <div className="flex items-center gap-2">
                {splits.length > 1 && totalNum > 0 && (
                  <button
                    type="button"
                    onClick={handleDivideEqually}
                    className="text-[11px] font-semibold text-blue-400 hover:text-blue-300 px-2 py-1 bg-blue-950/40 rounded-lg border border-blue-800/40 transition-colors"
                  >
                    Dividir Igualmente
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAddSplit}
                  className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 px-2 py-1 bg-emerald-950/40 rounded-lg border border-emerald-800/40 flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3 h-3" /> Adicionar Loja
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {splits.map((split, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-[#070d1e] p-2.5 rounded-xl border border-[#1e2d54]">
                  <select
                    value={split.company_id}
                    onChange={(e) => {
                      const next = [...splits];
                      next[idx] = { ...next[idx], company_id: e.target.value };
                      setSplits(next);
                    }}
                    className="flex-1 px-3 py-2 bg-[#0b1428] border border-[#1e2d54] rounded-lg text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.code ? `(${c.code})` : ''}
                      </option>
                    ))}
                  </select>

                  <div className="relative w-36">
                    <span className="absolute left-2.5 top-2 text-xs text-slate-500">R$</span>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0,00"
                      value={split.amount}
                      onChange={(e) => handleSplitAmountChange(idx, e.target.value)}
                      className="w-full pl-8 pr-2 py-2 bg-[#0b1428] border border-[#1e2d54] rounded-lg text-xs font-bold text-emerald-400 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="w-16 text-center text-xs font-semibold text-slate-400">
                    {split.percentage ? `${split.percentage}%` : '-'}
                  </div>

                  {splits.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSplit(idx)}
                      className="p-1.5 text-slate-500 hover:text-red-400 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Split Balance Summary */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs">
              <span className="text-slate-400 font-medium">Soma dos Rateios:</span>
              <div className="flex items-center gap-2">
                <span className={`font-bold ${isSplitBalanced ? 'text-emerald-400' : 'text-amber-400'}`}>
                  R$ {splitSum.toFixed(2)} de R$ {totalNum.toFixed(2)}
                </span>
                {isSplitBalanced ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">
                    100% OK
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-amber-950 text-amber-400 border border-amber-800 text-[10px] font-bold">
                    Divergente (R$ {(totalNum - splitSum).toFixed(2)})
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Pessoas Envolvidas / Responsáveis */}
          <div className="space-y-4 pt-2 border-t border-[#172545]">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-4 h-4 text-purple-400" />
              Responsáveis & Pessoas Envolvidas
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Responsável pela Aprovação (Aprovador)
                </label>
                <select
                  value={approverId}
                  onChange={(e) => setApproverId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-purple-500 transition-all"
                >
                  <option value="">Selecione quem irá aprovar...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.department} - {emp.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Responsável pelo Pagamento (Financeiro/Pagador)
                </label>
                <select
                  value={payerId}
                  onChange={(e) => setPayerId(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-purple-500 transition-all"
                >
                  <option value="">Selecione quem irá efetuar o pagamento...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.department} - {emp.role})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Additional Stakeholders */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Outros Envolvidos (Recebem notificações de acompanhamento)
              </label>
              <div className="max-h-36 overflow-y-auto p-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl space-y-1.5 divide-y divide-[#172545]/40">
                {employees
                  .filter((emp) => emp.id !== approverId && emp.id !== payerId && emp.id !== currentEmployee?.id)
                  .map((emp) => {
                    const isChecked = selectedStakeholders.includes(emp.id);
                    return (
                      <label
                        key={emp.id}
                        className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-[#121f3f] cursor-pointer text-xs text-slate-200 transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedStakeholders([...selectedStakeholders, emp.id]);
                            } else {
                              setSelectedStakeholders(selectedStakeholders.filter((id) => id !== emp.id));
                            }
                          }}
                          className="rounded border-[#1e2d54] text-emerald-600 focus:ring-0"
                        />
                        <span className="font-semibold">{emp.name}</span>
                        <span className="text-[10px] text-slate-400">({emp.department})</span>
                      </label>
                    );
                  })}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#172545]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl border border-[#1e2d54] text-slate-300 hover:bg-[#121f3f] text-xs font-bold transition-all cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>Salvando...</>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  {initialData ? 'Salvar Alterações' : 'Enviar para Aprovação'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// SUB-COMPONENT: PaymentApprovalModal (Aprovação com Assinatura)
// -------------------------------------------------------------

interface PaymentApprovalModalProps {
  payment: PaymentRequest;
  currentEmployee: Employee | null;
  onClose: () => void;
  onSuccess: () => void;
}

function PaymentApprovalModal({
  payment,
  currentEmployee,
  onClose,
  onSuccess,
}: PaymentApprovalModalProps) {
  const [savedSignature, setSavedSignature] = useState<EmployeeSignature | null>(null);
  const [loadingSignature, setLoadingSignature] = useState(true);
  const [useSavedSignature, setUseSavedSignature] = useState(true);
  const [customSignatureData, setCustomSignatureData] = useState<string | null>(null);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);

  // Load current user's saved signature
  useEffect(() => {
    (async () => {
      if (!currentEmployee) return;
      setLoadingSignature(true);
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
      setLoadingSignature(false);
    })();
  }, [currentEmployee]);

  // Handle Approve
  const handleApprove = async () => {
    if (!currentEmployee) return;
    const finalSig = useSavedSignature ? savedSignature?.signature_data : customSignatureData;

    if (!finalSig) {
      alert('Por favor assine digitalmente para confirmar a aprovação.');
      return;
    }

    setProcessing(true);
    try {
      // 1. Update payment request
      await supabase
        .from('payment_requests')
        .update({
          status: 'aprovado',
          approved_by: currentEmployee.id,
          approved_at: new Date().toISOString(),
          approval_signature: finalSig,
          approval_notes: approvalNotes.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', payment.id);

      // 2. Notify Payer (Responsável Financeiro)
      if (payment.payer_id) {
        await supabase.from('notifications').insert({
          employee_id: payment.payer_id,
          type: 'payment',
          title: `Orçamento Aprovado: ${payment.title}`,
          subtitle: `${currentEmployee.name} aprovou e assinou digitalmente. Pronto para pagamento!`,
          target_view: 'payments',
          read: false,
          metadata: { payment_id: payment.id, action: 'pay' },
        });
      }

      // 3. Notify Requester / Creator
      if (payment.created_by && payment.created_by !== currentEmployee.id) {
        await supabase.from('notifications').insert({
          employee_id: payment.created_by,
          type: 'payment',
          title: `Seu Orçamento foi Aprovado!`,
          subtitle: `${payment.title} foi aprovado por ${currentEmployee.name} e encaminhado ao financeiro.`,
          target_view: 'payments',
          read: false,
          metadata: { payment_id: payment.id, action: 'approved' },
        });
      }

      // 4. Notify other stakeholders
      if (payment.stakeholders && payment.stakeholders.length > 0) {
        const others = payment.stakeholders
          .map((s) => s.employee_id)
          .filter((id) => id !== currentEmployee.id && id !== payment.payer_id && id !== payment.created_by);

        if (others.length > 0) {
          const bulk = others.map((empId) => ({
            employee_id: empId,
            type: 'payment',
            title: `Orçamento Aprovado: ${payment.title}`,
            subtitle: `Aprovado por ${currentEmployee.name}.`,
            target_view: 'payments',
            read: false,
            metadata: { payment_id: payment.id, action: 'info' },
          }));
          await supabase.from('notifications').insert(bulk);
        }
      }

      alert('Orçamento aprovado e assinado digitalmente com sucesso!');
      onSuccess();
    } catch (err: any) {
      console.error('Erro ao aprovar:', err);
      alert('Erro ao aprovar: ' + err.message);
    } finally {
      setProcessing(false);
    }
  };

  // Handle Reject
  const handleReject = async () => {
    if (!currentEmployee) return;
    if (!rejectionReason.trim()) {
      alert('Por favor informe a justificativa da rejeição.');
      return;
    }

    setProcessing(true);
    try {
      await supabase
        .from('payment_requests')
        .update({
          status: 'rejeitado',
          rejection_reason: rejectionReason.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', payment.id);

      // Notify Requester
      if (payment.created_by) {
        await supabase.from('notifications').insert({
          employee_id: payment.created_by,
          type: 'payment',
          title: `Orçamento Recusado: ${payment.title}`,
          subtitle: `Motivo: ${rejectionReason.trim()}`,
          target_view: 'payments',
          read: false,
          metadata: { payment_id: payment.id, action: 'rejected' },
        });
      }

      alert('Orçamento rejeitado.');
      onSuccess();
    } catch (err: any) {
      console.error('Erro ao rejeitar:', err);
      alert('Erro ao rejeitar: ' + err.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div
        className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-2xl p-6 shadow-2xl my-8 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#172545] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <PenLine className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                Aprovação & Assinatura Digital
              </h2>
              <p className="text-xs text-slate-400">
                Analise o orçamento e autorize com sua assinatura salva no Órbita.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#121f3f]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-5 space-y-5">
          {/* Summary Box */}
          <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
                  {paymentCategoryLabels[payment.category]}
                </span>
                <h3 className="text-base font-bold text-white mt-0.5">{payment.title}</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Solicitado por: <strong>{payment.creator?.name || 'Funcionário'}</strong>
                </p>
              </div>

              <div className="text-right shrink-0">
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Valor</span>
                <p className="text-xl font-black text-emerald-400">
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                    payment.total_amount
                  )}
                </p>
              </div>
            </div>

            {/* Split preview */}
            {payment.splits && payment.splits.length > 0 && (
              <div className="pt-2 border-t border-[#172545] flex items-center gap-2 flex-wrap">
                <span className="text-[11px] text-slate-400 font-semibold">Rateio:</span>
                {payment.splits.map((s, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] px-2 py-0.5 rounded-md bg-[#0b1428] text-blue-300 border border-[#1e2d54]"
                  >
                    {s.company?.name}: R$ {Number(s.amount).toFixed(2)}
                  </span>
                ))}
              </div>
            )}

            {/* View document link */}
            {payment.invoice_url && (
              <div className="pt-2 border-t border-[#172545] flex items-center justify-between">
                <span className="text-xs text-slate-400">Documento de Orçamento / Proposta:</span>
                <a
                  href={payment.invoice_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/40 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" /> Abrir Documento Anexo
                </a>
              </div>
            )}
          </div>

          {/* Rejection Form or Signature Form */}
          {showRejectForm ? (
            <div className="p-4 rounded-2xl bg-red-950/20 border border-red-900/50 space-y-3">
              <h4 className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                <XCircle className="w-4 h-4" /> Justificativa de Rejeição
              </h4>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                required
                rows={3}
                placeholder="Explique o motivo da recusa deste orçamento..."
                className="w-full px-4 py-2.5 bg-[#070d1e] border border-red-900/60 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-red-500 transition-all"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRejectForm(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-[#121f3f]"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={handleReject}
                  disabled={processing}
                  className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-red-600/30 disabled:opacity-50"
                >
                  {processing ? 'Rejeitando...' : 'Confirmar Rejeição'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <PenLine className="w-4 h-4 text-amber-400" />
                  Assinatura Digital de Aprovação
                </h4>

                {savedSignature && (
                  <button
                    type="button"
                    onClick={() => setUseSavedSignature(!useSavedSignature)}
                    className="text-[11px] text-blue-400 hover:text-blue-300 font-semibold"
                  >
                    {useSavedSignature ? 'Desenhar outra assinatura' : 'Usar assinatura salva do perfil'}
                  </button>
                )}
              </div>

              {loadingSignature ? (
                <div className="text-center py-6 text-slate-500 text-xs">
                  Carregando assinatura digital...
                </div>
              ) : useSavedSignature && savedSignature ? (
                <div className="p-4 rounded-2xl bg-[#070d1e] border border-emerald-500/40 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-4 h-4" /> Assinatura Salva no Perfil
                    </span>
                    <span>{currentEmployee?.name}</span>
                  </div>
                  <div className="bg-white rounded-xl p-3 flex items-center justify-center min-h-[100px]">
                    <img
                      src={savedSignature.signature_data}
                      alt="Assinatura Salva"
                      className="max-h-20 max-w-full"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 text-center">
                    Ao confirmar, esta assinatura será aplicada como termo de autorização formal deste orçamento.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-slate-400">
                    Desenhe sua assinatura no quadro abaixo para validar a aprovação:
                  </p>
                  <SignaturePad
                    onSave={(dataUrl) => {
                      setCustomSignatureData(dataUrl);
                      alert('Assinatura capturada! Agora clique em "Confirmar Aprovação".');
                    }}
                    onCancel={() => setCustomSignatureData(null)}
                  />
                  {customSignatureData && (
                    <div className="p-2 bg-emerald-950/40 border border-emerald-800 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                      <Check className="w-4 h-4" /> Assinatura desenhada pronta para envio.
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Parecer / Observações do Aprovador (Opcional)
                </label>
                <input
                  type="text"
                  value={approvalNotes}
                  onChange={(e) => setApprovalNotes(e.target.value)}
                  placeholder="Ex: Aprovado conforme cotação acordada para o mês atual"
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowRejectForm(true)}
                  className="px-4 py-2.5 rounded-xl border border-red-900/60 bg-red-950/30 hover:bg-red-900/50 text-red-400 text-xs font-bold transition-all"
                >
                  Rejeitar Orçamento
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl border border-[#1e2d54] text-slate-300 hover:bg-[#121f3f] text-xs font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleApprove}
                    disabled={processing || (!useSavedSignature && !customSignatureData)}
                    className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 disabled:opacity-50 cursor-pointer"
                  >
                    {processing ? (
                      'Gravando Aprovação...'
                    ) : (
                      <>
                        <Check className="w-4 h-4" /> Confirmar Aprovação & Assinar
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// SUB-COMPONENT: PaymentExecutionModal (Pagamento & Comprovante)
// -------------------------------------------------------------

interface PaymentExecutionModalProps {
  payment: PaymentRequest;
  currentEmployee: Employee | null;
  onClose: () => void;
  onSuccess: () => void;
}

function PaymentExecutionModal({
  payment,
  currentEmployee,
  onClose,
  onSuccess,
}: PaymentExecutionModalProps) {
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [paymentDate, setPaymentDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [paymentNotes, setPaymentNotes] = useState('');
  const [authCode, setAuthCode] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [processing, setProcessing] = useState(false);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    if (!receiptFile && !payment.receipt_url) {
      alert('Por favor anexe o arquivo do comprovante de pagamento.');
      return;
    }

    setProcessing(true);
    try {
      let uploadedReceiptUrl = payment.receipt_url || null;
      let uploadedReceiptName = payment.receipt_file_name || null;

      if (receiptFile) {
        const fileExt = receiptFile.name.split('.').pop();
        const fileName = `payments/receipts/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage.from('forms').upload(fileName, receiptFile);
        if (!uploadErr) {
          const { data: urlData } = supabase.storage.from('forms').getPublicUrl(fileName);
          uploadedReceiptUrl = urlData.publicUrl;
          uploadedReceiptName = receiptFile.name;
        } else {
          throw new Error('Falha no upload do comprovante: ' + uploadErr.message);
        }
      }

      // 1. Update payment request status to pago
      await supabase
        .from('payment_requests')
        .update({
          status: 'pago',
          paid_by: currentEmployee.id,
          paid_at: new Date(paymentDate).toISOString(),
          receipt_url: uploadedReceiptUrl,
          receipt_file_name: uploadedReceiptName,
          payment_notes: paymentNotes.trim() || null,
          payment_proof_auth: authCode.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', payment.id);

      // 2. Notify Creator / Requester
      if (payment.created_by) {
        await supabase.from('notifications').insert({
          employee_id: payment.created_by,
          type: 'payment',
          title: `Pagamento Concluído: ${payment.title}`,
          subtitle: `${currentEmployee.name} realizou o pagamento e anexou o comprovante.`,
          target_view: 'payments',
          read: false,
          metadata: { payment_id: payment.id, action: 'paid' },
        });
      }

      // 3. Notify Approver
      if (payment.approver_id && payment.approver_id !== currentEmployee.id) {
        await supabase.from('notifications').insert({
          employee_id: payment.approver_id,
          type: 'payment',
          title: `Orçamento Liquidado: ${payment.title}`,
          subtitle: `Pagamento de R$ ${Number(payment.total_amount).toFixed(2)} efetuado com sucesso.`,
          target_view: 'payments',
          read: false,
          metadata: { payment_id: payment.id, action: 'paid' },
        });
      }

      // 4. Notify other stakeholders
      if (payment.stakeholders && payment.stakeholders.length > 0) {
        const others = payment.stakeholders
          .map((s) => s.employee_id)
          .filter((id) => id !== currentEmployee.id && id !== payment.created_by && id !== payment.approver_id);

        if (others.length > 0) {
          const bulk = others.map((empId) => ({
            employee_id: empId,
            type: 'payment',
            title: `Pagamento Efetuado: ${payment.title}`,
            subtitle: `Comprovante disponível no sistema Órbita.`,
            target_view: 'payments',
            read: false,
            metadata: { payment_id: payment.id, action: 'info' },
          }));
          await supabase.from('notifications').insert(bulk);
        }
      }

      alert('Pagamento registrado e comprovante anexado com sucesso!');
      onSuccess();
    } catch (err: any) {
      console.error('Erro ao efetuar pagamento:', err);
      alert('Erro ao registrar pagamento: ' + err.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div
        className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-2xl p-6 shadow-2xl my-8 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#172545] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                Efetuar Pagamento & Anexar Comprovante
              </h2>
              <p className="text-xs text-slate-400">
                Copie os dados bancários ou chave PIX e anexe o comprovante de transferência.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#121f3f]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConfirmPayment} className="flex-1 overflow-y-auto py-5 space-y-5">
          {/* Payment Data Card with 1-click copy */}
          <div className="p-4 rounded-2xl bg-[#070d1e] border border-emerald-500/30 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Valor a Pagar:</span>
              <span className="text-xl font-black text-emerald-400">
                {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                  payment.total_amount
                )}
              </span>
            </div>

            {/* PIX Key */}
            {payment.payment_method === 'pix' && payment.pix_key && (
              <div className="p-3 bg-[#0b1428] rounded-xl border border-[#1e2d54] flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                    Chave PIX ({payment.pix_key_type || 'Geral'})
                  </span>
                  <p className="text-xs font-mono font-bold text-white truncate mt-0.5">
                    {payment.pix_key}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(payment.pix_key!)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow cursor-pointer shrink-0"
                >
                  {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey ? 'Copiado!' : 'Copiar PIX'}
                </button>
              </div>
            )}

            {/* Boleto Barcode */}
            {payment.payment_method === 'boleto' && payment.barcode && (
              <div className="p-3 bg-[#0b1428] rounded-xl border border-[#1e2d54] flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                    Código de Barras / Linha Digitável
                  </span>
                  <p className="text-xs font-mono font-bold text-white truncate mt-0.5">
                    {payment.barcode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(payment.barcode!)}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow cursor-pointer shrink-0"
                >
                  {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey ? 'Copiado!' : 'Copiar Código'}
                </button>
              </div>
            )}

            {/* Bank details */}
            {payment.bank_info && (
              <div className="p-3 bg-[#0b1428] rounded-xl border border-[#1e2d54]">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">
                  Dados Bancários
                </span>
                <p className="text-xs text-slate-200 whitespace-pre-line">{payment.bank_info}</p>
              </div>
            )}
          </div>

          {/* Upload Comprovante */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-300">
              Comprovante de Pagamento (PDF ou Imagem) <span className="text-red-400">*</span>
            </label>
            <label className="flex flex-col items-center justify-center p-6 bg-[#070d1e] border-2 border-dashed border-emerald-500/40 hover:border-emerald-500 rounded-2xl cursor-pointer transition-all">
              <Upload className="w-8 h-8 text-emerald-400 mb-2" />
              <p className="text-xs font-bold text-white">
                {receiptFile ? receiptFile.name : 'Clique para selecionar o arquivo do comprovante'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Formatos aceitos: PDF, PNG, JPG, JPEG</p>
              <input
                type="file"
                accept=".pdf,image/*"
                required={!payment.receipt_url}
                className="hidden"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          {/* Payment Date & Auth code */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Data do Pagamento
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
                className="w-full px-3 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Código de Autenticação Bancária (Opcional)
              </label>
              <input
                type="text"
                value={authCode}
                onChange={(e) => setAuthCode(e.target.value)}
                placeholder="Ex: AUT-984712048-X"
                className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Observações do Pagador (Opcional)
            </label>
            <input
              type="text"
              value={paymentNotes}
              onChange={(e) => setPaymentNotes(e.target.value)}
              placeholder="Ex: Pago via conta jurídica do Banco Itaú"
              className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#172545]">
            <button
              type="button"
              onClick={onClose}
              disabled={processing}
              className="px-4 py-2.5 rounded-xl border border-[#1e2d54] text-slate-300 hover:bg-[#121f3f] text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={processing || (!receiptFile && !payment.receipt_url)}
              className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 disabled:opacity-50 cursor-pointer"
            >
              {processing ? (
                'Enviando Comprovante...'
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" /> Concluir Pagamento & Notificar
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// SUB-COMPONENT: PaymentDetailsModal (Detalhes & Protocolo)
// -------------------------------------------------------------

interface PaymentDetailsModalProps {
  payment: PaymentRequest;
  currentEmployee: Employee | null;
  onClose: () => void;
  onRefresh: () => void;
  onOpenApproval?: (p: PaymentRequest) => void;
  onOpenPayment?: (p: PaymentRequest) => void;
}

function PaymentDetailsModal({
  payment,
  currentEmployee,
  onClose,
  onRefresh,
  onOpenApproval,
  onOpenPayment,
}: PaymentDetailsModalProps) {
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [comments, setComments] = useState<PaymentRequestComment[]>(payment.comments || []);

  const isApprover =
    payment.approver_id === currentEmployee?.id ||
    currentEmployee?.role === 'admin' ||
    currentEmployee?.role === 'gerente';

  const isPayer =
    payment.payer_id === currentEmployee?.id ||
    currentEmployee?.role === 'admin' ||
    currentEmployee?.role === 'gerente';

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !currentEmployee) return;

    setSendingComment(true);
    try {
      const { data, error } = await supabase
        .from('payment_request_comments')
        .insert({
          payment_request_id: payment.id,
          employee_id: currentEmployee.id,
          content: commentText.trim(),
        })
        .select('*, employee:employees(*)')
        .single();

      if (!error && data) {
        setComments([...comments, data as PaymentRequestComment]);
        setCommentText('');
        onRefresh();
      }
    } catch (err) {
      console.error('Erro ao enviar mensagem:', err);
    } finally {
      setSendingComment(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div
        className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-4xl p-6 sm:p-8 shadow-2xl my-8 max-h-[92vh] flex flex-col print:bg-white print:text-black print:p-0 print:border-none print:shadow-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#172545] shrink-0 print:border-gray-300">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full border ${paymentStatusColors[payment.status]}`}
              >
                {paymentStatusLabels[payment.status]}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                Protocolo: #{payment.id.substring(0, 8).toUpperCase()}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white print:text-black">{payment.title}</h2>
            {payment.description && (
              <p className="text-xs text-slate-300 print:text-gray-600 mt-1">{payment.description}</p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 print:hidden">
            <button
              onClick={handlePrint}
              className="p-2 rounded-xl bg-[#121f3f] text-slate-300 hover:text-white border border-[#1e2d54] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Imprimir Protocolo / Voucher"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Imprimir</span>
            </button>
            <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#121f3f]">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto py-6 space-y-6 pr-1">
          {/* Top grid details */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] print:bg-gray-50 print:border-gray-300">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Valor Total</span>
              <p className="text-xl font-black text-emerald-400 print:text-emerald-700">
                {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                  payment.total_amount
                )}
              </p>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Vencimento</span>
              <p className="text-sm font-bold text-white print:text-black mt-0.5">
                {new Date(payment.due_date).toLocaleDateString('pt-BR')}
              </p>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Forma de Pagto</span>
              <p className="text-sm font-bold text-white print:text-black mt-0.5">
                {paymentMethodLabels[payment.payment_method]}
              </p>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Categoria</span>
              <p className="text-sm font-bold text-white print:text-black mt-0.5">
                {paymentCategoryLabels[payment.category]}
              </p>
            </div>
          </div>

          {/* Store Breakdown Table */}
          {payment.splits && payment.splits.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-300 print:text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-blue-400" />
                Detalhamento do Rateio por Loja
              </h4>
              <div className="rounded-2xl border border-[#1e2d54] print:border-gray-300 overflow-hidden bg-[#070d1e] print:bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#121f3f] print:bg-gray-100 text-slate-300 print:text-gray-700 font-bold border-b border-[#1e2d54] print:border-gray-300">
                    <tr>
                      <th className="p-3">Loja / Unidade</th>
                      <th className="p-3">Código</th>
                      <th className="p-3 text-right">Porcentagem</th>
                      <th className="p-3 text-right">Valor Rateado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#172545] print:divide-gray-200">
                    {payment.splits.map((split, i) => (
                      <tr key={i} className="text-slate-200 print:text-gray-800">
                        <td className="p-3 font-semibold">{split.company?.name || 'Loja'}</td>
                        <td className="p-3 text-slate-400">{split.company?.code || '-'}</td>
                        <td className="p-3 text-right font-medium text-blue-300 print:text-blue-700">
                          {split.percentage ? `${split.percentage}%` : '-'}
                        </td>
                        <td className="p-3 text-right font-bold text-emerald-400 print:text-emerald-700">
                          {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                            split.amount
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Approver & Signature Block */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Approval Card */}
            <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] print:bg-gray-50 print:border-gray-300 space-y-2">
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider flex items-center gap-1">
                <PenLine className="w-3.5 h-3.5 text-amber-400" />
                Assinatura & Autorização
              </span>

              {payment.approved_at && payment.approval_signature ? (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-white print:text-black">
                      Aprovado por {payment.approver_user?.name || payment.approver?.name || 'Aprovador'}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Data: {new Date(payment.approved_at).toLocaleString('pt-BR')}
                  </p>
                  {payment.approval_notes && (
                    <p className="text-xs text-slate-300 italic">"{payment.approval_notes}"</p>
                  )}
                  <div className="bg-white rounded-xl p-2 flex items-center justify-center border border-gray-200">
                    <img
                      src={payment.approval_signature}
                      alt="Assinatura Digital"
                      className="max-h-16 max-w-full"
                    />
                  </div>
                </div>
              ) : payment.status === 'pendente_aprovacao' ? (
                <div className="py-4 text-center space-y-2">
                  <Clock className="w-6 h-6 text-amber-400 mx-auto" />
                  <p className="text-xs text-slate-300">Aguardando assinatura do aprovador.</p>
                  {isApprover && onOpenApproval && (
                    <button
                      type="button"
                      onClick={() => onOpenApproval(payment)}
                      className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition-all shadow print:hidden"
                    >
                      Assinar Agora
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-2">Não aprovado ou rejeitado.</p>
              )}
            </div>

            {/* Payment Execution Card */}
            <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] print:bg-gray-50 print:border-gray-300 space-y-2">
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider flex items-center gap-1">
                <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
                Liquidação Financeira
              </span>

              {payment.status === 'pago' ? (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-white print:text-black">
                      Pago por {payment.payer_user?.name || payment.payer?.name || 'Financeiro'}
                    </span>
                  </div>
                  {payment.paid_at && (
                    <p className="text-[10px] text-slate-400">
                      Data do Pagamento: {new Date(payment.paid_at).toLocaleDateString('pt-BR')}
                    </p>
                  )}
                  {payment.payment_proof_auth && (
                    <p className="text-[11px] font-mono text-emerald-400">
                      Autenticação: {payment.payment_proof_auth}
                    </p>
                  )}
                  {payment.receipt_url && (
                    <a
                      href={payment.receipt_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all print:hidden"
                    >
                      <Download className="w-3.5 h-3.5" /> Baixar Comprovante
                    </a>
                  )}
                </div>
              ) : payment.status === 'aprovado' ? (
                <div className="py-4 text-center space-y-2">
                  <Check className="w-6 h-6 text-blue-400 mx-auto" />
                  <p className="text-xs text-slate-300">Aprovado! Aguardando liquidação pelo financeiro.</p>
                  {isPayer && onOpenPayment && (
                    <button
                      type="button"
                      onClick={() => onOpenPayment(payment)}
                      className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow print:hidden"
                    >
                      Efetuar Pagamento
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-2">Aguardando aprovação prévia.</p>
              )}
            </div>
          </div>

          {/* Comments & Discussion Thread */}
          <div className="space-y-3 print:hidden">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-blue-400" />
              Mensagens & Histórico Interno ({comments.length})
            </h4>

            <div className="space-y-2 max-h-48 overflow-y-auto p-3 rounded-2xl bg-[#070d1e] border border-[#1e2d54]">
              {comments.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-4">Nenhum comentário registrado ainda.</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="p-2.5 rounded-xl bg-[#0b1428] border border-[#172545] space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-200">{c.employee?.name || 'Funcionário'}</span>
                      <span className="text-slate-500 text-[10px]">
                        {new Date(c.created_at).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">{c.content}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendComment} className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Escreva uma mensagem ou observação sobre este orçamento..."
                className="flex-1 px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={sendingComment || !commentText.trim()}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Enviar
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
