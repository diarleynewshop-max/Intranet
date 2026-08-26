import type { EmployeeRole, RoleAccessSetting } from './supabase';

export const roleHierarchyScore: Record<EmployeeRole, number> = {
  admin: 5,
  gerente: 4,
  supervisor: 3,
  operador: 2,
  funcionario: 1,
};

export type ResourceAction =
  | 'manage_companies'
  | 'manage_employees'
  | 'create_announcements'
  | 'delete_announcements'
  | 'upload_forms'
  | 'delete_forms'
  | 'create_payments'
  | 'approve_payments'
  | 'pay_payments'
  | 'delete_payments'
  | 'manage_rh'
  | 'create_jobs'
  | 'manage_offboarding'
  | 'manage_dp'
  | 'manage_vacations'
  | 'manage_payslips'
  | 'manage_epis'
  | 'manage_it'
  | 'approve_time_adjustments'
  | 'review_medical_certificates'
  | 'manage_benefits'
  | 'manage_reimbursements'
  | 'view_executive'
  | 'manage_executive'
  | 'manage_okrs'
  | 'manage_risks'
  | 'manage_audits'
  | 'manage_whistleblower'
  | 'manage_procedures'
  | 'manage_trainings'
  | 'view_financial_costs'
  | 'view_confidential_cpf'
  | 'manage_meeting_rooms'
  | 'book_meeting_room'
  | 'access_restricted_rooms';

export type ViewAccessKey =
  | 'dashboard'
  | 'meetings'
  | 'payments'
  | 'announcements'
  | 'calendar'
  | 'trainings'
  | 'pops'
  | 'rh'
  | 'dp'
  | 'benefits'
  | 'executive'
  | 'gris'
  | 'it'
  | 'asset_terms'
  | 'forms'
  | 'chat'
  | 'employees'
  | 'companies'
  | 'profile';

export const roleAccessViewOptions: Array<{ key: ViewAccessKey; label: string; group: string }> = [
  { key: 'dashboard', label: 'Inicio & Painel', group: 'Geral' },
  { key: 'meetings', label: 'Salas de Reunião & Meet', group: 'Geral' },
  { key: 'announcements', label: 'Comunicados & Mural', group: 'Geral' },
  { key: 'calendar', label: 'Agenda Corporativa', group: 'Geral' },
  { key: 'chat', label: 'Chat Interno', group: 'Geral' },
  { key: 'dp', label: 'Meu Ponto & DP', group: 'Autoatendimento' },
  { key: 'benefits', label: 'Beneficios & Reembolsos', group: 'Autoatendimento' },
  { key: 'trainings', label: 'Cursos & Certificados', group: 'Autoatendimento' },
  { key: 'pops', label: 'POPs & Manuais Operacionais', group: 'Autoatendimento' },
  { key: 'rh', label: 'RH / Vagas', group: 'Autoatendimento' },
  { key: 'payments', label: 'Minhas Solicitacoes / Pagamentos', group: 'Financeiro' },
  { key: 'executive', label: 'Diretoria', group: 'Gestao' },
  { key: 'gris', label: 'Gestao de Riscos', group: 'Gestao' },
  { key: 'it', label: 'TI & Suporte', group: 'Operacao' },
  { key: 'asset_terms', label: 'Termos Patrimoniais', group: 'Operacao' },
  { key: 'forms', label: 'Formularios & Arquivos', group: 'Operacao' },
  { key: 'employees', label: 'Funcionarios', group: 'Operacao' },
  { key: 'companies', label: 'Empresas & Lojas', group: 'Operacao' },
  { key: 'profile', label: 'Meu Perfil', group: 'Conta' },
];

