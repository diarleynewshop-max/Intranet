import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Smartphone,
  Laptop,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Search,
  RotateCcw,
  ArrowRight,
  Shield,
  Layers,
  History,
  QrCode,
  UserCheck,
  Package,
  Plus,
  X,
  Sparkles,
  AlertCircle,
  HelpCircle,
  HardDrive,
  Printer,
  Wifi,
  Key,
  Flame,
  FileSpreadsheet,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type Company,
  type ItAsset,
  type ItAssetDailyCheckout,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';

interface DailyAssetCustodyProps {
  currentEmployee: Employee | null;
  employees: Employee[];
  assets: ItAsset[];
  companies: Company[];
  onRefreshData?: () => void;
}

const conditionLabels: Record<ItAssetDailyCheckout['checkin_condition'], string> = {
  perfeito: 'Em perfeito estado',
  avaria: 'Com avaria / dano',
  bateria_fraca: 'Bateria descarregada',
  sujo: 'Necessita limpeza',
  outro: 'Outras observações',
};

const conditionColors: Record<ItAssetDailyCheckout['checkin_condition'], string> = {
  perfeito: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  avaria: 'bg-red-500/10 text-red-400 border-red-500/30 font-bold animate-pulse',
  bateria_fraca: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  sujo: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  outro: 'bg-slate-500/10 text-slate-300 border-slate-500/30',
};

const assetIcons: Record<ItAsset['type'], any> = {
  celular: Smartphone,
  notebook: Laptop,
  desktop: HardDrive,
  monitor: HardDrive,
  chip: Wifi,
  impressora: Printer,
  rede: Wifi,
  ferramenta: Key,
  chave: Key,
  outro: Package,
};

