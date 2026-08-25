import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, Check, FileWarning, Plus, X } from 'lucide-react';
import { supabase, type Company, type Employee, type ItAsset, type ItAssetCompanyMovement } from '@/lib/supabase';

interface Props { assets: ItAsset[]; currentEmployee: Employee; onChanged?: () => void; }
const labels = { emprestimo: 'Empréstimo', transferencia: 'Transferência definitiva', perda: 'Declaração de perda' };

export function IntercompanyAssetMovements({ assets, currentEmployee, onChanged }: Props) {
  const [movements, setMovements] = useState<ItAssetCompanyMovement[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [assetId, setAssetId] = useState('');
  const [kind, setKind] = useState<ItAssetCompanyMovement['movement_type']>('emprestimo');
  const [destinationId, setDestinationId] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [notes, setNotes] = useState('');
  const [boNumber, setBoNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [{ data: movementData }, { data: companyData }] = await Promise.all([
      supabase.from('it_asset_company_movements').select('*, asset:it_assets(*), owner_company:companies!owner_company_id(*), destination_company:companies!destination_company_id(*), requester:employees!requested_by(*)').order('requested_at', { ascending: false }),
      supabase.from('companies').select('*').order('name'),
    ]);
    if (movementData) setMovements(movementData as ItAssetCompanyMovement[]);
    if (companyData) setCompanies(companyData as Company[]);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const selectedAsset = assets.find((asset) => asset.id === assetId);
  const canRequest = currentEmployee.role === 'admin' || currentEmployee.role === 'gerente';
  const availableAssets = useMemo(() => assets.filter((asset) => asset.status === 'disponivel' && asset.company_id), [assets]);
  const open = () => { setError(''); setAssetId(''); setKind('emprestimo'); setDestinationId(''); setReturnDate(''); setNotes(''); setBoNumber(''); setShowForm(true); };

  const submit = async () => {
    if (!assetId) { setError('Selecione o ativo.'); return; }
    if (kind !== 'perda' && !destinationId) { setError('Selecione a empresa de destino.'); return; }
    if (kind === 'emprestimo' && !returnDate) { setError('Informe a data prevista de devolução.'); return; }
    setBusy(true); setError('');
    const { error: rpcError } = await supabase.rpc('request_asset_company_movement', {
      p_asset_id: assetId, p_movement_type: kind, p_destination_company_id: kind === 'perda' ? null : destinationId,
      p_expected_return_date: kind === 'emprestimo' ? returnDate : null, p_request_notes: notes || null, p_police_report_number: kind === 'perda' ? boNumber || null : null,
    });
    setBusy(false);
    if (rpcError) { setError(rpcError.message); return; }
    setShowForm(false); await load(); onChanged?.();
  };

  const decide = async (movement: ItAssetCompanyMovement, approved: boolean) => {
    const note = approved ? null : window.prompt('Motivo da recusa (obrigatório):');
    if (!approved && !note?.trim()) return;
    const { error: rpcError } = await supabase.rpc('decide_asset_company_movement', { p_movement_id: movement.id, p_approved: approved, p_decision_notes: note });
    if (rpcError) { alert(rpcError.message); return; }
    await load(); onChanged?.();
  };

  const registerReturn = async (movement: ItAssetCompanyMovement) => {
    if (!window.confirm('Confirmar o retorno físico do ativo à empresa proprietária?')) return;
    const { error: rpcError } = await supabase.rpc('return_asset_company_loan', { p_movement_id: movement.id });
    if (rpcError) { alert(rpcError.message); return; }
    await load(); onChanged?.();
  };

  return <section className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-white">Movimentações entre empresas</h2><p className="text-xs text-slate-400">A empresa proprietária aprova empréstimos e transferências. Perda pode registrar o número do B.O.</p></div>{canRequest && <button onClick={open} className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white"><Plus className="h-4 w-4" />Nova movimentação</button>}</div>
    <div className="overflow-hidden rounded-2xl border border-[#172545] bg-[#0b1428]">{movements.length === 0 ? <p className="p-6 text-sm text-slate-400">Nenhuma movimentação entre empresas registrada.</p> : movements.map((movement) => {
      const canApprove = currentEmployee.role === 'admin' || (currentEmployee.role === 'gerente' && currentEmployee.company_id === movement.owner_company_id);
      const canReturn = currentEmployee.role === 'admin' || (currentEmployee.role === 'gerente' && [movement.owner_company_id, movement.destination_company_id].includes(currentEmployee.company_id || ''));
      return <article key={movement.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-[#172545] p-4 last:border-0"><div><p className="font-semibold text-white">{labels[movement.movement_type]} · {movement.asset?.asset_tag || 'Ativo'}</p><p className="mt-1 text-xs text-slate-400">{movement.owner_company?.name || 'Empresa proprietária'} {movement.destination_company ? `→ ${movement.destination_company.name}` : ''} · solicitado por {movement.requester?.name || 'Usuário'}</p>{movement.expected_return_date && <p className="mt-1 text-xs text-amber-300">Devolução prevista: {new Date(`${movement.expected_return_date}T12:00:00`).toLocaleDateString('pt-BR')}</p>}{movement.police_report_number && <p className="mt-1 text-xs text-red-300">B.O.: {movement.police_report_number}</p>}</div><div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-[#1e2d54] bg-[#070d1e] px-2 py-1 text-[10px] font-bold uppercase text-slate-300">{movement.status}</span>{movement.status === 'pendente' && canApprove && <><button onClick={() => void decide(movement, true)} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white"><Check className="mr-1 inline h-3.5 w-3.5" />Aprovar</button><button onClick={() => void decide(movement, false)} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white">Recusar</button></>}{movement.status === 'aprovado' && movement.movement_type === 'emprestimo' && canReturn && <button onClick={() => void registerReturn(movement)} className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white">Registrar retorno</button>}</div></article>;
    })}</div>

    {showForm && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4"><div className="my-6 w-full max-w-xl rounded-3xl border border-[#172545] bg-[#0b1428] p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between border-b border-[#172545] pb-4"><div><h3 className="text-lg font-bold text-white">Movimentar ativo entre empresas</h3><p className="text-xs text-slate-400">A solicitação para ativo de outra loja irá ao gestor da empresa proprietária.</p></div><button onClick={() => setShowForm(false)} className="text-slate-400"><X /></button></div><div className="space-y-4"><label className="block text-xs text-slate-300">Ativo *<select value={assetId} onChange={(e) => { setAssetId(e.target.value); setDestinationId(''); }} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white"><option value="">Selecione</option>{availableAssets.map((asset) => <option key={asset.id} value={asset.id}>{asset.asset_tag} · {asset.name}</option>)}</select></label><label className="block text-xs text-slate-300">Tipo *<select value={kind} onChange={(e) => setKind(e.target.value as ItAssetCompanyMovement['movement_type'])} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white"><option value="emprestimo">Empréstimo entre empresas</option><option value="transferencia">Dar / transferir definitivamente</option><option value="perda">Declarar perda ou assalto</option></select></label>{kind !== 'perda' && <label className="block text-xs text-slate-300">Empresa de destino *<select value={destinationId} onChange={(e) => setDestinationId(e.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white"><option value="">Selecione</option>{companies.filter((company) => company.id !== selectedAsset?.company_id).map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>}{kind === 'emprestimo' && <label className="block text-xs text-slate-300">Data prevista de retorno *<input type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white" /></label>}{kind === 'perda' && <label className="block text-xs text-slate-300">Número do B.O. (se houver)<input value={boNumber} onChange={(e) => setBoNumber(e.target.value)} placeholder="Ex.: 2026-000123" className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white" /></label>}<label className="block text-xs text-slate-300">Justificativa / observações<textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 min-h-24 w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white" /></label>{kind === 'perda' && <p className="flex gap-2 rounded-xl border border-red-500/25 bg-red-950/25 p-3 text-xs text-red-200"><AlertTriangle className="h-4 w-4 shrink-0" />A perda deixa o ativo como descartado e registra a ocorrência para auditoria.</p>}{error && <p className="rounded-xl border border-red-500/30 bg-red-950/30 p-3 text-xs text-red-200">{error}</p>}<div className="flex justify-end gap-3 border-t border-[#172545] pt-4"><button onClick={() => setShowForm(false)} className="rounded-xl border border-[#1e2d54] px-4 py-2 text-sm text-slate-300">Cancelar</button><button disabled={busy} onClick={() => void submit()} className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Enviando...' : 'Enviar movimentação'}</button></div></div></div></div>}
  </section>;
}
