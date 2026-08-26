import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-anon-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Types
export type EmployeeRole = 'admin' | 'gerente' | 'supervisor' | 'operador' | 'funcionario';

export interface Company {
  id: string;
  name: string;
  legal_name?: string | null;
  cnpj?: string | null;
  code: string | null;
  address: string | null;
  phone?: string | null;
  email?: string | null;
  logo_url?: string | null;
  created_at: string;
}

export interface Employee {
  id: string;
  user_id?: string | null;
  name: string;
  email: string;
  role: EmployeeRole;
  account_status?: 'pendente' | 'aprovado' | 'rejeitado';
  department: string;
  position: string | null;
  company_id: string | null;
  avatar_url: string | null;
  /*
    CPF NAO mora aqui: employees e lido por todo colaborador autenticado
    (diretorio, chat, organograma) e RLS nao filtra coluna. O documento fica
    em employee_confidential, visivel so para o dono e para o DP/RH.
  */
  legal_company_name?: string | null;
  signup_company_name?: string | null;
  signup_company_cnpj?: string | null;
  approved_by?: string | null;
  approved_at?: string | null;
  birth_date?: string | null;
  admission_date?: string | null;
  created_at: string;
  company?: Company | null;
}

export const positionOptions = [
  'Diretor',
  'Gerente',
  'RH',
  'Financeiro',
  'TI',
  'Coordenador',
  'Supervisor',
  'Supervisor de caixa',
  'Operador de Loja',
];

export interface AccountRequest {
  id: string;
  full_name: string;
  email: string;
  company_name: string;
  company_cnpj: string;
  cpf: string;
  birth_date: string;
  position: string;
  status: 'pendente' | 'aprovado' | 'rejeitado';
  requested_at: string;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  review_notes?: string | null;
  created_employee_id?: string | null;
}

export interface RoleAccessSetting {
  role: EmployeeRole;
  kind: 'view' | 'action';
  key: string;
  enabled: boolean;
  updated_at?: string | null;
  updated_by?: string | null;
}

export interface AuditLog {
  id: string;
  actor_employee_id?: string | null;
  actor_user_id?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  summary: string;
  metadata?: Record<string, any>;
  created_at: string;
  actor?: Employee | null;
}

export interface TaskItem {
  id: string;
  employee_id: string;
  type:
    | 'general'
    | 'payment_approval'
    | 'payment_execution'
    | 'event_rsvp'
    | 'form_signature'
    | 'training'
    | 'account_approval'
    | 'it_ticket';
  title: string;
  subtitle?: string | null;
  target_view: string;
  target_id?: string | null;
  status: 'pending' | 'done' | 'dismissed';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  due_at?: string | null;
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

// Dado pessoal sensivel, em tabela separada com RLS propria (dono + DP/RH).
export interface EmployeeConfidential {
  employee_id: string;
  cpf?: string | null;
  updated_at?: string | null;
  updated_by?: string | null;
}

export interface CampaignBanner {
  id: string;
  title: string;
  subtitle?: string | null;
  banner_url?: string | null;
  campaign_type: 'outubro_rosa' | 'novembro_azul' | 'natal' | 'geral' | 'treinamento';
  active: boolean;
  start_date?: string | null;
  end_date?: string | null;
  created_by?: string | null;
  created_at: string;
}

export type AnnouncementCategory =
  | 'geral'
  | 'demissao'
  | 'contratacao'
  | 'aniversario'
  | 'regras'
  | 'novidades'
  | 'campanha';

export type AnnouncementPriority = 'urgente' | 'alta' | 'media' | 'baixa';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  formatted_content?: string | null;
  category?: AnnouncementCategory;
  author_id: string | null;
  priority: AnnouncementPriority;
  target_company_id?: string | null;
  target_department?: string | null;
  target_role?: string | null;
  image_url?: string | null;
  link_url?: string | null;
  link_label?: string | null;
  is_pinned?: boolean;
  show_on_home?: boolean;
  created_at: string;
  author?: Employee | null;
  company?: Company | null;
  poll?: AnnouncementPoll | null;
}

export interface AnnouncementPoll {
  id: string;
  announcement_id: string;
  question: string;
  multiple_choice: boolean;
  is_active: boolean;
  created_at: string;
  options?: AnnouncementPollOption[];
  votes?: AnnouncementPollVote[];
}

export interface AnnouncementPollOption {
  id: string;
  poll_id: string;
  option_text: string;
  position: number;
}

export interface AnnouncementPollVote {
  id: string;
  poll_id: string;
  option_id: string;
  employee_id: string;
  created_at: string;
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
  type: 'event' | 'announcement' | 'chat' | 'general' | 'payment' | 'rh' | 'dp' | 'benefit' | 'meeting';
  title: string;
  subtitle?: string | null;
  target_view: string;
  read: boolean;
  metadata?: Record<string, any> | null;
  created_at: string;
}

