import { useCallback, useEffect, useMemo, useState } from 'react';
import { Briefcase, Building2, ChevronRight, ClipboardCheck, HeartPulse, Landmark, Laptop, Receipt, TrendingUp, Users } from 'lucide-react';
import type { View } from '@/App';
import { supabase, type Company, type Employee } from '@/lib/supabase';
import { canAccessView, hasPermission, type ViewAccessKey } from '@/lib/permissions';

interface SectorDashboardProps {
  currentEmployee: Employee | null | undefined;
  employees: Employee[];
  companies: Company[];
  setView: (view: View) => void;
}

type SectorKey = 'financeiro' | 'rh' | 'dp' | 'ti' | 'diretoria';

type Metric = {
  label: string;
  value: string | number;
  tone: string;
};

type Sector = {
  key: SectorKey;
  label: string;
  view: View;
  icon: typeof Receipt;
  metrics: Metric[];
};

type CountOptions = {
  filters?: Record<string, any>;
  fromDate?: string | null;
  companyId?: string;
  companyColumn?: string;
};

async function countRows(table: string, options: CountOptions = {}) {
  let query = supabase.from(table).select('*', { count: 'exact', head: true });
  Object.entries(options.filters || {}).forEach(([key, value]) => {
    query = query.eq(key, value);
  });
  if (options.fromDate) query = query.gte('created_at', options.fromDate);
  if (options.companyId && options.companyId !== 'todos') {
    query = query.eq(options.companyColumn || 'company_id', options.companyId);
  }
  const { count } = await query;
  return count || 0;
}

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function SectorDashboard({ currentEmployee, employees, companies, setView }: SectorDashboardProps) {
  const [activeSector, setActiveSector] = useState<SectorKey>('financeiro');
  const [period, setPeriod] = useState<'30' | '90' | 'all'>('30');
  const [companyFilter, setCompanyFilter] = useState('todos');
  const [loading, setLoading] = useState(false);
  const [metrics, setMetrics] = useState<Record<SectorKey, Metric[]>>({
    financeiro: [],
    rh: [],
    dp: [],
    ti: [],
    diretoria: [],
  });

  const loadMetrics = useCallback(async () => {
    if (!currentEmployee) return;
    setLoading(true);
    const fromDate = period === 'all'
      ? null
      : new Date(Date.now() - Number(period) * 24 * 60 * 60 * 1000).toISOString();
    const scopedEmployees = companyFilter === 'todos'
      ? employees
      : employees.filter((employee) => employee.company_id === companyFilter);

    const [
      paymentsData,
      pendingPaymentApproval,
      pendingPaymentExecution,
      paidPayments,
      openJobs,
      pendingAccountRequests,
      pendingOffboardings,
      pendingVacations,
      pendingCertificates,
      pendingTimeAdjustments,
      openTickets,
      criticalTickets,
      maintenanceAssets,
      executiveMinutes,
      activeRisks,
      recentAuditLogs,
    ] = await Promise.all([
      supabase.from('payment_requests').select('total_amount,status,created_at').gte('created_at', fromDate || '1900-01-01'),
      countRows('payment_requests', { filters: { status: 'pendente_aprovacao' }, fromDate }),
      countRows('payment_requests', { filters: { status: 'aprovado' }, fromDate }),
      countRows('payment_requests', { filters: { status: 'pago' }, fromDate }),
      countRows('job_postings', { filters: { status: 'aberta' }, fromDate, companyId: companyFilter }),
      countRows('account_requests', { filters: { status: 'pendente' }, fromDate }),
      countRows('offboarding_requests', { filters: { status: 'pendente' }, fromDate }),
      countRows('dp_vacation_requests', { filters: { status: 'pendente' }, fromDate }),
      countRows('medical_certificates', { filters: { status: 'pendente' }, fromDate }),
      countRows('time_adjustments', { filters: { status: 'pendente' }, fromDate }),
      countRows('it_tickets', { filters: { status: 'aberto' }, fromDate, companyId: companyFilter }),
      countRows('it_tickets', { filters: { priority: 'critica' }, fromDate, companyId: companyFilter }),
      countRows('it_assets', { filters: { status: 'manutencao' }, fromDate, companyId: companyFilter }),
      countRows('executive_minutes', { fromDate }),
      countRows('risk_matrix_items', { filters: { status: 'ativo' }, fromDate }),
      countRows('audit_logs', { fromDate }),
    ]);

    const payments = ((paymentsData.data || []) as Array<{ total_amount?: number | null; status?: string | null }>);
    const openPaymentValue = payments
      .filter((item) => item.status !== 'pago')
      .reduce((sum, item) => sum + Number(item.total_amount || 0), 0);

    setMetrics({
      financeiro: [
        { label: 'Aguardando aprovacao', value: pendingPaymentApproval, tone: 'text-amber-300' },
        { label: 'Aguardando pagamento', value: pendingPaymentExecution, tone: 'text-blue-300' },
        { label: 'Pagos/liquidados', value: paidPayments, tone: 'text-emerald-300' },
        { label: 'Valor em aberto', value: currency(openPaymentValue), tone: 'text-white' },
      ],
      rh: [
        { label: 'Colaboradores ativos', value: scopedEmployees.length, tone: 'text-white' },
        { label: 'Vagas abertas', value: openJobs, tone: 'text-blue-300' },
        { label: 'Cadastros pendentes', value: pendingAccountRequests, tone: 'text-amber-300' },
        { label: 'Desligamentos pendentes', value: pendingOffboardings, tone: 'text-red-300' },
      ],
      dp: [
        { label: 'Ferias pendentes', value: pendingVacations, tone: 'text-amber-300' },
        { label: 'Atestados pendentes', value: pendingCertificates, tone: 'text-red-300' },
        { label: 'Ajustes de ponto', value: pendingTimeAdjustments, tone: 'text-blue-300' },
        { label: 'Colaboradores', value: scopedEmployees.length, tone: 'text-white' },
      ],
      ti: [
        { label: 'Chamados abertos', value: openTickets, tone: 'text-amber-300' },
        { label: 'Criticos', value: criticalTickets, tone: 'text-red-300' },
        { label: 'Ativos em manutencao', value: maintenanceAssets, tone: 'text-blue-300' },
        { label: 'Base de usuarios', value: scopedEmployees.length, tone: 'text-white' },
      ],
      diretoria: [
        { label: 'Atas registradas', value: executiveMinutes, tone: 'text-blue-300' },
        { label: 'Riscos ativos', value: activeRisks, tone: 'text-amber-300' },
        { label: 'Logs auditaveis', value: recentAuditLogs, tone: 'text-emerald-300' },
        { label: 'Empresas/filiais', value: new Set(scopedEmployees.map((employee) => employee.company_id).filter(Boolean)).size, tone: 'text-white' },
      ],
    });
    setLoading(false);
  }, [companyFilter, currentEmployee, employees, period]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const sectors = useMemo<Sector[]>(() => {
    const base: Sector[] = [
      { key: 'financeiro', label: 'Financeiro', view: 'payments', icon: Receipt, metrics: metrics.financeiro },
      { key: 'rh', label: 'RH', view: 'rh', icon: Briefcase, metrics: metrics.rh },
      { key: 'dp', label: 'DP', view: 'dp', icon: ClipboardCheck, metrics: metrics.dp },
      { key: 'ti', label: 'TI', view: 'it', icon: Laptop, metrics: metrics.ti },
      { key: 'diretoria', label: 'Diretoria', view: 'executive', icon: Landmark, metrics: metrics.diretoria },
    ];

    return base.filter((sector) => {
      if (sector.key === 'diretoria') {
        return canAccessView(currentEmployee?.role, sector.view as ViewAccessKey) || hasPermission(currentEmployee?.role, 'view_executive');
      }
      return canAccessView(currentEmployee?.role, sector.view as ViewAccessKey);
    });
  }, [currentEmployee?.role, metrics]);

  useEffect(() => {
    if (sectors.length > 0 && !sectors.some((sector) => sector.key === activeSector)) {
      setActiveSector(sectors[0].key);
    }
  }, [activeSector, sectors]);

  if (sectors.length === 0) return null;

  const active = sectors.find((sector) => sector.key === activeSector) || sectors[0];
  const ActiveIcon = active.icon;

  return (
    <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-3.5 sm:p-5 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div className="flex items-center justify-between sm:justify-start gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 sm:p-2 rounded-xl bg-violet-500/10 border border-violet-500/30 text-violet-300">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-slate-200 text-xs sm:text-sm">Dashboard por Setor</h2>
              <p className="text-[10px] sm:text-xs text-slate-400">KPIs consolidados da operação</p>
            </div>
          </div>

          {/* Quick Access Button to Active Sector on Mobile */}
          <button
            type="button"
            onClick={() => setView(active.view)}
            className="sm:hidden flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/40 text-violet-300 text-[11px] font-semibold transition-all active:scale-95"
          >
            <span>Abrir {active.label}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Filter controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value as '30' | '90' | 'all')}
            className="h-7 sm:h-8 px-2 rounded-lg bg-[#070d1e] border border-[#172545] text-[11px] sm:text-xs text-slate-200 focus:outline-none focus:border-violet-500"
          >
            <option value="30">30 dias</option>
            <option value="90">90 dias</option>
            <option value="all">Todo período</option>
          </select>
          <select
            value={companyFilter}
            onChange={(event) => setCompanyFilter(event.target.value)}
            className="h-7 sm:h-8 max-w-[130px] sm:max-w-[180px] px-2 rounded-lg bg-[#070d1e] border border-[#172545] text-[11px] sm:text-xs text-slate-200 focus:outline-none focus:border-violet-500 truncate"
          >
            <option value="todos">Todas lojas</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Sector Selection Grid - Fits all buttons on mobile without dragging! */}
      <div className="grid grid-cols-5 gap-1 sm:gap-2 mb-3">
        {sectors.map((sector) => (
          <button
            key={sector.key}
            onClick={() => setActiveSector(sector.key)}
            className={`py-1.5 px-1 rounded-lg border text-[11px] sm:text-xs font-bold transition-all text-center truncate ${
              activeSector === sector.key
                ? 'bg-violet-600 text-white border-violet-500 shadow-sm'
                : 'bg-[#070d1e] text-slate-400 border-[#172545] hover:text-white'
            }`}
            title={sector.label}
          >
            {sector.label}
          </button>
        ))}
      </div>

      {/* Main Grid: On desktop shows sector banner, on mobile shows compact 2x2 grid */}
      <div className="grid lg:grid-cols-[200px_1fr] gap-2.5 sm:gap-4">
        <button
          type="button"
          onClick={() => setView(active.view)}
          className="hidden lg:flex items-center justify-between gap-3 p-4 rounded-xl bg-[#070d1e] border border-[#172545] hover:border-violet-500/40 text-left transition-all group cursor-pointer"
        >
          <div>
            <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-700/40 text-violet-300 flex items-center justify-center mb-2.5">
              <ActiveIcon className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-white group-hover:text-violet-300 transition-colors">{active.label}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{loading ? 'Atualizando...' : 'Abrir módulo do setor'}</p>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 shrink-0 group-hover:translate-x-0.5 transition-transform" />
        </button>

        {/* 2x2 grid on mobile, 4 columns on desktop */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          {active.metrics.map((metric) => (
            <div key={metric.label} className="rounded-xl bg-[#070d1e] border border-[#172545] p-2.5 sm:p-3.5 flex flex-col justify-between">
              <p className={`text-base sm:text-2xl font-black tracking-tight ${metric.tone}`}>{metric.value}</p>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-1 truncate">{metric.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Footer Info: Compact 1-line strip */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-[10px] sm:text-xs text-slate-400 pt-2.5 mt-2.5 border-t border-[#172545]/60">
        <div className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span>{employees.length} colaboradores</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{new Set(employees.map((employee) => employee.company_id).filter(Boolean)).size} unidades</span>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-slate-500">
          <HeartPulse className="w-3.5 h-3.5 text-pink-400 shrink-0" />
          <span>RLS ativo</span>
        </div>
      </div>
    </div>
  );
}
