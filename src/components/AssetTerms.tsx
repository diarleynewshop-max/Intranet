import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardSignature, FileText, PackageCheck, Search, RotateCcw } from 'lucide-react';
import { AssetCustodyModal, AssetTermActions } from './AssetCustodyModal';
import { IntercompanyAssetMovements } from './IntercompanyAssetMovements';
import { supabase, type Employee, type ItAsset, type ItAssetCustodyTerm } from '@/lib/supabase';

interface Props {
  currentEmployee: Employee;
  employees: Employee[];
}

const statusLabel: Record<ItAsset['status'], string> = {
  disponivel: 'Disponível',
  em_uso: 'Em uso',
  manutencao: 'Manutenção',
  descartado: 'Descartado',
};

export function AssetTerms({ currentEmployee, employees }: Props) {
  const [assets, setAssets] = useState<ItAsset[]>([]);
  const [terms, setTerms] = useState<ItAssetCustodyTerm[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [assetForTerm, setAssetForTerm] = useState<ItAsset | null>(null);
  const [returningTerm, setReturningTerm] = useState<ItAssetCustodyTerm | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [{ data: assetsData }, { data: termsData }] = await Promise.all([
      supabase.from('it_assets').select('*, assigned_employee:employees!assigned_to(*), company:companies(*)').order('created_at', { ascending: false }),
      supabase.from('it_asset_custody_terms').select('*, asset:it_assets(*), issuer:employees!issuer_employee_id(*)').order('created_at', { ascending: false }),
    ]);
    if (assetsData) setAssets(assetsData as ItAsset[]);
    if (termsData) setTerms(termsData as ItAssetCustodyTerm[]);
    setLoading(false);
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const activeTermByAsset = useMemo(() => {
    const map = new Map<string, ItAssetCustodyTerm>();
    terms.filter((term) => term.kind === 'entrega' && term.status === 'assinado').forEach((term) => map.set(term.asset_id, term));
    return map;
  }, [terms]);

  const filteredAssets = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return assets;
    return assets.filter((asset) => [asset.name, asset.asset_tag, asset.brand_model, asset.serial_number].some((value) => value?.toLowerCase().includes(query)));
  }, [assets, search]);

  const finishedTerms = useMemo(() => terms.filter((term) => term.status !== 'rascunho' && term.status !== 'cancelado'), [terms]);
  const canManageTerms = ['admin', 'gerente', 'supervisor'].includes(currentEmployee.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-3 text-blue-400"><ClipboardSignature className="h-6 w-6" /></div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Termos Patrimoniais</h1>
              <p className="mt-1 text-sm text-slate-400">Entrega, devolução, assinatura presencial e PDFs arquivados.</p>
            </div>
          </div>
        </div>
        <button onClick={() => void loadData()} className="flex items-center gap-2 rounded-xl border border-[#1e2d54] bg-[#0b1428] px-4 py-2 text-sm font-semibold text-slate-200 hover:border-blue-500/40"><RotateCcw className="h-4 w-4" />Atualizar</button>
      </div>

      <div className="rounded-2xl border border-[#172545] bg-[#0b1428] p-4">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por patrimônio, ativo, modelo ou série" className="w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] py-2.5 pl-10 pr-3 text-sm text-white" />
        </label>
      </div>

      {canManageTerms && <section className="space-y-3">
        <div><h2 className="text-lg font-bold text-white">Ativos para termo</h2><p className="text-xs text-slate-400">Use esta tela para entregar um ativo ou registrar a devolução.</p></div>
        {loading ? <div className="rounded-2xl border border-[#172545] bg-[#0b1428] p-8 text-center text-sm text-slate-400">Carregando ativos...</div> : <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{filteredAssets.map((asset) => {
          const activeTerm = activeTermByAsset.get(asset.id);
          const blocked = asset.status === 'manutencao' || asset.status === 'descartado';
          return <article key={asset.id} className="rounded-2xl border border-[#172545] bg-[#0b1428] p-5 shadow-lg">
            <div className="flex items-start justify-between gap-3"><div><span className="rounded border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-400">{asset.asset_tag}</span><h3 className="mt-2 font-bold text-white">{asset.name}</h3><p className="mt-1 text-xs text-slate-400">{asset.brand_model || 'Modelo não informado'} · {asset.serial_number || 'Série não informada'}</p></div><span className="rounded-full border border-[#1e2d54] bg-[#070d1e] px-2 py-1 text-[10px] font-bold uppercase text-slate-300">{statusLabel[asset.status]}</span></div>
            <div className="mt-4 border-t border-[#172545] pt-4">{activeTerm ? <div className="space-y-3"><p className="text-xs text-emerald-300">Em posse de {activeTerm.recipient_name}</p><div className="flex flex-wrap items-center gap-2"><AssetTermActions term={activeTerm} /><button onClick={() => { setAssetForTerm(asset); setReturningTerm(activeTerm); }} className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white">Registrar devolução</button></div></div> : <button disabled={blocked} onClick={() => { setAssetForTerm(asset); setReturningTerm(null); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"><PackageCheck className="h-4 w-4" />Entregar e gerar termo</button>}</div>
          </article>;
        })}</div>}
      </section>}

      <section className="space-y-3">
        <div><h2 className="text-lg font-bold text-white">Histórico de termos</h2><p className="text-xs text-slate-400">PDFs assinados e devoluções já registradas.</p></div>
        <div className="overflow-hidden rounded-2xl border border-[#172545] bg-[#0b1428]">{finishedTerms.length === 0 ? <p className="p-6 text-sm text-slate-400">Nenhum termo assinado ainda.</p> : finishedTerms.map((term) => <div key={term.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[#172545] p-4 last:border-0"><div><p className="font-semibold text-white">{term.kind === 'entrega' ? 'Entrega' : 'Devolução'} · {term.asset?.name || term.asset_snapshot?.name || 'Ativo'}</p><p className="mt-1 text-xs text-slate-400">{term.recipient_name} · {new Date(term.finalized_at || term.created_at).toLocaleString('pt-BR')}</p></div><AssetTermActions term={term} /></div>)}</div>
      </section>

      <section className="space-y-3">
        <div><h2 className="text-lg font-bold text-white">Acompanhamento de status</h2><p className="text-xs text-slate-400">Termos em que você é emissor, recebedor ou gerente da empresa do recebedor.</p></div>
        <div className="overflow-hidden rounded-2xl border border-[#172545] bg-[#0b1428]">{terms.length === 0 ? <p className="p-6 text-sm text-slate-400">Nenhum termo disponível para você.</p> : terms.map((term) => <div key={`status-${term.id}`} className="flex flex-wrap items-center justify-between gap-3 border-b border-[#172545] p-4 last:border-0"><div><p className="font-semibold text-white">{term.asset?.name || term.asset_snapshot?.name || 'Ativo'} · {term.recipient_name}</p><p className="mt-1 text-xs text-slate-400">{term.kind === 'entrega' ? 'Termo de entrega' : 'Termo de devolução'} · {new Date(term.finalized_at || term.created_at).toLocaleString('pt-BR')}</p></div><span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${term.status === 'devolvido' ? 'border-blue-500/30 bg-blue-500/10 text-blue-300' : term.status === 'assinado' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : term.status === 'cancelado' ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`}>{term.status === 'devolvido' ? 'Devolvido' : term.status === 'assinado' ? 'Assinado / em posse' : term.status === 'cancelado' ? 'Cancelado' : 'Rascunho'}</span></div>)}</div>
      </section>

      {canManageTerms && <IntercompanyAssetMovements assets={assets} currentEmployee={currentEmployee} onChanged={() => void loadData()} />}

      {assetForTerm && <AssetCustodyModal asset={assetForTerm} currentEmployee={currentEmployee} employees={employees} previousTerm={returningTerm} onClose={() => { setAssetForTerm(null); setReturningTerm(null); }} onDone={() => { setAssetForTerm(null); setReturningTerm(null); void loadData(); }} />}
    </div>
  );
}