export interface ChatGroup {
  id: string;
  name: string;
  is_direct: boolean;
  created_by?: string | null;
  created_at: string;
  updated_at?: string;
  last_message_at?: string;
  last_message_text?: string;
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
  sender_id: string;
  message: string;
  message_type?: 'text' | 'meeting_invite' | 'image' | 'file';
  meeting_reservation_id?: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  metadata?: Record<string, any> | null;
  created_at: string;
  sender?: Employee | null;
  meeting_reservation?: PhysicalRoomReservation | null;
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
  file_url: string | null;
  file_name: string | null;
  created_by: string | null;
  created_at: string;
  signed_file_url: string | null;
  signed_by: string | null;
  signed_at: string | null;
  visibility?: string | null;
  kind?: 'document' | 'formulario' | 'topico';
  category?: string;
  department?: string | null;
  company_id?: string | null;
  status?: 'ativo' | 'arquivado' | 'cancelado';
  storage_bucket?: string | null;
  storage_path?: string | null;
  file_type?: string | null;
  file_size?: number | null;
  file_hash?: string | null;
  version?: number;
  expires_at?: string | null;
  due_date?: string | null;
  template_file_url?: string | null;
  template_file_name?: string | null;
  template_storage_path?: string | null;
  template_file_size?: number | null;
  target_companies?: string[];
  target_departments?: string[];
  requires_signature?: boolean;
  form_schema?: FormField[];
  archived_at?: string | null;
  author?: Employee | null;
  signer?: Employee | null;
  recipients?: FormRecipient[];
  submissions?: FormTopicSubmission[];
}

export interface FormTopicSubmission {
  id: string;
  form_id: string;
  employee_id: string;
  company_id?: string | null;
  submitted_file_url: string;
  submitted_file_name: string;
  submitted_storage_path?: string | null;
  file_size?: number | null;
  notes?: string | null;
  status: 'enviado' | 'aprovado' | 'necessita_ajuste' | 'rejeitado';
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  feedback?: string | null;
  created_at: string;
  updated_at?: string;
  employee?: Employee | null;
  company?: Company | null;
  reviewer?: Employee | null;
}

export type FormFieldType = 'texto' | 'texto_longo' | 'data' | 'selecao' | 'checkbox';

export interface FormField {
  id: string;
  label: string;
  type: FormFieldType;
  required?: boolean;
  options?: string[];
}

export interface FormRecipient {
  id: string;
  form_id: string;
  employee_id: string;
  required: boolean;
  status: 'pendente' | 'assinado' | 'respondido' | 'recusado' | 'vencido';
  due_at?: string | null;
  signed_at?: string | null;
  responded_at?: string | null;
  declined_at?: string | null;
  decline_reason?: string | null;
  created_at: string;
  employee?: Employee | null;
}

export interface FormSignature {
  id: string;
  form_id: string;
  recipient_id: string;
  employee_id: string;
  signed_file_path: string;
  document_hash: string;
  document_version: number;
  signature_kind: 'salva' | 'desenhada';
  acceptance_text: string;
  accepted_at: string;
  client_metadata?: Record<string, unknown>;
  created_at: string;
  employee?: Employee | null;
}

export interface FormResponse {
  id: string;
  form_id: string;
  employee_id: string;
  values: Record<string, unknown>;
  submitted_at: string;
  employee?: Employee | null;
}

