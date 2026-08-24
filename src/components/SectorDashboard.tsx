import { useCallback, useEffect, useMemo, useState } from 'react';
import { Briefcase, Building2, ChevronRight, ClipboardCheck, HeartPulse, Landmark, Laptop, Receipt, TrendingUp, Users } from 'lucide-react';
import type { View } from '@/App';
import { supabase, type Employee } from '@/lib/supabase';
import { canAccessView, hasPermission, type ViewAccessKey } from '@/lib/permissions';

interface SectorDashboardProps {
  currentEmployee: Employee | null | undefined;
  employees: Employee[];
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

async function countRows(table: string, filters: Record<string, any> = {}) {
  let query = supabase.from(table).select('*', { count: 'exact', head: true });
  Object.entries(filters).forEach(([key, value]) => {
    query = query.eq(key, value);
  });
  const { count } = await query;
  return count || 0;
}

function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function SectorDashboard({ currentEmployee, employees, setView }: SectorDashboardProps) {
  const [activeSector, setActiveSector] = useState<SectorKey>('financeiro');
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
      supabase.from('payment_requests').select('total_amount,status'),
      countRows('payment_requests', { status: 'pendente_aprovacao' }),
      countRows('payment_requests', { status: 'aprovado' }),
      countRows('payment_requests', { status: 'pago' }),
      countRows('job_postings', { status: 'aberta' }),
      countRows('account_requests', { status: 'pendente' }),
      countRows('offboarding_requests', { status: 'pendente' }),
      countRows('dp_vacation_requests', { status: 'pendente' }),
      countRows('medical_certificates', { status: 'pendente' }),
      countRows('time_adjustments', { status: 'pendente' }),
      countRows('it_tickets', { status: 'aberto' }),
      countRows('it_tickets', { priority: 'critica' }),
      countRows('it_assets', { status: 'manutencao' }),
      countRows('executive_minutes'),
      countRows('risk_matrix_items', { status: 'ativo' }),
      countRows('audit_logs'),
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
        { label: 'Colaboradores ativos', value: employees.length, tone: 'text-white' },
        { label: 'Vagas abertas', value: openJobs, tone: 'text-blue-300' },
        { label: 'Cadastros pendentes', value: pendingAccountRequests, tone: 'text-amber-300' },
        { label: 'Desligamentos pendentes', value: pendingOffboardings, tone: 'text-red-300' },
      ],
      dp: [
        { label: 'Ferias pendentes', value: pendingVacations, tone: 'text-amber-300' },
        { label: 'Atestados pendentes', value: pendingCertificates, tone: 'text-red-300' },
        { label: 'Ajustes de ponto', value: pendingTimeAdjustments, tone: 'text-blue-300' },
        { label: 'Colaboradores', value: employees.length, tone: 'text-white' },
      ],
      ti: [
        { label: 'Chamados abertos', value: openTickets, tone: 'text-amber-300' },
        { label: 'Criticos', value: criticalTickets, tone: 'text-red-300' },
        { label: 'Ativos em manutencao', value: maintenanceAssets, tone: 'text-blue-300' },
        { label: 'Base de usuarios', value: employees.length, tone: 'text-white' },
      ],
      diretoria: [
        { label: 'Atas registradas', value: executiveMinutes, tone: 'text-blue-300' },
        { label: 'Riscos ativos', value: activeRisks, tone: 'text-amber-300' },
        { label: 'Logs auditaveis', value: recentAuditLogs, tone: 'text-emerald-300' },
        { label: 'Empresas/filiais', value: new Set(employees.map((employee) => employee.company_id).filter(Boolean)).size, tone: 'text-white' },
      ],
    });
    setLoading(false);
  }, [currentEmployee, employees]);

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
    <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-violet-500/10 border border-violet-500/30 text-violet-300">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-200 text-sm">Dashboard por setor</h2>
            <p className="text-xs text-slate-500">KPIs separados por area para leitura rapida da operacao.</p>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 custom-scrollbar">
          {sectors.map((sector) => (
            <button
              key={sector.key}
              onClick={() => setActiveSector(sector.key)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold shrink-0 transition-all ${
                activeSector === sector.key
                  ? 'bg-violet-600 text-white border-violet-500'
                  : 'bg-[#070d1e] text-slate-400 border-[#172545] hover:text-white'
              }`}
            >
              {sector.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-[220px_1fr] gap-4">
        <button
          type="button"
          onClick={() => setView(active.view)}
          className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#070d1e] border border-[#172545] hover:border-violet-500/40 text-left transition-all"
        >
          <div>
            <div className="w-11 h-11 rounded-xl bg-violet-500/10 border border-violet-700/40 text-violet-300 flex items-center justify-center mb-3">
              <ActiveIcon className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-white">{active.label}</p>
            <p className="text-xs text-slate-500 mt-1">{loading ? 'Atualizando...' : 'Abrir modulo do setor'}</p>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
        </button>

        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {active.metrics.map((metric) => (
            <div key={metric.label} className="rounded-xl bg-[#070d1e] border border-[#172545] p-4 min-h-[96px]">
              <p className={`text-2xl font-black tracking-tight ${metric.tone}`}>{metric.value}</p>
              <p className="text-xs text-slate-400 mt-2">{metric.label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 mt-4">
        <div className="rounded-xl bg-[#070d1e] border border-[#172545] p-3 flex items-center gap-3">
          <Users className="w-4 h-4 text-blue-300" />
          <span className="text-xs text-slate-400">{employees.length} colaboradores na base</span>
        </div>
        <div className="rounded-xl bg-[#070d1e] border border-[#172545] p-3 flex items-center gap-3">
          <Building2 className="w-4 h-4 text-emerald-300" />
          <span className="text-xs text-slate-400">{new Set(employees.map((employee) => employee.company_id).filter(Boolean)).size} empresa(s)/filial(is)</span>
        </div>
        <div className="rounded-xl bg-[#070d1e] border border-[#172545] p-3 flex items-center gap-3">
          <HeartPulse className="w-4 h-4 text-pink-300" />
          <span className="text-xs text-slate-400">Indicadores respeitam permissoes e RLS</span>
        </div>
      </div>
    </div>
  );
}