export const roleActionOptions: Array<{ key: ResourceAction; label: string; group: string }> = [
  { key: 'manage_companies', label: 'Gerenciar empresas', group: 'TI' },
  { key: 'manage_employees', label: 'Gerenciar colaboradores', group: 'TI' },
  { key: 'view_confidential_cpf', label: 'Ver CPF confidencial', group: 'TI' },
  { key: 'create_announcements', label: 'Criar comunicados', group: 'Comunicados' },
  { key: 'delete_announcements', label: 'Excluir comunicados', group: 'Comunicados' },
  { key: 'upload_forms', label: 'Enviar arquivos', group: 'Arquivos' },
  { key: 'delete_forms', label: 'Excluir arquivos', group: 'Arquivos' },
  { key: 'create_payments', label: 'Criar solicitacao financeira', group: 'Financeiro' },
  { key: 'approve_payments', label: 'Aprovar solicitacao financeira', group: 'Financeiro' },
  { key: 'pay_payments', label: 'Registrar pagamento', group: 'Financeiro' },
  { key: 'delete_payments', label: 'Excluir solicitacao financeira', group: 'Financeiro' },
  { key: 'manage_rh', label: 'Gerenciar RH', group: 'RH/DP' },
  { key: 'create_jobs', label: 'Criar vagas', group: 'RH/DP' },
  { key: 'manage_offboarding', label: 'Gerenciar desligamentos', group: 'RH/DP' },
  { key: 'manage_dp', label: 'Gerenciar DP', group: 'RH/DP' },
  { key: 'manage_vacations', label: 'Gerenciar ferias', group: 'RH/DP' },
  { key: 'manage_payslips', label: 'Gerenciar holerites', group: 'RH/DP' },
  { key: 'manage_epis', label: 'Gerenciar EPIs', group: 'RH/DP' },
  { key: 'approve_time_adjustments', label: 'Aprovar ajuste de ponto', group: 'RH/DP' },
  { key: 'review_medical_certificates', label: 'Revisar atestados', group: 'RH/DP' },
  { key: 'manage_it', label: 'Gerenciar TI', group: 'Operacao' },
  { key: 'manage_benefits', label: 'Gerenciar beneficios', group: 'Beneficios' },
  { key: 'manage_reimbursements', label: 'Gerenciar reembolsos', group: 'Beneficios' },
  { key: 'view_executive', label: 'Ver diretoria', group: 'Diretoria' },
  { key: 'manage_executive', label: 'Gerenciar diretoria', group: 'Diretoria' },
  { key: 'manage_okrs', label: 'Gerenciar OKRs', group: 'Diretoria' },
  { key: 'manage_risks', label: 'Gerenciar riscos', group: 'GRIS' },
  { key: 'manage_audits', label: 'Gerenciar auditorias', group: 'GRIS' },
  { key: 'manage_whistleblower', label: 'Gerenciar canal etico', group: 'GRIS' },
  { key: 'manage_procedures', label: 'Gerenciar procedimentos', group: 'GRIS' },
  { key: 'manage_trainings', label: 'Gerenciar treinamentos', group: 'Treinamentos' },
  { key: 'view_financial_costs', label: 'Ver custos financeiros', group: 'Financeiro' },
  { key: 'manage_meeting_rooms', label: 'Gerenciar salas e reuniões', group: 'Reuniões' },
  { key: 'book_meeting_room', label: 'Reservar salas físicas', group: 'Reuniões' },
  { key: 'access_restricted_rooms', label: 'Acessar salas restritas (Diretoria)', group: 'Reuniões' },
];

const roleAccessOverrides = new Map<string, boolean>();
const accessKey = (role: EmployeeRole, kind: 'view' | 'action', key: string) => `${role}:${kind}:${key}`;

export function setRoleAccessSettings(settings: RoleAccessSetting[]) {
  roleAccessOverrides.clear();
  settings.forEach((setting) => {
    roleAccessOverrides.set(accessKey(setting.role, setting.kind, setting.key), Boolean(setting.enabled));
  });
}

function getRoleAccessOverride(role: EmployeeRole, kind: 'view' | 'action', key: string): boolean | undefined {
  return roleAccessOverrides.get(accessKey(role, kind, key));
}

