import { useMemo, useState } from 'react';
import { CheckCircle2, Download, FileText, ImagePlus, Printer, ShieldCheck, X } from 'lucide-react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { supabase, type Employee, type ItAsset, type ItAssetCustodyCycle, type ItAssetCustodyTerm } from '@/lib/supabase';
import { SignaturePad } from './SignaturePad';

type EvidenceMap = Record<string, File | null>;
type AssetDetails = { brand_model: string; serial_number: string; imei: string; serial_not_applicable: boolean; asset_metadata: Record<string, unknown> };
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const onlyDigits = (value: string) => value.replace(/\D/g, '');
const assetTypeLabel: Record<ItAsset['type'], string> = { notebook: 'Notebook', desktop: 'Desktop', monitor: 'Monitor', celular: 'Celular', chip: 'Chip', impressora: 'Impressora', rede: 'Equipamento de rede', ferramenta: 'Ferramenta', chave: 'Chave', outro: 'Outro ativo' };
const photoRequirements: Record<ItAsset['type'], Array<{ key: string; label: string }>> = {
  notebook: [{ key: 'aberto', label: 'Notebook aberto' }, { key: 'tampa_superior', label: 'Tampa superior fechada' }, { key: 'parte_inferior', label: 'Parte inferior fechada' }, { key: 'ligado', label: 'Notebook ligado' }],
  celular: [{ key: 'frente', label: 'Frente' }, { key: 'traseira', label: 'Traseira' }, { key: 'ligado', label: 'Celular ligado' }],
  monitor: [{ key: 'identificacao', label: 'Monitor identificado' }, { key: 'ligado', label: 'Monitor funcionando' }],
  desktop: [{ key: 'identificacao', label: 'Desktop identificado' }, { key: 'ligado', label: 'Desktop funcionando' }],
  impressora: [{ key: 'identificacao', label: 'Impressora identificada' }, { key: 'ligado', label: 'Impressora/teste funcionando' }],
  rede: [{ key: 'identificacao', label: 'Equipamento identificado' }], ferramenta: [{ key: 'identificacao', label: 'Ferramenta identificada' }], chip: [], chave: [], outro: [],
};

function validCpf(value: string) {
  const cpf = onlyDigits(value);
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return false;
  let sum = 0;
  for (let index = 0; index < 9; index += 1) sum += Number(cpf[index]) * (10 - index);
  let digit = (sum * 10) % 11;
  if (digit === 10) digit = 0;
  if (digit !== Number(cpf[9])) return false;
  sum = 0;
  for (let index = 0; index < 10; index += 1) sum += Number(cpf[index]) * (11 - index);
  digit = (sum * 10) % 11;
  return (digit === 10 ? 0 : digit) === Number(cpf[10]);
}

function dataUrlToBlob(value: string) {
  const [header, payload] = value.split(',');
  const bytes = Uint8Array.from(atob(payload), (letter) => letter.charCodeAt(0));
  return new Blob([bytes], { type: header.match(/data:(.*?);/)?.[1] || 'image/png' });
}

async function sha256(blob: Blob) {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function normalizeImage(file: File) {
  if (file.type !== 'image/webp') return file;
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error('Não foi possível converter a foto.')), 'image/png'));
  return new File([blob], `${file.name}.png`, { type: 'image/png' });
}

function companyName(asset: ItAsset) { return asset.company?.legal_name || asset.company?.name || 'Empresa não identificada'; }

