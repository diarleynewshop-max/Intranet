import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BookOpen,
  Search,
  Plus,
  X,
  FileCheck,
  CheckCircle2,
  Lock,
  Download,
  Building2,
  UserCheck,
  Filter,
  Layers,
  Paperclip,
  Check,
  Trash2,
  Sliders,
  AlertOctagon,
  Clock,
  Eye,
  FileText,
  Upload,
  FileUp,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  PenTool,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type EmployeeRole,
  type GrisStandardProcedure,
  type GrisProcedureAcknowledgment,
  roleLabels,
} from '@/lib/supabase';
import { canAccessTraining, isAdmin, hasPermission } from '@/lib/permissions';
import { SignaturePad } from '@/components/SignaturePad';
import { useI18n } from '@/lib/i18n';
import { getProcedureDisplay } from '@/lib/translations/pops';

interface StandardProceduresProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

const DEFAULT_POPS: GrisStandardProcedure[] = [
  {
    id: 'pop-1',
    code: 'POP-OP-001',
    title: 'Procedimento de Abertura & Fechamento de Loja',
    category: 'operacoes',
    version: '2.1',
    summary: 'Diretrizes obrigatórias de segurança física, conferência de alarmes, gavetas de dinheiro, luzes e checklist de abertura.',
    content: `1. OBJETIVO: Padronizar as rotinas de abertura e fechamento das filiais para garantir segurança do patrimônio e da equipe.
2. ABERTURA (30 min antes da loja abrir):
   - Desativar alarme com senha individual.
   - Realizar ronda perimetral e verificar integridade de portas e vitrines.
   - Ligar luzes do salão de vendas e sistemas de climatização.
   - Entregar os gaveteiros e fundos de caixa aos operadores titulares.
3. FECHAMENTO (Após o encerramento do atendimento):
   - Conferir se não há clientes no interior da loja.
   - Realizar sangria final e fechamento dos terminais de caixa.
   - Conferir o trancamento de todas as portas de emergência e estoque.
   - Ativar o sistema de alarme e monitoramento CFTV.`,
    is_mandatory: true,
    min_role_level: 'todos',
    target_companies: ['Loja 1', 'Loja 2', 'Loja 3'],
    target_positions: ['Operador de Caixa', 'Supervisor', 'Gerente', 'Fiscal de Loja'],
    document_url: null,
    created_at: new Date().toISOString(),
  },
  {
    id: 'pop-2',
    code: 'POP-CX-004',
    title: 'Manual de Recebimento de Mercadorias e Quebras',
    category: 'lojas',
    version: '1.4',
    summary: 'Passo a passo de conferência de notas fiscais, contagem de volumes, pesagem e reporte imediato de avarias/divergências.',
    content: `1. OBJETIVO: Garantir acurácia de estoque no recebimento e conferência de produtos fornecidos por CD ou fabricantes.
2. CONFERÊNCIA FÍSICA:
   - Comparar número da Nota Fiscal com o pedido de compra no sistema.
   - Contar volumes físicos e verificar integridade de lacres.
   - Realizar inspeção por amostragem de lote e data de validade (PEPS).
3. TRATATIVA DE AVARIAS:
   - Em caso de avaria ou falta, registrar no canhoto da NF e fotografar o lote.
   - Dar entrada imediata no sistema com as ressalvas devidas.`,
    is_mandatory: true,
    min_role_level: 'todos',
    target_companies: [],
    target_positions: ['Estoquista', 'Repositor', 'Supervisor', 'Gerente'],
    document_url: null,
    created_at: new Date().toISOString(),
  },
  {
    id: 'pop-3',
    code: 'POP-TI-009',
    title: 'Política de Segurança da Informação, Senhas e Acessos',
    category: 'ti',
    version: '3.0',
    summary: 'Regras de bloqueio de tela, complexidade de senhas, confidencialidade de dados e uso responsável dos sistemas corporativos.',
    content: `1. DIRETRIZES DE SENHAS:
   - Mínimo de 8 caracteres contendo letras maiúsculas, minúsculas, números e símbolos.
   - Proibido compartilhar credenciais com outros colaboradores.
2. BLOQUEIO DE ESTAÇÃO DE TRABALHO:
   - Ao se afastar da mesa, pressionar Win + L imediatamente.
3. CONFIDENCIALIDADE:
   - Dados de clientes e faturamento não podem ser transmitidos por WhatsApp pessoal ou e-mails externos.`,
    is_mandatory: true,
    min_role_level: 'todos',
    target_companies: [],
    target_positions: [],
    document_url: null,
    created_at: new Date().toISOString(),
  },
];