export interface ChatGroup {
  id: string;
  name: string;
  is_direct?: boolean;
  created_by: string | null;
  created_at: string;
  updated_at?: string;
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
  attachment_url?: string | null;
  attachment_name?: string | null;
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

export interface PaymentRequestQuote {
  id?: string;
  payment_request_id?: string;
  supplier_name: string;
  supplier_document?: string | null;
  amount: number;
  payment_conditions?: string | null;
  file_url?: string | null;
  file_name?: string | null;
  is_selected: boolean;
  notes?: string | null;
  created_at?: string;
}

export interface StoreBudgetLimit {
  id: string;
  company_id: string;
  category: string;
  purpose_name: string;
  monthly_limit: number;
  alert_threshold_percentage: number;
  requires_board_approval: boolean;
  active: boolean;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
  company?: Company | null;
  creator?: Employee | null;
}

export interface PaymentRequestLog {
  id: string;
  payment_request_id: string;
  employee_id?: string | null;
  action: string;
  title: string;
  description?: string | null;
  details?: Record<string, any>;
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
  selected_quote_id?: string | null;
  exceeds_budget_limit?: boolean;
  budget_limit_warning?: string | null;
  locked?: boolean;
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
  quotes?: PaymentRequestQuote[];
  logs?: PaymentRequestLog[];
}

// --- RH (Recursos Humanos) ---
export interface JobPosting {
  id: string;
  title: string;
  department: string;
  company_id?: string | null;
  description: string;
  requirements?: string | null;
  salary_range?: string | null;
  status: 'aberta' | 'em_processo' | 'encerrada' | 'cancelada';
  created_by?: string | null;
  created_at: string;
  updated_at?: string;
  company?: Company | null;
  creator?: Employee | null;
}

export interface JobApplication {
  id: string;
  job_id: string;
  employee_id: string;
  cover_letter?: string | null;
  resume_url?: string | null;
  stage: 'triagem' | 'entrevista_gestor' | 'teste_pratico' | 'aprovado' | 'reprovado';
  feedback?: string | null;
  created_at: string;
  updated_at?: string;
  employee?: Employee | null;
  job?: JobPosting | null;
}

export interface OffboardingRequest {
  id: string;
  employee_id: string;
  requested_by?: string | null;
  reason: string;
  last_working_day: string;
  status: 'pendente' | 'em_andamento' | 'concluido' | 'cancelado';
  interview_feedback?: string | null;
  checklist: {
    cracha_devolvido: boolean;
    notebook_devolvido: boolean;
    celular_devolvido: boolean;
    acessos_revogados: boolean;
    uniforme_devolvido: boolean;
  };
  signed_termination_url?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at?: string;
  employee?: Employee | null;
  requester?: Employee | null;
}

export interface HrOneOnOne {
  id: string;
  manager_id: string;
  employee_id: string;
  meeting_date: string;
  topics: string;
  action_items?: string | null;
  mood_rating?: number | null;
  is_private: boolean;
  created_at: string;
  manager?: Employee | null;
  employee?: Employee | null;
}

export interface HrPdiGoal {
  id: string;
  employee_id: string;
  title: string;
  category: 'tecnica' | 'comportamental' | 'lideranca' | 'processos' | 'geral';
  deadline?: string | null;
  progress: number;
  status: 'nao_iniciado' | 'em_andamento' | 'concluido' | 'pausado';
  notes?: string | null;
  created_by?: string | null;
  created_at: string;
  updated_at?: string;
  employee?: Employee | null;
}

export interface HrEvaluation {
  id: string;
  cycle_name: string;
  employee_id: string;
  evaluator_id: string;
  self_score?: number | null;
  manager_score?: number | null;
  strengths?: string | null;
  improvements?: string | null;
  status: 'pendente' | 'em_andamento' | 'concluido';
  created_at: string;
  employee?: Employee | null;
  evaluator?: Employee | null;
}

export interface HrOnboardingTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface HrOnboardingChecklist {
  id: string;
  employee_id: string;
  company_id?: string | null;
  start_date: string;
  probation_45_date?: string | null;
  probation_90_date?: string | null;
  probation_status: 'em_andamento' | 'aprovado_45' | 'efetivado_90' | 'desligado';
  tasks: HrOnboardingTask[];
  notes?: string | null;
  created_at: string;
  updated_at?: string;
  employee?: Employee | null;
  company?: Company | null;
}

export interface HrClimateSurvey {
  id: string;
  title: string;
  description?: string | null;
  is_active: boolean;
  month_ref: string;
  created_by?: string | null;
  created_at: string;
}

export interface HrClimateVote {
  id: string;
  survey_id: string;
  company_id?: string | null;
  department?: string | null;
  score: number;
  feedback?: string | null;
  created_at: string;
}

// --- DP (Departamento Pessoal) ---
export interface TimeRecord {
  id: string;
  employee_id: string;
  record_date: string;
  clock_in_1?: string | null;
  clock_out_1?: string | null;
  clock_in_2?: string | null;
  clock_out_2?: string | null;
  total_minutes: number;
  location_lat?: number | null;
  location_lng?: number | null;
  photo_url?: string | null;
  status: 'normal' | 'ajuste_solicitado' | 'aprovado_gestor' | 'rejeitado';
  notes?: string | null;
  created_at: string;
  employee?: Employee | null;
}

export interface MedicalCertificate {
  id: string;
  employee_id: string;
  start_date: string;
  days_off: number;
  cid?: string | null;
  doctor_name?: string | null;
  doctor_crm?: string | null;
  file_url?: string | null;
  file_name?: string | null;
  status: 'pendente' | 'homologado' | 'recusado';
  notes?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  employee?: Employee | null;
  reviewer?: Employee | null;
}

export interface TimeAdjustment {
  id: string;
  employee_id: string;
  record_date: string;
  adjustment_type: 'esquecimento' | 'servico_externo' | 'falha_sistema' | 'abono_declaracao' | 'outro';
  time_type: 'clock_in_1' | 'clock_out_1' | 'clock_in_2' | 'clock_out_2' | 'dia_todo';
  requested_time?: string | null;
  reason: string;
  status: 'pendente' | 'aprovado' | 'recusado';
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  reviewer_feedback?: string | null;
  created_at: string;
  employee?: Employee | null;
  reviewer?: Employee | null;
}

// --- Benefícios Corporativos ---
export type BenefitCategory =
  | 'alimentacao'
  | 'transporte'
  | 'saude'
  | 'odonto'
  | 'bem_estar'
  | 'educacao'
  | 'seguro'
  | 'outro';

export interface CompanyBenefit {
  id: string;
  title: string;
  category: BenefitCategory;
  provider: string;
  description: string;
  company_value: string;
  legal_basis?: string | null;
  convention_link?: string | null;
  payroll_deduction_rule: string;
  deduction_calculation_example?: string | null;
  prerequisite_benefit_id?: string | null;
  prerequisite_name?: string | null;
  allows_employee_request: boolean;
  active: boolean;
  created_at: string;
  updated_at?: string;
  prerequisite_benefit?: CompanyBenefit | null;
}

export interface EmployeeBenefit {
  id: string;
  employee_id: string;
  benefit_id: string;
  status: 'ativo' | 'suspenso' | 'cancelado';
  opt_in_date: string;
  custom_value?: number | null;
  custom_details?: Record<string, any> | null;
  notes?: string | null;
  assigned_by?: string | null;
  created_at: string;
  updated_at?: string;
  employee?: Employee | null;
  benefit?: CompanyBenefit | null;
}

export interface BenefitRequest {
  id: string;
  employee_id: string;
  benefit_id?: string | null;
  benefit_name?: string | null;
  benefit_type?: 'vr_va' | 'vt' | 'plano_saude' | 'plano_odonto' | 'seguro_vida' | 'gympass' | 'outro' | string;
  request_type: string;
  details: Record<string, any>;
  status: 'pendente' | 'em_analise' | 'atendido' | 'aprovado' | 'recusado' | 'cancelado';
  notes?: string | null;
  reviewed_by?: string | null;
  reviewer_feedback?: string | null;
  manager_approval_status?: string | null;
  created_at: string;
  updated_at?: string;
  employee?: Employee | null;
  reviewer?: Employee | null;
  benefit?: CompanyBenefit | null;
}

export interface EmployeeDependent {
  id: string;
  employee_id: string;
  name: string;
  kinship: string;
  birth_date: string;
  cpf?: string | null;
  document_url?: string | null;
  health_plan_enrolled: boolean;
  dental_plan_enrolled: boolean;
  created_at: string;
}

// --- Diretoria & Atas ---
export interface ExecutiveMinute {
  id: string;
  title: string;
  meeting_date: string;
  attendees: string[];
  content: string;
  document_url?: string | null;
  confidentiality_level: 'publico_gerencia' | 'restrito_diretoria' | 'altamente_confidencial';
  created_by?: string | null;
  created_at: string;
  creator?: Employee | null;
}

// --- GRIS (Gestão de Riscos) ---
export interface RiskMatrixItem {
  id: string;
  title: string;
  category: 'operacional' | 'financeiro' | 'ti_seguranca' | 'juridico' | 'reputacao';
  impact: 'baixo' | 'medio' | 'alto' | 'critico';
  probability: 'baixa' | 'media' | 'alta' | 'quase_certa';
  mitigation_plan: string;
  owner_id?: string | null;
  status: 'ativo' | 'mitigado' | 'monitorado' | 'encerrado';
  created_at: string;
  owner?: Employee | null;
}

export interface NonConformity {
  id: string;
  title: string;
  store_id?: string | null;
  severity: 'baixa' | 'media' | 'alta' | 'grave';
  description: string;
  root_cause?: string | null;
  action_plan: {
    what: string;
    why: string;
    where: string;
    when: string;
    who: string;
    how: string;
    how_much: string;
  };
  responsible_id?: string | null;
  deadline?: string | null;
  status: 'aberto' | 'em_tratamento' | 'resolvido' | 'cancelado';
  created_by?: string | null;
  created_at: string;
  company?: Company | null;
  responsible?: Employee | null;
}

export interface AuditChecklist {
  id: string;
  title: string;
  store_id?: string | null;
  auditor_id?: string | null;
  audit_date: string;
  items: { id: string; item: string; checked: boolean; observation?: string }[];
  score: number;
  notes?: string | null;
  status: 'agendado' | 'em_andamento' | 'concluido';
  created_at: string;
  company?: Company | null;
  auditor?: Employee | null;
}

// --- DP: Férias, Holerite & EPIs ---
export interface DpVacationRequest {
  id: string;
  employee_id: string;
  start_date: string;
  end_date: string;
  days_count: number;
  period_type: 'integral' | '1_periodo' | '2_periodo' | '3_periodo';
  sell_days: boolean;
  advance_thirteenth: boolean;
  reason?: string | null;
  status: 'pendente' | 'aprovado_gestor' | 'aprovado_dp' | 'reprovado';
  approved_by?: string | null;
  feedback?: string | null;
  created_at: string;
  updated_at?: string;
  employee?: Employee | null;
  approver?: Employee | null;
}

export interface DpPayslip {
  id: string;
  employee_id: string;
  reference_month: string;
  payslip_type: 'mensal' | 'adiantamento' | 'decimo_terceiro' | 'ferias' | 'irpf';
  file_url: string;
  file_name: string;
  net_amount?: number | null;
  gross_amount?: number | null;
  deductions_amount?: number | null;
  employee_cpf?: string | null;
  company_legal_name?: string | null;
  read_at?: string | null;
  created_by?: string | null;
  created_at: string;
  employee?: Employee | null;
}

export interface DpEpiAssignment {
  id: string;
  employee_id: string;
  item_name: string;
  ca_number?: string | null;
  quantity: number;
  delivery_date: string;
  return_date?: string | null;
  status: 'em_uso' | 'devolvido' | 'danificado' | 'descartado';
  signature_url?: string | null;
  signed_at?: string | null;
  acceptance_text?: string | null;
  accepted_at?: string | null;
  notes?: string | null;
  created_by?: string | null;
  created_at: string;
  employee?: Employee | null;
}

// --- TI & Suporte / Helpdesk ---
export interface ItTicket {
  id: string;
  ticket_number: number;
  title: string;
  description: string;
  category: 'hardware' | 'software' | 'rede' | 'email' | 'impressora' | 'acessos' | 'outros';
  priority: 'baixa' | 'media' | 'alta' | 'critica';
  status: 'aberto' | 'em_atendimento' | 'aguardando_usuario' | 'resolvido' | 'cancelado';
  requester_id: string;
  assigned_to?: string | null;
  company_id?: string | null;
  current_company_id?: string | null;
  attachment_url?: string | null;
  resolution_notes?: string | null;
  rating?: number | null;
  rating_feedback?: string | null;
  created_at: string;
  resolved_at?: string | null;
  updated_at?: string;
  requester?: Employee | null;
  assignee?: Employee | null;
  company?: Company | null;
  messages?: ItTicketMessage[];
}

export interface ItTicketMessage {
  id: string;
  ticket_id: string;
  sender_id: string;
  message: string;
  attachment_url?: string | null;
  is_internal: boolean;
  created_at: string;
  sender?: Employee | null;
}

export interface ItAsset {
  id: string;
  asset_tag: string;
  name: string;
  type: 'notebook' | 'desktop' | 'monitor' | 'celular' | 'chip' | 'impressora' | 'rede' | 'ferramenta' | 'chave' | 'outro';
  allocation_type?: 'fixo' | 'compartilhado';
  brand_model?: string | null;
  serial_number?: string | null;
  imei?: string | null;
  asset_metadata?: Record<string, unknown>;
  assigned_to?: string | null;
  company_id?: string | null;
  current_company_id?: string | null;
  status: 'em_uso' | 'disponivel' | 'manutencao' | 'descartado';
  purchase_date?: string | null;
  notes?: string | null;
  last_used_by?: string | null;
  last_used_at?: string | null;
  last_checkin_condition?: string | null;
  current_operator_id?: string | null;
  current_checked_out_at?: string | null;
  created_at: string;
  updated_at?: string;
  assigned_employee?: Employee | null;
  company?: Company | null;
  current_operator?: Employee | null;
  last_user?: Employee | null;
}

export interface ItAssetDailyCheckout {
  id: string;
  asset_id: string;
  company_id?: string | null;
  employee_id: string;
  checked_out_by: string;
  checked_out_at: string;
  expected_return_at?: string | null;
  checkout_notes?: string | null;
  checked_in_by?: string | null;
  checked_in_at?: string | null;
  checkin_condition: 'perfeito' | 'avaria' | 'bateria_fraca' | 'sujo' | 'outro';
  checkin_notes?: string | null;
  status: 'em_uso' | 'devolvido' | 'atrasado' | 'perdido';
  created_at: string;
  asset?: ItAsset | null;
  employee?: Employee | null;
  issuer?: Employee | null;
  receiver?: Employee | null;
  company?: Company | null;
}

export interface PolicyDocument {
  key: 'terms_of_use' | 'security_policy' | 'privacy_policy';
  title: string;
  version: string;
  content: string;
  active: boolean;
  published_at: string;
}

export interface ItAssetCustodyTerm {
  id: string;
  asset_id: string;
  custody_cycle_id?: string | null;
  kind: 'entrega' | 'devolucao';
  status: 'rascunho' | 'assinado' | 'devolvido' | 'cancelado';
  recipient_employee_id?: string | null;
  recipient_name: string;
  recipient_cpf: string;
  recipient_company_id?: string | null;
  owner_company_id?: string | null;
  current_company_id?: string | null;
  issuer_employee_id: string;
  parent_term_id?: string | null;
  asset_snapshot: Record<string, any>;
  accessories: string[];
  condition_notes?: string | null;
  declaration_confirmed: boolean;
  signature_path?: string | null;
  signed_at?: string | null;
  pdf_path?: string | null;
  pdf_hash?: string | null;
  template_version: string;
  created_at: string;
  finalized_at?: string | null;
  asset?: ItAsset | null;
  issuer?: Employee | null;
}

export interface ItAssetCustodyCycle {
  id: string;
  asset_id: string;
  status: 'rascunho' | 'em_posse' | 'devolvido' | 'cancelado';
  recipient_employee_id?: string | null;
  recipient_name: string;
  recipient_cpf: string;
  recipient_company_id?: string | null;
  owner_company_id?: string | null;
  current_company_id?: string | null;
  issuer_employee_id: string;
  delivery_term_id?: string | null;
  return_term_id?: string | null;
  created_at: string;
  delivered_at?: string | null;
  returned_at?: string | null;
  cancelled_at?: string | null;
  asset?: ItAsset | null;
  issuer?: Employee | null;
  recipient?: Employee | null;
}

export interface ItAssetCompanyMovement {
  id: string;
  asset_id: string;
  movement_type: 'emprestimo' | 'transferencia' | 'perda';
  status: 'pendente' | 'aprovado' | 'recusado' | 'devolvido';
  owner_company_id: string;
  destination_company_id?: string | null;
  requested_by: string;
  requested_at: string;
  expected_return_date?: string | null;
  request_notes?: string | null;
  police_report_number?: string | null;
  decided_by?: string | null;
  decided_at?: string | null;
  decision_notes?: string | null;
  returned_by?: string | null;
  returned_at?: string | null;
  asset?: ItAsset | null;
  owner_company?: Company | null;
  destination_company?: Company | null;
  requester?: Employee | null;
}

export interface ItAssetTermEvidence {
  id: string;
  term_id: string;
  label: string;
  file_path: string;
  mime_type: 'image/jpeg' | 'image/png' | 'image/webp';
  created_at: string;
}

export interface ItSystemStatus {
  id: string;
  service_name: string;
  category: 'core' | 'lojas' | 'comunicacao' | 'infra';
  status: 'operacional' | 'degradado' | 'instabilidade' | 'manutencao';
  uptime_percent: number;
  incident_message?: string | null;
  updated_by?: string | null;
  updated_at: string;
}

// --- Benefícios: Reembolsos & Parceiros ---
export interface BenefitReimbursement {
  id: string;
  employee_id: string;
  company_id?: string | null;
  title: string;
  category: 'combustivel_km' | 'alimentacao' | 'estacionamento_pedagio' | 'hospedagem' | 'cursos' | 'outros';
  amount: number;
  km_distance?: number | null;
  origin_dest?: string | null;
  expense_date: string;
  receipt_url?: string | null;
  status: 'pendente' | 'aprovado_gestor' | 'pago' | 'rejeitado';
  approved_by?: string | null;
  paid_at?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at?: string;
  employee?: Employee | null;
  company?: Company | null;
  approver?: Employee | null;
}

export interface BenefitPartner {
  id: string;
  name: string;
  category: 'saude' | 'educacao' | 'alimentacao' | 'lazer' | 'servicos';
  discount_description: string;
  coupon_code?: string | null;
  website_url?: string | null;
  logo_url?: string | null;
  rules?: string | null;
  active: boolean;
  created_at: string;
}

// --- RH: Treinamentos & LMS ---
export interface RhTraining {
  id: string;
  title: string;
  category: 'onboarding' | 'vendas' | 'lideranca' | 'seguranca' | 'sistemas' | 'institucional';
  description: string;
  cover_url?: string | null;
  video_url?: string | null;
  doc_url?: string | null;
  duration_minutes: number;
  target_role?: string | null;
  created_by?: string | null;
  created_at: string;
  creator?: Employee | null;
  enrollment?: RhTrainingEnrollment | null;
}

export interface RhTrainingEnrollment {
  id: string;
  training_id: string;
  employee_id: string;
  progress_percent: number;
  completed: boolean;
  score?: number | null;
  completed_at?: string | null;
  created_at: string;
}

// --- GRIS: Denúncias Anônimas & POPs ---
export interface GrisWhistleblowerReport {
  id: string;
  protocol_code: string;
  topic: 'assedio' | 'fraude' | 'discriminacao' | 'seguranca' | 'desvio_conduta' | 'outro';
  description: string;
  involved_parties?: string | null;
  evidence_url?: string | null;
  status: 'recebido' | 'em_analise' | 'investigacao' | 'concluido';
  resolution_notes?: string | null;
  created_at: string;
  updated_at?: string;
  messages?: GrisWhistleblowerMessage[];
}

export interface GrisWhistleblowerMessage {
  id: string;
  report_id: string;
  sender_type: 'denunciante' | 'comite';
  message: string;
  created_at: string;
}

export interface GrisStandardProcedure {
  id: string;
  code: string;
  title: string;
  category: 'operacoes' | 'lojas' | 'financeiro' | 'rh' | 'ti' | 'seguranca' | 'compliance';
  version: string;
  document_url: string;
  summary?: string | null;
  content?: string | null;
  min_role_level?: 'todos' | 'operador' | 'supervisor' | 'gerente' | 'admin' | string | null;
  target_companies?: string[];
  target_positions?: string[];
  attachments?: Array<{ name: string; url: string; type?: string; size?: number }>;
  is_mandatory: boolean;
  created_by?: string | null;
  created_at: string;
  updated_at?: string;
  creator?: Employee | null;
  acknowledged?: boolean;
}

export interface GrisProcedureAcknowledgment {
  id: string;
  procedure_id: string;
  employee_id: string;
  acknowledged_at: string;
  signature_url?: string | null;
  signature_data?: string | null;
  signed_at?: string | null;
  employee?: Employee | null;
}

// --- Comunicação: Kudos & Reconhecimento ---
export interface CorporateKudos {
  id: string;
  sender_id: string;
  receiver_id: string;
  core_value: 'inovacao' | 'uniao' | 'foco_cliente' | 'agilidade' | 'excelencia' | 'resiliencia';
  message: string;
  badge_icon?: string | null;
  created_at: string;
  sender?: Employee | null;
  receiver?: Employee | null;
}

// --- Diretoria: OKRs Estratégicos ---
export interface ExecutiveOkr {
  id: string;
  cycle: '2026-Q1' | '2026-Q2' | '2026-Q3' | '2026-Q4' | '2026-ANUAL';
  title: string;
  category: 'financeiro' | 'expansao' | 'clientes' | 'pessoas' | 'operacoes';
  owner_id?: string | null;
  company_id?: string | null;
  target_value: number;
  current_value: number;
  unit: string;
  progress_percent: number;
  status: 'no_prazo' | 'atencao' | 'em_risco' | 'concluido';
  created_at: string;
  updated_at?: string;
  owner?: Employee | null;
  company?: Company | null;
}

// --- RH: Treinamentos, Aulas, Quizzes e Certificados ---
export type TrainingCategory =
  | 'onboarding'
  | 'vendas'
  | 'lideranca'
  | 'seguranca'
  | 'sistemas'
  | 'institucional'
  | 'operacional';

export type TrainingContentType = 'multimidia' | 'video' | 'audio' | 'texto' | 'slide';

export interface RhTrainingLesson {
  id: string;
  title: string;
  type: 'video' | 'audio' | 'texto' | 'slide' | 'documento';
  content: string; // URL do vídeo/áudio ou texto/manual detalhado
  duration_minutes: number;
  summary?: string;
  slide_pages?: string[]; // Imagens ou páginas do slide
  slide_text_pages?: string[]; // Conteúdo em texto por página
  attachment_url?: string | null;
  attachment_name?: string | null;
  min_watch_seconds?: number;
}

export interface RhTrainingQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correct_option_index: number;
  explanation?: string;
}