function defaultViewAccess(role: EmployeeRole, view: ViewAccessKey): boolean {
  if (role === 'admin' || view === 'profile' || view === 'dashboard') return true;
  switch (view) {
    case 'payments':
      return role !== 'funcionario';
    case 'executive':
      return role === 'gerente';
    case 'gris':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'companies':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    default:
      return true;
  }
}

export function canAccessView(role: EmployeeRole | undefined | null, view: ViewAccessKey): boolean {
  if (!role) return false;
  if (role === 'admin') return true;
  const override = getRoleAccessOverride(role, 'view', view);
  return override ?? defaultViewAccess(role, view);
}

export function hasPermission(role: EmployeeRole | undefined | null, action: ResourceAction): boolean {
  if (!role) return false;
  if (role === 'admin') return true;

  const override = getRoleAccessOverride(role, 'action', action);
  if (override !== undefined) return override;
  if (action === 'create_payments') return role !== 'funcionario';

  switch (action) {
    case 'manage_companies':
      return false; // Apenas admin (já tratado no início)
    case 'manage_employees':
      return role === 'gerente';
    case 'delete_announcements':
      return role === 'gerente';
    case 'create_announcements':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'delete_forms':
      return role === 'gerente';
    case 'upload_forms':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'approve_payments':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    case 'pay_payments':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    case 'delete_payments':
      return false; // Apenas admin
    case 'manage_rh':
    case 'create_jobs':
    case 'manage_offboarding':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    case 'manage_trainings':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'manage_dp':
    case 'manage_vacations':
    case 'manage_payslips':
    case 'manage_epis':
    case 'approve_time_adjustments':
    case 'review_medical_certificates':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'manage_it':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'manage_benefits':
    case 'manage_reimbursements':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    case 'view_executive':
      return role === 'gerente';
    case 'manage_executive':
    case 'manage_okrs':
      return false; // Apenas admin
    case 'manage_risks':
    case 'manage_audits':
    case 'manage_procedures':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'manage_whistleblower':
      return false; // Apenas comitê de ética / admin
    case 'view_financial_costs':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    case 'view_confidential_cpf':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'manage_meeting_rooms':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    case 'book_meeting_room':
      return true; // Qualquer colaborador pode solicitar/agendar uma sala de reunião
    case 'access_restricted_rooms':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    default:
      return true;
  }
}

// Helpers diretos para checagem rápida de papéis
export const isAdmin = (role?: EmployeeRole | null): boolean => role === 'admin';
export const isManagerOrHigher = (role?: EmployeeRole | null): boolean =>
  Boolean(role && roleHierarchyScore[role] >= roleHierarchyScore.gerente);
export const isSupervisorOrHigher = (role?: EmployeeRole | null): boolean =>
  Boolean(role && roleHierarchyScore[role] >= roleHierarchyScore.supervisor);
export const isStandardEmployee = (role?: EmployeeRole | null): boolean =>
  !role || roleHierarchyScore[role] < roleHierarchyScore.supervisor;

// Checagem de acesso a treinamentos com base no cargo mínimo (min_role_level)
export function canAccessTraining(
  userRole?: EmployeeRole | null,
  minRoleLevel?: string | null
): boolean {
  if (!minRoleLevel || minRoleLevel === 'todos') return true;
  if (!userRole) return false;
  if (userRole === 'admin') return true;

  const userScore = roleHierarchyScore[userRole] || 1;
  const requiredScore = (roleHierarchyScore as Record<string, number>)[minRoleLevel] || 1;

  return userScore >= requiredScore;
}

// Checagem de acesso a salas de reunião virtuais/físicas com base no cargo mínimo (min_role_level)
export function canAccessMeetingRoom(
  userRole?: EmployeeRole | null,
  minRoleLevel?: string | null
): boolean {
  if (!minRoleLevel || minRoleLevel === 'todos') return true;
  if (!userRole) return false;
  if (userRole === 'admin') return true;

  const userScore = roleHierarchyScore[userRole] || 1;
  const requiredScore = (roleHierarchyScore as Record<string, number>)[minRoleLevel] || 1;

  return userScore >= requiredScore;
}

