import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-anon-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Types
export type EmployeeRole = 'admin' | 'gerente' | 'supervisor' | 'operador' | 'funcionario';

export interface Company {
  id: string;
  name: string;
  code: string | null;
  address: string | null;
  created_at: string;
}

export interface Employee {
  id: string;
  user_id?: string | null;
  name: string;
  email: string;
  role: EmployeeRole;
  department: string;
  position: string | null;
  company_id: string | null;
  avatar_url: string | null;
  created_at: string;
  company?: Company | null;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  author_id: string | null;
  priority: 'alta' | 'media' | 'baixa';
  created_at: string;
  author?: Employee | null;
}

export interface AnnouncementComment {
  id: string;
  announcement_id: string;
  author_id: string | null;
  content: string;
  created_at: string;
  author?: Employee | null;
}

export interface AnnouncementReaction {
  id: string;
  announcement_id: string;
  employee_id: string;
  emoji: string;
  created_at: string;
}

export interface CompanyEvent {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  start_time: string;
  end_time: string | null;
  created_by: string | null;
  created_at: string;
  google_event_id?: string | null;
}

export interface EventAttendee {
  id: string;
  event_id: string;
  employee_id: string;
  status: 'pending' | 'accepted' | 'declined';
  responded_at?: string | null;
  google_event_id?: string | null;
  created_at: string;
  employee?: Employee | null;
}

export interface DbNotification {
  id: string;
  employee_id: string;
  type: 'event' | 'announcement' | 'chat' | 'general';
  title: string;
  subtitle?: string | null;
  target_view: string;
  read: boolean;
  metadata?: Record<string, any> | null;
  created_at: string;
}

export interface EmployeeSignature {
  id: string;
  employee_id: string;
  signature_data: string;
  created_at: string;
  updated_at: string;
}

export interface GoogleCalendarToken {
  id: string;
  employee_id: string;
  access_token: string | null;
  refresh_token: string | null;
  token_expires_at: string | null;
  google_email: string | null;
  created_at: string;
  updated_at: string;
}

export interface FormDoc {
  id: string;
  title: string;
  description: string | null;
  file_url: string;
  file_name: string;
  created_by: string | null;
  created_at: string;
  signed_file_url: string | null;
  signed_by: string | null;
  signed_at: string | null;
  visibility?: string | null;
  author?: Employee | null;
  signer?: Employee | null;
}

export interface Spreadsheet {
  id: string;
  title: string;
  data: SpreadsheetRow[];
  created_by: string | null;
  created_at: string;
}

export interface SpreadsheetRow {
  [key: string]: string | number | boolean;
}

export interface ChatGroup {
  id: string;
  name: string;
  created_by: string | null;
  created_at: string;
}

export interface ChatGroupMember {
  id: string;
  group_id: string;
  employee_id: string;
  joined_at: string;
  employee?: Employee | null;
}

export interface ChatMessage {
  id: string;
  group_id: string;
  sender_id: string | null;
  content: string;
  created_at: string;
  sender?: Employee | null;
}

export const roleLabels: Record<EmployeeRole, string> = {
  admin: 'Administrador',
  gerente: 'Gerente',
  supervisor: 'Supervisor',
  operador: 'Operador',
  funcionario: 'Funcionário',
};

export const roleColors: Record<EmployeeRole, string> = {
  admin: 'bg-red-100 text-red-700 border-red-200',
  gerente: 'bg-blue-100 text-blue-700 border-blue-200',
  supervisor: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  operador: 'bg-amber-100 text-amber-700 border-amber-200',
  funcionario: 'bg-gray-100 text-gray-600 border-gray-200',
};

// Hierarchy order: higher number = higher rank
export const roleHierarchy: Record<EmployeeRole, number> = {
  admin: 5,
  gerente: 4,
  supervisor: 3,
  operador: 2,
  funcionario: 1,
};

export const roleOrder: EmployeeRole[] = ['admin', 'gerente', 'supervisor', 'operador', 'funcionario'];

export const priorityLabels: Record<string, string> = {
  alta: 'Alta Prioridade',
  media: 'Média Prioridade',
  baixa: 'Baixa Prioridade',
};

export const priorityColors: Record<string, string> = {
  alta: 'bg-red-100 text-red-700 border-red-200',
  media: 'bg-amber-100 text-amber-700 border-amber-200',
  baixa: 'bg-green-100 text-green-700 border-green-200',
};
