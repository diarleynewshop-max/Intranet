import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Download,
  Eye,
  File,
  FileSignature,
  FileText,
  History,
  ImageIcon,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Users,
  X,
  Folder,
  FolderOpen,
  FileSpreadsheet,
  Clock,
  ArrowLeft,
  UploadCloud,
  FileCheck2,
  Calendar,
  Building2,
  Paperclip,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileUp,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import {
  supabase,
  type Company,
  type Employee,
  type EmployeeSignature,
  type FormDoc,
  type FormField,
  type FormFieldType,
  type FormRecipient,
  type FormResponse,
  type FormSignature,
  type FormTopicSubmission,
} from '@/lib/supabase';
import { SignaturePad } from '@/components/SignaturePad';
import { hasPermission } from '@/lib/permissions';

interface Props {
  currentEmployee: Employee | null;
}

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const acceptedTypes = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.document',
  'application/msword',
  'application/vnd.ms-excel',
  'text/csv',
]);
const categories = ['Geral', 'RH', 'DP', 'Financeiro', 'Jurídico', 'Política interna', 'TI', 'Operações & Loja', 'Treinamento'];

function isImage(name?: string | null, type?: string | null) {
  return Boolean(type?.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(name || ''));
}
function isPdf(name?: string | null, type?: string | null) {
  return type === 'application/pdf' || /\.pdf$/i.test(name || '');
}
function bytes(value?: number | null) {
  return !value ? null : value < 1024 * 1024 ? `${(value / 1024).toFixed(1)} KB` : `${(value / 1024 / 1024).toFixed(1)} MB`;
}
function date(value?: string | null) {
  return value ? new Date(value).toLocaleDateString('pt-BR') : null;
}
function safeName(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .toLowerCase();
}
async function hash(blob: Blob) {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((item) => item.toString(16).padStart(2, '0'))
    .join('');
}
function newField(): FormField {
  return { id: crypto.randomUUID(), label: '', type: 'texto', required: false, options: [] };
}

