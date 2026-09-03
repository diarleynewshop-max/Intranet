import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardSignature, History, PackageCheck, RotateCcw, Search, Trash2, AlertTriangle, X } from 'lucide-react';
import { AssetCustodyModal, AssetTermActions } from './AssetCustodyModal';
import { IntercompanyAssetMovements } from './IntercompanyAssetMovements';
import { supabase, type Company, type Employee, type ItAsset, type ItAssetCustodyCycle, type ItAssetCustodyTerm } from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';
import { recordAuditLog } from '@/lib/audit';

interface Props {
  currentEmployee: Employee;
  employees: Employee[];
}

const statusLabel: Record<ItAsset['status'], string> = {
  disponivel: 'Disponivel',
  em_uso: 'Em uso',
  manutencao: 'Manutencao',
  descartado: 'Descartado',
};

const termStatusLabel: Record<ItAssetCustodyTerm['status'], string> = {
  rascunho: 'Rascunho',
  assinado: 'Assinado / em posse',
  devolvido: 'Devolvido',
  cancelado: 'Cancelado',
};

export function AssetTerms({ currentEmployee, employees }: Props) {
  const [assets, setAssets] = useState<ItAsset[]>([]);
  const [terms, setTerms] = useState<ItAssetCustodyTerm[]>([]);
  const [cycles, setCycles] = useState<ItAssetCustodyCycle[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [assetForTerm, setAssetForTerm] = useState<ItAsset | null>(null);
  const [cycleForReturn, setCycleForReturn] = useState<ItAssetCustodyCycle | null>(null);
  const [assetToDelete, setAssetToDelete] = useState<ItAsset | null>(null);
  const [isDeletingAsset, setIsDeletingAsset] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canManageTerms = hasPermission(currentEmployee.role, 'manage_it');
  const isTiUser = Boolean(
    /\bti\b|tecnologia|informática|informatica|suporte/i.test(
      `${currentEmployee.position || ''} ${currentEmployee.department || ''}`
    )
  );
  const isSuperAdmin = currentEmployee.role === 'admin';
  const canDeleteAsset = isSuperAdmin || isTiUser;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: companiesData }, { data: assetsData }, { data: termsData }, { data: cyclesData }] = await Promise.all([
        supabase.from('companies').select('*').order('name'),
        supabase.from('it_assets').select('*').order('created_at', { ascending: false }),
        supabase.from('it_asset_custody_terms').select('*').order('created_at', { ascending: false }),
        supabase.from('it_asset_custody_cycles').select('*').order('created_at', { ascending: false }),
      ]);

      const loadedCompanies = (companiesData || []) as Company[];
      const companyById = new Map(loadedCompanies.map((company) => [company.id, company]));
      const employeeById = new Map(employees.map((employee) => [employee.id, employee]));
      employeeById.set(currentEmployee.id, currentEmployee);
      const loadedAssets = ((assetsData || []) as ItAsset[]).map((asset) => ({
        ...asset,
        assigned_employee: asset.assigned_to ? employeeById.get(asset.assigned_to) || null : null,
        company: asset.company_id ? companyById.get(asset.company_id) || null : null,
      }));
      const assetById = new Map(loadedAssets.map((asset) => [asset.id, asset]));

      setAssets(loadedAssets);
      setCycles(((cyclesData || []) as ItAssetCustodyCycle[]).map((cycle) => ({ ...cycle, asset: assetById.get(cycle.asset_id) || null })));
      setTerms(((termsData || []) as ItAssetCustodyTerm[]).map((term) => ({ ...term, asset: assetById.get(term.asset_id) || term.asset || null })));
    } finally {
      setLoading(false);
    }
  }, [currentEmployee, employees]);

  useEffect(() => { void loadData(); }, [loadData]);

  const activeCycleByAsset = useMemo(() => {
    const map = new Map<string, ItAssetCustodyCycle>();
    cycles.filter((cycle) => cycle.status === 'em_posse').forEach((cycle) => map.set(cycle.asset_id, cycle));
    return map;
  }, [cycles]);

  const termById = useMemo(() => {
    const map = new Map<string, ItAssetCustodyTerm>();
    terms.forEach((term) => map.set(term.id, term));
    return map;
  }, [terms]);

  const filteredAssets = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return assets;
    return assets.filter((asset) => [asset.name, asset.asset_tag, asset.brand_model, asset.serial_number, asset.company?.name].some((value) => value?.toLowerCase().includes(query)));
  }, [assets, search]);

  const visibleTerms = useMemo(() => terms.filter((term) => term.status !== 'rascunho'), [terms]);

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
        const isFunctionNotFound =
          rpcError.code === 'PGRST202' ||
          rpcError.message?.toLowerCase().includes('could not find the function') ||
          rpcError.message?.toLowerCase().includes('does not exist');

        if (isFunctionNotFound) {
          const { error: directError } = await supabase
            .from('it_assets')
            .delete()
            .eq('id', asset.id);

          if (directError) throw directError;
        } else {
          throw rpcError;
        }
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-3 text-blue-400"><ClipboardSignature className="h-6 w-6" /></div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Termos Patrimoniais</h1>
            <p className="mt-1 text-sm text-slate-400">Entrega, devolucao, assinatura presencial e PDFs arquivados.</p>
          </div>
        </div>
        <button onClick={() => void loadData()} className="flex items-center gap-2 rounded-xl border border-[#1e2d54] bg-[#0b1428] px-4 py-2 text-sm font-semibold text-slate-200 hover:border-blue-500/40"><RotateCcw className="h-4 w-4" />Atualizar</button>
      </div>

      <div className="bg-gradient-to-r from-blue-950/30 via-[#0b1428] to-indigo-950/20 border border-blue-500/25 rounded-2xl p-4 sm:p-5 flex items-start gap-4 shadow-lg">
        <div className="p-2.5 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20 shrink-0 mt-0.5">
          <ClipboardSignature className="w-5 h-5" />
        </div>
        <div className="text-xs text-slate-300 space-y-1">
          <p className="font-bold text-white text-sm">
            Termos Formais de Custódia (Uso Fixo & Individual)
          </p>
          <p className="text-slate-400 leading-relaxed">
            Esta tela é voltada para a geração de <strong>Termos Jurídicos e Cautelas</strong> (com fotos do equipamento, assinatura presencial e PDF arquivado). Para aparelhos rotativos de uso diário (celulares do estoque, coletores e notebooks operacionais), utilize a aba <strong>TI & Suporte &gt; Controle Diário</strong> para retiradas e devoluções ágeis.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#172545] bg-[#0b1428] p-4">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por patrimônio, ativo, modelo, série ou loja..." className="w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] py-2.5 pl-10 pr-3 text-sm text-white" />
        </label>
      </div>

      {canManageTerms && (
        <section className="space-y-3">
          <div><h2 className="text-lg font-bold text-white">Ativos para termo</h2><p className="text-xs text-slate-400">A entrega e a devolução geram documento formal com validade jurídica e assinatura.</p></div>
          {loading ? (
            <div className="rounded-2xl border border-[#172545] bg-[#0b1428] p-8 text-center text-sm text-slate-400">Carregando ativos...</div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredAssets.map((asset) => {
                const activeCycle = activeCycleByAsset.get(asset.id);
                const deliveryTerm = activeCycle?.delivery_term_id ? termById.get(activeCycle.delivery_term_id) : null;
                const blocked = asset.status === 'manutencao' || asset.status === 'descartado';
                return (
                  <article key={asset.id} className="rounded-2xl border border-[#172545] bg-[#0b1428] p-5 shadow-lg">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="rounded border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-400">{asset.asset_tag}</span>
                        <h3 className="mt-2 font-bold text-white">{asset.name}</h3>
                        <p className="mt-1 text-xs text-slate-400">{asset.brand_model || 'Modelo nao informado'} - {asset.serial_number || 'Serie nao informada'}</p>
                        <p className="mt-1 text-xs text-blue-300">{asset.company?.name || 'Loja nao informada'}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-[#1e2d54] bg-[#070d1e] px-2 py-1 text-[10px] font-bold uppercase text-slate-300">{statusLabel[asset.status]}</span>
                        {canDeleteAsset && (
                          <button
                            type="button"
                            onClick={() => { setDeleteError(null); setAssetToDelete(asset); }}
                            title="Excluir dispositivo (TI / Super Admin)"
                            className="p-1 text-slate-400 hover:text-red-400 hover:bg-red-500/15 rounded-lg transition-all border border-transparent hover:border-red-500/30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-4 border-t border-[#172545] pt-4">
                      {activeCycle ? (
                        <div className="space-y-3">
                          <p className="text-xs text-emerald-300">Em posse de {activeCycle.recipient_name}</p>
                          <div className="flex flex-wrap items-center gap-2">
                            {deliveryTerm && <AssetTermActions term={deliveryTerm} />}
                            <button onClick={() => { setAssetForTerm(asset); setCycleForReturn(activeCycle); }} className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white">Registrar devolucao</button>
                          </div>
                        </div>
                      ) : (
                        <button disabled={blocked || asset.status !== 'disponivel'} onClick={() => { setAssetForTerm(asset); setCycleForReturn(null); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"><PackageCheck className="h-4 w-4" />Entregar e gerar termo</button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center gap-2"><History className="h-4 w-4 text-blue-300" /><div><h2 className="text-lg font-bold text-white">Historico de termos</h2><p className="text-xs text-slate-400">PDFs assinados e devolucoes ja registradas.</p></div></div>
        <div className="overflow-hidden rounded-2xl border border-[#172545] bg-[#0b1428]">
          {visibleTerms.length === 0 ? (
            <p className="p-6 text-sm text-slate-400">Nenhum termo disponivel para voce.</p>
          ) : visibleTerms.map((term) => (
            <div key={term.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[#172545] p-4 last:border-0">
              <div>
                <p className="font-semibold text-white">{term.kind === 'entrega' ? 'Entrega' : 'Devolucao'} - {term.asset?.name || term.asset_snapshot?.name || 'Ativo'}</p>
                <p className="mt-1 text-xs text-slate-400">{term.recipient_name} - {new Date(term.finalized_at || term.created_at).toLocaleString('pt-BR')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${term.status === 'devolvido' ? 'border-blue-500/30 bg-blue-500/10 text-blue-300' : term.status === 'assinado' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : term.status === 'cancelado' ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`}>{termStatusLabel[term.status]}</span>
                <AssetTermActions term={term} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {canManageTerms && <IntercompanyAssetMovements assets={assets} currentEmployee={currentEmployee} onChanged={() => void loadData()} />}

      {assetForTerm && <AssetCustodyModal asset={assetForTerm} currentEmployee={currentEmployee} employees={employees} custodyCycle={cycleForReturn} onClose={() => { setAssetForTerm(null); setCycleForReturn(null); }} onDone={() => { setAssetForTerm(null); setCycleForReturn(null); void loadData(); }} />}

      {/* Modal de Confirmação de Exclusão de Dispositivo */}
      {assetToDelete && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-red-500/30 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 animate-scaleUp">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-red-500/15 border border-red-500/30 rounded-2xl flex items-center justify-center text-red-400 shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-bold text-white">Excluir Dispositivo de TI</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Ação restrita à equipe de TI e Administradores.
                </p>
              </div>
              <button
                type="button"
                onClick={() => { setAssetToDelete(null); setDeleteError(null); }}
                disabled={isDeletingAsset}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#070d1e] rounded-2xl p-4 border border-[#1e2d54] space-y-2 text-xs">
              <div className="flex justify-between items-center pb-2 border-b border-[#172545]">
                <span className="text-slate-400">Patrimônio:</span>
                <span className="font-mono font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                  {assetToDelete.asset_tag}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Nome / Identificação:</span>
                <span className="text-white font-semibold">{assetToDelete.name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Modelo:</span>
                <span className="text-slate-300">{assetToDelete.brand_model || 'Não informado'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Nº de Série:</span>
                <span className="text-slate-300 font-mono">{assetToDelete.serial_number || 'Não informado'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Loja / Empresa:</span>
                <span className="text-slate-300 font-medium">{assetToDelete.company?.name || 'Não informada'}</span>
              </div>
            </div>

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
                onClick={() => { setAssetToDelete(null); setDeleteError(null); }}
                disabled={isDeletingAsset}
                className="px-4 py-2.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 text-xs font-semibold rounded-xl transition-all cursor-pointer"
              >
                Cancelar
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
