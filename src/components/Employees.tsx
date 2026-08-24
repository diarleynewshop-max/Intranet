import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  X,
  Mail,
  Trash2,
  Shield,
  Crown,
  User,
  ChevronDown,
  ChevronRight,
  Building2,
  Pencil,
  Upload,
  Camera,
  Image as ImageIcon,
  Cake,
  CheckCircle2,
  XCircle,
  SlidersHorizontal,
  History,
  Search,
  RefreshCw,
  Activity,
  UsersRound,
  Download,
  Eye,
  AlertTriangle,
  BarChart3,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type EmployeeRole,
  type Company,
  roleLabels,
  roleColors,
  roleOrder,
  roleHierarchy,
  positionOptions,
  type EmployeeConfidential,
  type AccountRequest,
  type RoleAccessSetting,
  type AuditLog,
} from '@/lib/supabase';
import { canAccessView, hasPermission, roleAccessViewOptions, roleActionOptions, type ResourceAction, type ViewAccessKey } from '@/lib/permissions';
import { recordAuditLog } from '@/lib/audit';

interface Props {
  employees: Employee[];
  onRefresh: () => void;
  currentEmployee: Employee | null;
  onRoleAccessChanged?: () => void | Promise<void>;
}

const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
];

const formatCPF = (val: string) => {
  const digits = val.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
};

const onlyDigits = (value: string) => value.replace(/\D/g, '');

const formatCNPJ = (val: string) => {
  const digits = onlyDigits(val).slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
};

const auditSectionLabel = (section: string) => {
  const labels: Record<string, string> = {
    financeiro: 'Financeiro', payment_requests: 'Financeiro', payment_request_logs: 'Financeiro',
    forms: 'Formulários', form_recipients: 'Formulários', form_signatures: 'Formulários', form_responses: 'Formulários',
    announcements: 'Comunicados', campaign_banners: 'Comunicados', events: 'Agenda',
    employees: 'Funcionários', account_requests: 'Cadastros', companies: 'Empresas',
    it_tickets: 'TI', it_assets: 'TI', benefit_requests: 'Benefícios', benefit_reimbursements: 'Benefícios',
    rh_trainings: 'Treinamentos', rh_training_enrollments: 'Treinamentos',
    executive_minutes: 'Diretoria', risk_matrix_items: 'GRIS', non_conformities: 'GRIS', audit_checklists: 'GRIS',
  };
  return labels[section] || section.replace(/_/g, ' ');
};

const auditFieldLabel = (field: string) => {
  const labels: Record<string, string> = {
    total_amount: 'Valor total', status: 'Situação', due_date: 'Vencimento',
    payment_method: 'Forma de pagamento', locked: 'Bloqueado', active: 'Ativo',
    priority: 'Prioridade', assigned_to: 'Responsável', company_id: 'Empresa',
    approved_at: 'Aprovado em', paid_at: 'Pago em', selected_quote_id: 'Orçamento escolhido',
  };
  return labels[field] || field.replace(/_/g, ' ');
};

const formatAuditValue = (value: unknown) => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

const isCriticalAuditLog = (log: AuditLog) => {
  const criticalActions = new Set([
    'financeiro.pagamento', 'financeiro.aprovacao', 'financeiro.cancelamento',
    'financeiro.limite_excedido', 'role_access.updated', 'auth.access_denied', 'auth.login_failed',
  ]);
  const changedFields = log.metadata?.changed_fields as Record<string, unknown> | undefined;
  return criticalActions.has(log.action) || log.action.endsWith('.delete') || Boolean(
    log.entity_type === 'payment_requests' && changedFields?.total_amount
  );
};

