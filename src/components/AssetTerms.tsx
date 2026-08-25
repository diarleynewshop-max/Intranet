import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardSignature, History, PackageCheck, RotateCcw, Search } from 'lucide-react';
import { AssetCustodyModal, AssetTermActions } from './AssetCustodyModal';
import { IntercompanyAssetMovements } from './IntercompanyAssetMovements';
import { supabase, type Company, type Employee, type ItAsset, type ItAssetCustodyCycle, type ItAssetCustodyTerm } from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';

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
  const canManageTerms = hasPermission(currentEmployee.role, 'manage_it');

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
                      <span className="rounded-full border border-[#1e2d54] bg-[#070d1e] px-2 py-1 text-[10px] font-bold uppercase text-slate-300">{statusLabel[asset.status]}</span>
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
    </div>
  );
}
