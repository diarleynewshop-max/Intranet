import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Laptop,
  Headphones,
  Server,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Send,
  Star,
  Activity,
  HardDrive,
  Wifi,
  Mail,
  Printer,
  Key,
  HelpCircle,
  X,
  AlertTriangle,
  Smartphone,
  History,
  Layers,
  ShieldCheck,
  UserCheck,
  ClipboardSignature,
  PackageCheck,
  Trash2,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type Company,
  type ItTicket,
  type ItTicketMessage,
  type ItAsset,
  type ItSystemStatus,
  type ItAssetCustodyTerm,
  type ItAssetCustodyCycle,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';
import { recordAuditLog } from '@/lib/audit';
import { AssetCustodyModal, AssetTermActions } from './AssetCustodyModal';
import { DailyAssetCustody } from './DailyAssetCustody';
import { useI18n } from '@/lib/i18n';
import { getTicketTitleDisplay } from '@/lib/translations/it';

interface ITSupportProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

type ITTab = 'chamados' | 'controle_diario' | 'ativos' | 'status_page';

const categoryIcons: Record<ItTicket['category'], any> = {
  hardware: Laptop,
  software: HardDrive,
  rede: Wifi,
  email: Mail,
  impressora: Printer,
  acessos: Key,
  outros: HelpCircle,
};

const categoryLabels: Record<ItTicket['category'], string> = {
  hardware: 'Hardware / Computador',
  software: 'Software / Programas',
  rede: 'Rede & Internet',
  email: 'E-mail Corporativo',
  impressora: 'Impressora / Periféricos',
  acessos: 'Acessos & Senhas',
  outros: 'Outros Assuntos',
};

const priorityLabels: Record<ItTicket['priority'], string> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
  critica: 'Crítica / Urgente',
};

const priorityColors: Record<ItTicket['priority'], string> = {
  baixa: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  media: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  alta: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  critica: 'bg-red-500/10 text-red-400 border-red-500/30 animate-pulse',
};

const statusLabels: Record<ItTicket['status'], string> = {
  aberto: 'Aberto / Na Fila',
  em_atendimento: 'Em Atendimento',
  aguardando_usuario: 'Aguardando Usuário',
  resolvido: 'Resolvido & Concluído',
  cancelado: 'Cancelado',
};

const statusColors: Record<ItTicket['status'], string> = {
  aberto: 'bg-amber-950/70 text-amber-300 border-amber-800/50',
  em_atendimento: 'bg-blue-950/70 text-blue-300 border-blue-800/50',
  aguardando_usuario: 'bg-purple-950/70 text-purple-300 border-purple-800/50',
  resolvido: 'bg-emerald-950/70 text-emerald-300 border-emerald-800/50',
  cancelado: 'bg-slate-800 text-slate-400 border-slate-700',
};