export function Forms({ currentEmployee }: Props) {
  const [items, setItems] = useState<FormDoc[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [preview, setPreview] = useState<{ doc: FormDoc; url: string } | null>(null);
  const [signing, setSigning] = useState<FormDoc | null>(null);
  const [answering, setAnswering] = useState<FormDoc | null>(null);
  const [history, setHistory] = useState<FormDoc | null>(null);
  const [activeTopic, setActiveTopic] = useState<FormDoc | null>(null);
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState('todos');
  const [kindFilter, setKindFilter] = useState<'todos' | 'document' | 'formulario' | 'topico'>('todos');
  const [status, setStatus] = useState('ativos');
  const [scope, setScope] = useState('todos');
  const [notice, setNotice] = useState<string | null>(null);

  const canManage = hasPermission(currentEmployee?.role, 'upload_forms');
  const isManager = Boolean(currentEmployee && ['admin', 'gerente', 'supervisor'].includes(currentEmployee.role));

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('forms')
      .select('*, author:employees!created_by(*), signer:employees!signed_by(*), recipients:form_recipients(*, employee:employees(*))')
      .order('created_at', { ascending: false });

    if (error) setNotice(`Não foi possível carregar os documentos: ${error.message}`);
    setItems((data || []) as FormDoc[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!isManager) return;
    Promise.all([
      supabase.from('employees').select('*').eq('account_status', 'aprovado').order('name'),
      supabase.from('companies').select('*').order('name'),
    ]).then(([people, business]) => {
      setEmployees((people.data || []) as Employee[]);
      setCompanies((business.data || []) as Company[]);
    });
  }, [isManager]);

  const mine = useCallback(
    (doc: FormDoc) => doc.recipients?.find((recipient) => recipient.employee_id === currentEmployee?.id) || null,
    [currentEmployee?.id]
  );

  const shown = useMemo(
    () =>
      items.filter((doc) => {
        const search = term.trim().toLowerCase();
        const textMatch =
          !search ||
          [doc.title, doc.description, doc.file_name, doc.template_file_name, doc.category, doc.department]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(search));

        const categoryMatch = category === 'todos' || doc.category === category;
        const kindMatch = kindFilter === 'todos' || (doc.kind || 'document') === kindFilter;
        const statusMatch = status === 'todos' || (status === 'ativos' && (doc.status || 'ativo') === 'ativo') || doc.status === status;
        const recipient = mine(doc);
        const scopeMatch =
          scope === 'todos' ||
          (scope === 'meus' && (doc.created_by === currentEmployee?.id || recipient)) ||
          (scope === 'pendentes' && recipient?.status === 'pendente');

        return textMatch && categoryMatch && kindMatch && statusMatch && scopeMatch;
      }),
    [items, term, category, kindFilter, status, scope, currentEmployee?.id, mine]
  );

  const fileUrl = useCallback(async (doc: FormDoc, signedPath?: string | null) => {
    const path = signedPath || doc.storage_path;
    const bucket = doc.storage_bucket || 'forms';
    if (path) {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 60);
      if (!error && data?.signedUrl) return data.signedUrl;
      throw new Error(error?.message || 'Não foi possível gerar o acesso temporário ao arquivo.');
    }
    if (doc.file_url) return doc.file_url;
    if (doc.template_file_url) return doc.template_file_url;
    throw new Error('Este documento não possui arquivo associado.');
  }, []);

  const view = async (doc: FormDoc) => {
    try {
      setPreview({ doc, url: await fileUrl(doc) });
    } catch (error) {
      setNotice((error as Error).message);
    }
  };

  const download = async (doc: FormDoc, signedPath?: string | null) => {
    try {
      window.open(await fileUrl(doc, signedPath), '_blank', 'noopener,noreferrer');
    } catch (error) {
      setNotice((error as Error).message);
    }
  };

  const archive = async (doc: FormDoc) => {
    if (!window.confirm(`Arquivar “${doc.title}”? O histórico será preservado.`)) return;
    const { error } = await supabase.from('forms').update({ status: 'arquivado', archived_at: new Date().toISOString() }).eq('id', doc.id);
    if (error) setNotice(`Não foi possível arquivar: ${error.message}`);
    else load();
  };

  const decline = async (doc: FormDoc) => {
    const reason = window.prompt(`Informe o motivo da recusa de “${doc.title}”:`);
    if (!reason?.trim()) return;
    const { error } = await supabase.rpc('decline_form_recipient', { p_form_id: doc.id, p_reason: reason.trim() });
    if (error) setNotice(`Não foi possível registrar a recusa: ${error.message}`);
    else {
      setNotice('Recusa registrada no histórico.');
      load();
    }
  };

  const migrate = async (doc: FormDoc) => {
    if (!doc.file_url || doc.storage_bucket === 'private-documents') return;
    if (!window.confirm(`Migrar “${doc.title}” para o armazenamento privado? A cópia pública antiga será excluída após a validação.`))
      return;
    try {
      const source = await fetch(doc.file_url);
      if (!source.ok) throw new Error('Não foi possível baixar a cópia antiga.');
      const blob = await source.blob();
      if (blob.size > MAX_FILE_SIZE) throw new Error('O arquivo antigo excede o limite de 25 MB.');
      const path = `documents/${doc.id}/original/${safeName(doc.file_name || 'documento')}`;
      const { error: uploadError } = await supabase.storage
        .from('private-documents')
        .upload(path, blob, { contentType: blob.type || undefined });
      if (uploadError) throw uploadError;
      const { error: updateError } = await supabase
        .from('forms')
        .update({
          storage_bucket: 'private-documents',
          storage_path: path,
          file_type: blob.type || null,
          file_size: blob.size,
          file_hash: await hash(blob),
          file_url: null,
        })
        .eq('id', doc.id);
      if (updateError) throw updateError;
      const marker = '/object/public/forms/';
      const oldPath = doc.file_url.includes(marker) ? doc.file_url.split(marker)[1] : null;
      if (oldPath) await supabase.storage.from('forms').remove([oldPath]);
      setNotice('Documento migrado para o armazenamento privado.');
      load();
    } catch (error) {
      setNotice(`Falha ao migrar: ${(error as Error).message}`);
    }
  };

  // If a Topic Folder ("Pasta sobre Pasta") is open, render dedicated Topic Workspace
  if (activeTopic) {
    return (
      <TopicWorkspace
        topic={activeTopic}
        currentEmployee={currentEmployee}
        isManager={isManager}
        onBack={() => setActiveTopic(null)}
        onUpdated={() => load()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Formulários, Documentos & Tópicos</h1>
          <p className="mt-1 text-sm text-slate-400">
            Repositório de documentos privados, tópicos de coleta de planilhas e assinaturas com rastreabilidade.
          </p>
        </div>
        {canManage && (
          <button
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/30 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Novo Tópico, Documento ou Formulário
          </button>
        )}
      </div>

      {notice && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-blue-500/30 bg-blue-950/40 px-4 py-3 text-sm text-blue-100">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="grid gap-3 rounded-2xl border border-[#172545] bg-[#0b1428] p-4 shadow-xl lg:grid-cols-[1fr_auto_auto_auto_auto]">
        <label className="relative">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Pesquisar título, tópico, categoria, setor ou arquivo..."
            className="w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] py-2.5 pl-10 pr-3 text-sm text-slate-100 outline-none focus:border-blue-500"
          />
        </label>
        <Select
          value={kindFilter}
          onChange={(v) => setKindFilter(v as any)}
          label="Tipo"
          options={['todos', 'topico', 'document', 'formulario']}
        />
        <Select value={category} onChange={setCategory} label="Categoria" options={['todos', ...categories]} />
        <Select value={status} onChange={setStatus} label="Status" options={['ativos', 'todos', 'arquivado', 'cancelado']} />
        <Select value={scope} onChange={setScope} label="Escopo" options={['todos', 'meus', 'pendentes']} />
      </div>

      {loading ? (
        <div className="py-20 text-center text-sm text-slate-500">Carregando documentos e tópicos...</div>
      ) : shown.length === 0 ? (
        <Empty />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {shown.map((doc) => {
            const recipient = mine(doc);
            const pending = recipient?.status === 'pendente';
            const count = doc.recipients?.length || 0;
            const done = doc.recipients?.filter((item) => ['assinado', 'respondido'].includes(item.status)).length || 0;
            const isTopic = doc.kind === 'topico';

            return (
              <article
                key={doc.id}
                id={`form-${doc.id}`}
                onClick={() => isTopic && setActiveTopic(doc)}
                className={`rounded-2xl border p-5 shadow-xl transition-all ${
                  isTopic
                    ? 'border-amber-500/40 bg-gradient-to-r from-amber-950/20 via-[#0b1428] to-[#070d1e] hover:border-amber-400 hover:shadow-amber-500/10 cursor-pointer'
                    : 'border-[#172545] bg-[#0b1428] hover:border-blue-500/40'
                }`}
              >
                <div className="flex gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                      isTopic
                        ? 'border-amber-500/40 bg-amber-950/50 text-amber-300'
                        : doc.kind === 'formulario'
                        ? 'border-violet-500/30 bg-violet-950/40 text-violet-300'
                        : isImage(doc.file_name, doc.file_type)
                        ? 'border-emerald-500/30 bg-emerald-950/40 text-emerald-300'
                        : 'border-blue-500/30 bg-blue-950/40 text-blue-300'
                    }`}
                  >
                    {isTopic ? (
                      <Folder className="h-5 w-5" />
                    ) : doc.kind === 'formulario' ? (
                      <FileText className="h-5 w-5" />
                    ) : isImage(doc.file_name, doc.file_type) ? (
                      <ImageIcon className="h-5 w-5" />
                    ) : (
                      <File className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-sm font-bold text-white">{doc.title}</h2>
                      <Badge tone={isTopic ? 'amber' : 'blue'}>
                        {isTopic ? '📁 Pasta de Coleta' : doc.kind === 'formulario' ? 'Formulário' : `Documento v${doc.version || 1}`}
                      </Badge>
                      {doc.status === 'arquivado' && <Badge tone="slate">Arquivado</Badge>}
                      {isTopic && doc.due_date && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Prazo: {new Date(doc.due_date).toLocaleDateString('pt-BR')}
                        </span>
                      )}
                    </div>
                    {doc.description && <p className="mt-1 line-clamp-2 text-xs text-slate-400">{doc.description}</p>}
                    <p className="mt-2 text-[11px] text-slate-500">
                      {doc.category || 'Geral'} · {doc.department || 'Todos os setores'} · Criado por {doc.author?.name || 'Sistema'} em{' '}
                      {date(doc.created_at)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-2 text-xs sm:grid-cols-3">
                  <Info
                    label={isTopic ? 'Modelo Fornecido' : 'Arquivo'}
                    value={
                      isTopic
                        ? doc.template_file_name || 'Planilha / Modelo Limpo'
                        : doc.kind === 'formulario'
                        ? `${doc.form_schema?.length || 0} campo(s)`
                        : `${doc.file_name || 'Legado'}${bytes(doc.file_size) ? ` · ${bytes(doc.file_size)}` : ''}`
                    }
                  />
                  <Info
                    label={isTopic ? 'Destinatários' : 'Destinatários'}
                    value={count ? `${done}/${count} concluído(s)` : 'Toda a Equipe / Aberto'}
                  />
                  <Info
                    label="Prazo"
                    value={
                      isTopic && doc.due_date
                        ? date(doc.due_date) || '-'
                        : recipient?.due_at
                        ? date(recipient.due_at) || '-'
                        : doc.expires_at
                        ? `Vigência: ${date(doc.expires_at)}`
                        : 'Sem prazo'
                    }
                  />
                </div>

                {pending && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-950/30 p-2.5 text-xs text-amber-200">
                    <FileSignature className="h-4 w-4 shrink-0" />
                    {doc.kind === 'formulario'
                      ? 'Você tem uma resposta pendente.'
                      : doc.requires_signature
                      ? 'Sua assinatura é obrigatória.'
                      : 'Você tem uma ação pendente.'}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#172545] pt-3 text-xs font-semibold">
                  {isTopic ? (
                    <button
                      type="button"
                      onClick={() => setActiveTopic(doc)}
                      className="flex items-center gap-1.5 text-amber-300 hover:text-amber-200 font-bold"
                    >
                      <FolderOpen className="h-4 w-4" />
                      <span>Abrir Pasta do Tópico & Enviar</span>
                    </button>
                  ) : doc.kind === 'document' ? (
                    <>
                      <button onClick={() => view(doc)} className="flex items-center gap-1.5 text-slate-300 hover:text-white">
                        <Eye className="h-4 w-4" />
                        Visualizar
                      </button>
                      <button onClick={() => download(doc)} className="flex items-center gap-1.5 text-blue-400 hover:text-blue-300">
                        <Download className="h-4 w-4" />
                        Baixar
                      </button>
                    </>
                  ) : null}

                  {doc.kind === 'document' && pending && doc.requires_signature && doc.file_hash && (
                    <button onClick={() => setSigning(doc)} className="flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300">
                      <FileSignature className="h-4 w-4" />
                      Assinar
                    </button>
                  )}
                  {doc.kind === 'document' && pending && doc.requires_signature && (
                    <button onClick={() => decline(doc)} className="text-rose-300 hover:text-rose-200">
                      Recusar
                    </button>
                  )}
                  {doc.kind === 'formulario' && pending && (
                    <button onClick={() => setAnswering(doc)} className="flex items-center gap-1.5 text-violet-300 hover:text-violet-200">
                      <Send className="h-4 w-4" />
                      Preencher
                    </button>
                  )}
                  {!isTopic && (
                    <button onClick={() => setHistory(doc)} className="flex items-center gap-1.5 text-slate-400 hover:text-slate-200">
                      <History className="h-4 w-4" />
                      Histórico
                    </button>
                  )}
                  {canManage && doc.status === 'ativo' && (
                    <button onClick={() => archive(doc)} className="ml-auto flex items-center gap-1.5 text-slate-400 hover:text-amber-300">
                      <Archive className="h-4 w-4" />
                      Arquivar
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {createOpen && (
        <Create
          currentEmployee={currentEmployee}
          employees={employees}
          companies={companies}
          onClose={() => setCreateOpen(false)}
          onDone={(message) => {
            setCreateOpen(false);
            setNotice(message);
            load();
          }}
        />
      )}
      {preview && <Preview doc={preview.doc} url={preview.url} onClose={() => setPreview(null)} />}
      {signing && (
        <Sign
          doc={signing}
          currentEmployee={currentEmployee}
          recipient={mine(signing)}
          fileUrl={fileUrl}
          onClose={() => setSigning(null)}
          onDone={(message) => {
            setSigning(null);
            setNotice(message);
            load();
          }}
        />
      )}
      {answering && (
        <Respond
          doc={answering}
          currentEmployee={currentEmployee}
          onClose={() => setAnswering(null)}
          onDone={() => {
            setAnswering(null);
            setNotice('Resposta enviada e registrada.');
            load();
          }}
        />
      )}
      {history && <Audit doc={history} onClose={() => setHistory(null)} onDownload={(path) => download(history, path)} />}
    </div>
  );
}

// ==========================================
// TOPIC WORKSPACE ("Pasta sobre Pasta")
// ==========================================
function TopicWorkspace({
  topic,
  currentEmployee,
  isManager,
  onBack,
  onUpdated,
}: {
  topic: FormDoc;
  currentEmployee: Employee | null;
  isManager: boolean;
  onBack: () => void;
  onUpdated: () => void;
}) {
  const [submissions, setSubmissions] = useState<FormTopicSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [submittingFile, setSubmittingFile] = useState(false);
  const [fileToSubmit, setFileToSubmit] = useState<File | null>(null);
  const [submissionNotes, setSubmissionNotes] = useState('');

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('form_topic_submissions')
        .select('*, employee:employees(*)')
        .eq('form_id', topic.id)
        .order('submitted_at', { ascending: false });

      if (!error && data) {
        setSubmissions(data as FormTopicSubmission[]);
      }
    } catch (e) {
      console.warn('Erro ao carregar entregas do tópico:', e);
    } finally {
      setLoading(false);
    }
  }, [topic.id]);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions]);

  // Handle employee submitting edited document
  const handleSubmitReturnedDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !fileToSubmit) return;

    setSubmittingFile(true);
    try {
      const ext = fileToSubmit.name.split('.').pop()?.toLowerCase() || '';
      const fileId = `${currentEmployee.id}_${Date.now()}.${ext}`;
      const path = `topic_submissions/${topic.id}/${fileId}`;

      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(path, fileToSubmit, { upsert: true });

      let publicUrl = '';
      if (!uploadError) {
        const { data: pubData } = supabase.storage.from('documents').getPublicUrl(path);
        publicUrl = pubData.publicUrl;
      } else {
        publicUrl = URL.createObjectURL(fileToSubmit);
      }

      const { data, error } = await supabase
        .from('form_topic_submissions')
        .insert({
          form_id: topic.id,
          employee_id: currentEmployee.id,
          file_url: publicUrl,
          file_name: fileToSubmit.name,
          file_size: fileToSubmit.size,
          storage_path: path,
          notes: submissionNotes.trim() || null,
        })
        .select('*, employee:employees(*)')
        .single();

      if (error) throw error;

      setSubmissions((prev) => [data as FormTopicSubmission, ...prev]);
      setFileToSubmit(null);
      setSubmissionNotes('');
      alert('🎉 Seu formulário/planilha editado foi entregue com sucesso neste tópico!');
      onUpdated();
    } catch (err: any) {
      alert('Erro ao enviar documento: ' + err.message);
    } finally {
      setSubmittingFile(false);
    }
  };

  const mySubmission = submissions.find((s) => s.employee_id === currentEmployee?.id);
  const isOverdue = topic.due_date ? new Date() > new Date(topic.due_date) : false;

  return (
    <div className="space-y-6">
      {/* Navigation Breadcrumb & Back */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="p-2.5 rounded-xl bg-[#0b1428] border border-[#1e2d54] text-slate-300 hover:text-white flex items-center gap-2 text-xs font-bold transition-all cursor-pointer shadow-md"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para Formulários</span>
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>Formulários & Documentos</span>
          <span>/</span>
          <span className="text-amber-300 font-bold flex items-center gap-1">
            <FolderOpen className="w-3.5 h-3.5" /> Pasta do Tópico: {topic.title}
          </span>
        </div>
      </div>

      {/* Topic Banner */}
      <div className="bg-gradient-to-r from-amber-950/40 via-[#0b152e] to-[#070d1e] border border-amber-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 bg-amber-500/20 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider rounded-full border border-amber-500/30 flex items-center gap-1">
                <Folder className="w-3.5 h-3.5" /> Tópico de Coleta
              </span>
              <span className="px-2.5 py-0.5 bg-blue-500/20 text-blue-300 text-[10px] font-bold rounded-full border border-blue-500/30">
                {topic.category || 'Geral'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{topic.title}</h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              {topic.description || 'Baixe o modelo limpo fornecido abaixo, preencha os dados e anexe seu formulário editado antes do prazo.'}
            </p>
          </div>

          {/* Deadline Countdown Badge */}
          {topic.due_date && (
            <div className={`p-4 rounded-2xl border shrink-0 text-center space-y-1 ${
              isOverdue
                ? 'bg-rose-950/40 border-rose-600/40 text-rose-200'
                : 'bg-[#070d1e] border-amber-500/40 text-amber-300'
            }`}>
              <span className="text-[10px] font-extrabold uppercase tracking-wider block">
                {isOverdue ? 'Prazo Expirado' : 'Prazo de Entrega'}
              </span>
              <div className="text-lg font-bold flex items-center justify-center gap-1.5">
                <Calendar className="w-4 h-4" />
                <span>{new Date(topic.due_date).toLocaleDateString('pt-BR')}</span>
              </div>
            </div>
          )}
        </div>

        {/* Clean Template Download Bar */}
        {topic.template_file_url && (
          <div className="p-4 bg-[#070d1e] rounded-2xl border border-amber-500/30 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Modelo Limpo Disponível</h4>
                <p className="text-xs text-slate-400">{topic.template_file_name || 'Planilha_Modelo.xlsx'} · Fornecido pela Gestão</p>
              </div>
            </div>

            <a
              href={topic.template_file_url}
              target="_blank"
              rel="noreferrer"
              download
              className="px-5 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-lg shadow-amber-600/30 cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Baixar Arquivo / Excel Limpo</span>
            </a>
          </div>
        )}
      </div>

      {/* Submission Box for Employee */}
      <div className="bg-[#0b1428] rounded-3xl border border-[#172545] p-6 shadow-xl space-y-5">
        <div className="flex items-center justify-between border-b border-[#172545] pb-3">
          <div className="flex items-center gap-2">
            <UploadCloud className="w-5 h-5 text-blue-400" />
            <h3 className="text-base font-bold text-white">Entregar Formulário Preenchido</h3>
          </div>
          {mySubmission && (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Você já enviou sua entrega
            </span>
          )}
        </div>

        {mySubmission && (
          <div className="p-4 bg-emerald-950/30 border border-emerald-800/40 rounded-2xl flex items-center justify-between text-xs text-emerald-200">
            <div className="flex items-center gap-3">
              <FileCheck2 className="w-6 h-6 text-emerald-400" />
              <div>
                <span className="font-bold block text-white">{mySubmission.submitted_file_name || mySubmission.file_name}</span>
                <span className="text-slate-400 text-[11px]">
                  Enviado em {new Date(mySubmission.created_at || mySubmission.submitted_at || '').toLocaleDateString('pt-BR')} às {new Date(mySubmission.created_at || mySubmission.submitted_at || '').toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>
            <a
              href={mySubmission.submitted_file_url || mySubmission.file_url}
              target="_blank"
              rel="noreferrer"
              download
              className="px-3 py-1.5 bg-emerald-600/40 hover:bg-emerald-600/60 rounded-xl font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Ver Meu Arquivo
            </a>
          </div>
        )}

        <form onSubmit={handleSubmitReturnedDoc} className="space-y-4">
          <div className="p-4 bg-[#070d1e] rounded-2xl border border-dashed border-[#1e2d54] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
                <Paperclip className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-white block">
                  {fileToSubmit ? fileToSubmit.name : 'Selecionar Arquivo Editado'}
                </span>
                <span className="text-[11px] text-slate-400">
                  {fileToSubmit ? bytes(fileToSubmit.size) : 'Suporta Planilhas Excel (.xlsx, .xls), Word (.docx) ou PDF preenchido'}
                </span>
              </div>
            </div>

            <label className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 shadow-md">
              <FileUp className="w-3.5 h-3.5" />
              <span>{fileToSubmit ? 'Trocar Arquivo' : 'Escolher Arquivo'}</span>
              <input
                type="file"
                accept=".xlsx,.xls,.doc,.docx,.pdf,.csv"
                onChange={(e) => setFileToSubmit(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <textarea
            rows={2}
            value={submissionNotes}
            onChange={(e) => setSubmissionNotes(e.target.value)}
            placeholder="Observações adicionais sobre o preenchimento (opcional)..."
            className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none resize-none"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!fileToSubmit || submittingFile}
              className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-40 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-600/30 transition-all cursor-pointer flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>{submittingFile ? 'Enviando...' : mySubmission ? 'Substituir / Reenviar Documento' : 'Entregar Documento Preenchido'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Submissions Management Dashboard (For Managers & Admins) */}
      {(isManager || topic.created_by === currentEmployee?.id) && (
        <div className="bg-[#0b1428] rounded-3xl border border-[#172545] p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-[#172545] pb-3">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-purple-400" />
              <h3 className="text-base font-bold text-white">
                Controle de Entregas Recebidas ({submissions.length})
              </h3>
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-slate-400 italic">Carregando entregas...</p>
          ) : submissions.length === 0 ? (
            <p className="text-xs text-slate-500 italic p-4 text-center">Nenhum colaborador entregou o formulário neste tópico ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#172545] text-slate-400 font-bold uppercase text-[10px]">
                    <th className="py-2.5 px-3">Colaborador</th>
                    <th className="py-2.5 px-3">Loja / Cargo</th>
                    <th className="py-2.5 px-3">Arquivo Entregue</th>
                    <th className="py-2.5 px-3">Data da Entrega</th>
                    <th className="py-2.5 px-3">Observações</th>
                    <th className="py-2.5 px-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172545]">
                  {submissions.map((sub) => {
                    const emp = sub.employee;
                    return (
                      <tr key={sub.id} className="hover:bg-[#070d1e]/60 transition-colors">
                        <td className="py-3 px-3 font-semibold text-white">{emp?.name || 'Colaborador'}</td>
                        <td className="py-3 px-3 text-slate-300">
                          {emp?.company?.name || (emp as any)?.unit || 'Loja'} · {emp?.position || emp?.role}
                        </td>
                        <td className="py-3 px-3 text-blue-300 font-mono flex items-center gap-1.5">
                          <FileSpreadsheet className="w-3.5 h-3.5 text-blue-400" />
                          <span>{sub.submitted_file_name || sub.file_name}</span>
                        </td>
                        <td className="py-3 px-3 text-slate-400">
                          {new Date(sub.created_at || sub.submitted_at || '').toLocaleDateString('pt-BR')} {new Date(sub.created_at || sub.submitted_at || '').toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="py-3 px-3 text-slate-400 max-w-xs truncate">{sub.notes || '-'}</td>
                        <td className="py-3 px-3 text-right">
                          <a
                            href={sub.submitted_file_url || sub.file_url}
                            target="_blank"
                            rel="noreferrer"
                            download
                            className="px-3 py-1 bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/40 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-all"
                          >
                            <Download className="w-3 h-3" /> Baixar
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ==========================================
// MODAL: CREATE (Document / Form / Topic)
// ==========================================
function Create({
  currentEmployee,
  employees,
  companies,
  onClose,
  onDone,
}: {
  currentEmployee: Employee | null;
  employees: Employee[];
  companies: Company[];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [kind, setKind] = useState<'document' | 'formulario' | 'topico'>('topico');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Geral');
  const [visibility, setVisibility] = useState('todos');
  const [department, setDepartment] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [cleanTemplateFile, setCleanTemplateFile] = useState<File | null>(null);
  const [recipients, setRecipients] = useState<string[]>([]);
  const [requiresSignature, setRequiresSignature] = useState(true);
  const [dueAt, setDueAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [fields, setFields] = useState<FormField[]>([newField()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateField = (id: string, patch: Partial<FormField>) =>
    setFields((previous) => previous.map((field) => (field.id === id ? { ...field, ...patch } : field)));

  const toggle = (id: string) =>
    setRecipients((previous) => (previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!currentEmployee) return;

    if (!title.trim()) return setError('Informe o título.');
    if (kind === 'document' && !file) return setError('Selecione o arquivo do documento.');
    if (kind === 'topico' && !cleanTemplateFile && !file) return setError('Selecione o arquivo/planilha modelo limpo.');

    const schema = fields
      .filter((field) => field.label.trim())
      .map((field) => ({
        ...field,
        label: field.label.trim(),
        options: field.type === 'selecao' ? (field.options || []).filter(Boolean) : [],
      }));

    if (kind === 'formulario' && !schema.length) return setError('Adicione ao menos um campo ao formulário.');
    if (kind === 'formulario' && !recipients.length) return setError('Escolha quem deve responder.');

    setSaving(true);
    const id = crypto.randomUUID();

    try {
      let storagePath: string | null = null;
      let fileHash: string | null = null;
      let templatePublicUrl: string | null = null;
      const targetFile = kind === 'topico' ? cleanTemplateFile || file : file;

      if (targetFile) {
        storagePath = `documents/${id}/original/${safeName(targetFile.name)}`;
        fileHash = await hash(targetFile);
      }

      if (kind === 'topico' && cleanTemplateFile) {
        const tPath = `topic_templates/${id}/${safeName(cleanTemplateFile.name)}`;
        const { error: upErr } = await supabase.storage.from('documents').upload(tPath, cleanTemplateFile, { upsert: true });
        if (!upErr) {
          const { data: pubData } = supabase.storage.from('documents').getPublicUrl(tPath);
          templatePublicUrl = pubData.publicUrl;
        } else {
          templatePublicUrl = URL.createObjectURL(cleanTemplateFile);
        }
      }

      const { error: insertError } = await supabase.from('forms').insert({
        id,
        title: title.trim(),
        description: description.trim() || null,
        kind,
        category,
        visibility,
        department: department || null,
        company_id: companyId || null,
        status: 'ativo',
        created_by: currentEmployee.id,
        storage_bucket: 'private-documents',
        storage_path: storagePath,
        file_url: templatePublicUrl || storagePath,
        file_name: targetFile?.name || null,
        file_type: targetFile?.type || null,
        file_size: targetFile?.size || null,
        file_hash: fileHash,
        version: 1,
        due_date: dueDate ? new Date(`${dueDate}T23:59:59`).toISOString() : null,
        template_file_url: templatePublicUrl,
        template_file_name: cleanTemplateFile?.name || null,
        expires_at: expiresAt ? new Date(`${expiresAt}T23:59:59`).toISOString() : null,
        requires_signature: kind === 'document' && requiresSignature,
        form_schema: schema,
      });

      if (insertError) throw insertError;

      if (targetFile && storagePath && kind !== 'topico') {
        const { error: uploadError } = await supabase.storage
          .from('private-documents')
          .upload(storagePath, targetFile, { contentType: targetFile.type });
        if (uploadError) {
          await supabase.from('forms').delete().eq('id', id);
          throw uploadError;
        }
      }

      if ((kind === 'formulario' || requiresSignature) && recipients.length) {
        const { error: recipientsError } = await supabase.from('form_recipients').insert(
          recipients.map((employeeId) => ({
            form_id: id,
            employee_id: employeeId,
            required: true,
            due_at: dueAt ? new Date(`${dueAt}T23:59:59`).toISOString() : null,
          }))
        );
        if (recipientsError) throw recipientsError;
      }

      onDone(
        kind === 'topico'
          ? '🎉 Pasta / Tópico de Coleta criado com sucesso!'
          : kind === 'document'
          ? 'Documento privado criado e direcionado.'
          : 'Formulário criado e direcionado.'
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Novo Tópico, Documento ou Formulário" onClose={onClose} width="max-w-4xl" tone="dark">
      <form onSubmit={submit} className="space-y-5 [color-scheme:dark]">
        {/* Choice of Kind: Topic Folder, Document, or Form */}
        <div className="grid gap-3 sm:grid-cols-3">
          <Choice
            active={kind === 'topico'}
            onClick={() => setKind('topico')}
            icon={<Folder className="h-5 w-5 text-amber-400" />}
            title="Tópico / Pasta de Coleta"
            text="Forneça modelo limpo (Excel/Word) e colete preenchimentos com prazo."
          />
          <Choice
            active={kind === 'document'}
            onClick={() => setKind('document')}
            icon={<File className="h-5 w-5 text-blue-400" />}
            title="Documento Privado"
            text="Arquivo para leitura e assinatura digital."
          />
          <Choice
            active={kind === 'formulario'}
            onClick={() => setKind('formulario')}
            icon={<FileText className="h-5 w-5 text-purple-400" />}
            title="Formulário Interno"
            text="Campos dinâmicos e respostas rastreáveis."
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Título *">
            <input
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={kind === 'topico' ? 'Ex: Coleta de Inventário Semanal das Lojas' : 'Ex: Política de Caixa'}
              className="form-input"
            />
          </Field>
          <Field label="Categoria">
            <select value={category} onChange={(event) => setCategory(event.target.value)} className="form-input">
              {categories.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Instruções / Descrição">
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              placeholder="Descreva o objetivo da pasta e como preencher..."
              className="form-input resize-none"
            />
          </Field>
          <Field label="Visibilidade">
            <select value={visibility} onChange={(event) => setVisibility(event.target.value)} className="form-input">
              <option value="todos">Todos os colaboradores</option>
              <option value="restrito">Somente destinatários</option>
              <option value="diretoria">Diretoria / gerência</option>
            </select>
          </Field>
          <Field label="Setor">
            <input
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
              placeholder="Ex.: Operações / Lojas"
              className="form-input"
            />
          </Field>
          <Field label="Empresa / Loja">
            <select value={companyId} onChange={(event) => setCompanyId(event.target.value)} className="form-input">
              <option value="">Todas / não definida</option>
              {companies.map((company) => (
                <option value={company.id} key={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {/* Kind Specific Inputs */}
        {kind === 'topico' ? (
          <div className="p-4 bg-[#070d1e] rounded-2xl border border-amber-500/30 space-y-4">
            <span className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4" /> Arquivo Modelo Limpo (Excel / Word / PDF)
            </span>
            <Field label="Anexar Planilha / Documento Limpo *">
              <input
                required
                type="file"
                accept=".xlsx,.xls,.doc,.docx,.pdf,.csv"
                onChange={(event) => setCleanTemplateFile(event.target.files?.[0] || null)}
                className="form-input file:mr-3 file:rounded-lg file:border-0 file:bg-amber-600 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Os colaboradores poderão baixar este arquivo limpo, preencher em seus dispositivos e anexar de volta.
              </p>
            </Field>

            <Field label="Prazo Final para Receber os Formulários Preenchidos *">
              <input
                required
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className="form-input"
              />
            </Field>
          </div>
        ) : kind === 'document' ? (
          <>
            <Field label="Arquivo *">
              <input
                required
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
                onChange={(event) => setFile(event.target.files?.[0] || null)}
                className="form-input file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white"
              />
              <p className="mt-1 text-[11px] text-slate-500">PDF, imagem, DOC/DOCX ou XLS/XLSX · máximo 25 MB</p>
            </Field>
            <label className="flex items-center gap-2 rounded-xl border border-[#1e2d54] bg-[#070d1e] p-3 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={requiresSignature}
                onChange={(event) => setRequiresSignature(event.target.checked)}
              />
              Exigir assinatura dos destinatários
            </label>
          </>
        ) : (
          <Builder fields={fields} setFields={setFields} updateField={updateField} />
        )}

        {kind !== 'topico' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prazo dos destinatários">
              <input type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)} className="form-input" />
            </Field>
            <Field label="Vigência do item">
              <input type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="form-input" />
            </Field>
          </div>
        )}

        {kind === 'formulario' || (kind === 'document' && requiresSignature) ? (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-200">
                <Users className="mr-1 inline h-4 w-4" />
                Destinatários *
              </p>
              <button
                type="button"
                onClick={() => setRecipients(employees.map((employee) => employee.id))}
                className="text-xs font-bold text-blue-400"
              >
                Selecionar todos
              </button>
            </div>
            <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2">
              {employees.map((employee) => (
                <label
                  key={employee.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-300 hover:bg-[#121f3f]"
                >
                  <input
                    type="checkbox"
                    checked={recipients.includes(employee.id)}
                    onChange={() => toggle(employee.id)}
                  />
                  {employee.name}
                  <span className="ml-auto text-xs text-slate-500">{employee.department}</span>
                </label>
              ))}
            </div>
          </div>
        ) : null}

        {error && <p className="rounded-lg bg-red-950/40 p-3 text-sm text-red-300">{error}</p>}

        <div className="flex justify-end gap-3 border-t border-[#172545] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#070d1e] px-4 py-2.5 text-sm font-semibold text-slate-300 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            disabled={saving}
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Salvando...' : 'Criar e Publicar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Builder({
  fields,
  setFields,
  updateField,
}: {
  fields: FormField[];
  setFields: (fields: FormField[]) => void;
  updateField: (id: string, patch: Partial<FormField>) => void;
}) {
  return (
    <div className="rounded-2xl border border-violet-500/25 bg-violet-950/20 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="font-semibold text-violet-100">Campos do formulário</p>
          <p className="text-xs text-violet-200/60">Respostas ficam vinculadas ao colaborador.</p>
        </div>
        <button
          type="button"
          onClick={() => setFields([...fields, newField()])}
          className="rounded-lg border border-violet-400/30 px-3 py-1.5 text-xs font-bold text-violet-200 cursor-pointer"
        >
          Adicionar campo
        </button>
      </div>
      <div className="space-y-3">
        {fields.map((field, index) => (
          <div key={field.id} className="grid gap-2 rounded-xl border border-violet-500/15 bg-[#070d1e] p-3 sm:grid-cols-[1fr_150px_auto_auto]">
            <input
              value={field.label}
              onChange={(event) => updateField(field.id, { label: event.target.value })}
              placeholder={`Campo ${index + 1}`}
              className="form-input"
            />
            <select
              value={field.type}
              onChange={(event) => updateField(field.id, { type: event.target.value as FormFieldType })}
              className="form-input"
            >
              <option value="texto">Texto curto</option>
              <option value="texto_longo">Texto longo</option>
              <option value="data">Data</option>
              <option value="selecao">Seleção</option>
              <option value="checkbox">Aceite</option>
            </select>
            <label className="flex items-center gap-1 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={Boolean(field.required)}
                onChange={(event) => updateField(field.id, { required: event.target.checked })}
              />
              Obrigatório
            </label>
            <button
              type="button"
              onClick={() => setFields(fields.filter((item) => item.id !== field.id))}
              className="text-xs font-bold text-red-300 cursor-pointer"
            >
              Remover
            </button>
            {field.type === 'selecao' && (
              <input
                value={(field.options || []).join(', ')}
                onChange={(event) =>
                  updateField(field.id, {
                    options: event.target.value.split(',').map((value) => value.trim()),
                  })
                }
                placeholder="Opções separadas por vírgula"
                className="form-input sm:col-span-4"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Preview({ doc, url, onClose }: { doc: FormDoc; url: string; onClose: () => void }) {
  return (
    <Modal title={doc.title} onClose={onClose} width="max-w-5xl">
      <div className="min-h-[60vh] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        {isImage(doc.file_name, doc.file_type) ? (
          <img src={url} alt={doc.title} className="mx-auto max-h-[70vh] max-w-full object-contain" />
        ) : isPdf(doc.file_name, doc.file_type) ? (
          <iframe src={url} title={doc.title} className="h-[70vh] w-full" />
        ) : (
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-600">
            <File className="h-12 w-12" />
            <p>Este formato não possui prévia no navegador.</p>
            <a href={url} target="_blank" rel="noreferrer" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white">
              Baixar arquivo
            </a>
          </div>
        )}
      </div>
    </Modal>
  );
}

function Sign({
  doc,
  currentEmployee,
  recipient,
  fileUrl,
  onClose,
  onDone,
}: {
  doc: FormDoc;
  currentEmployee: Employee | null;
  recipient: FormRecipient | null;
  fileUrl: (doc: FormDoc) => Promise<string>;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [saved, setSaved] = useState<EmployeeSignature | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [url, setUrl] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [page, setPage] = useState(1);
  const [x, setX] = useState(60);
  const [y, setY] = useState(82);
  const [size, setSize] = useState(24);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!currentEmployee) return;
    supabase
      .from('employee_signatures')
      .select('*')
      .eq('employee_id', currentEmployee.id)
      .maybeSingle()
      .then(({ data }) => setSaved((data || null) as EmployeeSignature | null));
    fileUrl(doc)
      .then(setUrl)
      .catch((err) => setError(err.message));
  }, [currentEmployee, doc, fileUrl]);

  const apply = async () => {
    if (!currentEmployee || !recipient || !signature || !accepted || !url) return;
    setWorking(true);
    setError(null);
    try {
      const sourceRequest = await fetch(url);
      if (!sourceRequest.ok) throw new Error('Não foi possível preparar o arquivo para assinatura.');
      const source = await sourceRequest.blob();
      const sourceHash = await hash(source);
      if (sourceHash !== doc.file_hash)
        throw new Error('O arquivo não confere com a versão registrada. Atualize a tela e tente novamente.');
      const base64 = signature.split(',')[1];
      const signatureBytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      let output: Blob;
      let extension = 'pdf';
      if (isPdf(doc.file_name, doc.file_type)) {
        const pdf = await PDFDocument.load(await source.arrayBuffer());
        const pages = pdf.getPages();
        const target = pages[Math.min(Math.max(page, 1), pages.length) - 1];
        const embedded = await pdf.embedPng(signatureBytes);
        const dimensions = target.getSize();
        const signWidth = dimensions.width * (size / 100);
        const signHeight = signWidth * (embedded.height / embedded.width);
        target.drawImage(embedded, {
          x: dimensions.width * (x / 100),
          y: dimensions.height - dimensions.height * (y / 100) - signHeight,
          width: signWidth,
          height: signHeight,
        });
        output = new Blob([(await pdf.save()) as BlobPart], { type: 'application/pdf' });
      } else if (isImage(doc.file_name, doc.file_type)) {
        const original = await createImageBitmap(source);
        const signImage = await createImageBitmap(new Blob([signatureBytes], { type: 'image/png' }));
        const canvas = document.createElement('canvas');
        canvas.width = original.width;
        canvas.height = original.height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas indisponível.');
        context.drawImage(original, 0, 0);
        const signWidth = original.width * (size / 100);
        context.drawImage(signImage, original.width * (x / 100), original.height * (y / 100), signWidth, signWidth * (signImage.height / signImage.width));
        output = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Falha ao gerar imagem assinada.'))), 'image/png')
        );
        extension = 'png';
      } else throw new Error('Somente PDF ou imagem podem ser assinados.');

      const path = `documents/${doc.id}/signed/${recipient.id}-v${doc.version || 1}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('private-documents').upload(path, output, { contentType: output.type });
      if (uploadError) throw uploadError;
      const { error: signatureError } = await supabase.from('form_signatures').insert({
        form_id: doc.id,
        recipient_id: recipient.id,
        employee_id: currentEmployee.id,
        signed_file_path: path,
        document_hash: sourceHash,
        document_version: doc.version || 1,
        signature_kind: saved?.signature_data === signature ? 'salva' : 'desenhada',
        acceptance_text: 'Li o documento e concordo em assinar esta versao.',
        client_metadata: { user_agent: navigator.userAgent, language: navigator.language },
      });
      if (signatureError) {
        await supabase.storage.from('private-documents').remove([path]);
        throw signatureError;
      }
      onDone('Assinatura aplicada, vinculada à versão e registrada no histórico.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setWorking(false);
    }
  };

  return (
    <Modal title="Assinar documento" onClose={onClose} width="max-w-4xl">
      <div className="space-y-4">
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          <ShieldCheck className="mr-1 inline h-4 w-4" />
          A assinatura ficará vinculada ao hash e à versão {doc.version || 1}. O documento original não poderá ser trocado após a primeira assinatura.
        </div>
        {url && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            {isPdf(doc.file_name, doc.file_type) ? (
              <iframe src={`${url}#page=${page}`} title="Prévia do documento" className="h-[380px] w-full" />
            ) : (
              <img src={url} alt={doc.title} className="mx-auto max-h-[380px] max-w-full object-contain" />
            )}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Página PDF">
            <input min="1" type="number" value={page} onChange={(event) => setPage(Number(event.target.value))} className="form-input" />
          </Field>
          <Field label="Horizontal %">
            <input min="0" max="90" type="number" value={x} onChange={(event) => setX(Number(event.target.value))} className="form-input" />
          </Field>
          <Field label="Vertical %">
            <input min="0" max="90" type="number" value={y} onChange={(event) => setY(Number(event.target.value))} className="form-input" />
          </Field>
          <Field label="Largura %">
            <input min="10" max="45" type="number" value={size} onChange={(event) => setSize(Number(event.target.value))} className="form-input" />
          </Field>
        </div>
        {!signature ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {saved && (
              <button onClick={() => setSignature(saved.signature_data)} className="rounded-xl border border-slate-200 p-4 text-left">
                <img src={saved.signature_data} alt="Assinatura salva" className="h-12" />
                <p className="mt-2 text-sm font-bold text-slate-700">Usar assinatura salva</p>
              </button>
            )}
            <div className="rounded-xl border border-slate-200 p-3">
              <SignaturePad
                onSave={setSignature}
                onCancel={onClose}
                initialData={saved?.signature_data}
                initialName={currentEmployee?.name}
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <Check className="h-5 w-5 text-emerald-600" />
            <span className="text-sm font-semibold text-emerald-800">Assinatura preparada.</span>
            <button onClick={() => setSignature(null)} className="ml-auto text-sm text-emerald-700 underline">
              Trocar
            </button>
          </div>
        )}
        <label className="flex items-start gap-2 rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
          <input className="mt-0.5" type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
          Li o documento e concordo em assinar esta versão.
        </label>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600">
            Cancelar
          </button>
          <button
            disabled={!signature || !accepted || working}
            onClick={apply}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {working ? 'Assinando...' : 'Confirmar assinatura'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function Respond({
  doc,
  currentEmployee,
  onClose,
  onDone,
}: {
  doc: FormDoc;
  currentEmployee: Employee | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fields = doc.form_schema || [];

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentEmployee) return;
    for (const field of fields) if (field.required && !values[field.id]) return setError(`Preencha “${field.label}”.`);
    setSaving(true);
    const { error: insertError } = await supabase.from('form_responses').insert({ form_id: doc.id, employee_id: currentEmployee.id, values });
    setSaving(false);
    if (insertError) setError(insertError.code === '23505' ? 'Você já enviou uma resposta para este formulário.' : insertError.message);
    else onDone();
  };

  return (
    <Modal title={doc.title} onClose={onClose} width="max-w-2xl">
      <form onSubmit={submit} className="space-y-4">
        {doc.description && <p className="text-sm text-slate-500">{doc.description}</p>}
        {fields.map((field) => (
          <Field key={field.id} label={`${field.label}${field.required ? ' *' : ''}`}>
            {field.type === 'texto_longo' ? (
              <textarea
                required={field.required}
                value={String(values[field.id] || '')}
                onChange={(event) => setValues({ ...values, [field.id]: event.target.value })}
                className="form-input min-h-24 resize-y"
              />
            ) : field.type === 'selecao' ? (
              <select
                required={field.required}
                value={String(values[field.id] || '')}
                onChange={(event) => setValues({ ...values, [field.id]: event.target.value })}
                className="form-input"
              >
                <option value="">Selecione</option>
                {field.options?.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            ) : field.type === 'checkbox' ? (
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm text-slate-700">
                <input
                  required={field.required}
                  type="checkbox"
                  checked={Boolean(values[field.id])}
                  onChange={(event) => setValues({ ...values, [field.id]: event.target.checked })}
                />
                Confirmo este item
              </label>
            ) : (
              <input
                required={field.required}
                type={field.type === 'data' ? 'date' : 'text'}
                value={String(values[field.id] || '')}
                onChange={(event) => setValues({ ...values, [field.id]: event.target.value })}
                className="form-input"
              />
            )}
          </Field>
        ))}
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600">
            Cancelar
          </button>
          <button disabled={saving} className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            {saving ? 'Enviando...' : 'Enviar resposta'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Audit({ doc, onClose, onDownload }: { doc: FormDoc; onClose: () => void; onDownload: (path: string) => void }) {
  const [signatures, setSignatures] = useState<FormSignature[]>([]);
  const [responses, setResponses] = useState<FormResponse[]>([]);

  useEffect(() => {
    Promise.all([
      supabase.from('form_signatures').select('*, employee:employees(*)').eq('form_id', doc.id).order('created_at', { ascending: false }),
      supabase.from('form_responses').select('*, employee:employees(*)').eq('form_id', doc.id).order('submitted_at', { ascending: false }),
    ]).then(([signed, answered]) => {
      setSignatures((signed.data || []) as FormSignature[]);
      setResponses((answered.data || []) as FormResponse[]);
    });
  }, [doc.id]);

  return (
    <Modal title={`Histórico: ${doc.title}`} onClose={onClose} width="max-w-3xl">
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 p-4">
          <h3 className="font-bold text-slate-800">Destinatários</h3>
          <div className="mt-3 space-y-2">
            {(doc.recipients || []).map((recipient) => (
              <div className="flex items-center justify-between gap-3 text-sm" key={recipient.id}>
                <span>{recipient.employee?.name || 'Colaborador'}</span>
                <span
                  className={`rounded-full px-2 py-1 text-xs font-bold ${
                    recipient.status === 'pendente' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {recipient.status}
                  {recipient.due_at ? ` · prazo ${date(recipient.due_at)}` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
        {signatures.length > 0 && (
          <div className="rounded-xl border border-slate-200 p-4">
            <h3 className="font-bold text-slate-800">Assinaturas registradas</h3>
            {signatures.map((signature) => (
              <div key={signature.id} className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-sm">
                <div>
                  <p className="font-semibold">{signature.employee?.name || 'Colaborador'}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(signature.accepted_at).toLocaleString('pt-BR')} · versão {signature.document_version} · hash{' '}
                    {signature.document_hash.slice(0, 12)}…
                  </p>
                </div>
                <button onClick={() => onDownload(signature.signed_file_path)} className="text-xs font-bold text-blue-600">
                  Baixar cópia
                </button>
              </div>
            ))}
          </div>
        )}
        {responses.length > 0 && (
          <div className="rounded-xl border border-slate-200 p-4">
            <h3 className="font-bold text-slate-800">Respostas</h3>
            {responses.map((response) => (
              <details key={response.id} className="mt-3 border-t border-slate-100 pt-3">
                <summary className="cursor-pointer text-sm font-semibold text-slate-700">
                  {response.employee?.name || 'Colaborador'} · {new Date(response.submitted_at).toLocaleString('pt-BR')}
                </summary>
                <pre className="mt-2 overflow-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  {JSON.stringify(response.values, null, 2)}
                </pre>
              </details>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

function Select({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  label: string;
}) {
  const labels: Record<string, string> = {
    todos: 'Todos',
    ativos: 'Ativos',
    meus: 'Meus',
    pendentes: 'Pendentes',
    arquivado: 'Arquivados',
    cancelado: 'Cancelados',
    topico: '📁 Pastas de Coleta',
    document: '📄 Documentos',
    formulario: '📝 Formulários',
  };
  return (
    <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 block w-full rounded-lg border border-[#1e2d54] bg-[#070d1e] px-2.5 py-2 text-xs normal-case text-slate-200 outline-none"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {labels[option] || option}
          </option>
        ))}
      </select>
    </label>
  );
}

function Badge({ children, tone = 'blue' }: { children: React.ReactNode; tone?: 'blue' | 'slate' | 'amber' }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
        tone === 'slate'
          ? 'border-slate-600 bg-slate-800 text-slate-300'
          : tone === 'amber'
          ? 'border-amber-500/30 bg-amber-950/50 text-amber-300'
          : 'border-blue-500/30 bg-blue-950/50 text-blue-300'
      }`}
    >
      {children}
    </span>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-[#070d1e] px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 truncate text-slate-300" title={value}>
        {value}
      </p>
    </div>
  );
}

function Empty() {
  return (
    <div className="rounded-2xl border border-[#172545] bg-[#0b1428] p-12 text-center shadow-xl">
      <FileText className="mx-auto mb-3 h-12 w-12 text-slate-600" />
      <p className="text-sm text-slate-400">Nenhum documento, pasta ou formulário encontrado.</p>
    </div>
  );
}

function Choice({
  active,
  onClick,
  icon,
  title,
  text,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
        active ? 'border-blue-500 bg-blue-950/40' : 'border-[#1e2d54] bg-[#070d1e] hover:border-slate-500'
      }`}
    >
      <div className="flex items-center gap-2 font-bold text-white">
        {icon}
        {title}
      </div>
      <p className="mt-1 text-xs text-slate-400">{text}</p>
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-semibold text-slate-300">
      {label}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

function Modal({
  title,
  onClose,
  children,
  width,
  tone = 'light',
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  width: string;
  tone?: 'light' | 'dark';
}) {
  const dark = tone === 'dark';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4" onMouseDown={onClose}>
      <div
        className={`my-auto w-full ${width} rounded-2xl border p-5 shadow-2xl sm:p-6 max-h-[92vh] overflow-y-auto custom-scrollbar ${
          dark ? 'border-[#172545] bg-[#0b1428]' : 'border-[#172545] bg-white'
        }`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className={`mb-5 flex items-center justify-between border-b pb-4 ${dark ? 'border-[#172545]' : 'border-slate-100'}`}>
          <h2 className={`text-lg font-bold ${dark ? 'text-white' : 'text-slate-800'}`}>{title}</h2>
          <button
            onClick={onClose}
            className={`rounded-lg p-2 ${dark ? 'text-slate-400 hover:bg-[#142347]' : 'text-slate-500 hover:bg-slate-100'}`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