export interface RhTraining {
  id: string;
  title: string;
  category: TrainingCategory;
  description: string;
  cover_url?: string | null;
  video_url?: string | null;
  audio_url?: string | null;
  text_content?: string | null;
  content_type?: TrainingContentType;
  duration_minutes: number;
  min_role_level?: 'todos' | 'operador' | 'supervisor' | 'gerente' | 'admin' | string | null;
  target_role?: string | null;
  target_roles?: string[];
  target_positions?: string[];
  target_companies?: string[];
  is_mandatory?: boolean;
  attachments?: Array<{ name: string; url: string; type?: string; size?: number }>;
  lessons?: RhTrainingLesson[];
  quiz?: RhTrainingQuizQuestion[];
  passing_score_percent?: number;
  created_by?: string | null;
  created_at: string;
  creator?: Employee | null;
}

export interface RhTrainingEnrollment {
  id: string;
  training_id: string;
  employee_id: string;
  progress_percent: number;
  completed: boolean;
  score?: number | null;
  completed_lessons?: string[];
  certificate_code?: string | null;
  completed_at?: string | null;
  created_at: string;
  training?: RhTraining | null;
  employee?: Employee | null;
}

// Labels & Mappings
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
  admin: 'bg-red-950/80 text-red-300 border-red-800/60',
  gerente: 'bg-blue-950/80 text-blue-300 border-blue-800/60',
  supervisor: 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60',
  operador: 'bg-amber-950/80 text-amber-300 border-amber-800/60',
  funcionario: 'bg-slate-800 text-slate-300 border-slate-700',
};