async function createArchivedPdf(args: { termId: string; asset: ItAsset; kind: 'entrega' | 'devolucao'; recipientName: string; recipientCpf: string; issuer: Employee; details: AssetDetails; accessories: string[]; notes: string; signature: string; photos: Array<{ label: string; file: File }> }) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const blue = rgb(0.05, 0.2, 0.45); const ink = rgb(0.12, 0.16, 0.24);
  const page = pdf.addPage([595, 842]); let y = 800;
  const write = (value: string, size = 9, font = regular) => {
    const words = value.split(/\s+/); let current = '';
    for (const word of words) { const candidate = `${current} ${word}`.trim(); if (font.widthOfTextAtSize(candidate, size) > 515 && current) { page.drawText(current, { x: 40, y, size, font, color: ink }); y -= size + 5; current = word; } else current = candidate; }
    if (current) { page.drawText(current, { x: 40, y, size, font, color: ink }); y -= size + 5; }
  };
  page.drawText(`TERMO DE ${args.kind === 'entrega' ? 'RESPONSABILIDADE E ENTREGA' : 'DEVOLUÇÃO'} DE ATIVO`, { x: 40, y, size: 15, font: bold, color: blue }); y -= 26;
  write(`Identificador do registro: ${args.termId}`, 8);
  write(`Empresa proprietária/local: ${companyName(args.asset)}`, 9, bold);
  write(`Ativo: ${args.asset.name} (${assetTypeLabel[args.asset.type]})`, 10, bold);
  write(`Patrimônio: ${args.asset.asset_tag} | Modelo: ${args.details.brand_model || 'Não informado'} | Série: ${args.details.serial_number || 'Não possui'}`);
  if (args.details.imei) write(`IMEI: ${args.details.imei}`);
  const metadata = args.details.asset_metadata;
  if (args.asset.type === 'chip') write(`Operadora: ${String(metadata.carrier || '')} | Linha: ${String(metadata.line_number || '')} | ICCID: ${args.details.serial_number}`);
  if (args.asset.type === 'chave') write(`Chave: ${String(metadata.key_code || '')} | Quantidade: ${String(metadata.key_quantity || '')}`);
  y -= 3;
  write(`${args.kind === 'entrega' ? 'Recebedor' : 'Devolvente'}: ${args.recipientName} | CPF: ${args.recipientCpf}`, 9, bold);
  write(`${args.kind === 'entrega' ? 'Responsável pela entrega' : 'Conferente da devolução'}: ${args.issuer.name}`);
  write(`Acessórios: ${args.accessories.length ? args.accessories.join(', ') : 'Nenhum informado'}`);
  if (args.notes) write(`Condição e observações: ${args.notes}`);
  y -= 4;
  write(args.kind === 'entrega' ? 'Declaro que recebi o ativo acima identificado, nas condições registradas, para uso autorizado. Comprometo-me a guardá-lo, não emprestá-lo a terceiros, comunicar imediatamente dano, perda, furto ou acesso indevido e devolvê-lo quando solicitado. Eventual responsabilização será apurada conforme a legislação aplicável; este termo não autoriza desconto automático em salário.' : 'Declaro que devolvo o ativo acima identificado nas condições registradas. A conferência foi realizada presencialmente e qualquer apuração posterior será tratada em procedimento próprio, sem alteração deste documento assinado.', 8);
  const signature = dataUrlToBlob(args.signature); const signatureImage = await pdf.embedPng(await signature.arrayBuffer());
  page.drawText('Assinatura presencial do titular:', { x: 40, y: 130, size: 9, font: bold, color: ink });
  page.drawImage(signatureImage, { x: 40, y: 63, width: 190, height: 55 });
  page.drawText(`Gerado em ${new Date().toLocaleString('pt-BR')} · versão 2026.08.25`, { x: 40, y: 38, size: 8, font: regular, color: rgb(0.35, 0.4, 0.5) });
  for (let start = 0; start < args.photos.length; start += 4) {
    const photoPage = pdf.addPage([595, 842]); photoPage.drawText('EVIDÊNCIAS FOTOGRÁFICAS', { x: 40, y: 800, size: 15, font: bold, color: blue });
    const slice = args.photos.slice(start, start + 4);
    for (let index = 0; index < slice.length; index += 1) {
      const photo = slice[index]; const imageFile = await normalizeImage(photo.file); const bytes = await imageFile.arrayBuffer(); const image = imageFile.type === 'image/jpeg' ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
      const column = index % 2; const row = Math.floor(index / 2); const x = 40 + column * 270; const top = 750 - row * 350; const ratio = Math.min(240 / image.width, 280 / image.height);
      photoPage.drawText(photo.label, { x, y: top + 10, size: 9, font: bold, color: ink }); photoPage.drawImage(image, { x, y: top - image.height * ratio, width: image.width * ratio, height: image.height * ratio });
    }
  }
  return new Blob([await pdf.save() as BlobPart], { type: 'application/pdf' });
}

interface Props { asset: ItAsset; currentEmployee: Employee; employees: Employee[]; custodyCycle?: ItAssetCustodyCycle | null; onClose: () => void; onDone: () => void; }