export function ITSupport({ currentEmployee, employees }: ITSupportProps) {
  const { t, locale, language } = useI18n();

  const getCategoryLabel = (cat: ItTicket['category']) =>
    t(`it.categories.${cat}`) || categoryLabels[cat] || cat;
  const getPriorityLabel = (pri: ItTicket['priority']) =>
    t(`it.priorities.${pri}`) || priorityLabels[pri] || pri;
  const getStatusLabel = (st: ItTicket['status']) =>
    t(`it.statuses.${st}`) || statusLabels[st] || st;
  const getAssetStatusLabel = (st: string) =>
    t(`it.assetStatuses.${st}`) || st;
  const getAssetTypeLabel = (tp: string) =>
    t(`it.assetTypes.${tp}`) || tp;

  const [activeTab, setActiveTab] = useState<ITTab>('chamados');
  const [loading, setLoading] = useState(true);

  // Tickets State
  const [tickets, setTickets] = useState<ItTicket[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [ticketSearch, setTicketSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('todos');
  const [filterStatus, setFilterStatus] = useState('todos');
  const [filterMine, setFilterMine] = useState<'all' | 'mine' | 'assigned'>('all');

  // Selected Ticket Modal / Chat State
  const [selectedTicket, setSelectedTicket] = useState<ItTicket | null>(null);
  const [ticketMessages, setTicketMessages] = useState<ItTicketMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);

  // New Ticket Modal State
  const [showNewTicketModal, setShowNewTicketModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newCategory, setNewCategory] = useState<ItTicket['category']>('hardware');
  const [newPriority, setNewPriority] = useState<ItTicket['priority']>('media');
  const [newCompanyId, setNewCompanyId] = useState(currentEmployee?.company_id || '');
  const [creatingTicket, setCreatingTicket] = useState(false);

  // Rating Modal
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [ratingValue, setRatingValue] = useState(5);
  const [ratingFeedback, setRatingFeedback] = useState('');
  const [savingRating, setSavingRating] = useState(false);

  // Assets State
  const [assets, setAssets] = useState<ItAsset[]>([]);
  const [assetSearch, setAssetSearch] = useState('');
  const [filterAllocation, setFilterAllocation] = useState<'todos' | 'fixo' | 'compartilhado'>('todos');
  const [showNewAssetModal, setShowNewAssetModal] = useState(false);
  const [newAssetTag, setNewAssetTag] = useState('');
  const [newAssetName, setNewAssetName] = useState('');
  const [newAssetType, setNewAssetType] = useState<ItAsset['type']>('notebook');
  const [newAssetAllocation, setNewAssetAllocation] = useState<'fixo' | 'compartilhado'>('fixo');
  const [newAssetModel, setNewAssetModel] = useState('');
  const [newAssetSerial, setNewAssetSerial] = useState('');
  const [newAssetCompany, setNewAssetCompany] = useState('');
  const [newAssetAssignedTo, setNewAssetAssignedTo] = useState('');
  const [savingAsset, setSavingAsset] = useState(false);
  const [assetTerms, setAssetTerms] = useState<ItAssetCustodyTerm[]>([]);
  const [custodyCycles, setCustodyCycles] = useState<ItAssetCustodyCycle[]>([]);
  const [custodyAsset, setCustodyAsset] = useState<ItAsset | null>(null);
  const [selectedCustodyCycle, setSelectedCustodyCycle] = useState<ItAssetCustodyCycle | null>(null);

  // Status Page State
  const [systemStatuses, setSystemStatuses] = useState<ItSystemStatus[]>([]);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [newIncidentMessage, setNewIncidentMessage] = useState('');
  const [newStatusValue, setNewStatusValue] = useState<ItSystemStatus['status']>('operacional');

  // Delete Asset State
  const [assetToDelete, setAssetToDelete] = useState<ItAsset | null>(null);
  const [isDeletingAsset, setIsDeletingAsset] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canManageIT = hasPermission(currentEmployee?.role, 'manage_it');
  const isTiUser = Boolean(
    currentEmployee &&
      /\bti\b|tecnologia|informática|informatica|suporte/i.test(
        `${currentEmployee.position || ''} ${currentEmployee.department || ''}`
      )
  );
  const isSuperAdmin = currentEmployee?.role === 'admin';
  const canDeleteAsset = isSuperAdmin || isTiUser;

  // Load Data
  const loadData = useCallback(async () => {
    if (!currentEmployee) return;
    setLoading(true);
    try {
      const [
        { data: ticketsData },
        { data: companiesData },
        { data: assetsData },
        { data: statusData },
        { data: termsData },
        { data: cyclesData },
      ] = await Promise.all([
        supabase
          .from('it_tickets')
          .select('*, requester:employees!requester_id(*), assignee:employees!assigned_to(*), company:companies(*)')
          .order('created_at', { ascending: false }),
        supabase.from('companies').select('*').order('name'),
        supabase
          .from('it_assets')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('it_system_status').select('*').order('category'),
        supabase.from('it_asset_custody_terms').select('*, asset:it_assets(*), issuer:employees!issuer_employee_id(*)').order('created_at', { ascending: false }),
        supabase.from('it_asset_custody_cycles').select('*').order('created_at', { ascending: false }),
      ]);

      const loadedCompanies = (companiesData || []) as Company[];
      const companyById = new Map(loadedCompanies.map((company) => [company.id, company]));
      const employeeById = new Map(employees.map((employee) => [employee.id, employee]));
      employeeById.set(currentEmployee.id, currentEmployee);

      if (ticketsData) setTickets(ticketsData as ItTicket[]);
      if (companiesData) setCompanies(loadedCompanies);
      if (assetsData) {
        setAssets(
          (assetsData as ItAsset[]).map((asset) => ({
            ...asset,
            assigned_employee: asset.assigned_to ? employeeById.get(asset.assigned_to) || null : null,
            company: asset.company_id ? companyById.get(asset.company_id) || null : null,
          }))
        );
      }
      if (termsData) setAssetTerms(termsData as ItAssetCustodyTerm[]);
      if (cyclesData) setCustodyCycles(cyclesData as ItAssetCustodyCycle[]);
      if (statusData && statusData.length > 0) {
        setSystemStatuses(statusData as ItSystemStatus[]);
      } else {
        // Fallback default sample statuses
        setSystemStatuses([
          {
            id: 'sample-1',
            service_name: 'ERP Corporativo & Faturamento',
            category: 'core',
            status: 'operacional',
            uptime_percent: 99.9,
            incident_message: 'Todos os sistemas operando com desempenho normal.',
            updated_at: new Date().toISOString(),
          },
          {
            id: 'sample-2',
            service_name: 'PDVs & Caixas das Lojas',
            category: 'lojas',
            status: 'operacional',
            uptime_percent: 99.8,
            incident_message: 'Sincronização em tempo real ativa.',
            updated_at: new Date().toISOString(),
          },
          {
            id: 'sample-3',
            service_name: 'Servidor de E-mails & Comunicação',
            category: 'comunicacao',
            status: 'operacional',
            uptime_percent: 100.0,
            incident_message: 'Sem interrupções.',
            updated_at: new Date().toISOString(),
          },
          {
            id: 'sample-4',
            service_name: 'Links de Internet das Filiais',
            category: 'infra',
            status: 'operacional',
            uptime_percent: 99.95,
            incident_message: 'Rede estável.',
            updated_at: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      console.error('Erro ao carregar dados de TI:', err);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee, employees]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Load Messages for Selected Ticket
  const loadTicketMessages = useCallback(async (ticketId: string) => {
    try {
      const { data } = await supabase
        .from('it_ticket_messages')
        .select('*, sender:employees(*)')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true });
      if (data) setTicketMessages(data as ItTicketMessage[]);
    } catch (err) {
      console.error('Erro ao carregar mensagens:', err);
    }
  }, []);

  const handleOpenTicketDetails = (ticket: ItTicket) => {
    setSelectedTicket(ticket);
    loadTicketMessages(ticket.id);
  };

  // Create Ticket
  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !newTitle.trim() || !newDescription.trim()) return;

    setCreatingTicket(true);
    try {
      const { data, error } = await supabase
        .from('it_tickets')
        .insert({
          title: newTitle.trim(),
          description: newDescription.trim(),
          category: newCategory,
          priority: newPriority,
          requester_id: currentEmployee.id,
          company_id: newCompanyId || null,
          status: 'aberto',
        })
        .select('*, requester:employees!requester_id(*), company:companies(*)')
        .single();

      if (error) throw error;

      // Notify IT Admins
      const itAdmins = employees.filter((e) => e.role === 'admin' || e.role === 'gerente');
      for (const admin of itAdmins.slice(0, 3)) {
        await supabase.from('notifications').insert({
          employee_id: admin.id,
          type: 'ticket',
          title: `Novo Chamado #${data.ticket_number || ''}: ${newTitle}`,
          subtitle: `${currentEmployee.name} abriu um chamado com prioridade ${priorityLabels[newPriority]}.`,
          target_view: 'it',
          read: false,
          metadata: { ticket_id: data.id },
        });
      }

      setTickets((prev) => [data as ItTicket, ...prev]);
      setShowNewTicketModal(false);
      setNewTitle('');
      setNewDescription('');
      alert('Chamado de TI aberto com sucesso! Nossa equipe técnica já foi notificada.');
    } catch (err: any) {
      alert('Erro ao abrir chamado: ' + err.message);
    } finally {
      setCreatingTicket(false);
    }
  };

  // Send Message in Ticket
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !currentEmployee || !newMessage.trim()) return;

    setSendingMessage(true);
    try {
      const { data, error } = await supabase
        .from('it_ticket_messages')
        .insert({
          ticket_id: selectedTicket.id,
          sender_id: currentEmployee.id,
          message: newMessage.trim(),
        })
        .select('*, sender:employees(*)')
        .single();

      if (error) throw error;

      setTicketMessages((prev) => [...prev, data as ItTicketMessage]);
      setNewMessage('');

      // Auto update status if IT responded
      if (canManageIT && selectedTicket.status === 'aberto') {
        await supabase
          .from('it_tickets')
          .update({ status: 'em_atendimento', assigned_to: currentEmployee.id })
          .eq('id', selectedTicket.id);

        setSelectedTicket((prev) => (prev ? { ...prev, status: 'em_atendimento', assigned_to: currentEmployee.id } : null));
        setTickets((prev) =>
          prev.map((t) => (t.id === selectedTicket.id ? { ...t, status: 'em_atendimento', assigned_to: currentEmployee.id } : t))
        );
      }
    } catch (err: any) {
      alert('Erro ao enviar mensagem: ' + err.message);
    } finally {
      setSendingMessage(false);
    }
  };

  // Update Ticket Status
  const handleUpdateTicketStatus = async (ticketId: string, newStatus: ItTicket['status']) => {
    try {
      const payload: any = {
        status: newStatus,
        updated_at: new Date().toISOString(),
      };
      if (newStatus === 'resolvido') {
        payload.resolved_at = new Date().toISOString();
      }

      const { error } = await supabase.from('it_tickets').update(payload).eq('id', ticketId);
      if (error) throw error;

      setTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, status: newStatus, resolved_at: payload.resolved_at || t.resolved_at } : t))
      );
      if (selectedTicket?.id === ticketId) {
        setSelectedTicket((prev) => (prev ? { ...prev, status: newStatus } : null));
      }

      // Notify requester
      if (selectedTicket && selectedTicket.requester_id !== currentEmployee?.id) {
        await supabase.from('notifications').insert({
          employee_id: selectedTicket.requester_id,
          type: 'ticket',
          title: `Chamado #${selectedTicket.ticket_number || ''}: ${statusLabels[newStatus]}`,
          subtitle: `O status do seu chamado foi atualizado para ${statusLabels[newStatus]}.`,
          target_view: 'it',
          read: false,
          metadata: { ticket_id: ticketId, status: newStatus },
        });
      }

      if (newStatus === 'resolvido' && selectedTicket?.requester_id === currentEmployee?.id) {
        setShowRatingModal(true);
      }
    } catch (err: any) {
      alert('Erro ao atualizar status: ' + err.message);
    }
  };

  // Save Rating
  const handleSaveRating = async () => {
    if (!selectedTicket) return;
    setSavingRating(true);
    try {
      await supabase
        .from('it_tickets')
        .update({
          rating: ratingValue,
          rating_feedback: ratingFeedback.trim() || null,
        })
        .eq('id', selectedTicket.id);

      setSelectedTicket((prev) => (prev ? { ...prev, rating: ratingValue, rating_feedback: ratingFeedback } : null));
      setTickets((prev) =>
        prev.map((t) => (t.id === selectedTicket.id ? { ...t, rating: ratingValue, rating_feedback: ratingFeedback } : t))
      );
      setShowRatingModal(false);
      alert('Obrigado pela sua avaliação! Sua opinião ajuda a aprimorar nosso suporte.');
    } catch (err: any) {
      alert('Erro ao salvar avaliação: ' + err.message);
    } finally {
      setSavingRating(false);
    }
  };

  // Create Asset
  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedAssetTag = newAssetTag.trim().toUpperCase();
    if (!normalizedAssetTag || !newAssetName.trim() || !newAssetCompany) {
      alert('Informe o patrimônio, o nome do ativo e a empresa responsável.');
      return;
    }

    const localDuplicate = assets.find((asset) => asset.asset_tag.toUpperCase() === normalizedAssetTag);
    if (localDuplicate) {
      alert(`Ja existe um ativo cadastrado com o patrimonio ${normalizedAssetTag}: ${localDuplicate.name}. Use outro codigo ou pesquise esse item no inventario.`);
      return;
    }

    setSavingAsset(true);
    try {
      const selectedCompany = companies.find((company) => company.id === newAssetCompany) || null;
      const { data: existingAsset, error: existingAssetError } = await supabase
        .from('it_assets')
        .select('id, asset_tag, name')
        .eq('asset_tag', normalizedAssetTag)
        .maybeSingle();

      if (existingAssetError) throw existingAssetError;
      if (existingAsset) {
        alert(`Ja existe um ativo cadastrado com o patrimonio ${normalizedAssetTag}: ${existingAsset.name}. Use outro codigo ou pesquise esse item no inventario.`);
        return;
      }

      const selectedAssignedEmp = employees.find((e) => e.id === newAssetAssignedTo) || null;
      const initialStatus = newAssetAssignedTo ? 'em_uso' : 'disponivel';

      const { data, error } = await supabase
        .from('it_assets')
        .insert({
          asset_tag: normalizedAssetTag,
          name: newAssetName.trim(),
          type: newAssetType,
          allocation_type: newAssetAllocation,
          brand_model: newAssetModel.trim() || null,
          serial_number: newAssetSerial.trim() || null,
          assigned_to: newAssetAssignedTo || null,
          company_id: newAssetCompany,
          status: initialStatus,
        })
        .select('*')
        .single();

      if (error) throw error;

      setAssets((prev) => [
        {
          ...(data as ItAsset),
          assigned_employee: selectedAssignedEmp,
          company: selectedCompany,
        },
        ...prev,
      ]);
      setShowNewAssetModal(false);
      setNewAssetTag('');
      setNewAssetName('');
      setNewAssetModel('');
      setNewAssetSerial('');
      setNewAssetCompany('');
      setNewAssetAssignedTo('');
      setNewAssetAllocation('fixo');
      alert('Ativo de TI cadastrado com sucesso!');
    } catch (err: any) {
      if (err.code === '23505' || err.message?.includes('it_assets_asset_tag_key')) {
        alert(`Ja existe um ativo cadastrado com o patrimonio ${normalizedAssetTag}. Use outro codigo ou pesquise esse item no inventario.`);
        return;
      }
      const details = [err.message, err.details, err.hint].filter(Boolean).join(' ');
      alert('Erro ao cadastrar ativo: ' + (details || 'falha desconhecida no banco de dados.'));
    } finally {
      setSavingAsset(false);
    }
  };

  // Filtered Tickets
  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      const matchesSearch =
        t.title.toLowerCase().includes(ticketSearch.toLowerCase()) ||
        t.description.toLowerCase().includes(ticketSearch.toLowerCase()) ||
        t.ticket_number?.toString().includes(ticketSearch) ||
        t.requester?.name.toLowerCase().includes(ticketSearch.toLowerCase());

      const matchesCat = filterCategory === 'todos' || t.category === filterCategory;
      const matchesStatus = filterStatus === 'todos' || t.status === filterStatus;

      let matchesMine = true;
      if (filterMine === 'mine') matchesMine = t.requester_id === currentEmployee?.id;
      if (filterMine === 'assigned') matchesMine = t.assigned_to === currentEmployee?.id;

      return matchesSearch && matchesCat && matchesStatus && matchesMine;
    });
  }, [tickets, ticketSearch, filterCategory, filterStatus, filterMine, currentEmployee]);

  // Filtered Assets
  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      const matchesSearch =
        a.asset_tag.toLowerCase().includes(assetSearch.toLowerCase()) ||
        a.name.toLowerCase().includes(assetSearch.toLowerCase()) ||
        (a.brand_model && a.brand_model.toLowerCase().includes(assetSearch.toLowerCase())) ||
        (a.assigned_employee && a.assigned_employee.name.toLowerCase().includes(assetSearch.toLowerCase()));

      const matchesAllocation =
        filterAllocation === 'todos' ||
        (a.allocation_type || 'fixo') === filterAllocation;

      return matchesSearch && matchesAllocation;
    });
  }, [assets, assetSearch, filterAllocation]);

  const handleToggleAssetAllocation = async (asset: ItAsset) => {
    const currentAllocation = asset.allocation_type || 'fixo';
    const nextAllocation = currentAllocation === 'compartilhado' ? 'fixo' : 'compartilhado';
    try {
      const { error } = await supabase
        .from('it_assets')
        .update({ allocation_type: nextAllocation })
        .eq('id', asset.id);
      if (error) throw error;

      setAssets((prev) =>
        prev.map((a) => (a.id === asset.id ? { ...a, allocation_type: nextAllocation } : a))
      );
      alert(`Alocação de "${asset.name}" alterada para: ${nextAllocation === 'compartilhado' ? '🔄 Compartilhado (Pool Operacional)' : '🔒 Fixo (Termo Formal)'}`);
    } catch (err: any) {
      console.error('Erro ao alternar alocação do ativo:', err);
      alert('Erro ao alterar alocação: ' + (err.message || 'Falha no banco de dados.'));
    }
  };

  const handleChangeAssetOwner = async (asset: ItAsset, newEmployeeId: string) => {
    try {
      const selectedEmp = employees.find((e) => e.id === newEmployeeId) || null;
      const nextStatus = newEmployeeId ? 'em_uso' : 'disponivel';
      const { error } = await supabase
        .from('it_assets')
        .update({
          assigned_to: newEmployeeId || null,
          status: nextStatus,
        })
        .eq('id', asset.id);
      if (error) throw error;

      setAssets((prev) =>
        prev.map((a) =>
          a.id === asset.id
            ? { ...a, assigned_to: newEmployeeId || null, assigned_employee: selectedEmp, status: nextStatus }
            : a
        )
      );
      alert(`Dono/Titular de "${asset.name}" definido como: ${selectedEmp ? selectedEmp.name : 'Sem titular (Disponível)'}`);
    } catch (err: any) {
      console.error('Erro ao atualizar dono do ativo:', err);
      alert('Erro ao atualizar dono/titular: ' + (err.message || 'Falha no banco de dados.'));
    }
  };

  const handleChangeAssetCompany = async (asset: ItAsset, newCompanyId: string) => {
    try {
      const selectedCompany = companies.find((c) => c.id === newCompanyId) || null;
      const { error } = await supabase
        .from('it_assets')
        .update({
          company_id: newCompanyId || null,
          current_company_id: newCompanyId || null,
        })
        .eq('id', asset.id);
      if (error) throw error;

      setAssets((prev) =>
        prev.map((a) =>
          a.id === asset.id
            ? { ...a, company_id: newCompanyId || null, current_company_id: newCompanyId || null, company: selectedCompany }
            : a
        )
      );
      alert(`Loja/Empresa do ativo "${asset.name}" alterada para: ${selectedCompany ? selectedCompany.name : 'Sem loja'}`);
    } catch (err: any) {
      console.error('Erro ao atualizar empresa do ativo:', err);
      alert('Erro ao atualizar empresa: ' + (err.message || 'Falha no banco de dados.'));
    }
  };

  const handleDeleteAsset = async (asset: ItAsset) => {
    if (!canDeleteAsset) {
      alert('Apenas usuários da equipe de TI ou Administradores têm permissão para excluir dispositivos.');
      return;
    }

    const activeCycle = activeCycleByAsset.get(asset.id);
    if (activeCycle && activeCycle.status === 'em_posse') {
      alert(`O dispositivo "${asset.name}" está em posse ativa de ${activeCycle.recipient_name} com termo assinado. Faça a devolução antes de excluí-lo.`);
      return;
    }

    setIsDeletingAsset(true);
    setDeleteError(null);

    try {
      const { error: rpcError } = await supabase.rpc('delete_it_asset', {
        p_asset_id: asset.id,
      });

      if (rpcError) {
        throw rpcError;
      }

      await recordAuditLog({
        actorEmployeeId: currentEmployee?.id,
        action: 'it_assets.delete',
        entityType: 'it_assets',
        entityId: asset.id,
        summary: `Dispositivo "${asset.name}" (${asset.asset_tag}) excluído do inventário de TI`,
        metadata: {
          asset_tag: asset.asset_tag,
          name: asset.name,
          type: asset.type,
          serial_number: asset.serial_number,
        },
      });

      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
      setAssetToDelete(null);
      alert(`Dispositivo "${asset.name}" (${asset.asset_tag}) excluído com sucesso!`);
    } catch (err: any) {
      console.error('Erro ao excluir dispositivo:', err);
      const msg = err.message || err.details || 'Falha desconhecida no banco de dados.';
      setDeleteError(msg);
      alert('Erro ao excluir dispositivo: ' + msg);
    } finally {
      setIsDeletingAsset(false);
    }
  };

  const activeCycleByAsset = useMemo(() => {
    const map = new Map<string, ItAssetCustodyCycle>();
    custodyCycles
      .filter((cycle) => cycle.status === 'em_posse')
      .forEach((cycle) => map.set(cycle.asset_id, cycle));
    return map;
  }, [custodyCycles]);

  const termById = useMemo(() => {
    const map = new Map<string, ItAssetCustodyTerm>();
    assetTerms.forEach((term) => map.set(term.id, term));
    return map;
  }, [assetTerms]);

  const activeTermByAsset = useMemo(() => {
    const terms = new Map<string, ItAssetCustodyTerm>();
    for (const [assetId, cycle] of activeCycleByAsset.entries()) {
      if (cycle.delivery_term_id) {
        const deliveryTerm = termById.get(cycle.delivery_term_id);
        if (deliveryTerm) {
          terms.set(assetId, deliveryTerm);
        }
      }
    }
    return terms;
  }, [activeCycleByAsset, termById]);

  // Status Page counters
  const openTicketsCount = tickets.filter((t) => t.status === 'aberto' || t.status === 'em_atendimento').length;
  const criticalTicketsCount = tickets.filter((t) => t.priority === 'critica' && t.status !== 'resolvido').length;
  const inUseAssetsCount = assets.filter((a) => a.status === 'em_uso').length;

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#172545] pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Headphones className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">{t('it.title')}</h1>
              <p className="text-slate-400 text-sm mt-0.5">
                {t('it.subtitle')}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => setShowNewTicketModal(true)}
            className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-medium rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            {t('it.openTicket')}
          </button>
          {canManageIT && activeTab === 'ativos' && (
            <button
              onClick={() => setShowNewAssetModal(true)}
              className="px-4 py-2.5 bg-[#0b1428] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-200 text-sm font-medium rounded-xl transition-all flex items-center gap-2"
            >
              <HardDrive className="w-4 h-4 text-emerald-400" />
              {t('it.newAsset')}
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
        <div className="bg-[#0b1428] rounded-xl sm:rounded-2xl border border-[#172545] p-2.5 sm:p-5 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider truncate">{t('it.kpi.openTickets')}</span>
            <div className="p-1 sm:p-2 bg-amber-500/10 rounded-lg sm:rounded-xl text-amber-400 border border-amber-500/20 shrink-0">
              <Clock className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-3xl font-extrabold text-white mt-1 sm:mt-3">{openTicketsCount}</p>
            <span className="text-[10px] sm:text-xs text-amber-400/80 mt-0.5 sm:mt-1 block truncate">{t('it.kpi.waitingSupport')}</span>
          </div>
        </div>

        <div className="bg-[#0b1428] rounded-xl sm:rounded-2xl border border-[#172545] p-2.5 sm:p-5 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider truncate">{t('it.kpi.criticalTickets')}</span>
            <div className="p-1 sm:p-2 bg-red-500/10 rounded-xl text-red-400 border border-red-500/20 shrink-0">
              <AlertTriangle className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-3xl font-extrabold text-white mt-1 sm:mt-3">{criticalTicketsCount}</p>
            <span className="text-[10px] sm:text-xs text-red-400/80 mt-0.5 sm:mt-1 block truncate">{t('it.kpi.highPriority')}</span>
          </div>
        </div>

        <div className="bg-[#0b1428] rounded-xl sm:rounded-2xl border border-[#172545] p-2.5 sm:p-5 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider truncate">{t('it.kpi.inUseAssets')}</span>
            <div className="p-1 sm:p-2 bg-blue-500/10 rounded-xl text-blue-400 border border-blue-500/20 shrink-0">
              <Laptop className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-3xl font-extrabold text-white mt-1 sm:mt-3">{inUseAssetsCount}</p>
            <span className="text-[10px] sm:text-xs text-slate-400 mt-0.5 sm:mt-1 block truncate">{t('it.kpi.distributedDevices')}</span>
          </div>
        </div>

        <div className="bg-[#0b1428] rounded-xl sm:rounded-2xl border border-[#172545] p-2.5 sm:p-5 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider truncate">{t('it.kpi.generalStatus')}</span>
            <div className="p-1 sm:p-2 bg-emerald-500/10 rounded-xl text-emerald-400 border border-emerald-500/20 shrink-0">
              <Activity className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 mt-1 sm:mt-3">
              <span className="w-2 h-2 sm:w-3 sm:h-3 rounded-full bg-emerald-500 animate-ping" />
              <p className="text-sm sm:text-2xl font-bold text-emerald-400 truncate">{t('it.kpi.allOperational')}</p>
            </div>
            <span className="text-[10px] sm:text-xs text-emerald-400/80 mt-0.5 sm:mt-1 block truncate">{t('it.kpi.servicesOnline')}</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 sm:gap-2 border-b border-[#172545] pb-2 overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap">
        <button
          onClick={() => setActiveTab('chamados')}
          className={`pb-2.5 px-3 sm:px-4 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-1.5 shrink-0 ${
            activeTab === 'chamados'
              ? 'border-blue-500 text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Headphones className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>{t('it.tabs.tickets')}</span>
          {openTicketsCount > 0 ? (
            <span className="flex items-center gap-1 ml-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span className="px-1.5 py-0.2 text-[10px] sm:text-xs bg-red-500 text-white font-extrabold rounded-full shadow-sm">
                {openTicketsCount}
              </span>
            </span>
          ) : (
            <span className="ml-1 px-1.5 py-0.2 text-[10px] sm:text-xs bg-[#172545] rounded-full text-slate-300">
              {tickets.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('controle_diario')}
          className={`pb-2.5 px-3 sm:px-4 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-1.5 shrink-0 ${
            activeTab === 'controle_diario'
              ? 'border-blue-500 text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
          <span>{t('it.tabs.dailyCustody')}</span>
          <span className="ml-1 px-1.5 py-0.2 text-[10px] sm:text-xs bg-emerald-500/20 text-emerald-300 font-bold rounded-full border border-emerald-500/30">
            Pool
          </span>
        </button>

        <button
          onClick={() => setActiveTab('ativos')}
          className={`pb-2.5 px-3 sm:px-4 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-1.5 shrink-0 ${
            activeTab === 'ativos'
              ? 'border-blue-500 text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <HardDrive className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>{t('it.tabs.assets')}</span>
          <span className="ml-1 px-1.5 py-0.2 text-[10px] sm:text-xs bg-[#172545] rounded-full text-slate-300">
            {assets.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('status_page')}
          className={`pb-2.5 px-3 sm:px-4 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-1.5 shrink-0 ${
            activeTab === 'status_page'
              ? 'border-blue-500 text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Server className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>{t('it.tabs.statusPage')}</span>
        </button>
      </div>

      {/* TAB 1: CHAMADOS */}
      {activeTab === 'chamados' && (
        <div className="space-y-6">
          {/* Filters Bar */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={t('it.ticketList.searchPlaceholder') || 'Buscar chamado...'}
                value={ticketSearch}
                onChange={(e) => setTicketSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-3 flex-wrap w-full md:w-auto">
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="todos">{t('it.ticketList.filterAllCategories')}</option>
                <option value="hardware">{t('it.categories.hardware')}</option>
                <option value="software">{t('it.categories.software')}</option>
                <option value="rede">{t('it.categories.rede')}</option>
                <option value="email">{t('it.categories.email')}</option>
                <option value="impressora">{t('it.categories.impressora')}</option>
                <option value="acessos">{t('it.categories.acessos')}</option>
                <option value="outros">{t('it.categories.outros')}</option>
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="todos">{t('it.ticketList.filterAllStatuses')}</option>
                <option value="aberto">{t('it.statuses.aberto')}</option>
                <option value="em_atendimento">{t('it.statuses.em_atendimento')}</option>
                <option value="resolvido">{t('it.statuses.resolvido')}</option>
              </select>

              <div className="flex bg-[#070d1e] p-1 rounded-xl border border-[#1e2d54]">
                <button
                  type="button"
                  onClick={() => setFilterMine('all')}
                  className={`px-3 py-1 text-xs rounded-lg transition-all ${
                    filterMine === 'all' ? 'bg-blue-600 text-white font-medium shadow-xs' : 'text-slate-400'
                  }`}
                >
                  {t('it.ticketList.filterAll')}
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMine('mine')}
                  className={`px-3 py-1 text-xs rounded-lg transition-all ${
                    filterMine === 'mine' ? 'bg-blue-600 text-white font-medium shadow-xs' : 'text-slate-400'
                  }`}
                >
                  {t('it.ticketList.filterMine')}
                </button>
                {canManageIT && (
                  <button
                    type="button"
                    onClick={() => setFilterMine('assigned')}
                    className={`px-3 py-1 text-xs rounded-lg transition-all ${
                      filterMine === 'assigned' ? 'bg-blue-600 text-white font-medium shadow-xs' : 'text-slate-400'
                    }`}
                  >
                    {t('it.ticketList.filterAssigned')}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Ticket List */}
          {loading ? (
            <div className="p-12 text-center text-slate-400">{t('common.loading')}</div>
          ) : filteredTickets.length === 0 ? (
            <div className="p-12 text-center bg-[#0b1428] rounded-2xl border border-[#172545] text-slate-400">
              <Headphones className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="font-semibold text-slate-300">{t('it.ticketList.emptyTitle')}</p>
              <p className="text-xs text-slate-500 mt-1">{t('it.ticketList.emptyDesc')}</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {filteredTickets.map((ticket) => {
                const Icon = categoryIcons[ticket.category] || HelpCircle;
                return (
                  <div
                    key={ticket.id}
                    onClick={() => handleOpenTicketDetails(ticket)}
                    className="bg-[#0b1428] hover:bg-[#0e1a35] border border-[#172545] hover:border-blue-500/40 rounded-2xl p-5 transition-all cursor-pointer shadow-lg group relative"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3.5">
                        <div className="p-3 bg-[#070d1e] rounded-xl border border-[#1e2d54] text-blue-400 shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-mono font-bold text-blue-400">
                              #{ticket.ticket_number || '000'}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${priorityColors[ticket.priority]}`}
                            >
                              {getPriorityLabel(ticket.priority)}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusColors[ticket.status]}`}
                            >
                              {getStatusLabel(ticket.status)}
                            </span>
                            <span className="text-xs text-slate-400">
                              • {getCategoryLabel(ticket.category)}
                            </span>
                          </div>

                          <h3 className="text-base font-bold text-white group-hover:text-blue-300 transition-colors mt-1">
                            {getTicketTitleDisplay(ticket.title, t, language)}
                          </h3>
                          <p className="text-xs text-slate-400 line-clamp-2 mt-1">{ticket.description}</p>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-end justify-between text-right text-xs text-slate-400 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#172545]">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-300 font-medium">
                            {ticket.requester?.name || t('it.ticketList.requester')}
                          </span>
                          {ticket.company && (
                            <span className="px-2 py-0.5 bg-[#070d1e] rounded text-[10px] text-slate-400 border border-[#1e2d54]">
                              {ticket.company.name}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 mt-1">
                          {new Date(ticket.created_at).toLocaleDateString(locale, {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CONTROLE DIÁRIO DE ATIVOS (POOL OPERACIONAL) */}
      {activeTab === 'controle_diario' && (
        <DailyAssetCustody
          currentEmployee={currentEmployee}
          employees={employees}
          assets={assets}
          companies={companies}
          onRefreshData={loadData}
        />
      )}

      {/* TAB 3: ATIVOS DE TI */}
      {activeTab === 'ativos' && (
        <div className="space-y-6">
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={t('it.assetsTab.searchPlaceholder') || 'Buscar ativo por patrimônio, modelo, nome...'}
                value={assetSearch}
                onChange={(e) => setAssetSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex bg-[#070d1e] p-1 rounded-xl border border-[#1e2d54] w-full md:w-auto">
              <button
                type="button"
                onClick={() => setFilterAllocation('todos')}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all ${
                  filterAllocation === 'todos'
                    ? 'bg-blue-600 text-white font-medium shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t('it.allocation.todos')} ({assets.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterAllocation('fixo')}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all ${
                  filterAllocation === 'fixo'
                    ? 'bg-blue-600 text-white font-medium shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🔒 {t('it.allocation.fixo')} ({assets.filter((a) => (a.allocation_type || 'fixo') === 'fixo').length})
              </button>
              <button
                type="button"
                onClick={() => setFilterAllocation('compartilhado')}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all ${
                  filterAllocation === 'compartilhado'
                    ? 'bg-emerald-600 text-white font-medium shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🔄 {t('it.allocation.compartilhado')} ({assets.filter((a) => a.allocation_type === 'compartilhado').length})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAssets.map((asset) => {
              const activeCycle = activeCycleByAsset.get(asset.id);
              const activeTerm = activeTermByAsset.get(asset.id);
              const isShared = asset.allocation_type === 'compartilhado';
              const hasActiveTerm = Boolean(activeCycle && activeCycle.status === 'em_posse' && activeTerm);
              const holderName = activeCycle?.recipient_name || activeTerm?.recipient_name || asset.assigned_employee?.name;

              return (
              <div
                key={asset.id}
                className={`bg-[#0b1428] border rounded-2xl p-5 shadow-lg space-y-4 transition-all ${
                  hasActiveTerm
                    ? 'border-emerald-500/40 bg-gradient-to-b from-emerald-950/10 to-[#0b1428]'
                    : isShared
                    ? 'border-[#1e2d54] hover:border-emerald-500/40'
                    : 'border-[#172545] hover:border-blue-500/30'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 bg-[#070d1e] rounded-xl border ${hasActiveTerm ? 'border-emerald-500/40 text-emerald-400' : isShared ? 'border-emerald-500/30 text-emerald-400' : 'border-[#1e2d54] text-blue-400'}`}>
                      {asset.type === 'celular' ? <Smartphone className="w-5 h-5" /> : <Laptop className="w-5 h-5" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-mono font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                          {asset.asset_tag}
                        </span>
                        {canManageIT && !hasActiveTerm ? (
                          <button
                            type="button"
                            onClick={() => handleToggleAssetAllocation(asset)}
                            title="Alternar alocação"
                            className={`text-[10px] font-bold px-2 py-0.5 rounded transition-all cursor-pointer hover:scale-105 active:scale-95 ${
                              isShared
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                                : 'bg-blue-500/15 text-blue-300 border border-blue-500/30 hover:bg-blue-500/25'
                            }`}
                          >
                            {isShared ? `🔄 ${t('it.allocation.compartilhado')}` : `🔒 ${t('it.allocation.fixo')}`}
                          </button>
                        ) : (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              hasActiveTerm
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : isShared
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            }`}
                          >
                            {isShared ? `🔄 ${t('it.allocation.compartilhado')}` : `🔒 ${t('it.allocation.fixo')}`}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-white mt-1">{asset.name}</h4>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        hasActiveTerm
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 flex items-center gap-1'
                          : isShared && asset.status === 'em_uso'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : asset.status === 'manutencao'
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                          : 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                      }`}
                    >
                      {hasActiveTerm ? (
                        <>
                          <ShieldCheck className="w-3 h-3" />
                          <span>{t('it.assetStatuses.em_uso')} ({t('it.assetsTab.custodyTerm')})</span>
                        </>
                      ) : isShared && asset.status === 'em_uso' ? (
                        `${t('it.assetStatuses.em_uso')} (Pool)`
                      ) : asset.status === 'manutencao' ? (
                        t('it.assetStatuses.manutencao')
                      ) : (
                        t('it.assetStatuses.disponivel')
                      )}
                    </span>
                    {canDeleteAsset && (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setAssetToDelete(asset);
                        }}
                        title={t('it.assetsTab.deleteAsset')}
                        className="p-1 text-slate-400 hover:text-red-400 hover:bg-red-500/15 rounded-lg transition-all border border-transparent hover:border-red-500/30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-[#070d1e] rounded-xl p-3 border border-[#1e2d54] space-y-2 text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>{t('it.assetsTab.model')}:</span>
                    <span className="text-slate-200 font-medium">{asset.brand_model || '—'}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>{t('it.assetsTab.serial')}:</span>
                    <span className="text-slate-200 font-mono">{asset.serial_number || 'N/D'}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-400">
                    <span>{t('it.assetsTab.assignedTo')}:</span>
                    {hasActiveTerm ? (
                      <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{holderName}</span>
                      </span>
                    ) : isShared ? (
                      <span className="font-semibold text-emerald-300">
                        Pool Diário / Rotativo
                      </span>
                    ) : (
                      <span className="text-slate-400 italic text-[11px]">
                        {t('it.assetsTab.notAssigned')}
                      </span>
                    )}
                  </div>
                  {isShared && asset.last_used_by && (
                    <div className="flex justify-between text-slate-400 pt-1 border-t border-[#172545]">
                      <span className="text-slate-500">Último a usar:</span>
                      <span className="text-slate-300 font-medium">
                        {employees.find((e) => e.id === asset.last_used_by)?.name || t('it.ticketList.requester')}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-slate-400">
                    <span>{t('it.newAssetModal.company')}:</span>
                    {canManageIT && !hasActiveTerm ? (
                      <select
                        value={asset.company_id || ''}
                        onChange={(e) => handleChangeAssetCompany(asset, e.target.value)}
                        className="bg-[#070d1e] border border-[#1e2d54] text-xs text-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:border-blue-500 max-w-[170px]"
                      >
                        <option value="">Sem loja definida</option>
                        {companies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-slate-300 font-semibold">{asset.company?.name || '—'}</span>
                    )}
                  </div>
                </div>

                {canManageIT && (
                  <div className="border-t border-[#172545] pt-3">
                    {isShared ? (
                      <div className="w-full flex items-center gap-2">
                        <button
                          onClick={() => setActiveTab('controle_diario')}
                          className="flex-1 flex items-center justify-center gap-2 py-2 px-3 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 text-xs font-bold rounded-xl transition-all cursor-pointer"
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          {t('it.tabs.dailyCustody')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleAssetAllocation(asset)}
                          title="Mudar alocação para Fixo"
                          className="py-2 px-2.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-400 hover:text-white rounded-xl text-xs font-medium transition-all cursor-pointer"
                        >
                          🔒 {t('it.allocation.fixo')}
                        </button>
                      </div>
                    ) : hasActiveTerm ? (
                      <div className="w-full flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {activeTerm && <AssetTermActions term={activeTerm} />}
                        </div>
                        <button
                          onClick={() => { setCustodyAsset(asset); setSelectedCustodyCycle(activeCycle || null); }}
                          className="rounded-xl bg-amber-600 hover:bg-amber-500 px-3.5 py-2 text-xs font-bold text-white transition-all cursor-pointer shadow-md flex items-center gap-1"
                        >
                          Devolver
                        </button>
                      </div>
                    ) : (
                      <div className="w-full flex items-center gap-2">
                        <button
                          onClick={() => { setCustodyAsset(asset); setSelectedCustodyCycle(null); }}
                          disabled={asset.status === 'manutencao' || asset.status === 'descartado'}
                          className="flex-1 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 px-3.5 py-2.5 text-xs font-bold text-white disabled:opacity-40 transition-all cursor-pointer shadow-md flex items-center justify-center gap-1.5"
                        >
                          <ClipboardSignature className="w-4 h-4" />
                          <span>{t('it.assetsTab.custodyTerm')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleAssetAllocation(asset)}
                          title="Mudar alocação para Pool Compartilhado"
                          className="py-2.5 px-2.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-emerald-400 hover:text-emerald-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                        >
                          🔄 Pool
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: STATUS PAGE */}
      {activeTab === 'status_page' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-emerald-950/40 via-[#0b1428] to-blue-950/30 border border-emerald-500/30 rounded-2xl p-6 shadow-xl flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">{t('it.statusPageTab.title')}</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {t('it.statusPageTab.subtitle')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-mono bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              {t('it.statusPageTab.updatedAt')}
            </div>
          </div>

          <div className="grid gap-4">
            {systemStatuses.map((sys) => (
              <div
                key={sys.id}
                className="bg-[#0b1428] border border-[#172545] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg"
              >
                <div className="flex items-center gap-3.5">
                  <div className="p-3 bg-[#070d1e] rounded-xl border border-[#1e2d54] text-blue-400">
                    <Server className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-white">{sys.service_name}</h4>
                    <p className="text-xs text-slate-400 mt-0.5">{sys.incident_message || t('it.systemStatus.operacional')}</p>
                  </div>
                </div>

                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <span className="text-xs text-slate-500 block">{language === 'zh' ? '可用性' : language === 'en' ? 'Availability' : 'Disponibilidade'}</span>
                    <span className="text-sm font-mono font-bold text-emerald-400">{sys.uptime_percent}%</span>
                  </div>

                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    {t('it.systemStatus.operacional')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL: NOVO CHAMADO */}
      {showNewTicketModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl space-y-6 animate-scaleUp my-8">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  <Headphones className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">{t('it.newTicketModal.title')}</h3>
                  <p className="text-xs text-slate-400">{t('it.newTicketModal.subtitle')}</p>
                </div>
              </div>
              <button
                onClick={() => setShowNewTicketModal(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('it.newTicketModal.subject')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={t('it.newTicketModal.subjectPlaceholder') || 'Ex: Computador travando...'}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t('it.newTicketModal.category')}</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="hardware">{t('it.categories.hardware')}</option>
                    <option value="software">{t('it.categories.software')}</option>
                    <option value="rede">{t('it.categories.rede')}</option>
                    <option value="email">{t('it.categories.email')}</option>
                    <option value="impressora">{t('it.categories.impressora')}</option>
                    <option value="acessos">{t('it.categories.acessos')}</option>
                    <option value="outros">{t('it.categories.outros')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t('it.newTicketModal.priority')}</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="baixa">{t('it.priorities.baixa')}</option>
                    <option value="media">{t('it.priorities.media')}</option>
                    <option value="alta">{t('it.priorities.alta')}</option>
                    <option value="critica">{t('it.priorities.critica')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t('it.newTicketModal.company')}</label>
                <select
                  value={newCompanyId}
                  onChange={(e) => setNewCompanyId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="">Matriz / Geral</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('it.newTicketModal.description')}
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder={t('it.newTicketModal.descriptionPlaceholder') || 'Descreva o problema...'}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowNewTicketModal(false)}
                  className="px-5 py-2.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 font-medium text-sm rounded-xl transition-all"
                >
                  {t('it.newTicketModal.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={creatingTicket}
                  className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {creatingTicket ? t('it.newTicketModal.submitting') : t('it.newTicketModal.submit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DETALHES & CHAT DO CHAMADO */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl space-y-6 animate-scaleUp my-8 flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-blue-400">
                    #{selectedTicket.ticket_number || '000'}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${priorityColors[selectedTicket.priority]}`}
                  >
                    {getPriorityLabel(selectedTicket.priority)}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusColors[selectedTicket.status]}`}
                  >
                    {getStatusLabel(selectedTicket.status)}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white mt-1">{getTicketTitleDisplay(selectedTicket.title, t, language)}</h3>
              </div>
              <button
                onClick={() => setSelectedTicket(null)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Ticket Info Box */}
            <div className="bg-[#070d1e] rounded-2xl p-4 border border-[#1e2d54] space-y-2 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>{t('it.ticketList.requester')}:</span>
                <span className="text-slate-200 font-semibold">{selectedTicket.requester?.name}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>{t('it.ticketModal.category')}</span>
                <span className="text-slate-200">{getCategoryLabel(selectedTicket.category)}</span>
              </div>
              <div className="pt-2 border-t border-[#172545] text-slate-300">
                <span className="font-semibold text-slate-400 block mb-1">{t('it.ticketModal.descriptionTitle')}:</span>
                {selectedTicket.description}
              </div>
            </div>

            {/* IT Admin Status Controls */}
            {canManageIT && (
              <div className="flex items-center justify-between gap-2 p-3 bg-blue-950/30 rounded-xl border border-blue-800/40 text-xs">
                <span className="font-semibold text-blue-300">{t('it.ticketModal.changeStatus')}</span>
                <div className="flex items-center gap-2">
                  {selectedTicket.status !== 'em_atendimento' && (
                    <button
                      onClick={() => handleUpdateTicketStatus(selectedTicket.id, 'em_atendimento')}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-medium transition-all"
                    >
                      {t('it.statuses.em_atendimento')}
                    </button>
                  )}
                  {selectedTicket.status !== 'resolvido' && (
                    <button
                      onClick={() => handleUpdateTicketStatus(selectedTicket.id, 'resolvido')}
                      className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-medium transition-all"
                    >
                      {t('it.statuses.resolvido')}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Ticket Messages List */}
            <div className="flex-1 overflow-y-auto space-y-3 p-3 bg-[#070d1e] rounded-2xl border border-[#1e2d54] min-h-[160px] max-h-[260px]">
              {ticketMessages.length === 0 ? (
                <div className="text-center text-slate-500 text-xs py-8">
                  {t('it.ticketModal.chatTitle')}
                </div>
              ) : (
                ticketMessages.map((msg) => {
                  const isMine = msg.sender_id === currentEmployee?.id;
                  return (
                    <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs ${
                          isMine
                            ? 'bg-blue-600 text-white rounded-br-none'
                            : 'bg-[#0f1d3b] text-slate-200 border border-[#1e2d54] rounded-bl-none'
                        }`}
                      >
                        <span className="font-bold block text-[10px] opacity-75 mb-0.5">
                          {msg.sender?.name || t('it.ticketList.requester')}
                        </span>
                        {msg.message}
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1">
                        {new Date(msg.created_at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Send Message Form */}
            {selectedTicket.status !== 'resolvido' && selectedTicket.status !== 'cancelado' ? (
              <form onSubmit={handleSendMessage} className="flex gap-2">
                <input
                  type="text"
                  placeholder={t('it.ticketModal.typeMessagePlaceholder') || 'Digite sua mensagem...'}
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  className="flex-1 px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  disabled={sendingMessage || !newMessage.trim()}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold transition-all disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="p-3 bg-emerald-950/40 rounded-xl border border-emerald-800/40 text-center text-xs text-emerald-300 font-medium">
                {t('it.statuses.resolvido')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: NOVO ATIVO DE TI */}
      {showNewAssetModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 animate-scaleUp my-8">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <Laptop className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">{t('it.newAssetModal.title')}</h3>
                  <p className="text-xs text-slate-400">{t('it.newAssetModal.subtitle')}</p>
                </div>
              </div>
              <button
                onClick={() => setShowNewAssetModal(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAsset} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t('it.newAssetModal.tag')}</label>
                  <input
                    type="text"
                    required
                    placeholder={t('it.newAssetModal.tagPlaceholder') || 'Ex: PAT-0102'}
                    value={newAssetTag}
                    onChange={(e) => setNewAssetTag(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500 uppercase font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t('it.newAssetModal.type')}</label>
                  <select
                    value={newAssetType}
                    onChange={(e) => setNewAssetType(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="notebook">{t('it.assetTypes.notebook')}</option>
                    <option value="desktop">{t('it.assetTypes.desktop')}</option>
                    <option value="monitor">{t('it.assetTypes.monitor')}</option>
                    <option value="celular">{t('it.assetTypes.celular')}</option>
                    <option value="chip">Chip 4G / Linha</option>
                    <option value="impressora">{t('it.assetTypes.impressora')}</option>
                    <option value="rede">{t('it.assetTypes.rede')}</option>
                    <option value="outro">{t('it.assetTypes.outro')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t('it.newAssetModal.name')}</label>
                <input
                  type="text"
                  required
                  placeholder={t('it.newAssetModal.namePlaceholder') || 'Ex: Dell Inspiron i5 16GB'}
                  value={newAssetName}
                  onChange={(e) => setNewAssetName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t('it.newAssetModal.model')}</label>
                  <input
                    type="text"
                    placeholder={t('it.newAssetModal.modelPlaceholder') || 'Ex: Dell / Latitude 3420'}
                    value={newAssetModel}
                    onChange={(e) => setNewAssetModel(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t('it.newAssetModal.serial')}</label>
                  <input
                    type="text"
                    placeholder={t('it.newAssetModal.serialPlaceholder') || 'Ex: CN-028374-11'}
                    value={newAssetSerial}
                    onChange={(e) => setNewAssetSerial(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500 font-mono"
                  />
                </div>
              </div>

              {/* Allocation Type Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('it.newAssetModal.allocation')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setNewAssetAllocation('fixo')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      newAssetAllocation === 'fixo'
                        ? 'bg-blue-600/20 border-blue-500 text-white shadow-xs'
                        : 'bg-[#070d1e] border-[#1e2d54] text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-xs text-white">
                      <span>🔒 {t('it.allocation.fixo')}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Equipamento exclusivo de 1 colaborador.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewAssetAllocation('compartilhado')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      newAssetAllocation === 'compartilhado'
                        ? 'bg-emerald-600/20 border-emerald-500 text-white shadow-xs'
                        : 'bg-[#070d1e] border-[#1e2d54] text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-xs text-emerald-300">
                      <span>🔄 {t('it.allocation.compartilhado')}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Pool de Retirada Diária rotativa.
                    </p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t('it.newAssetModal.company')}</label>
                <select
                  required
                  value={newAssetCompany}
                  onChange={(e) => setNewAssetCompany(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="">Selecione a empresa</option>
                  {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('it.newAssetModal.assignedTo')}
                </label>
                <select
                  value={newAssetAssignedTo}
                  onChange={(e) => setNewAssetAssignedTo(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="">{t('it.newAssetModal.noneAssigned')}</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.role} {emp.company_id ? `• ${companies.find((c) => c.id === emp.company_id)?.name || ''}` : ''})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowNewAssetModal(false)}
                  className="px-5 py-2.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 font-medium text-sm rounded-xl transition-all"
                >
                  {t('it.newAssetModal.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingAsset}
                  className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold text-sm rounded-xl shadow-lg shadow-emerald-600/30 transition-all disabled:opacity-50"
                >
                  {savingAsset ? t('it.newAssetModal.submitting') : t('it.newAssetModal.submit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: AVALIAÇÃO DE ATENDIMENTO */}
      {showRatingModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center space-y-6 animate-scaleUp">
            <div className="w-14 h-14 bg-blue-500/20 border border-blue-500/40 rounded-2xl flex items-center justify-center mx-auto text-blue-400">
              <Star className="w-8 h-8 fill-blue-400" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">{t('it.ratingModal.title')}</h3>
              <p className="text-xs text-slate-400 mt-1">{t('it.ratingModal.subtitle')}</p>
            </div>

            <div className="flex items-center justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingValue(star)}
                  className="p-1 hover:scale-125 transition-transform"
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= ratingValue ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                    }`}
                  />
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              placeholder={t('it.ratingModal.feedbackPlaceholder') || 'Deixe um comentário opcional...'}
              value={ratingFeedback}
              onChange={(e) => setRatingFeedback(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500 resize-none text-left"
            />

            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowRatingModal(false)}
                className="px-4 py-2 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 text-sm font-medium rounded-xl"
              >
                {t('it.ratingModal.cancel')}
              </button>
              <button
                type="button"
                onClick={handleSaveRating}
                disabled={savingRating}
                className="px-6 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-semibold rounded-xl shadow-lg shadow-blue-600/30"
              >
                {savingRating ? t('it.ratingModal.saving') : t('it.ratingModal.submit')}
              </button>
            </div>
          </div>
        </div>
      )}
      {custodyAsset && currentEmployee && (
        <AssetCustodyModal
          asset={custodyAsset}
          currentEmployee={currentEmployee}
          employees={employees}
          custodyCycle={selectedCustodyCycle}
          onClose={() => { setCustodyAsset(null); setSelectedCustodyCycle(null); }}
          onDone={() => { setCustodyAsset(null); setSelectedCustodyCycle(null); loadData(); alert('Termo assinado, armazenado e pronto para impressão em PDF.'); }}
        />
      )}

      {/* MODAL: CONFIRMAÇÃO DE EXCLUSÃO DE DISPOSITIVO (TI / SUPER ADMIN) */}
      {assetToDelete && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-red-500/30 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 animate-scaleUp">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-red-500/15 border border-red-500/30 rounded-2xl flex items-center justify-center text-red-400 shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-bold text-white">{t('it.assetsTab.deleteAsset')}</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Ação restrita à equipe de TI e Administradores.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAssetToDelete(null);
                  setDeleteError(null);
                }}
                disabled={isDeletingAsset}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Detalhes do Dispositivo */}
            <div className="bg-[#070d1e] rounded-2xl p-4 border border-[#1e2d54] space-y-2 text-xs">
              <div className="flex justify-between items-center pb-2 border-b border-[#172545]">
                <span className="text-slate-400">{t('it.assetsTab.tag')}:</span>
                <span className="font-mono font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                  {assetToDelete.asset_tag}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">{t('it.assetsTab.name')}:</span>
                <span className="text-white font-semibold">{assetToDelete.name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">{t('it.assetsTab.model')}:</span>
                <span className="text-slate-300">{assetToDelete.brand_model || '—'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">{t('it.assetsTab.serial')}:</span>
                <span className="text-slate-300 font-mono">{assetToDelete.serial_number || 'N/D'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">{t('it.newAssetModal.company')}:</span>
                <span className="text-slate-300 font-medium">{assetToDelete.company?.name || '—'}</span>
              </div>
            </div>

            {/* Verificação de posse ativa */}
            {(() => {
              const activeCycle = activeCycleByAsset.get(assetToDelete.id);
              const isBlocked = Boolean(activeCycle && activeCycle.status === 'em_posse');

              if (isBlocked) {
                return (
                  <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-start gap-2.5 text-amber-300 text-xs">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                    <div>
                      <span className="font-bold">Equipamento em posse ativa!</span>
                      <p className="mt-0.5 text-slate-300">
                        Este dispositivo está sob posse de <strong>{activeCycle?.recipient_name}</strong> com termo ativo assinado. Realize a devolução formal antes de poder excluí-lo.
                      </p>
                    </div>
                  </div>
                );
              }

              return (
                <div className="p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-2.5 text-red-300 text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                  <p>
                    Tem certeza de que deseja excluir este dispositivo permanentemente do inventário? Esta ação não pode ser desfeita.
                  </p>
                </div>
              );
            })()}

            {deleteError && (
              <div className="p-3 bg-red-900/30 border border-red-700/50 rounded-xl text-red-300 text-xs">
                {deleteError}
              </div>
            )}

            <div className="flex justify-end items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setAssetToDelete(null);
                  setDeleteError(null);
                }}
                disabled={isDeletingAsset}
                className="px-4 py-2.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 text-xs font-semibold rounded-xl transition-all cursor-pointer"
              >
                {t('it.newAssetModal.cancel')}
              </button>
              {(() => {
                const activeCycle = activeCycleByAsset.get(assetToDelete.id);
                const isBlocked = Boolean(activeCycle && activeCycle.status === 'em_posse');

                return (
                  <button
                    type="button"
                    onClick={() => handleDeleteAsset(assetToDelete)}
                    disabled={isDeletingAsset || isBlocked}
                    className="px-5 py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl shadow-lg shadow-red-600/30 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    {isDeletingAsset ? 'Excluindo...' : 'Confirmar Exclusão'}
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