function AuditDetailModal({ log, onClose }: { log: AuditLog | null; onClose: () => void }) {
  if (!log) return null;
  const metadata = log.metadata || {};
  const changedFields = (metadata.changed_fields || {}) as Record<string, { before?: unknown; after?: unknown }>;
  const extraMetadata = Object.fromEntries(
    Object.entries(metadata).filter(([key]) => !['changed_fields', 'email_hash'].includes(key))
  );

  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm" onMouseDown={onClose}>
    <section className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#24365e] bg-[#0b1428] shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
      <header className="sticky top-0 flex items-start justify-between gap-4 border-b border-[#172545] bg-[#0b1428] p-5">
        <div><p className="text-[10px] font-bold uppercase tracking-wider text-blue-400">Detalhe da auditoria</p><h3 className="mt-1 text-base font-bold text-white">{log.summary}</h3></div>
        <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-[#172545] hover:text-white"><X className="h-5 w-5" /></button>
      </header>
      <div className="space-y-5 p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AuditSummary label="Pessoa" value={log.actor?.name || 'Sistema'} icon={<User className="h-4 w-4" />} compact />
          <AuditSummary label="Seção" value={auditSectionLabel(log.entity_type)} icon={<Building2 className="h-4 w-4" />} compact />
          <AuditSummary label="Ação" value={log.action} icon={<Activity className="h-4 w-4" />} compact />
          <AuditSummary label="Data e hora" value={new Date(log.created_at).toLocaleString('pt-BR')} icon={<History className="h-4 w-4" />} compact />
        </div>

        {Object.keys(changedFields).length > 0 && <div>
          <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-white"><BarChart3 className="h-4 w-4 text-blue-400" /> Antes e depois</h4>
          <div className="overflow-hidden rounded-xl border border-[#172545]">
            <div className="grid grid-cols-[130px_1fr_1fr] bg-[#070d1e] px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-slate-500"><span>Campo</span><span>Antes</span><span>Depois</span></div>
            {Object.entries(changedFields).map(([field, value]) => <div key={field} className="grid grid-cols-[130px_1fr_1fr] gap-2 border-t border-[#172545] px-3 py-2 text-xs"><span className="font-semibold text-slate-300">{auditFieldLabel(field)}</span><span className="break-words text-red-300">{formatAuditValue(value?.before)}</span><span className="break-words text-emerald-300">{formatAuditValue(value?.after)}</span></div>)}
          </div>
        </div>}

        {Object.keys(extraMetadata).length > 0 && <div>
          <h4 className="mb-2 text-sm font-bold text-white">Dados registrados</h4>
          <pre className="overflow-x-auto rounded-xl border border-[#172545] bg-[#070d1e] p-3 text-[11px] leading-relaxed text-slate-300">{JSON.stringify(extraMetadata, null, 2)}</pre>
        </div>}
      </div>
    </section>
  </div>;
}

function AuditSummary({ label, value, icon, compact = false }: { label: string; value: string; icon: React.ReactNode; compact?: boolean }) {
  return <div className="rounded-xl border border-[#172545] bg-[#070d1e] p-3">
    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{icon}{label}</div>
    <p className={`mt-1 font-bold text-white ${compact ? 'truncate text-xs' : 'text-lg'}`} title={value}>{value}</p>
  </div>;
}

export function Employees({ employees, onRefresh, currentEmployee, onRoleAccessChanged }: Props) {
  /*
    CPF so aparece para DP/RH (mesmo nivel de manage_dp). Esta tela e o
    diretorio geral, aberto a qualquer colaborador — antes ela estampava o
    CPF de todo mundo no cartao.
  */
  const canSeeCpf = hasPermission(currentEmployee?.role, 'manage_dp');
  const canManageEmployees = hasPermission(currentEmployee?.role, 'manage_employees');
  const canApproveAccounts = currentEmployee?.role === 'admin';
  const canEditRoles = currentEmployee?.role === 'admin';
  const [cpfMap, setCpfMap] = useState<Record<string, string>>({});
  const [companies, setCompanies] = useState<Company[]>([]);
  const [accountRequests, setAccountRequests] = useState<AccountRequest[]>([]);
  const [accountStatusFilter, setAccountStatusFilter] = useState<'pendente' | 'aprovado' | 'rejeitado' | 'todos'>('pendente');
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [roleAccessSettings, setRoleAccessSettingsState] = useState<RoleAccessSetting[]>([]);
  const [updatingAccessKey, setUpdatingAccessKey] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loadingAuditLogs, setLoadingAuditLogs] = useState(false);
  const [auditPeriod, setAuditPeriod] = useState<'hoje' | '7d' | '30d' | 'todos'>('30d');
  const [auditEmployeeId, setAuditEmployeeId] = useState('');
  const [auditSection, setAuditSection] = useState('');
  const [auditAction, setAuditAction] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditCriticalOnly, setAuditCriticalOnly] = useState(false);
  const [selectedAuditLog, setSelectedAuditLog] = useState<AuditLog | null>(null);

  const loadCpfs = useCallback(async () => {
    if (!canSeeCpf) { setCpfMap({}); return; }
    const { data } = await supabase
      .from('employee_confidential')
      .select('employee_id, cpf');
    if (data) {
      setCpfMap(
        Object.fromEntries(
          (data as EmployeeConfidential[])
            .filter((c) => c.cpf)
            .map((c) => [c.employee_id, c.cpf as string])
        )
      );
    }
  }, [canSeeCpf]);

  useEffect(() => {
    loadCpfs();
  }, [loadCpfs]);

  const loadAccountRequests = useCallback(async () => {
    if (!canApproveAccounts) {
      setAccountRequests([]);
      return;
    }
    setLoadingRequests(true);
    const { data, error } = await supabase
      .from('account_requests')
      .select('*')
      .order('requested_at', { ascending: false });
    if (!error && data) setAccountRequests(data as AccountRequest[]);
    setLoadingRequests(false);
  }, [canApproveAccounts]);

  useEffect(() => {
    loadAccountRequests();
  }, [loadAccountRequests]);

  const loadRoleAccess = useCallback(async () => {
    if (!canApproveAccounts) {
      setRoleAccessSettingsState([]);
      return;
    }
    const { data } = await supabase
      .from('role_access_settings')
      .select('*')
      .order('role')
      .order('kind')
      .order('key');
    if (data) setRoleAccessSettingsState(data as RoleAccessSetting[]);
  }, [canApproveAccounts]);

  useEffect(() => {
    loadRoleAccess();
  }, [loadRoleAccess]);

  const loadAuditLogs = useCallback(async () => {
    if (!canApproveAccounts) {
      setAuditLogs([]);
      return;
    }

    setLoadingAuditLogs(true);
    let query = supabase
      .from('audit_logs')
      .select('*, actor:employees(*)')
      .order('created_at', { ascending: false })
      .limit(1000);

    if (auditPeriod !== 'todos') {
      const since = new Date();
      if (auditPeriod === 'hoje') since.setHours(0, 0, 0, 0);
      if (auditPeriod === '7d') since.setDate(since.getDate() - 7);
      if (auditPeriod === '30d') since.setDate(since.getDate() - 30);
      query = query.gte('created_at', since.toISOString());
    }
    if (auditEmployeeId) query = query.eq('actor_employee_id', auditEmployeeId);
    if (auditSection) query = query.eq('entity_type', auditSection);
    if (auditAction) query = query.eq('action', auditAction);

    const { data } = await query;
    setAuditLogs((data as AuditLog[]) || []);
    setLoadingAuditLogs(false);
  }, [canApproveAccounts, auditAction, auditEmployeeId, auditPeriod, auditSection]);

  useEffect(() => {
    loadAuditLogs();
  }, [loadAuditLogs]);

  const auditSections = Array.from(new Set(auditLogs.map((log) => log.entity_type))).sort();
  const auditActions = Array.from(new Set(auditLogs.map((log) => log.action))).sort();
  const visibleAuditLogs = auditLogs.filter((log) => {
    const search = auditSearch.trim().toLowerCase();
    const matchesSearch = !search || [log.summary, log.actor?.name, log.action, log.entity_type]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(search));
    return matchesSearch && (!auditCriticalOnly || isCriticalAuditLog(log));
  });
  const auditByPerson = Object.entries(visibleAuditLogs.reduce<Record<string, number>>((result, log) => {
    const label = log.actor?.name || 'Sistema';
    result[label] = (result[label] || 0) + 1;
    return result;
  }, {})).sort(([, a], [, b]) => b - a).slice(0, 5);
  const auditBySection = Object.entries(visibleAuditLogs.reduce<Record<string, number>>((result, log) => {
    const label = auditSectionLabel(log.entity_type);
    result[label] = (result[label] || 0) + 1;
    return result;
  }, {})).sort(([, a], [, b]) => b - a).slice(0, 5);

  const exportAuditLogs = () => {
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = visibleAuditLogs.map((log) => [
      new Date(log.created_at).toLocaleString('pt-BR'), log.actor?.name || 'Sistema',
      log.actor?.department || '', auditSectionLabel(log.entity_type), log.action, log.summary,
      isCriticalAuditLog(log) ? 'Sim' : 'Não', log.entity_id || '', JSON.stringify(log.metadata || {}),
    ]);
    const csv = ['Data e hora,Pessoa,Setor,Seção,Ação,Resumo,Crítico,Registro,Detalhes', ...rows.map((row) => row.map(escape).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const getAccessEnabled = (
    role: EmployeeRole,
    kind: 'view' | 'action',
    key: ViewAccessKey | ResourceAction
  ) => {
    if (role === 'admin') return true;
    const setting = roleAccessSettings.find((item) => item.role === role && item.kind === kind && item.key === key);
    if (setting) return setting.enabled;
    return kind === 'view' ? canAccessView(role, key as ViewAccessKey) : hasPermission(role, key as ResourceAction);
  };

  const toggleRoleAccess = async (
    role: EmployeeRole,
    kind: 'view' | 'action',
    key: ViewAccessKey | ResourceAction,
    enabled: boolean
  ) => {
    if (!currentEmployee || !canApproveAccounts || role === 'admin') return;
    const stateKey = `${role}:${kind}:${key}`;
    setUpdatingAccessKey(stateKey);

    try {
      const payload = {
        role,
        kind,
        key,
        enabled,
        updated_by: currentEmployee.id,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('role_access_settings')
        .upsert(payload, { onConflict: 'role,kind,key' });
      if (error) throw error;

      await recordAuditLog({
        actorEmployeeId: currentEmployee.id,
        action: 'role_access.updated',
        entityType: 'role_access_settings',
        entityId: `${role}:${kind}:${key}`,
        summary: `${enabled ? 'Liberou' : 'Bloqueou'} ${kind === 'view' ? 'tela' : 'acao'} ${key} para ${roleLabels[role]}`,
        metadata: { role, kind, key, enabled },
      });

      setRoleAccessSettingsState((prev) => {
        const exists = prev.some((item) => item.role === role && item.kind === kind && item.key === key);
        if (exists) {
          return prev.map((item) =>
            item.role === role && item.kind === kind && item.key === key
              ? { ...item, enabled, updated_at: payload.updated_at, updated_by: currentEmployee.id }
              : item
          );
        }
        return [...prev, payload as RoleAccessSetting];
      });

      await onRoleAccessChanged?.();
      await loadAuditLogs();
    } catch (err: any) {
      console.error('Erro ao atualizar acesso do perfil:', err);
      alert('Erro ao atualizar permissao: ' + err.message);
    } finally {
      setUpdatingAccessKey(null);
    }
  };

  const [showModal, setShowModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  // Form State
  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'funcionario' as EmployeeRole,
    department: '',
    position: '',
    companyId: '',
    cpf: '',
    legalCompanyName: '',
    avatarUrl: '',
    birthDate: '',
    admissionDate: '',
  });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [expandedCompanies, setExpandedCompanies] = useState<Set<string>>(new Set());

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('companies').select('*').order('name');
      if (data) setCompanies(data as Company[]);
    })();
  }, []);

  const openCreateModal = () => {
    setEditingEmployee(null);
    setForm({
      name: '',
      email: '',
      role: 'funcionario',
      department: '',
      position: '',
      companyId: companies[0]?.id || '',
      cpf: '',
      legalCompanyName: companies[0]?.legal_name || companies[0]?.name || '',
      avatarUrl: '',
      birthDate: '',
      admissionDate: '',
    });
    setAvatarFile(null);
    setAvatarPreview('');
    setShowModal(true);
  };

  const openEditModal = (emp: Employee) => {
    setEditingEmployee(emp);
    setForm({
      name: emp.name,
      email: emp.email,
      role: emp.role,
      department: emp.department || '',
      position: emp.position || '',
      companyId: emp.company_id || '',
      cpf: cpfMap[emp.id] || '',
      legalCompanyName: emp.legal_company_name || emp.company?.legal_name || emp.company?.name || '',
      avatarUrl: emp.avatar_url || '',
      birthDate: emp.birth_date || '',
      admissionDate: emp.admission_date || '',
    });
    setAvatarFile(null);
    setAvatarPreview(emp.avatar_url || '');
    setShowModal(true);
  };

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        setAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    setSubmitting(true);

    try {
      let finalAvatarUrl = form.avatarUrl.trim() || null;

      // Upload avatar file if selected
      if (avatarFile) {
        const fileExt = avatarFile.name.split('.').pop();
        const fileName = `avatars/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage
          .from('forms')
          .upload(fileName, avatarFile, { upsert: true });

        if (!uploadErr) {
          const { data: urlData } = supabase.storage.from('forms').getPublicUrl(fileName);
          finalAvatarUrl = urlData.publicUrl;
        } else if (avatarPreview) {
          finalAvatarUrl = avatarPreview;
        }
      }

      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        role: canEditRoles ? form.role : editingEmployee?.role || 'funcionario',
        department: form.department.trim() || 'Geral',
        position: form.position.trim() || null,
        company_id: form.companyId || null,
        legal_company_name: form.legalCompanyName.trim() || null,
        avatar_url: finalAvatarUrl,
        birth_date: form.birthDate || null,
        admission_date: form.admissionDate || null,
        account_status: 'aprovado',
      };

      let savedId = editingEmployee?.id || null;

      if (editingEmployee) {
        await supabase.from('employees').update(payload).eq('id', editingEmployee.id);
      } else {
        const { data: created } = await supabase
          .from('employees')
          .insert(payload)
          .select('id')
          .single();
        savedId = created?.id || null;
      }

      // CPF vive em employee_confidential; so DP/RH grava (a RLS confirma).
      if (canSeeCpf && savedId) {
        await supabase.from('employee_confidential').upsert(
          {
            employee_id: savedId,
            cpf: form.cpf.trim() || null,
            updated_at: new Date().toISOString(),
            updated_by: currentEmployee?.id || null,
          },
          { onConflict: 'employee_id' }
        );
        await loadCpfs();
      }

      if (savedId) {
        await recordAuditLog({
          actorEmployeeId: currentEmployee?.id,
          action: editingEmployee ? 'employee.updated' : 'employee.created',
          entityType: 'employees',
          entityId: savedId,
          summary: `${editingEmployee ? 'Atualizou' : 'Criou'} colaborador ${payload.name}`,
          metadata: {
            email: payload.email,
            role: payload.role,
            company_id: payload.company_id,
            position: payload.position,
          },
        });
        await loadAuditLogs();
      }

      setShowModal(false);
      onRefresh();
    } catch (err: any) {
      console.error('Erro ao salvar funcionário:', err);
      alert('Erro ao salvar colaborador: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este colaborador?')) return;
    const employee = employees.find((item) => item.id === id);
    await supabase.from('employees').delete().eq('id', id);
    await recordAuditLog({
      actorEmployeeId: currentEmployee?.id,
      action: 'employee.deleted',
      entityType: 'employees',
      entityId: id,
      summary: `Excluiu colaborador ${employee?.name || id}`,
      metadata: { email: employee?.email || null, role: employee?.role || null },
    });
    await loadAuditLogs();
    onRefresh();
  };

  const handleApproveRequest = async (request: AccountRequest) => {
    if (!currentEmployee || !canApproveAccounts) return;
    setProcessingRequestId(request.id);

    try {
      const company = companies.find((c) => onlyDigits(c.cnpj || '') === onlyDigits(request.company_cnpj));
      const cleanEmail = request.email.trim().toLowerCase();
      const existing = employees.find((emp) => emp.email.trim().toLowerCase() === cleanEmail);
      const employeePayload = {
        name: request.full_name.trim(),
        email: cleanEmail,
        role: 'funcionario' as EmployeeRole,
        department: 'Geral',
        position: request.position.trim() || null,
        company_id: company?.id || null,
        legal_company_name: company?.legal_name || company?.name || request.company_name.trim(),
        signup_company_name: request.company_name.trim(),
        signup_company_cnpj: onlyDigits(request.company_cnpj),
        birth_date: request.birth_date,
        account_status: 'aprovado',
        approved_by: currentEmployee.id,
        approved_at: new Date().toISOString(),
      };

      let employeeId = existing?.id || null;
      if (existing) {
        const { error } = await supabase.from('employees').update(employeePayload).eq('id', existing.id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('employees')
          .insert(employeePayload)
          .select('id')
          .single();
        if (error) throw error;
        employeeId = data?.id || null;
      }

      if (!employeeId) throw new Error('Nao foi possivel criar o colaborador aprovado.');

      const { error: cpfErr } = await supabase.from('employee_confidential').upsert(
        {
          employee_id: employeeId,
          cpf: formatCPF(request.cpf),
          updated_at: new Date().toISOString(),
          updated_by: currentEmployee.id,
        },
        { onConflict: 'employee_id' }
      );
      if (cpfErr) throw cpfErr;

      const { error: requestErr } = await supabase
        .from('account_requests')
        .update({
          status: 'aprovado',
          reviewed_by: currentEmployee.id,
          reviewed_at: new Date().toISOString(),
          created_employee_id: employeeId,
        })
        .eq('id', request.id);
      if (requestErr) throw requestErr;

      await recordAuditLog({
        actorEmployeeId: currentEmployee.id,
        action: 'account_request.approved',
        entityType: 'account_requests',
        entityId: request.id,
        summary: `Aprovou cadastro de ${request.full_name}`,
        metadata: { email: cleanEmail, employee_id: employeeId, company_name: request.company_name },
      });

      await loadCpfs();
      await loadAccountRequests();
      await loadAuditLogs();
      onRefresh();
      alert('Cadastro aprovado. A pessoa ja pode entrar com Google usando este e-mail.');
    } catch (err: any) {
      console.error('Erro ao aprovar cadastro:', err);
      alert('Erro ao aprovar cadastro: ' + err.message);
    } finally {
      setProcessingRequestId(null);
    }
  };

  const handleRejectRequest = async (request: AccountRequest) => {
    if (!currentEmployee || !canApproveAccounts) return;
    if (!confirm(`Rejeitar cadastro de ${request.full_name}?`)) return;
    setProcessingRequestId(request.id);

    try {
      const { error } = await supabase
        .from('account_requests')
        .update({
          status: 'rejeitado',
          reviewed_by: currentEmployee.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', request.id);
      if (error) throw error;
      await recordAuditLog({
        actorEmployeeId: currentEmployee.id,
        action: 'account_request.rejected',
        entityType: 'account_requests',
        entityId: request.id,
        summary: `Rejeitou cadastro de ${request.full_name}`,
        metadata: { email: request.email, company_name: request.company_name },
      });
      await loadAccountRequests();
      await loadAuditLogs();
    } catch (err: any) {
      console.error('Erro ao rejeitar cadastro:', err);
      alert('Erro ao rejeitar cadastro: ' + err.message);
    } finally {
      setProcessingRequestId(null);
    }
  };

  const toggleCompany = (companyId: string) => {
    setExpandedCompanies((prev) => {
      const next = new Set(prev);
      if (next.has(companyId)) next.delete(companyId);
      else next.add(companyId);
      return next;
    });
  };

  const roleIcon = (role: EmployeeRole) => {
    if (role === 'admin') return <Crown className="w-3 h-3" />;
    if (role === 'gerente') return <Shield className="w-3 h-3" />;
    if (role === 'supervisor') return <Shield className="w-3 h-3" />;
    return <User className="w-3 h-3" />;
  };

  const byCompany: Record<string, Employee[]> = {};
  const noCompany: Employee[] = [];
  employees.forEach((e) => {
    if (e.company_id) {
      if (!byCompany[e.company_id]) byCompany[e.company_id] = [];
      byCompany[e.company_id].push(e);
    } else {
      noCompany.push(e);
    }
  });

  const sortByHierarchy = (list: Employee[]) => {
    return [...list].sort((a, b) => roleHierarchy[b.role] - roleHierarchy[a.role]);
  };

  const accountStatusCounts = {
    todos: accountRequests.length,
    pendente: accountRequests.filter((request) => request.status === 'pendente').length,
    aprovado: accountRequests.filter((request) => request.status === 'aprovado').length,
    rejeitado: accountRequests.filter((request) => request.status === 'rejeitado').length,
  };

  const filteredAccountRequests = accountRequests.filter((request) =>
    accountStatusFilter === 'todos' ? true : request.status === accountStatusFilter
  );

  const requestStatusClass: Record<AccountRequest['status'], string> = {
    pendente: 'bg-amber-950/40 text-amber-300 border-amber-800/40',
    aprovado: 'bg-emerald-950/40 text-emerald-300 border-emerald-800/40',
    rejeitado: 'bg-red-950/40 text-red-300 border-red-800/40',
  };

  const renderEmployee = (emp: Employee) => (
    <div
      key={emp.id}
      className="p-4 rounded-xl bg-[#0b1428] border border-[#172545] hover:border-blue-500/40 transition-all group"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <img
              src={
                emp.avatar_url ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.name)}&background=1e293b&color=94a3b8`
              }
              alt={emp.name}
              className="w-11 h-11 rounded-full object-cover border-2 border-slate-700 group-hover:border-blue-500 transition-colors"
            />
            <div
              className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center ${
                roleColors[emp.role]
              }`}
            >
              {roleIcon(emp.role)}
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-white text-sm">{emp.name}</h3>
            </div>
            <p className="text-xs text-slate-400 truncate flex items-center gap-1 mt-0.5">
              <Mail className="w-3 h-3 text-slate-500" />
              {emp.email}
            </p>
            {emp.position && <p className="text-xs text-blue-300 font-medium mt-0.5">{emp.position}</p>}
          </div>
        </div>
        {(canManageEmployees || emp.id === currentEmployee?.id) && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button onClick={() => openEditModal(emp)} className="p-1.5 text-slate-400 hover:text-blue-400" title="Editar"><Pencil className="w-4 h-4" /></button>
            {canManageEmployees && (
              <button onClick={() => handleDelete(emp.id)} className="p-1.5 text-slate-400 hover:text-red-400" title="Excluir"><Trash2 className="w-4 h-4" /></button>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5 mt-3">
        {emp.department && (
          <span className="text-[11px] text-slate-400 bg-[#070d1e] px-2 py-0.5 rounded-md border border-[#172545]">
            {emp.department}
          </span>
        )}
        {canSeeCpf && cpfMap[emp.id] && (
          <span className="text-[11px] text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-800/40 font-mono">
            CPF: {cpfMap[emp.id]}
          </span>
        )}
        {(emp.legal_company_name || emp.company?.name) && (
          <span className="text-[11px] text-indigo-300 bg-indigo-950/40 px-2 py-0.5 rounded-md border border-indigo-800/40">
            {emp.legal_company_name || emp.company?.name}
          </span>
        )}
        {emp.birth_date && (
          <span className="text-[11px] text-pink-400 bg-pink-950/40 px-2 py-0.5 rounded-md border border-pink-800/40 flex items-center gap-1">
            <Cake className="w-3 h-3" />
            {new Date(emp.birth_date + 'T00:00:00').toLocaleDateString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
            })}
          </span>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Equipe</h1>
          <p className="text-slate-400 text-sm">Gerenciamento de colaboradores e hierarquia.</p>
        </div>
        {canManageEmployees && (
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-medium text-sm transition-all shadow-lg shadow-blue-600/20"
          >
            <Plus className="w-4 h-4" />
            Novo Colaborador
          </button>
        )}
      </div>

      {canApproveAccounts && (
        <div className="bg-[#0b1428] rounded-2xl border border-amber-500/30 shadow-xl overflow-hidden">
          <div className="p-4 border-b border-[#172545] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-white">Controle de cadastros</h2>
              <p className="text-xs text-slate-400">
                Acompanhe pendentes, aprovados, rejeitados e historico de revisao.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {([
                ['pendente', 'Pendentes'],
                ['aprovado', 'Aprovados'],
                ['rejeitado', 'Rejeitados'],
                ['todos', 'Todos'],
              ] as const).map(([status, label]) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setAccountStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                    accountStatusFilter === status
                      ? 'bg-amber-600 text-white border-amber-500'
                      : 'bg-[#070d1e] text-slate-400 border-[#172545] hover:text-white'
                  }`}
                >
                  {label} ({accountStatusCounts[status]})
                </button>
              ))}
            </div>
          </div>

          {filteredAccountRequests.length === 0 ? (
            <p className="text-xs text-slate-500 p-4">
              {loadingRequests ? 'Carregando cadastros...' : 'Nenhum cadastro encontrado neste filtro.'}
            </p>
          ) : (
            <div className="divide-y divide-[#172545]">
              {filteredAccountRequests.map((request) => {
                const busy = processingRequestId === request.id;
                return (
                  <div key={request.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-white">{request.full_name}</h3>
                        <span className="text-[11px] text-slate-400">{request.email}</span>
                        <span className={`text-[11px] px-2 py-0.5 rounded-md border font-semibold ${requestStatusClass[request.status]}`}>
                          {request.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <span className="text-[11px] text-indigo-300 bg-indigo-950/40 px-2 py-0.5 rounded-md border border-indigo-800/40">
                          {request.company_name}
                        </span>
                        <span className="text-[11px] text-slate-300 bg-[#070d1e] px-2 py-0.5 rounded-md border border-[#172545]">
                          CNPJ: {formatCNPJ(request.company_cnpj)}
                        </span>
                        {canSeeCpf && (
                          <span className="text-[11px] text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-800/40 font-mono">
                            CPF: {formatCPF(request.cpf)}
                          </span>
                        )}
                        <span className="text-[11px] text-blue-300 bg-blue-950/40 px-2 py-0.5 rounded-md border border-blue-800/40">
                          {request.position}
                        </span>
                        <span className="text-[11px] text-pink-300 bg-pink-950/40 px-2 py-0.5 rounded-md border border-pink-800/40">
                          Nasc.: {new Date(request.birth_date + 'T00:00:00').toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-2">
                        Solicitado em {new Date(request.requested_at).toLocaleString('pt-BR')}
                        {request.reviewed_at && ` - Revisado em ${new Date(request.reviewed_at).toLocaleString('pt-BR')}`}
                      </p>
                    </div>
                    {request.status === 'pendente' ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRejectRequest(request)}
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 text-xs font-semibold disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4" />
                          Rejeitar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproveRequest(request)}
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Aprovar
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500 shrink-0">Sem acao pendente</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {canApproveAccounts && (
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] shadow-xl overflow-hidden">
          <div className="p-4 border-b border-[#172545] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-300">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Controle de Acesso por Perfil</h2>
                <p className="text-xs text-slate-400">
                  Ative telas do menu e acoes permitidas para cada nivel.
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#172545]">
            {roleOrder.map((role) => {
              const locked = role === 'admin';
              return (
                <div key={role} className="p-4 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${roleColors[role]}`}>
                        {roleIcon(role)}
                        {roleLabels[role]}
                      </span>
                      {locked && <span className="text-[11px] text-slate-500">Acesso total fixo</span>}
                    </div>
                  </div>

                  <div className="grid xl:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Telas exibidas</h3>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {roleAccessViewOptions.map((item) => {
                          const stateKey = `${role}:view:${item.key}`;
                          const enabled = getAccessEnabled(role, 'view', item.key);
                          return (
                            <label
                              key={item.key}
                              className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs ${
                                enabled
                                  ? 'bg-emerald-950/20 border-emerald-800/40 text-slate-100'
                                  : 'bg-[#070d1e] border-[#172545] text-slate-500'
                              }`}
                            >
                              <span className="min-w-0">
                                <span className="block font-semibold truncate">{item.label}</span>
                                <span className="block text-[10px] text-slate-500">{item.group}</span>
                              </span>
                              <input
                                type="checkbox"
                                checked={enabled}
                                disabled={locked || updatingAccessKey === stateKey}
                                onChange={(e) => toggleRoleAccess(role, 'view', item.key, e.target.checked)}
                                className="w-4 h-4 accent-emerald-500 disabled:opacity-50"
                              />
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Acoes permitidas</h3>
                      <div className="grid sm:grid-cols-2 gap-2 max-h-[360px] overflow-y-auto pr-1 custom-scrollbar">
                        {roleActionOptions.map((item) => {
                          const stateKey = `${role}:action:${item.key}`;
                          const enabled = getAccessEnabled(role, 'action', item.key);
                          return (
                            <label
                              key={item.key}
                              className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs ${
                                enabled
                                  ? 'bg-blue-950/20 border-blue-800/40 text-slate-100'
                                  : 'bg-[#070d1e] border-[#172545] text-slate-500'
                              }`}
                            >
                              <span className="min-w-0">
                                <span className="block font-semibold truncate">{item.label}</span>
                                <span className="block text-[10px] text-slate-500">{item.group}</span>
                              </span>
                              <input
                                type="checkbox"
                                checked={enabled}
                                disabled={locked || updatingAccessKey === stateKey}
                                onChange={(e) => toggleRoleAccess(role, 'action', item.key, e.target.checked)}
                                className="w-4 h-4 accent-blue-500 disabled:opacity-50"
                              />
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {canApproveAccounts && (
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] shadow-xl overflow-hidden">
          <div className="p-4 border-b border-[#172545] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                <Activity className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Auditoria geral</h2>
                <p className="text-xs text-slate-400">
                  Histórico imutável de ações. O padrão é os últimos 30 dias corridos.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button type="button" onClick={exportAuditLogs} disabled={visibleAuditLogs.length === 0} className="flex items-center gap-1.5 text-xs font-bold text-blue-300 hover:text-white disabled:opacity-40">
                <Download className="w-3.5 h-3.5" /> Exportar CSV
              </button>
              <button
                type="button"
                onClick={loadAuditLogs}
                disabled={loadingAuditLogs}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingAuditLogs ? 'animate-spin' : ''}`} />
                Atualizar
              </button>
            </div>
          </div>

          <div className="grid gap-3 p-4 sm:grid-cols-3">
            <AuditSummary label="Ações no período" value={String(visibleAuditLogs.length)} icon={<Activity className="w-4 h-4" />} />
            <AuditSummary label="Pessoas com ação" value={String(new Set(visibleAuditLogs.map((log) => log.actor_employee_id).filter(Boolean)).size)} icon={<UsersRound className="w-4 h-4" />} />
            <AuditSummary
              label="Última ação"
              value={visibleAuditLogs[0] ? `${visibleAuditLogs[0].actor?.name || 'Sistema'} · ${new Date(visibleAuditLogs[0].created_at).toLocaleString('pt-BR')}` : 'Sem registros'}
              icon={<History className="w-4 h-4" />}
              compact
            />
          </div>

          <div className="grid gap-3 border-t border-[#172545] bg-[#070d1e]/35 p-4 lg:grid-cols-2">
            <div className="rounded-xl border border-[#172545] bg-[#0b1428] p-3">
              <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500"><UsersRound className="h-3.5 w-3.5" /> Mais ações por pessoa</p>
              {auditByPerson.length ? <div className="space-y-1.5">{auditByPerson.map(([name, count]) => <div key={name} className="flex items-center justify-between text-xs"><span className="truncate text-slate-300">{name}</span><span className="rounded bg-blue-950/50 px-2 py-0.5 font-bold text-blue-300">{count}</span></div>)}</div> : <p className="text-xs text-slate-500">Sem dados no período.</p>}
            </div>
            <div className="rounded-xl border border-[#172545] bg-[#0b1428] p-3">
              <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500"><BarChart3 className="h-3.5 w-3.5" /> Movimentação por seção</p>
              {auditBySection.length ? <div className="space-y-1.5">{auditBySection.map(([section, count]) => <div key={section} className="flex items-center justify-between text-xs"><span className="truncate text-slate-300">{section}</span><span className="rounded bg-emerald-950/50 px-2 py-0.5 font-bold text-emerald-300">{count}</span></div>)}</div> : <p className="text-xs text-slate-500">Sem dados no período.</p>}
            </div>
          </div>

          <div className="grid gap-3 border-y border-[#172545] bg-[#070d1e]/60 p-4 xl:grid-cols-[150px_1fr_1fr_1fr_1fr_auto]">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Período
              <select value={auditPeriod} onChange={(event) => setAuditPeriod(event.target.value as typeof auditPeriod)} className="mt-1 block w-full rounded-lg border border-[#1e2d54] bg-[#0b1428] px-2.5 py-2 text-xs normal-case text-slate-200 outline-none">
                <option value="hoje">Hoje</option>
                <option value="7d">Últimos 7 dias</option>
                <option value="30d">Últimos 30 dias</option>
                <option value="todos">Todo histórico</option>
              </select>
            </label>
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Pessoa
              <select value={auditEmployeeId} onChange={(event) => setAuditEmployeeId(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#1e2d54] bg-[#0b1428] px-2.5 py-2 text-xs normal-case text-slate-200 outline-none">
                <option value="">Todas as pessoas</option>
                {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
              </select>
            </label>
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Seção
              <select value={auditSection} onChange={(event) => setAuditSection(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#1e2d54] bg-[#0b1428] px-2.5 py-2 text-xs normal-case text-slate-200 outline-none">
                <option value="">Todas as seções</option>
                {auditSections.map((section) => <option key={section} value={section}>{auditSectionLabel(section)}</option>)}
              </select>
            </label>
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Ação
              <select value={auditAction} onChange={(event) => setAuditAction(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#1e2d54] bg-[#0b1428] px-2.5 py-2 text-xs normal-case text-slate-200 outline-none">
                <option value="">Todas as ações</option>
                {auditActions.map((action) => <option key={action} value={action}>{action}</option>)}
              </select>
            </label>
            <label className="relative self-end"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" /><input value={auditSearch} onChange={(event) => setAuditSearch(event.target.value)} placeholder="Buscar ação..." className="w-full rounded-lg border border-[#1e2d54] bg-[#0b1428] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-blue-500" /></label>
            <label className="flex h-[34px] items-center gap-2 self-end whitespace-nowrap rounded-lg border border-amber-500/25 bg-amber-950/20 px-2.5 text-[11px] font-semibold text-amber-200"><input type="checkbox" checked={auditCriticalOnly} onChange={(event) => setAuditCriticalOnly(event.target.checked)} className="h-3.5 w-3.5 accent-amber-500" /><AlertTriangle className="h-3.5 w-3.5" /> Críticos</label>
          </div>

          {visibleAuditLogs.length === 0 ? (
            <p className="text-xs text-slate-500 p-5 text-center">Nenhum registro para os filtros selecionados.</p>
          ) : (
            <div className="max-h-[560px] overflow-y-auto divide-y divide-[#172545]">
              {visibleAuditLogs.map((log) => (
                <button type="button" key={log.id} onClick={() => setSelectedAuditLog(log)} className="grid w-full gap-2 p-4 text-left transition-colors hover:bg-[#121f3f] sm:grid-cols-[180px_130px_1fr_145px] sm:items-center">
                  <div>
                    <p className="text-xs font-bold text-slate-200">{log.actor?.name || 'Sistema'}</p>
                    <p className="text-[10px] text-slate-500">{log.actor?.department || 'Ação automatizada'}</p>
                  </div>
                  <span className={`w-fit rounded-md border px-2 py-1 text-[10px] font-bold ${isCriticalAuditLog(log) ? 'border-amber-500/30 bg-amber-950/35 text-amber-300' : 'border-blue-500/25 bg-blue-950/35 text-blue-300'}`}>{isCriticalAuditLog(log) ? 'Crítico · ' : ''}{auditSectionLabel(log.entity_type)}</span>
                  <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{log.summary}</p><p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500">{log.action}<Eye className="h-3 w-3 shrink-0" /></p></div>
                  <time className="text-[11px] text-slate-400 sm:text-right">{new Date(log.created_at).toLocaleString('pt-BR')}</time>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <AuditDetailModal log={selectedAuditLog} onClose={() => setSelectedAuditLog(null)} />

      <div className="space-y-4">
        {companies.map((c) => {
          const emps = sortByHierarchy(byCompany[c.id] || []);
          const isExpanded = expandedCompanies.has(c.id);
          return (
            <div key={c.id} className="bg-[#0b1428] rounded-2xl border border-[#172545] overflow-hidden shadow-xl">
              <button
                onClick={() => toggleCompany(c.id)}
                className="w-full flex items-center justify-between p-4 hover:bg-[#121f3f] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#070d1e] border border-[#1e2d54] p-1 flex items-center justify-center shrink-0">
                    {c.logo_url ? (
                      <img src={c.logo_url} alt={c.name} className="w-full h-full object-contain rounded-lg" />
                    ) : (
                      <Building2 className="w-5 h-5 text-blue-400" />
                    )}
                  </div>
                  <div className="text-left">
                    <h3 className="font-bold text-white text-base">
                      {c.name} {c.code ? `(${c.code})` : ''}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {emps.length} colaborador{emps.length !== 1 ? 'es' : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  <span className="text-xs">{isExpanded ? 'Recolher' : 'Expandir'}</span>
                  {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                </div>
              </button>
              {isExpanded && (
                <div className="p-4 pt-0 border-t border-[#172545]/60 bg-[#070d1e]/50">
                  {emps.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">Nenhum colaborador nesta empresa.</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3">
                      {emps.map((e) => renderEmployee(e))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {noCompany.length > 0 && (
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] overflow-hidden shadow-xl">
            <button
              onClick={() => toggleCompany('none')}
              className="w-full flex items-center justify-between p-4 hover:bg-[#121f3f] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-slate-500/10 text-slate-400 border border-slate-500/20">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <h3 className="font-bold text-white text-base">Sem Empresa Vinculada</h3>
                  <p className="text-xs text-slate-400">{noCompany.length} colaboradores</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <span className="text-xs">{expandedCompanies.has('none') ? 'Recolher' : 'Expandir'}</span>
                {expandedCompanies.has('none') ? (
                  <ChevronDown className="w-5 h-5" />
                ) : (
                  <ChevronRight className="w-5 h-5" />
                )}
              </div>
            </button>
            {expandedCompanies.has('none') && (
              <div className="p-4 pt-0 border-t border-[#172545]/60 bg-[#070d1e]/50">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3">
                  {noCompany.map((e) => renderEmployee(e))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-[#0b1428] rounded-3xl border border-[#172545] max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {editingEmployee ? 'Editar Colaborador' : 'Novo Colaborador'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Preencha os dados e documentos do colaborador</p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-[#121f3f] transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-3">
                <label className="block text-xs font-semibold text-slate-300">
                  Foto do Perfil / Avatar
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-blue-500/50 bg-[#0b1428] shrink-0 flex items-center justify-center">
                    {avatarPreview ? (
                      <img src={avatarPreview} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-6 h-6 text-slate-500" />
                    )}
                  </div>
                  <label className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 text-xs font-semibold cursor-pointer transition-all">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Carregar Foto</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleAvatarFileChange} />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Nome Completo <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Nome completo do colaborador"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {canSeeCpf && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    CPF <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.cpf}
                    onChange={(e) => setForm({ ...form, cpf: formatCPF(e.target.value) })}
                    maxLength={14}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm font-mono focus:outline-none focus:border-blue-500 transition-all"
                    placeholder="000.000.000-00"
                  />
                </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Razão Social de Contratação
                  </label>
                  <input
                    type="text"
                    value={form.legalCompanyName}
                    onChange={(e) => setForm({ ...form, legalCompanyName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                    placeholder="Ex: Órbita Comércio Ltda"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  E-mail Corporativo <span className="text-red-400">*</span>
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="email@empresa.com"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Empresa / Loja
                </label>
                <select
                  value={form.companyId}
                  onChange={(e) => {
                    const selComp = companies.find((c) => c.id === e.target.value);
                    setForm({
                      ...form,
                      companyId: e.target.value,
                      legalCompanyName: form.legalCompanyName || selComp?.legal_name || selComp?.name || '',
                    });
                  }}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all"
                >
                  <option value="">Sem empresa vinculada</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.code ? `(${c.code})` : ''} {c.legal_name ? `• ${c.legal_name}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nível / Perfil</label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value as EmployeeRole })}
                    disabled={!canEditRoles}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {roleOrder.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
                  </select>
                  {!canEditRoles && (
                    <p className="text-[10px] text-slate-500 mt-1">Somente admin altera nivel de acesso.</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Departamento</label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                    placeholder="Ex: Vendas"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Cargo / Função
                </label>
                <select
                  value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                >
                  <option value="">Selecione</option>
                  {form.position && !positionOptions.includes(form.position) && (
                    <option value={form.position}>{form.position}</option>
                  )}
                  {positionOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl hover:bg-[#121f3f] transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Salvando...' : editingEmployee ? 'Salvar Alterações' : 'Criar Colaborador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
