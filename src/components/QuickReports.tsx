import { useState } from 'react';
import { Download, FileSpreadsheet, Users, Receipt, HeartHandshake, CalendarDays, Laptop, Briefcase, Umbrella } from 'lucide-react';
import { supabase, type Company, type Employee } from '@/lib/supabase';
import { canAccessView, type ViewAccessKey } from '@/lib/permissions';
import { downloadCsv, formatCurrencyCsv, formatDateCsv, reportDateSuffix, type CsvColumn } from '@/lib/csvExport';
import { recordAuditLog } from '@/lib/audit';

interface QuickReportsProps {
  currentEmployee: Employee | null | undefined;
  employees: Employee[];
  companies: Company[];
}

type ReportConfig = {
  id: string;
  label: string;
  description: string;
  icon: typeof FileSpreadsheet;
  view: ViewAccessKey;
  run: () => Promise<number>;
};

async function fetchRows<T>(table: string, select = '*') {
  const { data, error } = await supabase.from(table).select(select).order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []) as T[];
}

export function QuickReports({ currentEmployee, employees, companies }: QuickReportsProps) {
  const [exportingId, setExportingId] = useState<string | null>(null);

  const companyNameById = new Map(companies.map((company) => [company.id, company.name]));

  const employeeColumns: CsvColumn<Employee>[] = [
    { header: 'Nome', value: (row) => row.name },
    { header: 'Email', value: (row) => row.email },
    { header: 'Nivel', value: (row) => row.role },
    { header: 'Cargo', value: (row) => row.position },
    { header: 'Setor', value: (row) => row.department },
    { header: 'Empresa', value: (row) => row.company?.name || companyNameById.get(row.company_id || '') || row.legal_company_name },
    { header: 'Status da conta', value: (row) => row.account_status },
    { header: 'Nascimento', value: (row) => formatDateCsv(row.birth_date) },
    { header: 'Admissao', value: (row) => formatDateCsv(row.admission_date) },
  ];

  const reports: ReportConfig[] = [
    {
      id: 'employees',
      label: 'Colaboradores',
      description: 'Equipe, cargos, empresas e status',
      icon: Users,
      view: 'employees',
      run: async () => {
        downloadCsv(`relatorio-colaboradores-${reportDateSuffix()}`, employees, employeeColumns);
        return employees.length;
      },
    },
    {
      id: 'payments',
      label: 'Financeiro',
      description: 'Orcamentos, vencimentos e status',
      icon: Receipt,
      view: 'payments',
      run: async () => {
        const rows = await fetchRows<any>('payment_requests');
        downloadCsv(`relatorio-financeiro-${reportDateSuffix()}`, rows, [
          { header: 'Titulo', value: (row) => row.title },
          { header: 'Categoria', value: (row) => row.category },
          { header: 'Valor', value: (row) => formatCurrencyCsv(row.total_amount) },
          { header: 'Vencimento', value: (row) => formatDateCsv(row.due_date) },
          { header: 'Metodo', value: (row) => row.payment_method },
          { header: 'Status', value: (row) => row.status },
          { header: 'Criado em', value: (row) => formatDateCsv(row.created_at) },
          { header: 'Aprovado em', value: (row) => formatDateCsv(row.approved_at) },
          { header: 'Pago em', value: (row) => formatDateCsv(row.paid_at) },
        ]);
        return rows.length;
      },
    },
    {
      id: 'rh',
      label: 'RH',
      description: 'Vagas, candidaturas e desligamentos',
      icon: Briefcase,
      view: 'rh',
      run: async () => {
        const [jobs, applications, offboardings] = await Promise.all([
          fetchRows<any>('job_postings'),
          fetchRows<any>('job_applications'),
          fetchRows<any>('offboarding_requests'),
        ]);
        const rows = [
          ...jobs.map((row) => ({ tipo: 'vaga', titulo: row.title, status: row.status, colaborador: '', data: row.created_at })),
          ...applications.map((row) => ({ tipo: 'candidatura', titulo: row.job_id, status: row.stage, colaborador: row.employee_id, data: row.created_at })),
          ...offboardings.map((row) => ({ tipo: 'desligamento', titulo: row.reason, status: row.status, colaborador: row.employee_id, data: row.created_at })),
        ];
        downloadCsv(`relatorio-rh-${reportDateSuffix()}`, rows, [
          { header: 'Tipo', value: (row) => row.tipo },
          { header: 'Titulo', value: (row) => row.titulo },
          { header: 'Status', value: (row) => row.status },
          { header: 'Colaborador', value: (row) => row.colaborador },
          { header: 'Data', value: (row) => formatDateCsv(row.data) },
        ]);
        return rows.length;
      },
    },
    {
      id: 'dp',
      label: 'DP',
      description: 'Ferias, atestados, ajustes e holerites',
      icon: Umbrella,
      view: 'dp',
      run: async () => {
        const [vacations, certs, adjustments, payslips] = await Promise.all([
          fetchRows<any>('dp_vacation_requests'),
          fetchRows<any>('medical_certificates'),
          fetchRows<any>('time_adjustments'),
          fetchRows<any>('dp_payslips'),
        ]);
        const rows = [
          ...vacations.map((row) => ({ tipo: 'ferias', titulo: `${formatDateCsv(row.start_date)} a ${formatDateCsv(row.end_date)}`, status: row.status, colaborador: row.employee_id, data: row.created_at })),
          ...certs.map((row) => ({ tipo: 'atestado', titulo: `${row.days_off} dia(s)`, status: row.status, colaborador: row.employee_id, data: row.created_at })),
          ...adjustments.map((row) => ({ tipo: 'ajuste_ponto', titulo: row.reason, status: row.status, colaborador: row.employee_id, data: row.created_at })),
          ...payslips.map((row) => ({ tipo: 'holerite', titulo: row.reference_month, status: row.read_at ? 'lido' : 'nao_lido', colaborador: row.employee_id, data: row.created_at })),
        ];
        downloadCsv(`relatorio-dp-${reportDateSuffix()}`, rows, [
          { header: 'Tipo', value: (row) => row.tipo },
          { header: 'Titulo', value: (row) => row.titulo },
          { header: 'Status', value: (row) => row.status },
          { header: 'Colaborador', value: (row) => row.colaborador },
          { header: 'Data', value: (row) => formatDateCsv(row.data) },
        ]);
        return rows.length;
      },
    },
    {
      id: 'benefits',
      label: 'Beneficios',
      description: 'Solicitacoes e reembolsos',
      icon: HeartHandshake,
      view: 'benefits',
      run: async () => {
        const [requests, reimbursements] = await Promise.all([
          fetchRows<any>('benefit_requests'),
          fetchRows<any>('benefit_reimbursements'),
        ]);
        const rows = [
          ...requests.map((row) => ({ tipo: 'beneficio', titulo: row.benefit_name || row.request_type, valor: '', status: row.status, colaborador: row.employee_id, data: row.created_at })),
          ...reimbursements.map((row) => ({ tipo: 'reembolso', titulo: row.description, valor: formatCurrencyCsv(row.amount), status: row.status, colaborador: row.employee_id, data: row.created_at })),
        ];
        downloadCsv(`relatorio-beneficios-${reportDateSuffix()}`, rows, [
          { header: 'Tipo', value: (row) => row.tipo },
          { header: 'Titulo', value: (row) => row.titulo },
          { header: 'Valor', value: (row) => row.valor },
          { header: 'Status', value: (row) => row.status },
          { header: 'Colaborador', value: (row) => row.colaborador },
          { header: 'Data', value: (row) => formatDateCsv(row.data) },
        ]);
        return rows.length;
      },
    },
    {
      id: 'calendar',
      label: 'Comunicacao',
      description: 'Comunicados e agenda',
      icon: CalendarDays,
      view: 'announcements',
      run: async () => {
        const [announcements, events] = await Promise.all([
          fetchRows<any>('announcements'),
          fetchRows<any>('events'),
        ]);
        const rows = [
          ...announcements.map((row) => ({ tipo: 'comunicado', titulo: row.title, status: row.priority, data: row.created_at })),
          ...events.map((row) => ({ tipo: 'evento', titulo: row.title, status: row.location || '', data: row.start_time })),
        ];
        downloadCsv(`relatorio-comunicacao-${reportDateSuffix()}`, rows, [
          { header: 'Tipo', value: (row) => row.tipo },
          { header: 'Titulo', value: (row) => row.titulo },
          { header: 'Status/Local', value: (row) => row.status },
          { header: 'Data', value: (row) => formatDateCsv(row.data) },
        ]);
        return rows.length;
      },
    },
    {
      id: 'it',
      label: 'TI',
      description: 'Chamados e ativos',
      icon: Laptop,
      view: 'it',
      run: async () => {
        const [tickets, assets] = await Promise.all([
          fetchRows<any>('it_tickets'),
          fetchRows<any>('it_assets'),
        ]);
        const rows = [
          ...tickets.map((row) => ({ tipo: 'chamado', titulo: row.title, status: row.status, prioridade: row.priority, data: row.created_at })),
          ...assets.map((row) => ({ tipo: 'ativo', titulo: row.name, status: row.status, prioridade: row.type, data: row.created_at })),
        ];
        downloadCsv(`relatorio-ti-${reportDateSuffix()}`, rows, [
          { header: 'Tipo', value: (row) => row.tipo },
          { header: 'Titulo', value: (row) => row.titulo },
          { header: 'Status', value: (row) => row.status },
          { header: 'Prioridade/Tipo', value: (row) => row.prioridade },
          { header: 'Data', value: (row) => formatDateCsv(row.data) },
        ]);
        return rows.length;
      },
    },
  ].filter((report) => canAccessView(currentEmployee?.role, report.view));

  const runReport = async (report: ReportConfig) => {
    if (!currentEmployee) return;
    setExportingId(report.id);
    try {
      const exportedRows = await report.run();
      await recordAuditLog({
        actorEmployeeId: currentEmployee.id,
        action: 'report.exported',
        entityType: 'reports',
        entityId: report.id,
        summary: `Exportou relatorio ${report.label}`,
        metadata: { rows: exportedRows },
      });
    } catch (err: any) {
      console.error('Erro ao exportar relatorio:', err);
      alert('Erro ao exportar relatorio: ' + err.message);
    } finally {
      setExportingId(null);
    }
  };

  if (reports.length === 0) return null;

  return (
    <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-3.5 sm:p-5 shadow-xl">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 sm:p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
            <FileSpreadsheet className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-bold text-slate-200 text-xs sm:text-sm">Relatórios Rápidos</h2>
            <p className="text-[10px] sm:text-xs text-slate-400">Exportação CSV pronta para Excel</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2 sm:gap-3">
        {reports.map((report) => {
          const Icon = report.icon;
          const busy = exportingId === report.id;
          return (
            <button
              key={report.id}
              onClick={() => runReport(report)}
              disabled={Boolean(exportingId)}
              className="flex items-center justify-between gap-2 p-2.5 sm:p-3 rounded-xl bg-[#070d1e] border border-[#172545] hover:border-cyan-500/40 hover:bg-[#101e3d]/50 transition-all text-left disabled:opacity-50 cursor-pointer group"
            >
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <div className="p-1.5 sm:p-2 rounded-lg bg-cyan-500/10 text-cyan-300 border border-cyan-700/40 shrink-0 group-hover:bg-cyan-500/20 transition-colors">
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] sm:text-xs font-bold text-white truncate">{report.label}</p>
                  <p className="text-[9px] sm:text-[11px] text-slate-400 truncate">{report.description}</p>
                </div>
              </div>
              {busy ? (
                <span className="w-3.5 h-3.5 rounded-full border-2 border-cyan-300/30 border-t-cyan-300 animate-spin shrink-0" />
              ) : (
                <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500 shrink-0 group-hover:text-cyan-300 transition-colors" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
