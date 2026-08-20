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
  | 'approve_time_adjustments'
  | 'review_medical_certificates'
  | 'manage_benefits'
  | 'view_executive'
  | 'manage_executive'
  | 'manage_risks'
  | 'manage_audits';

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
    case 'manage_dp':
    case 'approve_time_adjustments':
    case 'review_medical_certificates':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    case 'manage_benefits':
      return roleHierarchyScore[role] >= roleHierarchyScore.gerente;
    case 'view_executive':
      return role === 'admin' || role === 'gerente';
    case 'manage_executive':
      return role === 'admin';
    case 'manage_risks':
    case 'manage_audits':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    default:
      return true;
  }
}