export function DailyAssetCustody({
  currentEmployee,
  employees,
  assets,
  companies,
  onRefreshData,
}: DailyAssetCustodyProps) {
  const [dailyCheckouts, setDailyCheckouts] = useState<ItAssetDailyCheckout[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<'balcao' | 'historico'>('balcao');

  // Fast Checkout Modal / Drawer State
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [assetSearchQuery, setAssetSearchQuery] = useState('');
  const [submittingCheckout, setSubmittingCheckout] = useState(false);

  // Return (Check-in) Modal State
  const [checkoutToReturn, setCheckoutToReturn] = useState<ItAssetDailyCheckout | null>(null);
  const [returnCondition, setReturnCondition] = useState<ItAssetDailyCheckout['checkin_condition']>('perfeito');
  const [returnNotes, setReturnNotes] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  // Batch Return Modal State
  const [showBatchReturnModal, setShowBatchReturnModal] = useState(false);
  const [batchReturnCondition, setBatchReturnCondition] = useState<ItAssetDailyCheckout['checkin_condition']>('perfeito');
  const [batchReturnNotes, setBatchReturnNotes] = useState('');
  const [submittingBatchReturn, setSubmittingBatchReturn] = useState(false);

  // History & Inspect State
  const [historyAssetFilter, setHistoryAssetFilter] = useState<string>('todos');
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [inspectingAssetHistory, setInspectingAssetHistory] = useState<ItAsset | null>(null);

  const canManageIT = hasPermission(currentEmployee?.role, 'manage_it');

  // Load Daily Checkouts from Supabase
  const loadCheckouts = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('it_asset_daily_checkouts')
        .select('*')
        .order('checked_out_at', { ascending: false });

      if (error) {
        console.error('Erro ao carregar custódias diárias:', error);
        return;
      }

      const employeeById = new Map(employees.map((e) => [e.id, e]));
      if (currentEmployee) employeeById.set(currentEmployee.id, currentEmployee);

      const companyById = new Map(companies.map((c) => [c.id, c]));
      const assetById = new Map(
        assets.map((a) => [
          a.id,
          {
            ...a,
            company: a.company_id ? companyById.get(a.company_id) || null : null,
            current_company: a.current_company_id ? companyById.get(a.current_company_id) || null : null,
            assigned_employee: a.assigned_to ? employeeById.get(a.assigned_to) || null : null,
          },
        ])
      );

      const enriched: ItAssetDailyCheckout[] = (data || []).map((item) => {
        const asset = assetById.get(item.asset_id) || null;
        const employee = employeeById.get(item.employee_id) || null;
        const issuer = employeeById.get(item.checked_out_by) || null;
        const receiver = item.checked_in_by ? employeeById.get(item.checked_in_by) || null : null;
        const company = item.company_id ? companyById.get(item.company_id) || null : (asset?.company || null);

        return {
          ...item,
          employee,
          issuer,
          receiver,
          asset,
          company,
        };
      });

      setDailyCheckouts(enriched);
    } finally {
      setLoading(false);
    }
  }, [assets, companies, employees, currentEmployee]);

  useEffect(() => {
    void loadCheckouts();
  }, [loadCheckouts]);

  // Shared assets pool (allocation_type === 'compartilhado')
  const sharedAssets = useMemo(() => {
    return assets.filter((a) => a.allocation_type === 'compartilhado');
  }, [assets]);

  // Currently Active Checkouts (Status === 'em_uso')
  const activeCheckouts = useMemo(() => {
    return dailyCheckouts.filter((c) => c.status === 'em_uso');
  }, [dailyCheckouts]);

  // Available Shared Assets in Base (Status === 'disponivel')
  const availableSharedAssets = useMemo(() => {
    const inUseAssetIds = new Set(activeCheckouts.map((c) => c.asset_id));
    return sharedAssets.filter(
      (a) => a.status === 'disponivel' && !inUseAssetIds.has(a.id)
    );
  }, [sharedAssets, activeCheckouts]);

  // Available Stock Assets in Base (Status === 'disponivel', not assigned to term, not checked out)
  const availableStockAssets = useMemo(() => {
    const inUseAssetIds = new Set(activeCheckouts.map((c) => c.asset_id));
    return assets.filter(
      (a) => a.status === 'disponivel' && !a.assigned_to && !inUseAssetIds.has(a.id)
    );
  }, [assets, activeCheckouts]);

  // Available Fixo Assets (for quick suggestion/conversion)
  const availableFixoAssets = useMemo(() => {
    return availableStockAssets.filter((a) => (a.allocation_type || 'fixo') === 'fixo');
  }, [availableStockAssets]);

  // Handle converting fixo assets to shared pool
  const handleConvertFixoToShared = async () => {
    if (availableFixoAssets.length === 0) return;
    try {
      const ids = availableFixoAssets.map((a) => a.id);
      const { error } = await supabase
        .from('it_assets')
        .update({ allocation_type: 'compartilhado' })
        .in('id', ids);
      if (error) throw error;
      onRefreshData?.();
      await loadCheckouts();
      alert(`${ids.length} equipamento(s) foram convertidos para o Pool Compartilhado com sucesso!`);
    } catch (err: any) {
      console.error('Erro ao converter ativos:', err);
      alert('Erro ao converter equipamentos: ' + (err.message || 'Falha no banco de dados.'));
    }
  };

  // Check if checkout is overdue / overnight (checked out before today or more than 10 hours ago)
  const isOverdue = (checkedOutAtStr: string) => {
    const date = new Date(checkedOutAtStr);
    const now = new Date();
    const isSameDay =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();
    const diffHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
    return !isSameDay || diffHours >= 10;
  };

  const overdueCheckouts = useMemo(() => {
    return activeCheckouts.filter((c) => isOverdue(c.checked_out_at));
  }, [activeCheckouts]);

  const returnedTodayCount = useMemo(() => {
    const now = new Date();
    return dailyCheckouts.filter((c) => {
      if (c.status !== 'devolvido' || !c.checked_in_at) return false;
      const d = new Date(c.checked_in_at);
      return (
        d.getDate() === now.getDate() &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear()
      );
    }).length;
  }, [dailyCheckouts]);

  // Handle Quick Check-out (Retirada)
  const handleConfirmCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecipientId) {
      alert('Selecione o colaborador que está retirando o equipamento.');
      return;
    }
    if (selectedAssetIds.length === 0) {
      alert('Selecione pelo menos um equipamento disponível para retirada.');
      return;
    }

    const recipient = employees.find((emp) => emp.id === selectedRecipientId);
    const recipientCompany = recipient?.company_id ? companies.find((c) => c.id === recipient.company_id) : null;

    setSubmittingCheckout(true);
    try {
      // Ensure any fixo assets selected are automatically converted to shared
      const fixoIdsToConvert = selectedAssetIds.filter((id) => {
        const a = assets.find((item) => item.id === id);
        return a && (a.allocation_type || 'fixo') === 'fixo';
      });
      if (fixoIdsToConvert.length > 0) {
        await supabase
          .from('it_assets')
          .update({ allocation_type: 'compartilhado' })
          .in('id', fixoIdsToConvert);
      }

      if (selectedAssetIds.length === 1) {
        const { error } = await supabase.rpc('checkout_daily_asset', {
          p_asset_id: selectedAssetIds[0],
          p_employee_id: selectedRecipientId,
          p_checkout_notes: checkoutNotes.trim() || null,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.rpc('batch_checkout_daily_assets', {
          p_asset_ids: selectedAssetIds,
          p_employee_id: selectedRecipientId,
          p_checkout_notes: checkoutNotes.trim() || null,
        });
        if (error) throw error;
      }

      // Check and send inter-company notifications to managers
      for (const assetId of selectedAssetIds) {
        const asset = assets.find((a) => a.id === assetId);
        const ownerCompanyId = asset?.company_id || asset?.current_company_id;
        if (asset && ownerCompanyId && recipient?.company_id && ownerCompanyId !== recipient.company_id) {
          const ownerCompany = companies.find((c) => c.id === ownerCompanyId);
          const managersToNotify = employees.filter(
            (e) => (e.company_id === ownerCompanyId && ['admin', 'gerente', 'supervisor'].includes(e.role)) || e.role === 'admin'
          );
          if (managersToNotify.length > 0) {
            const notifs = managersToNotify.map((mgr) => ({
              employee_id: mgr.id,
              type: 'general',
              title: '🚨 Alerta: Retirada de Equipamento Inter-lojas',
              subtitle: `O ativo ${asset.asset_tag} (${asset.name}) da unidade ${ownerCompany?.name || 'sua loja'} foi retirado por ${recipient.name} (${recipientCompany?.name || 'outra filial'}).`,
              target_view: 'it_support',
              read: false,
              metadata: {
                asset_id: asset.id,
                asset_tag: asset.asset_tag,
                asset_name: asset.name,
                recipient_id: recipient.id,
                recipient_name: recipient.name,
                owner_company_id: ownerCompanyId,
                recipient_company_id: recipient.company_id,
              },
            }));
            await supabase.from('notifications').insert(notifs);
          }
        }
      }

      setShowCheckoutModal(false);
      setSelectedRecipientId('');
      setSelectedAssetIds([]);
      setCheckoutNotes('');
      setAssetSearchQuery('');
      await loadCheckouts();
      onRefreshData?.();
      alert('Retirada registrada com sucesso!');
    } catch (err: any) {
      console.error('Erro ao registrar retirada:', err);
      alert('Erro ao registrar retirada: ' + (err.message || 'Falha no banco de dados.'));
    } finally {
      setSubmittingCheckout(false);
    }
  };

  // Handle Quick Check-in (Devolução Individual)
  const handleConfirmReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutToReturn) return;

    setSubmittingReturn(true);
    try {
      const { error } = await supabase.rpc('checkin_daily_asset', {
        p_checkout_id: checkoutToReturn.id,
        p_condition: returnCondition,
        p_checkin_notes: returnNotes.trim() || null,
      });

      if (error) throw error;

      setCheckoutToReturn(null);
      setReturnCondition('perfeito');
      setReturnNotes('');
      await loadCheckouts();
      onRefreshData?.();
      alert('Devolução registrada com sucesso!');
    } catch (err: any) {
      console.error('Erro ao registrar devolução:', err);
      alert('Erro ao registrar devolução: ' + (err.message || 'Falha no banco de dados.'));
    } finally {
      setSubmittingReturn(false);
    }
  };

  // Handle Batch Return (Devolução de Todos em Lote)
  const handleConfirmBatchReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeCheckouts.length === 0) return;

    setSubmittingBatchReturn(true);
    try {
      const checkoutIds = activeCheckouts.map((c) => c.id);
      const { error } = await supabase.rpc('batch_checkin_daily_assets', {
        p_checkout_ids: checkoutIds,
        p_condition: batchReturnCondition,
        p_checkin_notes: batchReturnNotes.trim() || null,
      });

      if (error) throw error;

      setShowBatchReturnModal(false);
      setBatchReturnCondition('perfeito');
      setBatchReturnNotes('');
      await loadCheckouts();
      onRefreshData?.();
      alert(`Todos os ${checkoutIds.length} equipamentos foram devolvidos à base com sucesso!`);
    } catch (err: any) {
      console.error('Erro na devolução em lote:', err);
      alert('Erro na devolução em lote: ' + (err.message || 'Falha no banco de dados.'));
    } finally {
      setSubmittingBatchReturn(false);
    }
  };

  // Scope filter inside the checkout modal ('todos' | 'compartilhado' | 'fixo')
  const [modalAssetFilter, setModalAssetFilter] = useState<'todos' | 'compartilhado' | 'fixo'>('todos');

  // Filtered available assets in checkout modal (showing shared + all available stock assets)
  const filteredModalAvailableAssets = useMemo(() => {
    let baseList = availableStockAssets;
    if (modalAssetFilter === 'compartilhado') {
      baseList = availableSharedAssets;
    } else if (modalAssetFilter === 'fixo') {
      baseList = availableFixoAssets;
    }

    const q = assetSearchQuery.trim().toLowerCase();
    if (!q) return baseList;
    return baseList.filter(
      (a) =>
        a.asset_tag.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        (a.brand_model && a.brand_model.toLowerCase().includes(q)) ||
        (a.serial_number && a.serial_number.toLowerCase().includes(q))
    );
  }, [availableStockAssets, availableSharedAssets, availableFixoAssets, modalAssetFilter, assetSearchQuery]);

  // History filtering
  const filteredHistory = useMemo(() => {
    return dailyCheckouts.filter((c) => {
      if (historyAssetFilter !== 'todos' && c.asset_id !== historyAssetFilter) return false;
      if (historySearchQuery.trim()) {
        const q = historySearchQuery.toLowerCase();
        const matchEmp = c.employee?.name?.toLowerCase().includes(q);
        const matchTag = c.asset?.asset_tag?.toLowerCase().includes(q);
        const matchName = c.asset?.name?.toLowerCase().includes(q);
        const matchIssuer = c.issuer?.name?.toLowerCase().includes(q);
        if (!matchEmp && !matchTag && !matchName && !matchIssuer) return false;
      }
      return true;
    });
  }, [dailyCheckouts, historyAssetFilter, historySearchQuery]);

  // Format Elapsed Time (e.g. "Há 3h 15m")
  const formatElapsedTime = (dateStr: string) => {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const totalMinutes = Math.floor(diffMs / 60000);
    if (totalMinutes < 60) return `${totalMinutes} min atrás`;
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return `${hours}h ${mins}m atrás`;
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0b1428] via-[#0f1d3d] to-[#0b1428] border border-[#1e2d54] rounded-3xl p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="p-3.5 bg-blue-500/10 rounded-2xl text-blue-400 border border-blue-500/25 shadow-inner">
            <Smartphone className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-white tracking-tight">
                Controle Diário de Ativos (Pool Operacional)
              </h2>
              <span className="px-2.5 py-0.5 bg-blue-500/20 text-blue-300 text-xs font-semibold rounded-full border border-blue-500/30">
                Rotativo & Diário
              </span>
            </div>
            <p className="text-slate-400 text-xs sm:text-sm mt-1 max-w-2xl">
              Retirada e devolução rápida de celulares do estoque, coletores e notebooks em 1 a 2 cliques, com rastreabilidade do último usuário e alerta de pernoite.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => void loadCheckouts()}
            className="flex items-center gap-2 px-3.5 py-2 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 hover:text-white rounded-xl text-xs font-semibold transition-all shadow-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Atualizar
          </button>

          {canManageIT && (
            <>
              {activeCheckouts.length > 0 && (
                <button
                  onClick={() => setShowBatchReturnModal(true)}
                  className="flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 rounded-xl text-xs font-bold transition-all shadow-md"
                >
                  <Package className="w-4 h-4 text-amber-400" />
                  Devolver Todos ({activeCheckouts.length})
                </button>
              )}

              <button
                onClick={() => {
                  setAssetSearchQuery('');
                  setModalAssetFilter('todos');
                  setShowCheckoutModal(true);
                }}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30 transition-all active:scale-95 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Registrar Retirada (Check-out)
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
        <div className="bg-[#0b1428] rounded-xl sm:rounded-2xl border border-[#172545] p-2.5 sm:p-5 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider truncate">
              Disponíveis
            </span>
            <div className="p-1 sm:p-2 bg-emerald-500/10 rounded-lg sm:rounded-xl text-emerald-400 border border-emerald-500/20 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-3xl font-extrabold text-white mt-1 sm:mt-3">{availableSharedAssets.length}</p>
            <span className="text-[10px] sm:text-xs text-emerald-400/80 mt-0.5 sm:mt-1 block truncate">Prontos na base</span>
          </div>
        </div>

        <div className="bg-[#0b1428] rounded-xl sm:rounded-2xl border border-[#172545] p-2.5 sm:p-5 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider truncate">
              Em Turno
            </span>
            <div className="p-1 sm:p-2 bg-blue-500/10 rounded-lg sm:rounded-xl text-blue-400 border border-blue-500/20 shrink-0">
              <Smartphone className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-3xl font-extrabold text-white mt-1 sm:mt-3">{activeCheckouts.length}</p>
            <span className="text-[10px] sm:text-xs text-blue-400/80 mt-0.5 sm:mt-1 block truncate">Com equipe agora</span>
          </div>
        </div>

        <div className="bg-[#0b1428] rounded-xl sm:rounded-2xl border border-[#172545] p-2.5 sm:p-5 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider truncate">
              Atraso / Pernoite
            </span>
            <div className={`p-1 sm:p-2 rounded-lg sm:rounded-xl border shrink-0 ${overdueCheckouts.length > 0 ? 'bg-red-500/20 text-red-400 border-red-500/40 animate-pulse' : 'bg-slate-800/40 text-slate-500 border-slate-700'}`}>
              <AlertTriangle className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div>
            <p className={`text-xl sm:text-3xl font-extrabold mt-1 sm:mt-3 ${overdueCheckouts.length > 0 ? 'text-red-400' : 'text-slate-400'}`}>
              {overdueCheckouts.length}
            </p>
            <span className="text-[10px] sm:text-xs text-slate-400 mt-0.5 sm:mt-1 block truncate">Pendentes devolução</span>
          </div>
        </div>

        <div className="bg-[#0b1428] rounded-xl sm:rounded-2xl border border-[#172545] p-2.5 sm:p-5 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider truncate">
              Devoluções Hoje
            </span>
            <div className="p-1 sm:p-2 bg-indigo-500/10 rounded-lg sm:rounded-xl text-indigo-400 border border-indigo-500/20 shrink-0">
              <Clock className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-3xl font-extrabold text-white mt-1 sm:mt-3">{returnedTodayCount}</p>
            <span className="text-[10px] sm:text-xs text-slate-400 mt-0.5 sm:mt-1 block truncate">Recebidos hoje</span>
          </div>
        </div>
      </div>

      {/* Subtabs Switcher */}
      <div className="flex items-center justify-between border-b border-[#172545] pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveSubTab('balcao')}
            className={`pb-2.5 px-4 text-sm font-semibold border-b-2 transition-all flex items-center gap-2 ${
              activeSubTab === 'balcao'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>Balcão Operacional & Devoluções</span>
            {activeCheckouts.length > 0 && (
              <span className="px-2 py-0.5 text-xs bg-blue-600 text-white font-extrabold rounded-full">
                {activeCheckouts.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveSubTab('historico')}
            className={`pb-2.5 px-4 text-sm font-semibold border-b-2 transition-all flex items-center gap-2 ${
              activeSubTab === 'historico'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Rastreabilidade & Histórico ("Último a Usar")</span>
          </button>
        </div>
      </div>

      {/* SUBTAB 1: BALCÃO OPERACIONAL */}
      {activeSubTab === 'balcao' && (
        <div className="space-y-6">
          {/* Overdue Warning Alert Banner if any */}
          {overdueCheckouts.length > 0 && (
            <div className="bg-red-950/40 border border-red-500/40 rounded-2xl p-4 sm:p-5 flex items-start gap-4 shadow-xl">
              <div className="p-2.5 bg-red-500/20 text-red-400 rounded-xl border border-red-500/30 shrink-0 mt-0.5">
                <AlertTriangle className="w-6 h-6 animate-bounce" />
              </div>
              <div className="flex-1">
                <h4 className="text-sm font-bold text-red-200">
                  Atenção: Existem {overdueCheckouts.length} equipamento(s) pendente(s) de devolução de dias anteriores!
                </h4>
                <p className="text-xs text-red-300/80 mt-1">
                  Estes itens não foram devolvidos à base no final do turno anterior. Verifique com os colaboradores responsáveis abaixo.
                </p>
              </div>
            </div>
          )}

          {/* SECTION: APARELHOS EM POSSE AGORA */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-blue-400" />
                  Equipamentos em Operação no Momento ({activeCheckouts.length})
                </h3>
                <p className="text-xs text-slate-400">
                  Colaboradores que retiraram equipamentos hoje e ainda não devolveram à base.
                </p>
              </div>
            </div>

            {loading ? (
              <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center text-slate-400">
                Carregando custódias diárias...
              </div>
            ) : activeCheckouts.length === 0 ? (
              <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-8 text-center text-slate-400">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2 opacity-80" />
                <p className="font-semibold text-slate-200 text-sm">Todos os equipamentos estão na base!</p>
                <p className="text-xs text-slate-500 mt-1">Nenhum aparelho está em posse da equipe neste momento.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {activeCheckouts.map((checkout) => {
                  const Icon = checkout.asset ? assetIcons[checkout.asset.type] || Smartphone : Smartphone;
                  const overdue = isOverdue(checkout.checked_out_at);
                  const assetCompany = checkout.asset?.company || (checkout.asset?.company_id ? companies.find((c) => c.id === checkout.asset?.company_id) : null) || checkout.company;
                  const recipientCompany = checkout.employee?.company_id ? companies.find((c) => c.id === checkout.employee?.company_id) : null;
                  const isInterCompany = Boolean(assetCompany && recipientCompany && assetCompany.id !== recipientCompany.id);

                  return (
                    <article
                      key={checkout.id}
                      className={`bg-[#0b1428] border rounded-2xl p-5 shadow-lg space-y-4 transition-all relative ${
                        overdue
                          ? 'border-red-500/50 bg-red-950/10 shadow-red-950/20'
                          : isInterCompany
                          ? 'border-amber-500/40 bg-amber-950/10 hover:border-amber-500/60'
                          : 'border-[#172545] hover:border-blue-500/40'
                      }`}
                    >
                      <div className="absolute top-3 right-3 flex items-center gap-1.5 flex-wrap justify-end">
                        {isInterCompany && (
                          <div className="flex items-center gap-1 px-2 py-0.5 bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold rounded-full uppercase">
                            <AlertTriangle className="w-3 h-3 text-amber-400" /> Inter-lojas
                          </div>
                        )}
                        {overdue && (
                          <div className="flex items-center gap-1 px-2 py-0.5 bg-red-500/20 border border-red-500/30 text-red-300 text-[10px] font-bold rounded-full uppercase">
                            <AlertTriangle className="w-3 h-3" /> Pernoite
                          </div>
                        )}
                      </div>

                      <div className="flex items-start gap-3.5">
                        <div className="p-3 bg-[#070d1e] rounded-xl border border-[#1e2d54] text-blue-400 shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                              {checkout.asset?.asset_tag || 'PAT-???'}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {checkout.asset?.brand_model || ''}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-white truncate mt-1">
                            {checkout.asset?.name || 'Equipamento'}
                          </h4>
                          <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-medium text-slate-300 bg-[#070d1e] px-2 py-0.5 rounded-md border border-[#1e2d54] inline-flex items-center gap-1">
                              🏢 {assetCompany?.name || 'Loja não definida'}
                            </span>
                            {checkout.asset?.assigned_employee && (
                              <span className="text-[10px] font-medium text-blue-300 bg-blue-500/10 px-2 py-0.5 rounded-md border border-blue-500/20 inline-flex items-center gap-1">
                                👤 Dono: {checkout.asset.assigned_employee.name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Possession Info Box */}
                      <div className="bg-[#070d1e] rounded-xl p-3 border border-[#1e2d54] space-y-1.5 text-xs">
                        <div className="flex justify-between items-start text-slate-400">
                          <span>Em posse de:</span>
                          <span className="text-white font-bold text-right truncate max-w-[190px]">
                            {checkout.employee?.name || 'Colaborador'}
                            {recipientCompany && (
                              <span className="text-slate-400 font-normal block text-[10px]">
                                🏢 {recipientCompany.name}
                              </span>
                            )}
                          </span>
                        </div>

                        {isInterCompany && (
                          <div className="pt-1 pb-1 border-t border-[#1e2d54] text-[11px] text-amber-300 flex items-center justify-between">
                            <span>Movimentação:</span>
                            <span className="font-semibold text-amber-200">
                              {assetCompany?.name} ➔ {recipientCompany?.name}
                            </span>
                          </div>
                        )}

                        <div className="flex justify-between items-center text-slate-400">
                          <span>Horário de Retirada:</span>
                          <span className="text-blue-300 font-mono">
                            {new Date(checkout.checked_out_at).toLocaleTimeString('pt-BR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            <span className="text-slate-500">
                              ({new Date(checkout.checked_out_at).toLocaleDateString('pt-BR', {
                                day: '2-digit',
                                month: '2-digit',
                              })})
                            </span>
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-400">
                          <span>Tempo em uso:</span>
                          <span className="text-emerald-400 font-medium">
                            {formatElapsedTime(checkout.checked_out_at)}
                          </span>
                        </div>
                        {checkout.issuer && (
                          <div className="flex justify-between items-center text-slate-400">
                            <span>Entregue por:</span>
                            <span className="text-slate-300">{checkout.issuer.name}</span>
                          </div>
                        )}
                        {checkout.checkout_notes && (
                          <div className="pt-1.5 border-t border-[#1e2d54] text-slate-300 italic">
                            "{checkout.checkout_notes}"
                          </div>
                        )}
                        {isInterCompany && (
                          <div className="pt-1 text-[10px] text-amber-400/90 flex items-center gap-1 font-medium">
                            <span>🔔 Gerente da {assetCompany?.name} notificado</span>
                          </div>
                        )}
                      </div>

                      {/* Return Action Button */}
                      {canManageIT && (
                        <div className="pt-2 border-t border-[#172545] flex items-center justify-between gap-2">
                          <button
                            onClick={() => {
                              if (checkout.asset) setInspectingAssetHistory(checkout.asset);
                            }}
                            className="p-2 text-slate-400 hover:text-blue-300 hover:bg-[#121f3f] rounded-xl text-xs transition-colors"
                            title="Ver histórico do aparelho"
                          >
                            <History className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => {
                              setCheckoutToReturn(checkout);
                              setReturnCondition('perfeito');
                              setReturnNotes('');
                            }}
                            className="flex-1 flex items-center justify-center gap-2 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md transition-all"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Receber de Volta (Check-in)
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* SECTION: EQUIPAMENTOS DISPONÍVEIS NA BASE */}
          <div className="space-y-3 pt-6 border-t border-[#172545]">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Equipamentos Compartilhados Disponíveis na Base ({availableSharedAssets.length})
                </h3>
                <p className="text-xs text-slate-400">
                  Itens prontos para entrega rápida sem necessidade de assinatura individual.
                </p>
              </div>
            </div>

            {availableSharedAssets.length === 0 ? (
              <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 text-center text-slate-400 text-xs space-y-4">
                {availableFixoAssets.length > 0 ? (
                  <div className="max-w-xl mx-auto p-4 bg-gradient-to-r from-blue-950/40 via-[#0b1428] to-emerald-950/30 border border-blue-500/30 rounded-2xl text-left space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-blue-500/10 rounded-xl text-blue-400 border border-blue-500/20 shrink-0">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white">
                          Encontramos {availableFixoAssets.length} equipamento(s) disponível(is) no estoque (cadastrados como Fixos)
                        </h4>
                        <p className="text-xs text-slate-300 mt-1">
                          Esses itens estão livres para uso imediato. Você pode retirá-los diretamente pelo botão <strong>Registrar Retirada</strong> ou convertê-los agora para o Pool Compartilhado.
                        </p>
                      </div>
                    </div>
                    {canManageIT && (
                      <div className="flex items-center gap-3 pt-2">
                        <button
                          onClick={handleConvertFixoToShared}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          Converter {availableFixoAssets.length} item(ns) para Pool Compartilhado
                        </button>
                        <button
                          onClick={() => {
                            setAssetSearchQuery('');
                            setModalAssetFilter('todos');
                            setShowCheckoutModal(true);
                          }}
                          className="px-4 py-2 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-200 font-semibold text-xs rounded-xl transition-all"
                        >
                          Retirar Agora
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <p className="font-semibold text-slate-300">Nenhum equipamento compartilhado disponível na base no momento.</p>
                    <p className="text-slate-500 text-[11px] mt-1">Cadastre novos equipamentos na aba Ativos de TI ou aguarde a devolução dos itens em uso.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {availableSharedAssets.map((asset) => {
                  const Icon = assetIcons[asset.type] || Smartphone;
                  const lastCheckout = dailyCheckouts.find(
                    (c) => c.asset_id === asset.id && c.status === 'devolvido'
                  );

                  return (
                    <div
                      key={asset.id}
                      className="bg-[#0b1428] border border-[#172545] hover:border-blue-500/30 rounded-2xl p-4 shadow-sm space-y-3 transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-[#070d1e] rounded-xl border border-[#1e2d54] text-emerald-400">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-bold text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
                              {asset.asset_tag}
                            </span>
                            <span className="text-[10px] text-slate-300 bg-[#070d1e] px-1.5 py-0.5 rounded border border-[#1e2d54]">
                              🏢 {asset.company?.name || companies.find((c) => c.id === asset.company_id)?.name || 'Sem loja'}
                            </span>
                            {asset.assigned_employee && (
                              <span className="text-[10px] font-medium text-blue-300 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
                                👤 {asset.assigned_employee.name}
                              </span>
                            )}
                          </div>
                          <h5 className="text-xs font-bold text-white truncate mt-1">{asset.name}</h5>
                        </div>
                      </div>

                      <div className="bg-[#070d1e] rounded-xl p-2.5 border border-[#1e2d54] text-[11px] space-y-1 text-slate-400">
                        <div className="flex justify-between">
                          <span>Status:</span>
                          <span className="text-emerald-400 font-bold">Na Base / Livre</span>
                        </div>
                        {lastCheckout && (
                          <div className="pt-1 border-t border-[#172545]">
                            <span className="text-slate-500 block text-[10px]">Último a usar:</span>
                            <span className="text-slate-300 font-medium truncate block">
                              {lastCheckout.employee?.name || 'Colaborador'}
                            </span>
                            <span className="text-[10px] text-slate-500 block">
                              {new Date(lastCheckout.checked_in_at || lastCheckout.created_at).toLocaleDateString('pt-BR')} (
                              {conditionLabels[lastCheckout.checkin_condition]})
                            </span>
                          </div>
                        )}
                      </div>

                      {canManageIT && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setInspectingAssetHistory(asset)}
                            className="p-1.5 text-slate-400 hover:text-blue-300 hover:bg-[#121f3f] rounded-lg text-xs transition-colors"
                            title="Ver histórico de uso"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedRecipientId('');
                              setSelectedAssetIds([asset.id]);
                              setCheckoutNotes('');
                              setShowCheckoutModal(true);
                            }}
                            className="flex-1 py-1.5 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 text-xs font-bold rounded-xl transition-all text-center cursor-pointer"
                          >
                            Retirar este
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: HISTÓRICO & RASTREABILIDADE */}
      {activeSubTab === 'historico' && (
        <div className="space-y-6">
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por colaborador, patrimônio ou modelo..."
                value={historySearchQuery}
                onChange={(e) => setHistorySearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <select
                value={historyAssetFilter}
                onChange={(e) => setHistoryAssetFilter(e.target.value)}
                className="px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-blue-500 w-full md:w-auto"
              >
                <option value="todos">Todos os Equipamentos</option>
                {sharedAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.asset_tag} - {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* History List */}
          {filteredHistory.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center text-slate-400">
              <History className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="font-semibold text-slate-300">Nenhum registro de custódia encontrado.</p>
              <p className="text-xs text-slate-500 mt-1">
                Os registros de retiradas e devoluções diárias aparecerão aqui com data, hora e responsável.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#172545] bg-[#0b1428] shadow-lg">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-[#070d1e] text-[11px] uppercase tracking-wider text-slate-400 border-b border-[#172545]">
                    <tr>
                      <th className="p-4 font-semibold">Equipamento & Origem</th>
                      <th className="p-4 font-semibold">Colaborador (Usuário)</th>
                      <th className="p-4 font-semibold">Retirada (Saída)</th>
                      <th className="p-4 font-semibold">Devolução (Entrada)</th>
                      <th className="p-4 font-semibold">Condição</th>
                      <th className="p-4 font-semibold">Conferentes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#172545]">
                    {filteredHistory.map((item) => {
                      const Icon = item.asset ? assetIcons[item.asset.type] || Smartphone : Smartphone;
                      const isStillInUse = item.status === 'em_uso';
                      const assetComp = item.company || item.asset?.company || (item.asset?.company_id ? companies.find((c) => c.id === item.asset?.company_id) : null);
                      const empComp = item.employee?.company_id ? companies.find((c) => c.id === item.employee?.company_id) : null;
                      const isInter = Boolean(assetComp && empComp && assetComp.id !== empComp.id);

                      return (
                        <tr key={item.id} className="hover:bg-[#0e1a35] transition-colors">
                          <td className="p-4">
                            <div className="flex items-center gap-2.5">
                              <div className="p-2 bg-[#070d1e] rounded-lg border border-[#1e2d54] text-blue-400 shrink-0">
                                <Icon className="w-4 h-4" />
                              </div>
                              <div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-mono font-bold text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20 text-[10px]">
                                    {item.asset?.asset_tag || 'PAT-???'}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    🏢 {assetComp?.name || 'Sem loja'}
                                  </span>
                                </div>
                                <p className="font-bold text-white mt-0.5">{item.asset?.name || 'Equipamento'}</p>
                              </div>
                            </div>
                          </td>

                          <td className="p-4">
                            <div className="font-semibold text-white">{item.employee?.name || 'N/D'}</div>
                            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                              <span className="text-[10px] text-slate-400">
                                {item.employee?.role || ''} {empComp ? `• 🏢 ${empComp.name}` : ''}
                              </span>
                              {isInter && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  Inter-lojas
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="p-4">
                            <div className="text-slate-200">
                              {new Date(item.checked_out_at).toLocaleDateString('pt-BR')} às{' '}
                              <span className="font-mono font-bold text-blue-400">
                                {new Date(item.checked_out_at).toLocaleTimeString('pt-BR', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            {item.checkout_notes && (
                              <span className="text-[10px] text-slate-500 italic block mt-0.5">
                                Obs: {item.checkout_notes}
                              </span>
                            )}
                          </td>

                          <td className="p-4">
                            {isStillInUse ? (
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-blue-500/10 text-blue-400 border border-blue-500/30">
                                Em posse agora
                              </span>
                            ) : (
                              <div>
                                <div className="text-slate-200">
                                  {new Date(item.checked_in_at!).toLocaleDateString('pt-BR')} às{' '}
                                  <span className="font-mono font-bold text-emerald-400">
                                    {new Date(item.checked_in_at!).toLocaleTimeString('pt-BR', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                </div>
                                {item.checkin_notes && (
                                  <span className="text-[10px] text-slate-500 italic block mt-0.5">
                                    Obs: {item.checkin_notes}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="p-4">
                            {isStillInUse ? (
                              <span className="text-slate-500 text-[11px]">—</span>
                            ) : (
                              <span
                                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border ${
                                  conditionColors[item.checkin_condition]
                                }`}
                              >
                                {conditionLabels[item.checkin_condition]}
                              </span>
                            )}
                          </td>

                          <td className="p-4 text-[11px] text-slate-400 space-y-0.5">
                            <div>
                              <span className="text-slate-500">Entregou: </span>
                              <span className="text-slate-300">{item.issuer?.name || 'Sistema'}</span>
                            </div>
                            {item.receiver && (
                              <div>
                                <span className="text-slate-500">Recebeu: </span>
                                <span className="text-slate-300">{item.receiver.name}</span>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL: REGISTRAR RETIRADA RÁPIDA (CHECK-OUT) */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl space-y-6 animate-scaleUp my-8">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Registrar Retirada Diária de Equipamento</h3>
                  <p className="text-xs text-slate-400">
                    Selecione o colaborador e o(s) aparelho(s) que estão saindo para a operação
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCheckoutModal(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmCheckout} className="space-y-5">
              {/* Step 1: Recipient Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  1. Colaborador que está retirando *
                </label>
                <select
                  required
                  value={selectedRecipientId}
                  onChange={(e) => setSelectedRecipientId(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="">Selecione o colaborador...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.role} {emp.company_id ? `• 🏢 ${companies.find((c) => c.id === emp.company_id)?.name || ''}` : ''})
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 2: Asset Multi-Select */}
              <div>
                <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
                  <label className="block text-xs font-semibold text-slate-300">
                    2. Selecione os aparelhos disponíveis ({selectedAssetIds.length} selecionado(s)) *
                  </label>
                  <span className="text-[11px] text-emerald-400 font-medium">
                    {availableStockAssets.length} disponível(is) no total
                  </span>
                </div>

                {/* Filter Pills */}
                {availableStockAssets.length > 0 && (
                  <div className="flex items-center gap-1.5 mb-2 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setModalAssetFilter('todos')}
                      className={`px-2.5 py-1 text-[11px] rounded-lg font-medium transition-all ${
                        modalAssetFilter === 'todos'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-[#070d1e] text-slate-400 hover:text-slate-200 border border-[#1e2d54]'
                      }`}
                    >
                      Todos ({availableStockAssets.length})
                    </button>
                    {availableSharedAssets.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setModalAssetFilter('compartilhado')}
                        className={`px-2.5 py-1 text-[11px] rounded-lg font-medium transition-all ${
                          modalAssetFilter === 'compartilhado'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-[#070d1e] text-slate-400 hover:text-slate-200 border border-[#1e2d54]'
                        }`}
                      >
                        🔄 Pool ({availableSharedAssets.length})
                      </button>
                    )}
                    {availableFixoAssets.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setModalAssetFilter('fixo')}
                        className={`px-2.5 py-1 text-[11px] rounded-lg font-medium transition-all ${
                          modalAssetFilter === 'fixo'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-[#070d1e] text-slate-400 hover:text-slate-200 border border-[#1e2d54]'
                        }`}
                      >
                        📦 Estoque Fixo ({availableFixoAssets.length})
                      </button>
                    )}
                  </div>
                )}

                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Filtrar por patrimônio, nome ou modelo..."
                    value={assetSearchQuery}
                    onChange={(e) => setAssetSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="max-h-56 overflow-y-auto space-y-2 p-1 border border-[#1e2d54] rounded-2xl bg-[#070d1e]">
                  {filteredModalAvailableAssets.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-400 space-y-1">
                      {availableStockAssets.length === 0 ? (
                        <>
                          <AlertCircle className="w-6 h-6 text-amber-400 mx-auto mb-1 opacity-80" />
                          <p className="font-semibold text-slate-200">Nenhum equipamento disponível no momento.</p>
                          <p className="text-[11px] text-slate-500">
                            Verifique se os itens cadastrados estão com status <strong>"Disponível"</strong> na aba Ativos de TI.
                          </p>
                        </>
                      ) : (
                        <p>Nenhum equipamento encontrado com o filtro pesquisado.</p>
                      )}
                    </div>
                  ) : (
                    filteredModalAvailableAssets.map((asset) => {
                      const isSelected = selectedAssetIds.includes(asset.id);
                      const Icon = assetIcons[asset.type] || Smartphone;
                      const isShared = (asset.allocation_type || 'fixo') === 'compartilhado';
                      const assetStoreName = asset.company?.name || companies.find((c) => c.id === asset.company_id)?.name;

                      return (
                        <div
                          key={asset.id}
                          onClick={() => {
                            if (isSelected) {
                              setSelectedAssetIds((prev) => prev.filter((id) => id !== asset.id));
                            } else {
                              setSelectedAssetIds((prev) => [...prev, asset.id]);
                            }
                          }}
                          className={`p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-blue-600/20 border-blue-500 text-white shadow-xs'
                              : 'bg-[#0b1428] border-[#172545] hover:border-slate-600 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`p-2 rounded-lg border ${
                                isSelected
                                  ? 'bg-blue-500/20 text-blue-300 border-blue-400/40'
                                  : 'bg-[#070d1e] text-slate-400 border-[#1e2d54]'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-[10px] font-bold text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
                                  {asset.asset_tag}
                                </span>
                                <span
                                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                    isShared
                                      ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                                      : 'bg-indigo-500/10 text-indigo-300 border border-indigo-500/30'
                                  }`}
                                >
                                  {isShared ? '🔄 Pool' : '📦 Estoque Fixo'}
                                </span>
                                <h5 className="text-xs font-bold truncate">{asset.name}</h5>
                              </div>
                              <p className="text-[10px] text-slate-400 mt-0.5 truncate flex items-center gap-1">
                                <span>🏢 {assetStoreName || 'Sem loja definida'}</span>
                                {asset.brand_model && <span>• {asset.brand_model}</span>}
                              </p>
                            </div>
                          </div>

                          <div
                            className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-all shrink-0 ${
                              isSelected
                                ? 'bg-blue-600 border-blue-400 text-white'
                                : 'border-slate-600 bg-[#070d1e]'
                            }`}
                          >
                            {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Inter-Company Warning Banner in Modal */}
              {(() => {
                const recipient = employees.find((e) => e.id === selectedRecipientId);
                const recipientCompany = recipient?.company_id ? companies.find((c) => c.id === recipient.company_id) : null;
                const interCompanySelectedAssets = selectedAssetIds
                  .map((id) => assets.find((a) => a.id === id))
                  .filter((a): a is ItAsset => {
                    if (!a || !recipient?.company_id) return false;
                    const ownerCompanyId = a.company_id || a.current_company_id;
                    return Boolean(ownerCompanyId && ownerCompanyId !== recipient.company_id);
                  });

                if (interCompanySelectedAssets.length === 0) return null;

                return (
                  <div className="p-4 bg-amber-950/30 border border-amber-500/40 rounded-2xl flex items-start gap-3 text-xs text-amber-200">
                    <div className="p-2 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30 shrink-0 mt-0.5">
                      <AlertTriangle className="w-5 h-5 animate-pulse" />
                    </div>
                    <div className="space-y-1">
                      <h5 className="font-bold text-white text-sm">Saída Inter-lojas Detectada!</h5>
                      <p className="text-amber-200/90 text-xs">
                        O colaborador <strong>{recipient?.name}</strong> pertence à unidade <strong>{recipientCompany?.name || 'outra filial'}</strong>, mas está retirando item(ns) pertencente(s) a outra loja:
                      </p>
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        {interCompanySelectedAssets.map((a) => (
                          <span key={a.id} className="font-mono text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-md border border-amber-500/30">
                            {a.asset_tag} (🏢 {a.company?.name || companies.find((c) => c.id === a.company_id)?.name || 'Loja Origem'})
                          </span>
                        ))}
                      </div>
                      <p className="text-[11px] text-amber-300/90 pt-1 flex items-center gap-1">
                        🔔 <strong>Notificação Automática:</strong> Os gerentes da loja proprietária serão alertados no sistema em tempo real assim que você confirmar a retirada.
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Step 3: Optional Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  3. Observações da Retirada (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Pegou com carregador e cabo USB / Uso no estoque setor 2"
                  value={checkoutNotes}
                  onChange={(e) => setCheckoutNotes(e.target.value)}
                  className="w-full px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowCheckoutModal(false)}
                  className="px-5 py-2.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 font-medium text-xs rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingCheckout || !selectedRecipientId || selectedAssetIds.length === 0}
                  className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {submittingCheckout ? 'Registrando...' : `Confirmar Retirada (${selectedAssetIds.length} item)`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RECEBER DE VOLTA (CHECK-IN) */}
      {checkoutToReturn && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 animate-scaleUp my-8">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Receber Equipamento (Devolução)</h3>
                  <p className="text-xs text-slate-400">
                    Confirme o retorno à base e aponte o estado físico do aparelho
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCheckoutToReturn(null)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Asset & Custody Summary Box */}
            <div className="bg-[#070d1e] rounded-2xl p-4 border border-[#1e2d54] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Equipamento:</span>
                <span className="text-white font-bold">
                  {checkoutToReturn.asset?.asset_tag} - {checkoutToReturn.asset?.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Quem está devolvendo:</span>
                <span className="text-blue-300 font-semibold">{checkoutToReturn.employee?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Retirado em:</span>
                <span className="text-slate-300 font-mono">
                  {new Date(checkoutToReturn.checked_out_at).toLocaleString('pt-BR')}
                </span>
              </div>
            </div>

            <form onSubmit={handleConfirmReturn} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Estado Físico / Condição de Devolução *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'perfeito', label: '🟢 Em Perfeito Estado', desc: 'Sem danos, tela e corpo ok' },
                      { key: 'avaria', label: '🔴 Com Avaria / Dano', desc: 'Tela trincada, quebrado, etc.' },
                      { key: 'bateria_fraca', label: '🟡 Bateria Descarregada', desc: 'Precisa recarga' },
                      { key: 'outro', label: '🟣 Outro / Obs', desc: 'Com ressalvas' },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setReturnCondition(c.key)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        returnCondition === c.key
                          ? 'bg-blue-600/20 border-blue-500 text-white shadow-xs'
                          : 'bg-[#070d1e] border-[#1e2d54] text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <span className="block text-xs font-bold text-white">{c.label}</span>
                      <span className="block text-[10px] text-slate-400 mt-0.5">{c.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Observações de Devolução (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Devolvido com bateria em 20%, capa intacta."
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  className="w-full px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setCheckoutToReturn(null)}
                  className="px-5 py-2.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 font-medium text-xs rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingReturn}
                  className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {submittingReturn ? 'Registrando...' : 'Confirmar Devolução na Base'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DEVOLVER TODOS EM LOTE */}
      {showBatchReturnModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 animate-scaleUp my-8">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Devolver Todos em Lote</h3>
                  <p className="text-xs text-slate-400">
                    Encerramento rápido de turno: devolve todos os {activeCheckouts.length} equipamentos à base
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowBatchReturnModal(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmBatchReturn} className="space-y-4">
              <div className="bg-amber-950/20 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-300">
                Você está prestes a devolver <strong>{activeCheckouts.length} equipamentos</strong> de uma só vez para o status <em>Disponível na Base</em>.
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Condição Geral do Lote
                </label>
                <select
                  value={batchReturnCondition}
                  onChange={(e) => setBatchReturnCondition(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="perfeito">Todos em Perfeito Estado</option>
                  <option value="bateria_fraca">Todos Ok, necessitam recarga</option>
                  <option value="outro">Devolução de rotina com observação</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Observação do Encerramento do Turno (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Fechamento do turno da noite, armário trancado."
                  value={batchReturnNotes}
                  onChange={(e) => setBatchReturnNotes(e.target.value)}
                  className="w-full px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowBatchReturnModal(false)}
                  className="px-5 py-2.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 font-medium text-xs rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingBatchReturn}
                  className="px-6 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-amber-600/30 transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {submittingBatchReturn ? 'Devolvendo...' : `Confirmar Devolução de ${activeCheckouts.length} itens`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DRAWER / MODAL: INSPECIONAR HISTÓRICO COMPLETO DO ATIVO */}
      {inspectingAssetHistory && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl space-y-6 animate-scaleUp my-8 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                    {inspectingAssetHistory.asset_tag}
                  </span>
                  <span className="text-xs text-slate-400">Histórico Completo de Custódias Diárias</span>
                </div>
                <h3 className="text-lg font-bold text-white mt-1">{inspectingAssetHistory.name}</h3>
              </div>
              <button
                onClick={() => setInspectingAssetHistory(null)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {dailyCheckouts.filter((c) => c.asset_id === inspectingAssetHistory.id).length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-400">
                  Nenhuma retirada ou devolução registrada para este equipamento ainda.
                </p>
              ) : (
                dailyCheckouts
                  .filter((c) => c.asset_id === inspectingAssetHistory.id)
                  .map((log, idx) => (
                    <div
                      key={log.id}
                      className="bg-[#070d1e] rounded-2xl p-4 border border-[#1e2d54] space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">
                          👤 {log.employee?.name || 'Colaborador'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            log.status === 'em_uso'
                              ? 'border-blue-500/30 bg-blue-500/10 text-blue-300'
                              : conditionColors[log.checkin_condition]
                          }`}
                        >
                          {log.status === 'em_uso' ? 'Em uso no momento' : conditionLabels[log.checkin_condition]}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-slate-400 text-[11px] pt-1">
                        <div>
                          <span className="text-slate-500 block">Retirado:</span>
                          <span className="text-slate-200 font-mono">
                            {new Date(log.checked_out_at).toLocaleString('pt-BR')}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Devolvido:</span>
                          <span className="text-slate-200 font-mono">
                            {log.checked_in_at ? new Date(log.checked_in_at).toLocaleString('pt-BR') : 'Ainda em posse'}
                          </span>
                        </div>
                      </div>

                      {(log.checkout_notes || log.checkin_notes) && (
                        <div className="pt-1.5 border-t border-[#172545] text-slate-400 text-[11px]">
                          {log.checkout_notes && <p>Obs Retirada: {log.checkout_notes}</p>}
                          {log.checkin_notes && <p>Obs Devolução: {log.checkin_notes}</p>}
                        </div>
                      )}
                    </div>
                  ))
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-[#172545]">
              <button
                onClick={() => setInspectingAssetHistory(null)}
                className="px-5 py-2 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 font-medium text-xs rounded-xl transition-all"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
