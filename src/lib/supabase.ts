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
  type: 'event' | 'announcement' | 'chat' | 'general' | 'payment';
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

// --- Pagamentos & Orçamentos ---
export type PaymentRequestStatus =
  | 'rascunho'
  | 'pendente_aprovacao'
  | 'aprovado'
  | 'pago'
  | 'rejeitado'
  | 'cancelado';

export type PaymentCategory =
  | 'fornecedor'
  | 'servico'
  | 'manutencao'
  | 'reembolso'
  | 'impostos'
  | 'aluguel'
  | 'materiais'
  | 'outros';

export type PaymentMethod =
  | 'pix'
  | 'boleto'
  | 'transferencia'
  | 'cartao'
  | 'dinheiro'
  | 'outro';

export interface PaymentRequestSplit {
  id?: string;
  payment_request_id?: string;
  company_id: string;
  amount: number;
  percentage?: number;
  notes?: string | null;
  created_at?: string;
  company?: Company | null;
}

export interface PaymentRequestStakeholder {
  id?: string;
  payment_request_id?: string;
  employee_id: string;
  role_in_payment: 'approver' | 'payer' | 'stakeholder' | 'requester';
  created_at?: string;
  employee?: Employee | null;
}

export interface PaymentRequestComment {
  id: string;
  payment_request_id: string;
  employee_id: string;
  content: string;
  created_at: string;
  employee?: Employee | null;
}

export interface PaymentRequest {
  id: string;
  title: string;
  description: string | null;
  category: PaymentCategory;
  total_amount: number;
  due_date: string;
  payment_method: PaymentMethod;
  pix_key: string | null;
  pix_key_type: string | null;
  barcode: string | null;
  bank_info: string | null;
  invoice_url: string | null;
  invoice_file_name: string | null;
  receipt_url: string | null;
  receipt_file_name: string | null;
  status: PaymentRequestStatus;
  created_by: string | null;
  approver_id: string | null;
  payer_id: string | null;
  approved_by: string | null;
  approved_at: string | null;
  approval_signature: string | null;
  approval_notes: string | null;
  rejection_reason: string | null;
  paid_by: string | null;
  paid_at: string | null;
  payment_notes: string | null;
  payment_proof_auth: string | null;
  created_at: string;
  updated_at: string;
  creator?: Employee | null;
  approver?: Employee | null;
  payer?: Employee | null;
  approver_user?: Employee | null;
  payer_user?: Employee | null;
  splits?: PaymentRequestSplit[];
  stakeholders?: PaymentRequestStakeholder[];
  comments?: PaymentRequestComment[];
}

export const paymentStatusLabels: Record<PaymentRequestStatus, string> = {
  rascunho: 'Rascunho',
  pendente_aprovacao: 'Pendente de Aprovação',
  aprovado: 'Aprovado / Aguardando Pagamento',
  pago: 'Pago & Liquidado',
  rejeitado: 'Rejeitado',
  cancelado: 'Cancelado',
};

export const paymentStatusColors: Record<PaymentRequestStatus, string> = {
  rascunho: 'bg-slate-800/80 text-slate-300 border-slate-700',
  pendente_aprovacao: 'bg-amber-950/70 text-amber-300 border-amber-800/50',
  aprovado: 'bg-blue-950/70 text-blue-300 border-blue-800/50',
  pago: 'bg-emerald-950/70 text-emerald-300 border-emerald-800/50',
  rejeitado: 'bg-red-950/70 text-red-300 border-red-800/50',
  cancelado: 'bg-gray-800 text-gray-400 border-gray-700',
};

export const paymentCategoryLabels: Record<PaymentCategory, string> = {
  fornecedor: 'Fornecedor',
  servico: 'Prestação de Serviços',
  manutencao: 'Manutenção / Reparos',
  reembolso: 'Reembolso de Despesas',
  impostos: 'Impostos & Tributos',
  aluguel: 'Aluguel & Condomínio',
  materiais: 'Materiais & Insumos',
  outros: 'Outros Custos',
};

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  pix: 'PIX',
  boleto: 'Boleto Bancário',
  transferencia: 'Transferência (TED/DOC)',
  cartao: 'Cartão Corporativo',
  dinheiro: 'Dinheiro / Espécie',
  outro: 'Outro',
};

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