export const roleHierarchy: Record<EmployeeRole, number> = {
  admin: 5,
  gerente: 4,
  supervisor: 3,
  operador: 2,
  funcionario: 1,
};

export const roleOrder: EmployeeRole[] = ['admin', 'gerente', 'supervisor', 'operador', 'funcionario'];

export const priorityLabels: Record<string, string> = {
  urgente: 'Urgente / Alerta',
  alta: 'Alta Prioridade',
  media: 'Média Prioridade',
  baixa: 'Baixa / Informativo',
};

export const priorityColors: Record<string, string> = {
  urgente: 'bg-rose-950/80 text-rose-300 border-rose-600/60 shadow-xs shadow-rose-900/40 animate-pulse',
  alta: 'bg-amber-950/80 text-amber-300 border-amber-600/50',
  media: 'bg-blue-950/80 text-blue-300 border-blue-600/40',
  baixa: 'bg-emerald-950/80 text-emerald-300 border-emerald-600/40',
};

export const categoryLabels: Record<AnnouncementCategory, string> = {
  geral: 'Geral & Comunicados',
  demissao: 'Desligamento / Ciclos',
  contratacao: 'Novos Colaboradores',
  aniversario: 'Aniversários & Celebração',
  regras: 'Novas Regras & Compliance',
  novidades: 'Novidades & Destaques',
  campanha: 'Campanha Institucional',
};

