import type { EmployeeRole } from './supabase';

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
  | 'view_confidential_cpf';

export function hasPermission(role: EmployeeRole | undefined | null, action: ResourceAction): boolean {
  if (!role) return false;

  switch (action) {
    case 'manage_companies':
      return role === 'admin';
    case 'manage_employees':
      return role === 'admin' || role === 'gerente';
    case 'delete_announcements':
      return role === 'admin' || role === 'gerente';
    case 'create_announcements':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'delete_forms':
      return role === 'admin' || role === 'gerente';
    case 'upload_forms':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'create_payments':
      return true; // Qualquer colaborador autenticado pode criar solicitação
    case 'approve_payments':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    case 'pay_payments':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    case 'delete_payments':
      return role === 'admin';
    case 'manage_rh':
    case 'create_jobs':
    case 'manage_offboarding':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    case 'manage_trainings':
      return role === 'admin'; // Apenas ADMIN pode criar, editar ou excluir cursos
    case 'manage_dp':
    case 'manage_vacations':
    case 'manage_payslips':
    case 'manage_epis':
    case 'approve_time_adjustments':
    case 'review_medical_certificates':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'manage_it':
      return role === 'admin' || role === 'gerente' || role === 'supervisor';
    case 'manage_benefits':
    case 'manage_reimbursements':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    case 'view_executive':
      return role === 'admin' || role === 'gerente';
    case 'manage_executive':
    case 'manage_okrs':
      return role === 'admin';
    case 'manage_risks':
    case 'manage_audits':
    case 'manage_procedures':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'manage_whistleblower':
      return role === 'admin'; // Apenas comitê de ética / admin
    case 'view_financial_costs':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    case 'view_confidential_cpf':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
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
