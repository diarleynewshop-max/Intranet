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
  | 'manage_spreadsheets';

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
    case 'manage_spreadsheets':
      return roleHierarchyScore[role] >= roleHierarchyScore.supervisor;
    default:
      return true;
  }
}