export function AssetCustodyModal({ asset, currentEmployee, employees, custodyCycle, onClose, onDone }: Props) {
  const kind = custodyCycle ? 'devolucao' : 'entrega'; const isReturn = kind === 'devolucao'; const requirements = photoRequirements[asset.type];
  const [recipientMode, setRecipientMode] = useState<'employee' | 'manual'>(custodyCycle?.recipient_employee_id ? 'employee' : 'manual');
  const [employeeId, setEmployeeId] = useState(custodyCycle?.recipient_employee_id || ''); const [name, setName] = useState(custodyCycle?.recipient_name || ''); const [cpf, setCpf] = useState(custodyCycle?.recipient_cpf || '');
  const [details, setDetails] = useState<AssetDetails>({ brand_model: asset.brand_model || '', serial_number: asset.serial_number || '', imei: asset.imei || '', serial_not_applicable: false, asset_metadata: { ...(asset.asset_metadata || {}) } });
  const [accessories, setAccessories] = useState<string[]>([]); const [accessoryInput, setAccessoryInput] = useState(''); const [notes, setNotes] = useState(''); const [signature, setSignature] = useState(''); const [witnessed, setWitnessed] = useState(false); const [photos, setPhotos] = useState<EvidenceMap>({}); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  const selectedEmployee = useMemo(() => employees.find((employee) => employee.id === employeeId), [employees, employeeId]);
  const updateMetadata = (key: string, value: string | number) => setDetails((current) => ({ ...current, asset_metadata: { ...current.asset_metadata, [key]: value } }));
  const updateDetail = <Key extends keyof AssetDetails>(key: Key, value: AssetDetails[Key]) => setDetails((current) => ({ ...current, [key]: value }));
  const addAccessory = () => { const item = accessoryInput.trim(); if (!item || accessories.includes(item)) return; setAccessories((current) => [...current, item]); setAccessoryInput(''); };
  const changePhoto = (key: string, file: File | null) => { if (!file) return; if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > MAX_FILE_SIZE) { setError('Use foto JPG, PNG ou WebP de até 10 MB.'); return; } setError(''); setPhotos((current) => ({ ...current, [key]: file })); };
  const validate = () => {
    const recipientName = isReturn ? custodyCycle?.recipient_name || '' : recipientMode === 'employee' ? selectedEmployee?.name || '' : name.trim(); const recipientCpf = isReturn ? custodyCycle?.recipient_cpf || '' : onlyDigits(cpf);
    if (!recipientName || !validCpf(recipientCpf)) return 'Informe nome e CPF válido do recebedor.';
    if (!witnessed || !signature) return 'Confirme a identificação presencial e salve a assinatura.';
    if (requirements.some((item) => !photos[item.key])) return 'Envie todas as fotos obrigatórias para este ativo.';
    if (!notes.trim()) return `Descreva a condição ${isReturn ? 'final' : 'inicial'} do ativo.`;
    if (!isReturn && ['notebook', 'celular'].includes(asset.type) && (!details.brand_model.trim() || !details.serial_number.trim())) return 'Modelo e número de série são obrigatórios.';
    if (!isReturn && asset.type === 'celular' && !details.imei.trim()) return 'IMEI é obrigatório para celular.';
    if (!isReturn && asset.type === 'chip' && (!details.serial_number.trim() || !String(details.asset_metadata.carrier || '').trim() || !String(details.asset_metadata.line_number || '').trim())) return 'Informe ICCID, operadora e número da linha.';
    if (!isReturn && asset.type === 'chave' && (!String(details.asset_metadata.key_code || '').trim() || Number(details.asset_metadata.key_quantity || 0) < 1)) return 'Informe código/descrição e quantidade das chaves.';
    if (!isReturn && ['monitor', 'desktop', 'impressora', 'rede', 'ferramenta'].includes(asset.type) && (!details.brand_model.trim() || (!details.serial_number.trim() && !details.serial_not_applicable))) return 'Informe modelo e número de série, ou marque que não possui série.';
    return null;
  };
  const save = async () => {
    const validationError = validate(); if (validationError) { setError(validationError); return; }
    const recipientName = isReturn ? custodyCycle?.recipient_name || '' : recipientMode === 'employee' ? selectedEmployee?.name || '' : name.trim(); const recipientCpf = isReturn ? custodyCycle?.recipient_cpf || '' : onlyDigits(cpf);
    setSaving(true); setError(''); let draftId: string | null = null;
    try {
      const { data: draft, error: startError } = await supabase.rpc('start_asset_custody_term', { p_asset_id: asset.id, p_kind: kind, p_custody_cycle_id: custodyCycle?.id || null, p_recipient_employee_id: isReturn ? custodyCycle?.recipient_employee_id || null : recipientMode === 'employee' ? employeeId : null, p_recipient_name: recipientName, p_recipient_cpf: recipientCpf, p_asset_details: details, p_accessories: accessories, p_condition_notes: notes || null, p_declaration_confirmed: witnessed });
      if (startError) throw startError;
      const term = draft as ItAssetCustodyTerm; draftId = term.id; const uploaded: Array<{ label: string; path: string; mime_type: string; file: File }> = [];
      for (const requirement of requirements) { const file = photos[requirement.key]!; const extension = file.name.split('.').pop() || 'jpg'; const path = `${term.id}/evidence/${requirement.key}.${extension}`; const { error: uploadError } = await supabase.storage.from('private-asset-terms').upload(path, file, { contentType: file.type }); if (uploadError) throw uploadError; uploaded.push({ label: requirement.key, path, mime_type: file.type, file }); }
      const signaturePath = `${term.id}/signature.png`; const { error: signatureError } = await supabase.storage.from('private-asset-terms').upload(signaturePath, dataUrlToBlob(signature), { contentType: 'image/png' }); if (signatureError) throw signatureError;
      const pdf = await createArchivedPdf({ termId: term.id, asset, kind, recipientName, recipientCpf, issuer: currentEmployee, details, accessories, notes, signature, photos: uploaded.map((item) => ({ label: requirements.find((requirement) => requirement.key === item.label)?.label || item.label, file: item.file })) });
      const pdfPath = `${term.id}/termo-${kind}.pdf`; const { error: pdfError } = await supabase.storage.from('private-asset-terms').upload(pdfPath, pdf, { contentType: 'application/pdf' }); if (pdfError) throw pdfError;
      const { error: finalizeError } = await supabase.rpc('finalize_asset_custody_term', { p_term_id: term.id, p_signature_path: signaturePath, p_pdf_path: pdfPath, p_pdf_hash: await sha256(pdf), p_evidences: uploaded.map(({ label, path, mime_type }) => ({ label, path, mime_type })) }); if (finalizeError) throw finalizeError;
      onDone();
    } catch (caught: any) { setError(caught.message || 'Não foi possível salvar o termo.'); if (draftId) await supabase.rpc('cancel_asset_custody_draft', { p_term_id: draftId }); } finally { setSaving(false); }
  };
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6"><div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#172545] bg-[#0b1428] shadow-2xl sm:max-h-[calc(100dvh-3rem)]"><header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#172545] p-4 sm:p-6"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-400">{isReturn ? 'Devolução presencial' : 'Novo termo de entrega'}</p><h2 className="mt-1 text-lg font-bold text-white">{asset.asset_tag} · {asset.name}</h2><p className="mt-1 text-xs text-slate-400">{assetTypeLabel[asset.type]} · {companyName(asset)}</p></div><button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-[#121f3f] hover:text-white" aria-label="Fechar"><X /></button></header><main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6"><div className="space-y-6 text-sm">
    <section className="rounded-2xl border border-[#1e2d54] bg-[#070d1e] p-4"><div className="mb-3 flex items-center gap-2"><FileText className="h-4 w-4 text-blue-400" /><h3 className="font-bold text-white">1. Identificação do ativo</h3></div><div className="grid gap-3 md:grid-cols-3"><label className="text-xs text-slate-300">Tipo<input disabled value={assetTypeLabel[asset.type]} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-slate-300" /></label>{asset.type !== 'chave' && <label className="text-xs text-slate-300">{asset.type === 'chip' ? 'ICCID' : 'Marca / modelo'}<input disabled={isReturn} value={asset.type === 'chip' ? details.serial_number : details.brand_model} onChange={(event) => asset.type === 'chip' ? updateDetail('serial_number', event.target.value) : updateDetail('brand_model', event.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label>}{asset.type !== 'chip' && asset.type !== 'chave' && <label className="text-xs text-slate-300">Número de série<input disabled={isReturn || details.serial_not_applicable} value={details.serial_number} onChange={(event) => updateDetail('serial_number', event.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label>}</div>{!isReturn && ['monitor', 'desktop', 'impressora', 'rede', 'ferramenta'].includes(asset.type) && <label className="mt-3 flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={details.serial_not_applicable} onChange={(event) => updateDetail('serial_not_applicable', event.target.checked)} />Este ativo não possui número de série.</label>}{asset.type === 'celular' && <label className="mt-3 block text-xs text-slate-300">IMEI *<input disabled={isReturn} value={details.imei} onChange={(event) => updateDetail('imei', event.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label>}{asset.type === 'chip' && <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs text-slate-300">Operadora *<input disabled={isReturn} value={String(details.asset_metadata.carrier || '')} onChange={(event) => updateMetadata('carrier', event.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label><label className="text-xs text-slate-300">Número da linha *<input disabled={isReturn} value={String(details.asset_metadata.line_number || '')} onChange={(event) => updateMetadata('line_number', event.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label></div>}{asset.type === 'chave' && <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs text-slate-300">Código / descrição *<input disabled={isReturn} value={String(details.asset_metadata.key_code || '')} onChange={(event) => updateMetadata('key_code', event.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label><label className="text-xs text-slate-300">Quantidade *<input disabled={isReturn} type="number" min="1" value={String(details.asset_metadata.key_quantity || '')} onChange={(event) => updateMetadata('key_quantity', Number(event.target.value))} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label></div>}</section>
    <section className="rounded-2xl border border-[#1e2d54] p-4"><h3 className="mb-3 font-bold text-white">2. {isReturn ? 'Pessoa que devolve' : 'Pessoa que recebe'}</h3>{isReturn ? <div className="rounded-xl border border-blue-500/25 bg-blue-950/20 p-3"><p className="font-semibold text-blue-100">{custodyCycle?.recipient_name}</p><p className="mt-1 text-xs text-blue-200">Recebedor original bloqueado para preservar a cadeia de custódia.</p></div> : <><div className="mb-3 flex flex-wrap gap-4 text-xs"><label className="flex items-center gap-2"><input type="radio" checked={recipientMode === 'employee'} onChange={() => setRecipientMode('employee')} />Colaborador do Órbita</label><label className="flex items-center gap-2"><input type="radio" checked={recipientMode === 'manual'} onChange={() => setRecipientMode('manual')} />Nome + CPF manual</label></div>{recipientMode === 'employee' ? <select value={employeeId} onChange={(event) => { setEmployeeId(event.target.value); const person = employees.find((employee) => employee.id === event.target.value); if (person) setName(person.name); }} className="w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white"><option value="">Selecione o colaborador</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select> : <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nome completo" className="w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white" />}<label className="mt-3 block text-xs text-slate-300">CPF do recebedor *<input value={cpf} onChange={(event) => setCpf(onlyDigits(event.target.value).slice(0, 11))} placeholder="Somente números" className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white" /></label></>}</section>
    {requirements.length > 0 && <section className="rounded-2xl border border-blue-500/25 bg-blue-950/20 p-4"><div className="mb-3 flex items-center gap-2"><ImagePlus className="h-4 w-4 text-blue-300" /><h3 className="font-bold text-blue-100">3. Fotos obrigatórias</h3></div><div className="grid gap-3 sm:grid-cols-2">{requirements.map((requirement) => <label key={requirement.key} className="rounded-xl border border-[#1e2d54] bg-[#070d1e] p-3 text-xs text-slate-200"><span className="mb-2 block font-semibold">{requirement.label} *</span><input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => changePhoto(requirement.key, event.target.files?.[0] || null)} />{photos[requirement.key] && <span className="mt-2 flex items-center gap-1 text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" />{photos[requirement.key]?.name}</span>}</label>)}</div></section>}
    <section className="rounded-2xl border border-[#1e2d54] p-4"><h3 className="mb-3 font-bold text-white">4. Acessórios e condição {isReturn ? 'final' : 'inicial'}</h3><div className="flex gap-2"><input value={accessoryInput} onChange={(event) => setAccessoryInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addAccessory(); } }} placeholder="Ex.: carregador" className="min-w-0 flex-1 rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white" /><button type="button" onClick={addAccessory} className="rounded-xl border border-blue-500/40 px-3 text-xs font-bold text-blue-300">Adicionar</button></div>{accessories.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{accessories.map((item) => <button type="button" key={item} onClick={() => setAccessories((current) => current.filter((value) => value !== item))} className="rounded-full border border-[#1e2d54] bg-[#070d1e] px-2.5 py-1 text-xs text-slate-200">{item} ×</button>)}</div>}<label className="mt-3 block text-xs text-slate-300">Condição e observações *<textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={isReturn ? 'Descreva a condição final e itens conferidos.' : 'Descreva a condição inicial do ativo.'} className="mt-1 min-h-24 w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white" /></label></section>
    <section className="rounded-2xl border border-amber-500/25 bg-amber-950/20 p-4"><h3 className="mb-3 font-bold text-amber-100">5. Confirmação presencial</h3><label className="flex items-start gap-2 text-xs text-amber-100"><input type="checkbox" checked={witnessed} onChange={(event) => setWitnessed(event.target.checked)} className="mt-0.5" />Confirmo que identifiquei a pessoa e colhi esta assinatura presencialmente.</label><div className="mt-4 rounded-xl border border-[#1e2d54] bg-[#070d1e] p-3"><p className="mb-2 text-xs font-semibold text-slate-300">Assinatura presencial *</p><SignaturePad compact onSave={setSignature} onCancel={() => setSignature('')} />{signature && <p className="mt-2 text-xs text-emerald-400">Assinatura capturada e pronta para arquivamento.</p>}</div></section>{error && <p className="rounded-xl border border-red-500/30 bg-red-950/30 p-3 text-xs text-red-200">{error}</p>}
  </div></main><footer className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-[#172545] bg-[#0b1428] p-4 sm:px-6"><button type="button" onClick={onClose} className="rounded-xl border border-[#1e2d54] px-4 py-2.5 text-sm text-slate-300">Cancelar</button><button type="button" disabled={saving} onClick={() => void save()} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"><ShieldCheck className="h-4 w-4" />{saving ? 'Gerando PDF e arquivando...' : isReturn ? 'Assinar devolução e arquivar' : 'Assinar entrega e arquivar'}</button></footer></div></div>;
}

async function openTermPdf(term: ItAssetCustodyTerm, print = false, download = false) {
  if (!term.pdf_path) return;
  const { data, error } = await supabase.storage.from('private-asset-terms').createSignedUrl(term.pdf_path, 60);
  if (error || !data?.signedUrl) { alert('Não foi possível abrir o PDF arquivado.'); return; }
  if (download) { const anchor = document.createElement('a'); anchor.href = data.signedUrl; anchor.download = `termo-${term.id}.pdf`; document.body.appendChild(anchor); anchor.click(); anchor.remove(); return; }
  const tab = window.open(data.signedUrl, '_blank', 'noopener,noreferrer'); if (print && tab) window.setTimeout(() => tab.print(), 1800);
}

export function AssetTermActions({ term, compact = false }: { term: ItAssetCustodyTerm; compact?: boolean }) {
  return <div className="flex flex-wrap gap-2"><button type="button" onClick={() => void openTermPdf(term)} className="flex items-center gap-1.5 rounded-lg border border-[#1e2d54] px-2.5 py-2 text-xs font-semibold text-blue-300"><FileText className="h-3.5 w-3.5" />{compact ? '' : 'Visualizar'}</button><button type="button" onClick={() => void openTermPdf(term, true)} className="flex items-center gap-1.5 rounded-lg border border-[#1e2d54] px-2.5 py-2 text-xs font-semibold text-blue-300"><Printer className="h-3.5 w-3.5" />{compact ? '' : 'Imprimir'}</button><button type="button" onClick={() => void openTermPdf(term, false, true)} className="flex items-center gap-1.5 rounded-lg border border-[#1e2d54] px-2.5 py-2 text-xs font-semibold text-blue-300"><Download className="h-3.5 w-3.5" />{compact ? '' : 'Salvar PDF'}</button></div>;
}
