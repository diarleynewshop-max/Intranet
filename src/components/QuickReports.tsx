import React, { useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Users,
  Receipt,
  HeartHandshake,
  CalendarDays,
  Laptop,
  Briefcase,
  Umbrella,
  Printer,
  Eye,
  X,
  Building2,
  Calendar,
  Layers,
  FileCheck2,
  ShieldCheck,
} from 'lucide-react';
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
  icon: React.ComponentType<{ className?: string }>;
  view: ViewAccessKey;
  run: () => Promise<number>;
  hasPreview?: boolean;
  loadPreviewData?: () => Promise<{ title: string; subtitle: string; columns: string[]; rows: (string | number | null | undefined)[][] }>;
};

async function fetchRows<T>(table: string, select = '*') {
  const { data, error } = await supabase.from(table).select(select).order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []) as T[];
}

export function QuickReports({ currentEmployee, employees, companies }: QuickReportsProps) {
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState<{
    title: string;
    subtitle: string;
    columns: string[];
    rows: (string | number | null | undefined)[][];
  } | null>(null);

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

  const rawReports: ReportConfig[] = [
    {
      id: 'employees',
      label: 'Colaboradores',
      description: 'Equipe, cargos, empresas e status',
      icon: Users,
      view: 'employees',
      hasPreview: true,
      loadPreviewData: async () => {
        return {
          title: 'Relatório Consolidado de Colaboradores',
          subtitle: `Total de ${employees.length} colaboradores cadastrados • Gerado em ${new Date().toLocaleDateString('pt-BR')}`,
          columns: ['Nome', 'Cargo', 'Setor', 'Empresa', 'Nível', 'Status'],
          rows: employees.slice(0, 100).map((emp) => [
            emp.name || '',
            emp.position || '',
            emp.department || '',
            emp.company?.name || companyNameById.get(emp.company_id || '') || 'Geral',
            emp.role || '',
            emp.account_status || 'ativo',
          ]),
        };
      },
      run: async () => {
        downloadCsv(`relatorio-colaboradores-${reportDateSuffix()}`, employees, employeeColumns);
        return employees.length;
      },
    },
    {
      id: 'payments',
      label: 'Financeiro & Pagamentos',
      description: 'Orçamentos, vencimentos e centros de custo',
      icon: Receipt,
      view: 'payments',
      hasPreview: true,
      loadPreviewData: async () => {
        const rows = await fetchRows<any>('payment_requests');
        return {
          title: 'Extrato Gerencial de Pagamentos & Despesas',
          subtitle: `${rows.length} lançamentos registrados • Gerado em ${new Date().toLocaleDateString('pt-BR')}`,
          columns: ['Título', 'Categoria', 'Valor', 'Vencimento', 'Método', 'Status'],
          rows: rows.slice(0, 100).map((row) => [
            row.title,
            row.category,
            formatCurrencyCsv(row.total_amount),
            formatDateCsv(row.due_date),
            row.payment_method || '-',
            row.status,
          ]),
        };
      },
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
      id: 'benefits_closing',
      label: 'Fechamento de Benefícios',
      description: 'Custos por empresa e descontos em folha',
      icon: HeartHandshake,
      view: 'benefits',
      hasPreview: true,
      loadPreviewData: async () => {
        const [benefits, allocations] = await Promise.all([
          fetchRows<any>('company_benefits'),
          fetchRows<any>('employee_benefit_allocations').catch(() => []),
        ]);
        return {
          title: 'Fechamento Consolidado de Benefícios Corporativos',
          subtitle: `Custo corporativo vs Desconto em folha • ${benefits.length} benefícios ativos`,
          columns: ['Benefício', 'Categoria', 'Provedor', 'Valor Empresa', 'Regra Desconto'],
          rows: benefits.map((b) => [
            b.title,
            b.category,
            b.provider || 'Geral',
            b.company_value ? `R$ ${b.company_value}` : 'Integral',
            b.payroll_deduction_rule || 'Sem desconto',
          ]),
        };
      },
      run: async () => {
        const [requests, reimbursements, benefits] = await Promise.all([
          fetchRows<any>('benefit_requests'),
          fetchRows<any>('benefit_reimbursements'),
          fetchRows<any>('company_benefits'),
        ]);
        const rows = [
          ...benefits.map((b) => ({
            tipo: 'catalogo',
            titulo: b.title,
            detalhe: b.provider,
            valor: b.company_value,
            regra: b.payroll_deduction_rule,
            data: b.created_at,
          })),
          ...reimbursements.map((r) => ({
            tipo: 'reembolso',
            titulo: r.description,
            detalhe: r.category,
            valor: formatCurrencyCsv(r.amount),
            regra: r.status,
            data: r.created_at,
          })),
        ];
        downloadCsv(`relatorio-fechamento-beneficios-${reportDateSuffix()}`, rows, [
          { header: 'Tipo', value: (row) => row.tipo },
          { header: 'Titulo/Descricao', value: (row) => row.titulo },
          { header: 'Detalhes/Provedor', value: (row) => row.detalhe },
          { header: 'Valor', value: (row) => row.valor },
          { header: 'Status/Regra', value: (row) => row.regra },
          { header: 'Data', value: (row) => formatDateCsv(row.data) },
        ]);
        return rows.length;
      },
    },
    {
      id: 'dp_payroll',
      label: 'Ponto & Folha (DP)',
      description: 'Horas, atestados, abonos e férias',
      icon: Umbrella,
      view: 'dp',
      hasPreview: true,
      loadPreviewData: async () => {
        const [certs, vacations] = await Promise.all([
          fetchRows<any>('medical_certificates'),
          fetchRows<any>('dp_vacation_requests'),
        ]);
        return {
          title: 'Relatório Consolidado de Departamento Pessoal',
          subtitle: `Atestados médicos e férias para fechamento de folha • Gerado em ${new Date().toLocaleDateString('pt-BR')}`,
          columns: ['Tipo', 'Colaborador/ID', 'Período/Dias', 'Status', 'Data'],
          rows: [
            ...certs.slice(0, 30).map((c) => ['Atestado Médico', c.employee_id, `${c.days_off} dias`, c.status, formatDateCsv(c.start_date)]),
            ...vacations.slice(0, 30).map((v) => ['Férias', v.employee_id, `${v.days_count || 30} dias`, v.status, formatDateCsv(v.start_date)]),
          ],
        };
      },
      run: async () => {
        const [vacations, certs, adjustments, payslips] = await Promise.all([
          fetchRows<any>('dp_vacation_requests'),
          fetchRows<any>('medical_certificates'),
          fetchRows<any>('time_adjustments'),
          fetchRows<any>('dp_payslips'),
        ]);
        const rows = [
          ...vacations.map((row) => ({
            tipo: 'ferias',
            titulo: `${formatDateCsv(row.start_date)} a ${formatDateCsv(row.end_date)}`,
            status: row.status,
            colaborador: row.employee_id,
            data: row.created_at,
          })),
          ...certs.map((row) => ({
            tipo: 'atestado',
            titulo: `${row.days_off} dia(s) - CID: ${row.cid || 'N/A'}`,
            status: row.status,
            colaborador: row.employee_id,
            data: row.created_at,
          })),
          ...adjustments.map((row) => ({
            tipo: 'ajuste_ponto',
            titulo: row.reason,
            status: row.status,
            colaborador: row.employee_id,
            data: row.created_at,
          })),
          ...payslips.map((row) => ({
            tipo: 'holerite',
            titulo: row.reference_month,
            status: row.read_at ? 'lido' : 'nao_lido',
            colaborador: row.employee_id,
            data: row.created_at,
          })),
        ];
        downloadCsv(`relatorio-dp-folha-${reportDateSuffix()}`, rows, [
          { header: 'Tipo', value: (row) => row.tipo },
          { header: 'Titulo/Descricao', value: (row) => row.titulo },
          { header: 'Status', value: (row) => row.status },
          { header: 'Colaborador ID', value: (row) => row.colaborador },
          { header: 'Data', value: (row) => formatDateCsv(row.data) },
        ]);
        return rows.length;
      },
    },
    {
      id: 'it_assets_custody',
      label: 'TI & Termos de Ativos',
      description: 'Inventário, guarda patrimonial e chamados',
      icon: Laptop,
      view: 'it',
      hasPreview: true,
      loadPreviewData: async () => {
        const [assets, terms] = await Promise.all([
          fetchRows<any>('it_assets'),
          fetchRows<any>('asset_custody_terms').catch(() => []),
        ]);
        return {
          title: 'Inventário Patrimonial & Termos de Guarda',
          subtitle: `${assets.length} ativos cadastrados • ${terms.length} termos de responsabilidade`,
          columns: ['Equipamento', 'Tipo', 'Nº Série/Patrimônio', 'Status', 'Empresa'],
          rows: assets.slice(0, 100).map((a) => [
            a.name,
            a.type,
            a.serial_number || a.asset_tag || '-',
            a.status,
            companyNameById.get(a.company_id || '') || 'Geral',
          ]),
        };
      },
      run: async () => {
        const [tickets, assets, terms] = await Promise.all([
          fetchRows<any>('it_tickets'),
          fetchRows<any>('it_assets'),
          fetchRows<any>('asset_custody_terms').catch(() => []),
        ]);
        const rows = [
          ...assets.map((row) => ({
            tipo: 'ativo',
            titulo: row.name,
            detalhe: row.serial_number || '',
            status: row.status,
            prioridade: row.type,
            data: row.created_at,
          })),
          ...terms.map((row) => ({
            tipo: 'termo_guarda',
            titulo: `Termo #${row.id.slice(0, 8)}`,
            detalhe: row.signer_name || '',
            status: row.status,
            prioridade: row.term_type || 'entrega',
            data: row.created_at,
          })),
          ...tickets.map((row) => ({
            tipo: 'chamado',
            titulo: row.title,
            detalhe: row.category || '',
            status: row.status,
            prioridade: row.priority,
            data: row.created_at,
          })),
        ];
        downloadCsv(`relatorio-ti-ativos-${reportDateSuffix()}`, rows, [
          { header: 'Tipo', value: (row) => row.tipo },
          { header: 'Titulo/Equipamento', value: (row) => row.titulo },
          { header: 'Detalhes/Serie', value: (row) => row.detalhe },
          { header: 'Status', value: (row) => row.status },
          { header: 'Categoria/Tipo', value: (row) => row.prioridade },
          { header: 'Data', value: (row) => formatDateCsv(row.data) },
        ]);
        return rows.length;
      },
    },
    {
      id: 'rh',
      label: 'RH & Recrutamento',
      description: 'Vagas, candidatos e desligamentos',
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
      id: 'calendar',
      label: 'Comunicação & Eventos',
      description: 'Comunicados, mural e agenda',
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
  ];

  const reports = rawReports.filter((report) => canAccessView(currentEmployee?.role, report.view));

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
        summary: `Exportou relatório ${report.label} (${exportedRows} linhas)`,
        metadata: { rows: exportedRows },
      });
    } catch (err: any) {
      console.error('Erro ao exportar relatório:', err);
      alert('Erro ao exportar relatório: ' + err.message);
    } finally {
      setExportingId(null);
    }
  };

  const handleOpenPreview = async (report: ReportConfig) => {
    if (!report.loadPreviewData) return;
    setPreviewLoading(true);
    setPreviewModalOpen(true);
    try {
      const data = await report.loadPreviewData();
      setPreviewData(data);
    } catch (err: any) {
      console.error('Erro ao carregar prévia do relatório:', err);
      alert('Não foi possível gerar a prévia: ' + err.message);
      setPreviewModalOpen(false);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (reports.length === 0) return null;

  return (
    <>
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-3.5 sm:p-5 shadow-xl">
        <div className="flex items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 sm:p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-slate-200 text-xs sm:text-sm">Central de Relatórios & Exportações</h2>
              <p className="text-[10px] sm:text-xs text-slate-400">Exportação em CSV/Excel e Modo Executivo para Impressão</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3">
          {reports.map((report) => {
            const Icon = report.icon;
            const busy = exportingId === report.id;
            return (
              <div
                key={report.id}
                className="flex flex-col justify-between p-3 rounded-xl bg-[#070d1e] border border-[#172545] hover:border-cyan-500/40 hover:bg-[#101e3d]/40 transition-all group"
              >
                <div className="flex items-start gap-2.5 mb-2.5">
                  <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-300 border border-cyan-700/40 shrink-0 group-hover:bg-cyan-500/20 transition-colors">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">{report.label}</p>
                    <p className="text-[11px] text-slate-400 leading-tight line-clamp-2 mt-0.5">{report.description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#172545]/60">
                  {report.hasPreview && (
                    <button
                      type="button"
                      onClick={() => handleOpenPreview(report)}
                      className="px-2.5 py-1 text-[11px] font-medium text-cyan-400 bg-cyan-950/40 hover:bg-cyan-900/50 border border-cyan-800/50 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                      title="Visualizar e Imprimir"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Prévia</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => runReport(report)}
                    disabled={Boolean(exportingId)}
                    className="px-2.5 py-1 text-[11px] font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
                    title="Baixar Planilha CSV"
                  >
                    {busy ? (
                      <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    ) : (
                      <Download className="w-3 h-3" />
                    )}
                    <span>Exportar</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal de Prévia Executiva / Impressão */}
      {previewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-xs animate-in fade-in">
          <div className="bg-[#0b1428] w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl border border-[#172545] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 border-b border-[#172545] flex items-center justify-between bg-[#070d1e]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-cyan-500/20 text-cyan-400 rounded-xl border border-cyan-500/30">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm sm:text-base">
                    {previewData?.title || 'Visualização do Relatório'}
                  </h3>
                  <p className="text-xs text-slate-400">{previewData?.subtitle || 'Carregando dados...'}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-500 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-[#142347] rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Content - Styled for print */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-[#050b18] print:bg-white print:text-black">
              {previewLoading ? (
                <div className="py-16 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
                  <span className="w-8 h-8 rounded-full border-2 border-cyan-400/30 border-t-cyan-400 animate-spin" />
                  <p className="text-xs">Processando dados do relatório...</p>
                </div>
              ) : previewData ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[#172545] print:border-slate-300">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-cyan-400" />
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-300 print:text-black">Órbita Intranet Corporativa</span>
                    </div>
                    <span className="text-xs text-slate-400 print:text-slate-600">Confidencial • Uso Interno</span>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-[#172545] print:border-slate-300">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#0b1428] text-cyan-300 border-b border-[#172545] print:bg-slate-100 print:text-black">
                          {previewData.columns.map((col, idx) => (
                            <th key={idx} className="p-2.5 font-bold whitespace-nowrap">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#172545]/60 print:divide-slate-200">
                        {previewData.rows.map((row, rowIdx) => (
                          <tr key={rowIdx} className="hover:bg-[#101e3d]/30 transition-colors">
                            {row.map((cell, cellIdx) => (
                              <td key={cellIdx} className="p-2.5 text-slate-300 print:text-black whitespace-nowrap">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <p className="text-[11px] text-slate-500 print:text-slate-600 text-right">
                    Exibindo os primeiros {previewData.rows.length} registros consolidados. Para a base completa, utilize o botão Exportar CSV.
                  </p>
                </div>
              ) : (
                <p className="text-slate-400 text-center py-8">Nenhum dado disponível para exibição.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