export const categoryColors: Record<AnnouncementCategory, string> = {
  geral: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  demissao: 'bg-slate-500/10 text-slate-300 border-slate-500/30',
  contratacao: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  aniversario: 'bg-pink-500/10 text-pink-300 border-pink-500/30',
  regras: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  novidades: 'bg-purple-500/10 text-purple-300 border-purple-500/30',
  campanha: 'bg-gradient-to-r from-pink-500/20 to-indigo-500/20 text-indigo-300 border-indigo-500/40',
};

// Salas de Reunião (Virtuais e Físicas)
export interface VirtualMeetingRoom {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  category: 'geral' | 'setor' | 'diretoria' | 'ti' | 'rapida' | 'agenda';
  is_permanent: boolean;
  min_role_level: string;
  company_id?: string | null;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
  expires_at?: string | null;
  company?: Company | null;
  creator?: Employee | null;
}

export interface PhysicalMeetingRoom {
  id: string;
  name: string;
  company_id: string;
  location_details?: string | null;
  capacity: number;
  amenities: string[];
  min_role_level: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  company?: Company | null;
}

export interface ExternalGuest {
  name: string;
  document?: string;
  company?: string;
}

export interface PhysicalRoomReservation {
  id: string;
  room_id?: string | null;
  company_id?: string | null;
  organizer_id: string;
  title: string;
  description?: string | null;
  meeting_minutes?: string | null;
  meeting_type?: 'presencial' | 'virtual' | 'hibrida';
  chat_group_id?: string | null;
  start_time: string;
  end_time: string;
  status: 'confirmed' | 'cancelled' | 'completed';
  attendees_count?: number;
  attendee_ids?: string[];
  external_guests?: ExternalGuest[];
  requires_it_support?: boolean;
  it_support_notes?: string | null;
  requires_coffee_break?: boolean;
  coffee_break_notes?: string | null;
  virtual_room_url?: string | null;
  checked_in_at?: string | null;
  check_in_status?: 'pending' | 'checked_in' | 'no_show' | 'completed';
  notes?: string | null;
  created_at: string;
  updated_at: string;
  room?: PhysicalMeetingRoom | null;
  organizer?: Employee | null;
  company?: Company | null;
}