const POP_CATEGORIES: Record<string, { label: string; color: string }> = {
  operacoes: { label: 'Operações & Loja', color: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  lojas: { label: 'Frente de Caixa & Estoque', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  ti: { label: 'TI & Segurança Digital', color: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  rh: { label: 'Gente & Gestão (RH)', color: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  seguranca: { label: 'Segurança do Trabalho & EPIs', color: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
  financeiro: { label: 'Financeiro & Controladoria', color: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' },
  logistica: { label: 'Logística & Frota', color: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' },
};

export function StandardProcedures({ currentEmployee, employees }: StandardProceduresProps) {
  const { t, language, locale } = useI18n();

  const getCategoryLabel = useCallback(
    (catKey: string) => {
      const key = `pops.categories.${catKey}`;
      const val = t(key);
      return val !== key ? val : POP_CATEGORIES[catKey]?.label || catKey;
    },
    [t]
  );

  const [procedures, setProcedures] = useState<GrisStandardProcedure[]>([]);
  const [acknowledgments, setAcknowledgments] = useState<GrisProcedureAcknowledgment[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('todos');
  const [storeFilter, setStoreFilter] = useState('todos');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'assinados' | 'pendentes'>('todos');

  // Modals
  const [selectedPop, setSelectedPop] = useState<GrisStandardProcedure | null>(null);
  const [signingPop, setSigningPop] = useState<GrisStandardProcedure | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingPopId, setEditingPopId] = useState<string | null>(null);

  // Form State
  const [popCode, setPopCode] = useState('');
  const [popTitle, setPopTitle] = useState('');
  const [popCategory, setPopCategory] = useState('operacoes');
  const [popVersion, setPopVersion] = useState('1.0');
  const [popSummary, setPopSummary] = useState('');
  const [popContent, setPopContent] = useState('');
  const [popDocUrl, setPopDocUrl] = useState('');
  const [popMinRole, setPopMinRole] = useState<'todos' | 'operador' | 'supervisor' | 'gerente' | 'admin'>('todos');
  const [popMandatory, setPopMandatory] = useState(true);
  const [targetCompanies, setTargetCompanies] = useState<string[]>([]);
  const [targetPositions, setTargetPositions] = useState<string[]>([]);
  const [attachmentsList, setAttachmentsList] = useState<Array<{ name: string; url: string; size?: number }>>([]);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [savingPop, setSavingPop] = useState(false);

  // Signature state
  const [savedSignature, setSavedSignature] = useState<string | null>(null);
  const [loadingSavedSignature, setLoadingSavedSignature] = useState(false);
  const [submittingSignature, setSubmittingSignature] = useState(false);

  const canManagePops = Boolean(
    currentEmployee &&
    (['admin', 'gerente', 'supervisor'].includes(currentEmployee.role) ||
     hasPermission(currentEmployee.role, 'manage_risks') ||
     hasPermission(currentEmployee.role, 'manage_trainings'))
  );

  // Load Data
  const loadData = useCallback(async () => {
    if (!currentEmployee) return;
    setLoading(true);
    try {
      const [{ data: popData }, { data: ackData }] = await Promise.all([
        supabase
          .from('gris_standard_procedures')
          .select('*, creator:employees(*)')
          .order('code'),
        supabase
          .from('gris_procedure_acknowledgments')
          .select('*, employee:employees(*)')
          .order('acknowledged_at', { ascending: false }),
      ]);

      if (popData && popData.length > 0) {
        setProcedures(popData as GrisStandardProcedure[]);
      } else {
        setProcedures(DEFAULT_POPS);
        Promise.resolve(supabase.from('gris_standard_procedures').upsert(DEFAULT_POPS)).catch(() => {});
      }

      if (ackData) {
        setAcknowledgments(ackData as GrisProcedureAcknowledgment[]);
      }
    } catch (err) {
      console.error('Erro ao carregar POPs:', err);
      setProcedures(DEFAULT_POPS);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Load Saved Employee Signature for easy re-use
  useEffect(() => {
    if (!currentEmployee) return;
    const fetchSignature = async () => {
      setLoadingSavedSignature(true);
      try {
        const { data } = await supabase
          .from('employee_signatures')
          .select('signature_data')
          .eq('employee_id', currentEmployee.id)
          .maybeSingle();

        if (data?.signature_data) {
          setSavedSignature(data.signature_data);
        }
      } catch (e) {
        console.warn('Erro ao carregar assinatura salva:', e);
      } finally {
        setLoadingSavedSignature(false);
      }
    };
    fetchSignature();
  }, [currentEmployee]);

  // Check if current employee has access to view a POP based on Role and Store
  const canAccessPop = useCallback(
    (pop: GrisStandardProcedure) => {
      if (!currentEmployee) return false;

      // 1. Role Level check
      if (!canAccessTraining(currentEmployee.role, pop.min_role_level || 'todos')) {
        return false;
      }

      // 2. Target Store check (if specified, employee must match)
      if (pop.target_companies && pop.target_companies.length > 0) {
        const empCompany = (currentEmployee.company?.name || (currentEmployee as any).unit || (currentEmployee as any).store_id || '').toLowerCase();
        if (empCompany) {
          const matches = pop.target_companies.some(
            (c) => c.toLowerCase() === empCompany || empCompany.includes(c.toLowerCase()) || c.toLowerCase().includes(empCompany)
          );
          if (!matches) return false;
        }
      }

      // 3. Target Position check (if specified, employee must match)
      if (pop.target_positions && pop.target_positions.length > 0) {
        const empPosition = (currentEmployee.position || currentEmployee.role || '').toLowerCase();
        if (empPosition) {
          const matches = pop.target_positions.some(
            (p) => p.toLowerCase() === empPosition || empPosition.includes(p.toLowerCase()) || p.toLowerCase().includes(empPosition)
          );
          if (!matches) return false;
        }
      }

      return true;
    },
    [currentEmployee]
  );

  // Available Stores & Positions for filtering
  const availableStores = useMemo(() => {
    const set = new Set<string>(['Loja 1', 'Loja 2', 'Loja 3', 'Matriz', 'Centro de Distribuição']);
    procedures.forEach((p) => (p.target_companies || []).forEach((c) => set.add(c)));
    return Array.from(set).filter(Boolean);
  }, [procedures]);

  // Upload attachment for POP
  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAttachment(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const fileId = `pop_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${ext}`;
      const path = `pops/${fileId}`;

      const { error } = await supabase.storage
        .from('documents')
        .upload(path, file, { upsert: true });

      let publicUrl = '';
      if (!error) {
        const { data: pubData } = supabase.storage.from('documents').getPublicUrl(path);
        publicUrl = pubData.publicUrl;
      } else {
        publicUrl = URL.createObjectURL(file);
      }

      const item = {
        name: file.name,
        url: publicUrl,
        size: file.size,
      };

      setAttachmentsList((prev) => [...prev, item]);
      if (!popDocUrl) setPopDocUrl(publicUrl);
    } catch (err) {
      console.error('Erro ao subir anexo:', err);
    } finally {
      setUploadingAttachment(false);
    }
  };

  // Submit Digital Signature
  const handleConfirmSignature = async (signatureDataUrl: string) => {
    if (!currentEmployee || !signingPop) return;

    setSubmittingSignature(true);
    try {
      const ackPayload = {
        procedure_id: signingPop.id,
        employee_id: currentEmployee.id,
        signature_data: signatureDataUrl,
        acknowledged_at: new Date().toISOString(),
        signed_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('gris_procedure_acknowledgments')
        .insert(ackPayload)
        .select('*, employee:employees(*)')
        .single();

      if (error) throw error;

      setAcknowledgments((prev) => [data as GrisProcedureAcknowledgment, ...prev]);

      // Save signature for future quick signing if not saved
      if (!savedSignature) {
        Promise.resolve(
          supabase
            .from('employee_signatures')
            .insert({
              employee_id: currentEmployee.id,
              signature_data: signatureDataUrl,
            })
        ).catch(() => {});
        setSavedSignature(signatureDataUrl);
      }

      alert(t('pops.signModal.successAlert'));
      setSigningPop(null);
      if (selectedPop?.id === signingPop.id) {
        setSelectedPop(null);
      }
    } catch (err: any) {
      alert('Erro ao registrar assinatura: ' + err.message);
    } finally {
      setSubmittingSignature(false);
    }
  };

  // Save / Edit POP
  const handleSavePop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !canManagePops || !popCode.trim() || !popTitle.trim()) return;

    setSavingPop(true);
    try {
      const payload = {
        code: popCode.trim().toUpperCase(),
        title: popTitle.trim(),
        category: popCategory,
        version: popVersion.trim() || '1.0',
        summary: popSummary.trim() || null,
        content: popContent.trim() || null,
        document_url: popDocUrl.trim() || null,
        min_role_level: popMinRole,
        is_mandatory: popMandatory,
        target_companies: targetCompanies,
        target_positions: targetPositions,
        attachments: attachmentsList,
        created_by: currentEmployee.id,
      };

      if (editingPopId) {
        const { data, error } = await supabase
          .from('gris_standard_procedures')
          .update(payload)
          .eq('id', editingPopId)
          .select('*, creator:employees(*)')
          .single();

        if (error) throw error;
        setProcedures((prev) => prev.map((p) => (p.id === editingPopId ? (data as GrisStandardProcedure) : p)));
        alert(t('pops.adminModal.updateSuccess'));
      } else {
        const { data, error } = await supabase
          .from('gris_standard_procedures')
          .insert(payload)
          .select('*, creator:employees(*)')
          .single();

        if (error) throw error;
        setProcedures((prev) => [data as GrisStandardProcedure, ...prev]);
        alert(t('pops.adminModal.createSuccess'));
      }

      setShowCreateModal(false);
      setEditingPopId(null);
      setPopCode('');
      setPopTitle('');
      setPopSummary('');
      setPopContent('');
      setPopDocUrl('');
      setTargetCompanies([]);
      setTargetPositions([]);
      setAttachmentsList([]);
    } catch (err: any) {
      alert('Erro ao salvar POP: ' + err.message);
    } finally {
      setSavingPop(false);
    }
  };

  // Delete POP
  const handleDeletePop = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canManagePops) return;
    if (!confirm(t('pops.card.confirmDelete'))) return;

    try {
      await supabase.from('gris_standard_procedures').delete().eq('id', id);
      setProcedures((prev) => prev.filter((p) => p.id !== id));
      alert(t('pops.card.deleteSuccess'));
    } catch (err: any) {
      alert('Erro ao excluir: ' + err.message);
    }
  };

  // Filtered List
  const filteredProcedures = useMemo(() => {
    return procedures.filter((pop) => {
      const q = search.toLowerCase();
      const matchesSearch =
        pop.code.toLowerCase().includes(q) ||
        pop.title.toLowerCase().includes(q) ||
        (pop.summary || '').toLowerCase().includes(q) ||
        (pop.content || '').toLowerCase().includes(q);

      const matchesCat = categoryFilter === 'todos' || pop.category === categoryFilter;

      const matchesStore =
        storeFilter === 'todos' ||
        !pop.target_companies ||
        pop.target_companies.length === 0 ||
        pop.target_companies.some((c) => c.toLowerCase() === storeFilter.toLowerCase());

      const myAck = acknowledgments.some((a) => a.procedure_id === pop.id && a.employee_id === currentEmployee?.id);

      let matchesStatus = true;
      if (statusFilter === 'assinados') matchesStatus = myAck;
      if (statusFilter === 'pendentes') matchesStatus = !myAck;

      return matchesSearch && matchesCat && matchesStore && matchesStatus;
    });
  }, [procedures, search, categoryFilter, storeFilter, statusFilter, acknowledgments, currentEmployee]);

  const myTotalSigned = acknowledgments.filter((a) => a.employee_id === currentEmployee?.id).length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0b152e] via-[#0f2147] to-[#070d1e] border border-blue-900/40 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-80 h-full bg-gradient-to-l from-blue-600/10 to-transparent pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-blue-500/20 text-blue-300 text-[10px] font-extrabold uppercase tracking-wider rounded-full border border-blue-500/30 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" /> {t('pops.badge')}
              </span>
              <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 text-[10px] font-bold rounded-full border border-emerald-500/30">
                {t('pops.accessAllBadge')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {t('pops.title')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              {t('pops.subtitle')}
            </p>
          </div>

          {/* User Signatures Status */}
          <div className="flex items-center gap-4 bg-[#070d1e]/80 border border-[#1e2d54] p-4 rounded-2xl shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shadow-lg">
              <ShieldCheck className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                {t('pops.mySignedPops')}
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-2xl font-bold text-emerald-300">{myTotalSigned}</span>
                <span className="text-xs text-slate-400">
                  {t('pops.ofProcedures', { total: procedures.length, plural: procedures.length !== 1 ? 's' : '' })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Controls & Filter Bar */}
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 flex flex-col gap-4 shadow-xl">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={t('pops.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap w-full md:w-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-medium"
            >
              <option value="todos">{t('pops.allCategories')}</option>
              {Object.entries(POP_CATEGORIES).map(([catKey]) => (
                <option key={catKey} value={catKey}>
                  {getCategoryLabel(catKey)}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-medium"
            >
              <option value="todos">{t('pops.status.all')}</option>
              <option value="assinados">{t('pops.status.signed')}</option>
              <option value="pendentes">{t('pops.status.pending')}</option>
            </select>

            {canManagePops && (
              <button
                onClick={() => {
                  setEditingPopId(null);
                  setPopCode('');
                  setPopTitle('');
                  setPopSummary('');
                  setPopContent('');
                  setPopDocUrl('');
                  setPopVersion('1.0');
                  setPopMandatory(true);
                  setTargetCompanies([]);
                  setTargetPositions([]);
                  setAttachmentsList([]);
                  setShowCreateModal(true);
                }}
                className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t('pops.newPopBtn')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Store Breakdown Filter */}
        <div className="flex items-center gap-2 pt-2 border-t border-[#172545]/80 overflow-x-auto text-xs">
          <span className="text-slate-400 font-semibold flex items-center gap-1 shrink-0">
            <Building2 className="w-3.5 h-3.5 text-blue-400" /> {t('pops.filterByStore')}
          </span>
          <button
            type="button"
            onClick={() => setStoreFilter('todos')}
            className={`px-3 py-1 rounded-lg font-semibold transition-all shrink-0 cursor-pointer ${
              storeFilter === 'todos'
                ? 'bg-blue-600 text-white shadow-md'
                : 'bg-[#070d1e] text-slate-400 border border-[#1e2d54] hover:text-white'
            }`}
          >
            {t('pops.allStores')}
          </button>
          {availableStores.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStoreFilter(st)}
              className={`px-3 py-1 rounded-lg font-semibold transition-all shrink-0 cursor-pointer ${
                storeFilter === st
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-[#070d1e] text-slate-400 border border-[#1e2d54] hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* POPs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredProcedures.map((pop) => {
          const myAcknowledgment = acknowledgments.find(
            (a) => a.procedure_id === pop.id && a.employee_id === currentEmployee?.id
          );
          const hasSigned = Boolean(myAcknowledgment);
          const isAccessible = canAccessPop(pop);
          const totalSignedByTeam = acknowledgments.filter((a) => a.procedure_id === pop.id).length;
          const disp = getProcedureDisplay(pop, t, language);

          return (
            <div
              key={pop.id}
              onClick={() => isAccessible && setSelectedPop(pop)}
              className={`bg-[#0b1428] border rounded-3xl p-5 sm:p-6 transition-all duration-300 shadow-xl flex flex-col justify-between space-y-5 group relative ${
                !isAccessible
                  ? 'border-red-900/40 opacity-75 cursor-not-allowed bg-[#080d1a]'
                  : hasSigned
                  ? 'border-emerald-500/30 hover:border-emerald-500/60 hover:shadow-emerald-500/10 cursor-pointer hover:-translate-y-1'
                  : 'border-[#172545] hover:border-blue-500/50 hover:shadow-blue-500/10 cursor-pointer hover:-translate-y-1'
              }`}
            >
              {/* Card Header */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-blue-400 bg-blue-950/60 border border-blue-800/40 px-2.5 py-0.5 rounded-lg">
                      {pop.code}
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold">v{pop.version}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {pop.is_mandatory && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-rose-600/90 text-white border border-rose-400">
                        {t('pops.card.mandatory')}
                      </span>
                    )}
                    {hasSigned ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> {t('pops.card.signed')}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
                        <PenTool className="w-3 h-3" /> {t('pops.card.pending')}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border mb-1.5 ${
                    POP_CATEGORIES[pop.category]?.color || 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}>
                    {getCategoryLabel(pop.category)}
                  </span>
                  <h3 className="font-bold text-white text-base leading-snug group-hover:text-blue-300 transition-colors">
                    {disp.title}
                  </h3>
                </div>

                <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                  {disp.summary || t('pops.card.defaultSummary')}
                </p>

                {/* Target Store & Position tags */}
                {((pop.target_companies && pop.target_companies.length > 0) ||
                  (pop.target_positions && pop.target_positions.length > 0) ||
                  (pop.min_role_level && pop.min_role_level !== 'todos')) && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-1 text-[10px]">
                    {pop.min_role_level && pop.min_role_level !== 'todos' && (
                      <span className="bg-slate-800 text-slate-300 border border-slate-700 px-2 py-0.5 rounded">
                        {t('pops.card.roleLevel', { role: roleLabels[pop.min_role_level as EmployeeRole] || pop.min_role_level })}
                      </span>
                    )}
                    {pop.target_companies && pop.target_companies.length > 0 && (
                      <span className="bg-blue-950/50 text-blue-300 border border-blue-800/30 px-2 py-0.5 rounded">
                        🏬 {pop.target_companies.join(', ')}
                      </span>
                    )}
                    {pop.target_positions && pop.target_positions.length > 0 && (
                      <span className="bg-purple-950/50 text-purple-300 border border-purple-800/30 px-2 py-0.5 rounded">
                        👤 {pop.target_positions.join(', ')}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Card Footer Actions */}
              <div className="pt-3 border-t border-[#172545]/80 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-blue-400" />
                    {t('pops.card.signaturesInTeam', { count: totalSignedByTeam, plural: totalSignedByTeam !== 1 ? 's' : '' })}
                  </span>
                  {pop.attachments && pop.attachments.length > 0 && (
                    <span className="flex items-center gap-1 text-purple-400">
                      <Paperclip className="w-3.5 h-3.5" />
                      {t('pops.card.attachmentsCount', { count: pop.attachments.length, plural: pop.attachments.length !== 1 ? 's' : '' })}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {!isAccessible ? (
                    <span className="w-full py-2 bg-red-950/30 text-red-400 border border-red-800/30 rounded-xl text-xs font-semibold text-center flex items-center justify-center gap-1">
                      <Lock className="w-3.5 h-3.5" /> {t('pops.card.restricted')}
                    </span>
                  ) : hasSigned ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPop(pop);
                      }}
                      className="flex-1 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('pops.card.openDetailsSigned')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPop(pop);
                        setSigningPop(pop);
                      }}
                      className="flex-1 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/20 cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>{t('pops.card.openToSign')}</span>
                    </button>
                  )}

                  {/* Admin Actions */}
                  {canManagePops && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingPopId(pop.id);
                          setPopCode(pop.code);
                          setPopTitle(pop.title);
                          setPopCategory(pop.category);
                          setPopVersion(pop.version);
                          setPopSummary(pop.summary || '');
                          setPopContent(pop.content || '');
                          setPopDocUrl(pop.document_url || '');
                          setPopMinRole(pop.min_role_level as any || 'todos');
                          setPopMandatory(Boolean(pop.is_mandatory));
                          setTargetCompanies(pop.target_companies || []);
                          setTargetPositions(pop.target_positions || []);
                          setAttachmentsList(pop.attachments || []);
                          setShowCreateModal(true);
                        }}
                        className="p-2 text-slate-400 hover:text-blue-300 hover:bg-blue-950/40 rounded-xl transition-colors"
                        title={t('pops.card.editTooltip')}
                      >
                        <Sliders className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeletePop(pop.id, e)}
                        className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-950/40 rounded-xl transition-colors"
                        title={t('pops.card.deleteTooltip')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Detailed POP Reader Modal */}
      {selectedPop && (() => {
        const selectedPopDisp = getProcedureDisplay(selectedPop, t, language);
        return (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <div className="bg-[#0b1428] border border-[#1e2d54] rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-auto max-h-[92vh] overflow-y-auto custom-scrollbar">
              {/* Modal Header */}
              <div className="flex items-start justify-between border-b border-[#172545] pb-4 gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-blue-400 bg-blue-950/60 border border-blue-800/40 px-2.5 py-0.5 rounded-lg">
                      {selectedPop.code}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                      POP_CATEGORIES[selectedPop.category]?.color || 'bg-slate-800 text-slate-300'
                    }`}>
                      {getCategoryLabel(selectedPop.category)}
                    </span>
                    <span className="text-xs text-slate-400 font-semibold">
                      {t('pops.readerModal.version', { version: selectedPop.version })}
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-white leading-tight">
                    {selectedPopDisp.title}
                  </h2>
                </div>
                <button onClick={() => setSelectedPop(null)} className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f]">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Target Breakdown & Applicability */}
              <div className="p-4 bg-[#070d1e] rounded-2xl border border-[#1e2d54] flex flex-wrap gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    {t('pops.readerModal.applicableStores')}
                  </span>
                  <span className="font-semibold text-white">
                    {selectedPop.target_companies && selectedPop.target_companies.length > 0
                      ? selectedPop.target_companies.join(', ')
                      : t('pops.readerModal.allStores')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    {t('pops.readerModal.applicablePositions')}
                  </span>
                  <span className="font-semibold text-white">
                    {selectedPop.target_positions && selectedPop.target_positions.length > 0
                      ? selectedPop.target_positions.join(', ')
                      : t('pops.readerModal.allPositions')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    {t('pops.readerModal.minRole')}
                  </span>
                  <span className="font-semibold text-white">
                    {roleLabels[selectedPop.min_role_level as EmployeeRole] || selectedPop.min_role_level || 'Geral'}
                  </span>
                </div>
              </div>

              {/* Content & Steps */}
              <div className="space-y-4">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                  {t('pops.readerModal.contentSection')}
                </span>
                <div className="prose prose-invert max-w-none text-xs sm:text-sm text-slate-200 leading-relaxed bg-[#070d1e] p-5 rounded-2xl border border-[#172545] whitespace-pre-line">
                  {selectedPopDisp.content || selectedPopDisp.summary || t('pops.readerModal.noContent')}
                </div>
              </div>

              {/* Attachments Section */}
              {((selectedPop.attachments && selectedPop.attachments.length > 0) || selectedPop.document_url) && (
                <div className="space-y-3">
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Paperclip className="w-4 h-4 text-purple-400" /> {t('pops.readerModal.attachmentsSection')}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedPop.document_url && (
                      <a
                        href={selectedPop.document_url}
                        target="_blank"
                        rel="noreferrer"
                        download
                        className="p-3 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] rounded-xl flex items-center justify-between text-xs text-slate-200 transition-all"
                      >
                        <span className="font-semibold flex items-center gap-2 truncate">
                          <FileText className="w-4 h-4 text-blue-400 shrink-0" /> {t('pops.readerModal.officialManual')}
                        </span>
                        <Download className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-2" />
                      </a>
                    )}

                    {(selectedPop.attachments || []).map((att, idx) => (
                      <a
                        key={idx}
                        href={att.url}
                        target="_blank"
                        rel="noreferrer"
                        download
                        className="p-3 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] rounded-xl flex items-center justify-between text-xs text-slate-200 transition-all"
                      >
                        <span className="font-semibold flex items-center gap-2 truncate">
                          <FileText className="w-4 h-4 text-purple-400 shrink-0" /> {att.name}
                        </span>
                        <Download className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-2" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Signature Status & Modal Action */}
              {(() => {
                const myAck = acknowledgments.find(
                  (a) => a.procedure_id === selectedPop.id && a.employee_id === currentEmployee?.id
                );

                return (
                  <div className="p-5 rounded-2xl bg-[#070d1e] border border-[#1e2d54] flex flex-col sm:flex-row items-center justify-between gap-4">
                    {myAck ? (
                      <div className="flex items-center gap-3 w-full sm:w-auto">
                        <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-400/30 flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="font-bold text-white text-xs sm:text-sm">
                            {t('pops.readerModal.signedTitle')}
                          </h4>
                          <span className="text-[11px] text-slate-400">
                            {t('pops.readerModal.signedAt', {
                              date: new Date(myAck.acknowledged_at).toLocaleDateString(locale),
                              time: new Date(myAck.acknowledged_at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
                            })}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1 text-center sm:text-left">
                        <h4 className="font-bold text-white text-sm">
                          {t('pops.readerModal.mandatorySignatureTitle')}
                        </h4>
                        <p className="text-xs text-slate-400">
                          {t('pops.readerModal.mandatorySignatureDesc')}
                        </p>
                      </div>
                    )}

                    {!myAck && (
                      <button
                        type="button"
                        onClick={() => setSigningPop(selectedPop)}
                        className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-blue-600/30 flex items-center gap-2 cursor-pointer shrink-0"
                      >
                        <PenTool className="w-4 h-4" />
                        <span>{t('pops.readerModal.signDigitallyBtn')}</span>
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* Signatures List for Managers / Admins */}
              {canManagePops && (
                <div className="space-y-3 pt-4 border-t border-[#172545]">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-blue-400" />
                    {t('pops.readerModal.signedTeamListTitle', {
                      count: acknowledgments.filter((a) => a.procedure_id === selectedPop.id).length,
                    })}
                  </span>
                  <div className="max-h-40 overflow-y-auto custom-scrollbar space-y-2">
                    {acknowledgments
                      .filter((a) => a.procedure_id === selectedPop.id)
                      .map((ack) => {
                        const emp = ack.employee || employees.find((e) => e.id === ack.employee_id);
                        return (
                          <div key={ack.id} className="p-2.5 bg-[#070d1e] rounded-xl border border-[#1e2d54] flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="font-semibold text-white">{emp?.name || 'Colaborador'}</span>
                              <span className="text-slate-400 text-[11px]">({emp?.position || emp?.role})</span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {new Date(ack.acknowledged_at).toLocaleDateString(locale)} {new Date(ack.acknowledged_at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        );
                      })}
                    {acknowledgments.filter((a) => a.procedure_id === selectedPop.id).length === 0 && (
                      <p className="text-xs text-slate-500 italic p-2">{t('pops.readerModal.noSignaturesYet')}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Digital Signature Drawing Modal */}
      {signingPop && currentEmployee && (() => {
        const signingPopDisp = getProcedureDisplay(signingPop, t, language);
        return (
          <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <div className="bg-[#0b1428] border border-[#1e2d54] rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-6 my-auto">
              <div className="flex items-start justify-between border-b border-[#172545] pb-4">
                <div className="space-y-1">
                  <span className="px-2.5 py-0.5 bg-blue-500/20 text-blue-300 text-[10px] font-extrabold uppercase rounded-full border border-blue-500/30">
                    {t('pops.signModal.tag')}
                  </span>
                  <h3 className="text-base font-bold text-white">{signingPopDisp.title}</h3>
                  <p className="text-xs text-slate-400">
                    {t('pops.signModal.codePrefix', { code: signingPop.code, version: signingPop.version })}
                  </p>
                </div>
                <button onClick={() => setSigningPop(null)} className="p-2 text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <p className="text-xs text-slate-300 leading-relaxed bg-[#070d1e] p-3.5 rounded-xl border border-[#1e2d54]">
                  {t('pops.signModal.statement', { name: currentEmployee.name })}
                </p>

                {/* Saved Signature Quick Option */}
                {savedSignature && (
                  <div className="p-3 bg-[#070d1e] rounded-xl border border-[#1e2d54] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-300">
                        {t('pops.signModal.savedSignatureTitle')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleConfirmSignature(savedSignature)}
                        disabled={submittingSignature}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-md"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{submittingSignature ? t('pops.signModal.signing') : t('pops.signModal.useSavedBtn')}</span>
                      </button>
                    </div>
                    <div className="bg-white rounded-lg p-2 flex items-center justify-center max-h-20">
                      <img src={savedSignature} alt="Assinatura Salva" className="max-h-16 object-contain" />
                    </div>
                    <span className="text-[10px] text-slate-400 block text-center">
                      {t('pops.signModal.orDrawNew')}
                    </span>
                  </div>
                )}

                {/* Canvas Signature Pad */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-slate-300 block">
                    {t('pops.signModal.drawTitle')}
                  </span>
                  <SignaturePad
                    onSave={(dataUrl) => handleConfirmSignature(dataUrl)}
                    onCancel={() => setSigningPop(null)}
                    initialName={currentEmployee?.name}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Admin Create / Edit POP Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#1e2d54] rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-auto max-h-[92vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  <BookOpen className="w-5 h-5" />
                </span>
                <h3 className="text-lg font-bold text-white">
                  {editingPopId ? t('pops.adminModal.editTitle') : t('pops.adminModal.newTitle')}
                </h3>
              </div>
              <button onClick={() => setShowCreateModal(false)} className="p-2 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePop} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {t('pops.adminModal.codeLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={t('pops.adminModal.codePlaceholder')}
                    value={popCode}
                    onChange={(e) => setPopCode(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 uppercase focus:outline-none focus:border-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {t('pops.adminModal.categoryLabel')}
                  </label>
                  <select
                    value={popCategory}
                    onChange={(e) => setPopCategory(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    {Object.entries(POP_CATEGORIES).map(([k]) => (
                      <option key={k} value={k}>
                        {getCategoryLabel(k)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {t('pops.adminModal.versionLabel')}
                  </label>
                  <input
                    type="text"
                    placeholder="1.0"
                    value={popVersion}
                    onChange={(e) => setPopVersion(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('pops.adminModal.titleLabel')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={t('pops.adminModal.titlePlaceholder')}
                  value={popTitle}
                  onChange={(e) => setPopTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              {/* Target Stores and Positions */}
              <div className="p-4 bg-[#070d1e] rounded-2xl border border-[#1e2d54] space-y-3">
                <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-blue-400" /> {t('pops.adminModal.restrictionTitle')}
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      {t('pops.adminModal.targetStoresLabel')}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {['Loja 1', 'Loja 2', 'Loja 3', 'Matriz', 'Centro de Distribuição'].map((st) => {
                        const isSelected = targetCompanies.includes(st);
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              setTargetCompanies((prev) =>
                                isSelected ? prev.filter((s) => s !== st) : [...prev, st]
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                              isSelected ? 'bg-blue-600/30 text-blue-300 border-blue-500' : 'bg-[#0b1428] text-slate-400 border-[#172545]'
                            }`}
                          >
                            {st} {isSelected && '✓'}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      {t('pops.adminModal.minRoleLabel')}
                    </label>
                    <select
                      value={popMinRole}
                      onChange={(e) => setPopMinRole(e.target.value as any)}
                      className="w-full px-3.5 py-2 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none"
                    >
                      <option value="todos">🌐 Todos os Colaboradores</option>
                      <option value="operador">Operador ou Superior</option>
                      <option value="supervisor">Supervisor ou Superior</option>
                      <option value="gerente">Gerente ou Superior</option>
                      <option value="admin">Apenas Diretoria / Admin</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('pops.adminModal.summaryLabel')}
                </label>
                <textarea
                  rows={2}
                  value={popSummary}
                  onChange={(e) => setPopSummary(e.target.value)}
                  placeholder={t('pops.adminModal.summaryPlaceholder')}
                  className="w-full px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('pops.adminModal.contentLabel')}
                </label>
                <textarea
                  rows={6}
                  value={popContent}
                  onChange={(e) => setPopContent(e.target.value)}
                  placeholder={t('pops.adminModal.contentPlaceholder')}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none resize-none font-mono"
                />
              </div>

              {/* Attachments Section */}
              <div className="p-3.5 bg-[#070d1e] rounded-xl border border-dashed border-[#1e2d54] flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Upload className="w-4 h-4 text-purple-400" />
                  <div>
                    <span className="text-xs font-bold text-white block">
                      {t('pops.adminModal.attachmentsTitle')}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {t('pops.adminModal.attachmentsSub')}
                    </span>
                  </div>
                </div>
                <label className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md">
                  <FileUp className="w-3.5 h-3.5" />
                  <span>{uploadingAttachment ? t('pops.adminModal.uploading') : t('pops.adminModal.uploadBtn')}</span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,image/*"
                    onChange={handleUploadAttachment}
                    disabled={uploadingAttachment}
                    className="hidden"
                  />
                </label>
              </div>

              {attachmentsList.length > 0 && (
                <div className="space-y-1.5">
                  {attachmentsList.map((att, idx) => (
                    <div key={idx} className="p-2 bg-[#070d1e] rounded-lg border border-[#1e2d54] flex items-center justify-between text-xs">
                      <span className="text-slate-200 truncate">{att.name}</span>
                      <button
                        type="button"
                        onClick={() => setAttachmentsList((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-400 hover:text-red-300 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  {t('pops.adminModal.btnCancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingPop}
                  className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
                >
                  {savingPop ? t('pops.adminModal.saving') : t('pops.adminModal.btnSave')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
