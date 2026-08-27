import { useMemo, useState } from 'react';
import { CheckCircle2, Download, FileText, ImagePlus, Printer, ShieldCheck, X } from 'lucide-react';
import { PDFDocument, StandardFonts, rgb, type PDFImage, type PDFPage, type PDFFont } from 'pdf-lib';
import { supabase, type Employee, type ItAsset, type ItAssetCustodyCycle, type ItAssetCustodyTerm } from '@/lib/supabase';
import { SignaturePad } from './SignaturePad';

type EvidenceMap = Record<string, File | null>;
type AssetDetails = {
  brand_model: string;
  serial_number: string;
  imei: string;
  serial_not_applicable: boolean;
  asset_metadata: Record<string, unknown>;
};

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const onlyDigits = (value: string) => value.replace(/\D/g, '');
const assetTypeLabel: Record<ItAsset['type'], string> = {
  notebook: 'Notebook',
  desktop: 'Desktop',
  monitor: 'Monitor',
  celular: 'Celular',
  chip: 'Chip',
  impressora: 'Impressora',
  rede: 'Equipamento de rede',
  ferramenta: 'Ferramenta',
  chave: 'Chave',
  outro: 'Outro ativo',
};

const photoRequirements: Record<ItAsset['type'], Array<{ key: string; label: string }>> = {
  notebook: [
    { key: 'aberto', label: 'Notebook aberto' },
    { key: 'tampa_superior', label: 'Tampa superior fechada' },
    { key: 'parte_inferior', label: 'Parte inferior fechada' },
    { key: 'ligado', label: 'Notebook ligado' },
  ],
  celular: [
    { key: 'frente', label: 'Frente' },
    { key: 'traseira', label: 'Traseira' },
    { key: 'ligado', label: 'Celular ligado' },
  ],
  monitor: [
    { key: 'identificacao', label: 'Monitor identificado' },
    { key: 'ligado', label: 'Monitor funcionando' },
  ],
  desktop: [
    { key: 'identificacao', label: 'Desktop identificado' },
    { key: 'ligado', label: 'Desktop funcionando' },
  ],
  impressora: [
    { key: 'identificacao', label: 'Impressora identificada' },
    { key: 'ligado', label: 'Impressora/teste funcionando' },
  ],
  rede: [{ key: 'identificacao', label: 'Equipamento identificado' }],
  ferramenta: [{ key: 'identificacao', label: 'Ferramenta identificada' }],
  chip: [],
  chave: [],
  outro: [],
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
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('Nao foi possivel converter a foto.'))), 'image/png'));
  return new File([blob], `${file.name}.png`, { type: 'image/png' });
}

function companyName(asset: ItAsset) {
  return asset.company?.legal_name || asset.company?.name || 'Empresa nao identificada';
}

function formatCpf(value: string) {
  const cpf = onlyDigits(value);
  return cpf.length === 11 ? `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}` : value;
}

function formatCnpj(value?: string | null) {
  const cnpj = onlyDigits(value || '');
  return cnpj.length === 14 ? `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}` : value || 'Nao informado';
}

async function embedPdfImage(pdf: PDFDocument, blob: Blob) {
  if (blob.type === 'image/jpeg' || blob.type === 'image/jpg') return pdf.embedJpg(await blob.arrayBuffer());
  if (blob.type === 'image/png') return pdf.embedPng(await blob.arrayBuffer());
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('Nao foi possivel converter a imagem.'))), 'image/png'));
  return pdf.embedPng(await png.arrayBuffer());
}

async function loadCompanyLogo(pdf: PDFDocument, asset: ItAsset) {
  if (!asset.company?.logo_url) return null;
  try {
    const response = await fetch(asset.company.logo_url);
    if (!response.ok) return null;
    return await embedPdfImage(pdf, await response.blob());
  } catch {
    return null;
  }
}

function sanitizePdfText(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

async function createArchivedPdf(args: {
  termId: string;
  asset: ItAsset;
  kind: 'entrega' | 'devolucao';
  recipientName: string;
  recipientCpf: string;
  issuer: Employee;
  details: AssetDetails;
  accessories: string[];
  notes: string;
  signature: string;
  photos: Array<{ label: string; file: File }>;
}) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await loadCompanyLogo(pdf, args.asset);
  const accent = rgb(0.05, 0.2, 0.45);
  const ink = rgb(0.12, 0.16, 0.24);
  const muted = rgb(0.42, 0.47, 0.56);
  const line = rgb(0.78, 0.82, 0.88);
  const light = rgb(0.95, 0.97, 1);
  const generatedAt = new Date().toLocaleString('pt-BR');

  const drawWrapped = (page: PDFPage, value: string, x: number, y: number, width: number, size = 8.5, font: PDFFont = regular, color = ink, gap = 3.5) => {
    const cleanValue = sanitizePdfText(value);
    const words = cleanValue.split(/\s+/).filter(Boolean);
    let current = '';
    for (const word of words) {
      const candidate = `${current} ${word}`.trim();
      if (font.widthOfTextAtSize(candidate, size) > width && current) {
        page.drawText(current, { x, y, size, font, color });
        y -= size + gap;
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) {
      page.drawText(current, { x, y, size, font, color });
      y -= size + gap;
    }
    return y;
  };

  const drawFooter = (page: PDFPage, pageNumber: number) => {
    page.drawLine({ start: { x: 35, y: 34 }, end: { x: 560, y: 34 }, thickness: 0.5, color: line });
    page.drawText(sanitizePdfText(`Termo ${args.termId} | Respaldado por CLT (Art. 462 § 1 e Art. 482) & Codigo Civil (Arts. 186/927) | MP 2.200-2/2001 | Pagina ${pageNumber}`), { x: 35, y: 22, size: 6.5, font: regular, color: muted });
  };

  const drawHeader = (page: PDFPage, title: string, pageNumber: number) => {
    page.drawRectangle({ x: 35, y: 755, width: 525, height: 58, borderColor: line, borderWidth: 0.8, color: rgb(1, 1, 1) });
    if (logo) {
      const ratio = Math.min(78 / logo.width, 38 / logo.height);
      page.drawImage(logo, { x: 45, y: 765, width: logo.width * ratio, height: logo.height * ratio });
    } else {
      page.drawRectangle({ x: 45, y: 765, width: 78, height: 38, borderColor: line, borderWidth: 0.6, color: light });
      page.drawText(sanitizePdfText(args.asset.company?.name || 'ORBITA'), { x: 52, y: 782, size: 7.5, font: bold, color: accent });
    }
    page.drawText(sanitizePdfText(title), { x: 135, y: 792, size: 11, font: bold, color: accent });
    page.drawText(sanitizePdfText(companyName(args.asset)), { x: 135, y: 778, size: 8.5, font: bold, color: ink });
    page.drawText(sanitizePdfText(`CNPJ: ${formatCnpj(args.asset.company?.cnpj)} | Registro: ${args.termId} | Emitido em: ${generatedAt}`), { x: 135, y: 764, size: 7, font: regular, color: muted });
    drawFooter(page, pageNumber);
  };

  const drawSection = (page: PDFPage, label: string, y: number) => {
    page.drawRectangle({ x: 35, y: y - 14, width: 525, height: 17, color: light, borderColor: line, borderWidth: 0.6 });
    page.drawText(sanitizePdfText(label), { x: 43, y: y - 9, size: 7.5, font: bold, color: accent });
    return y - 24;
  };

  const drawField = (page: PDFPage, label: string, value: string, x: number, y: number, width: number) => {
    page.drawText(sanitizePdfText(label), { x, y, size: 6.5, font: bold, color: muted });
    return drawWrapped(page, value || 'Nao informado', x, y - 10, width, 7.5, regular, ink, 2.5);
  };

  const title = args.kind === 'entrega' ? 'TERMO DE RESPONSABILIDADE E CUSTODIA DE EQUIPAMENTO' : 'TERMO DE DEVOLUCAO E CONFERENCIA DE ATIVO';
  let currentPageNumber = 1;
  let page = pdf.addPage([595, 842]);
  drawHeader(page, title, currentPageNumber);

  let y = 735;

  const ensureSpace = (neededHeight: number) => {
    if (y - neededHeight < 60) {
      currentPageNumber++;
      page = pdf.addPage([595, 842]);
      drawHeader(page, title, currentPageNumber);
      y = 735;
    }
  };

  // Preambulo Juridico
  const preambulo = args.kind === 'entrega'
    ? `Pelo presente instrumento particular e na melhor forma de direito, eu, ${args.recipientName}, inscrito(a) no CPF sob nº ${formatCpf(args.recipientCpf)}, declaro para todos os devidos fins legais que recebo da empresa ${companyName(args.asset)} (CNPJ: ${formatCnpj(args.asset.company?.cnpj)}), a titulo de emprestimo para uso profissional, o equipamento e ferramentas de trabalho abaixo descritos, assumindo integral e exclusiva responsabilidade por sua guarda, zelo, conservacao e seguranca, em conformidade com as clausulas e respaldos legais a seguir:`
    : `Pelo presente instrumento particular, eu, ${args.recipientName}, inscrito(a) no CPF sob nº ${formatCpf(args.recipientCpf)}, declaro a devolucao formal e restituicao a empresa ${companyName(args.asset)} do equipamento abaixo discriminado, para efeito de baixa e conferencia patrimonial definitiva.`;

  y = drawWrapped(page, preambulo, 35, y, 525, 7.5, regular, ink, 2.5) - 4;

  // 1. Dados do Ativo e Acessorios
  ensureSpace(70);
  y = drawSection(page, '1. IDENTIFICACAO DO EQUIPAMENTO E ACESSORIOS', y);
  const metadata = args.details.asset_metadata;
  const extra = args.asset.type === 'chip'
    ? `Operadora: ${String(metadata.carrier || 'N/D')} | Linha: ${String(metadata.line_number || 'N/D')} | ICCID: ${args.details.serial_number || 'N/D'}`
    : args.asset.type === 'chave'
      ? `Codigo: ${String(metadata.key_code || 'N/D')} | Qtd: ${String(metadata.key_quantity || '1')}`
      : args.details.imei
        ? `IMEI: ${args.details.imei}`
        : '';

  y = Math.min(
    drawField(page, 'Patrimonio', args.asset.asset_tag, 45, y, 100),
    drawField(page, 'Tipo do bem', assetTypeLabel[args.asset.type], 155, y, 110),
    drawField(page, 'Descricao / Nome', args.asset.name, 275, y, 275),
  ) - 5;

  y = Math.min(
    drawField(page, 'Marca / Modelo', args.details.brand_model || args.asset.brand_model || 'Nao informado', 45, y, 220),
    drawField(page, 'Numero de Serie', args.details.serial_number || 'Nao possui / Nao informado', 275, y, 275),
  ) - 5;

  if (extra) {
    y = drawField(page, 'Dados Adicionais', extra, 45, y, 505) - 5;
  }

  y = Math.min(
    drawField(page, 'Acessorios entregues', args.accessories.length ? args.accessories.join(', ') : 'Nenhum acessorio avulso', 45, y, 260),
    drawField(page, 'Condicao / Observacoes', args.notes || 'Equipamento em perfeito estado de funcionamento.', 315, y, 235),
  ) - 6;

  // 2. Clausulas de Respaldo Juridico
  ensureSpace(90);
  y = drawSection(page, '2. CONDICOES DE USO, RESPONSABILIDADE E RESPALDO LEGAL (CLT & CODIGO CIVIL)', y);

  const clauses = args.kind === 'entrega'
    ? [
        '1. VERACIDADE DAS DECLARACOES: Declaro que todas as informacoes e identificacoes prestadas sao autenticas e verdadeiras, respondendo civil e criminalmente por eventuais declaracoes falsas;',
        '2. FINALIDADE E USO ESTRITAMENTE PROFISSIONAL: O equipamento destina-se exclusivamente as atividades profissionais autorizadas pela empresa. Comprometo-me a cumprir rigorosamente as normas internas e diretrizes de seguranca da informacao, sendo expressamente proibido ceder, emprestar, alugar ou transferir o bem a terceiros sem previa autorizacao por escrito;',
        '3. GUARDA, CONSERVACAO E RESSARCIMENTO (CLT art. 462, § 1 e CC arts. 186/927): Assumo total responsabilidade pela guarda e integridade do equipamento. Fico ciente de que responderei por danos diretos, perdas ou avarias decorrentes de dolo, culpa, negligencia, imprudencia ou descumprimento deste termo, autorizando a apuracao e ressarcimento dos prejuizos na forma da lei;',
        '4. COMUNICACAO IMEDIATA E BOLETIM DE OCORRENCIA: Em caso de dano, perda, furto ou roubo, comprometo-me a comunicar formal e imediatamente a empresa no prazo maximo de 24 horas, acompanhado do competente Boletim de Ocorrencia (B.O.) policial;',
        '5. RESTITUICAO DO BEM: Obrigo-me a devolver o equipamento e todos os seus acessorios no mesmo estado em que os recebi (salvo desgaste natural do uso regular) quando solicitado pela empresa, na mudanca de funcao ou na rescisao/termino do contrato de trabalho;',
        '6. SANCOES ADMINISTRATIVAS E DISCIPLINARES (CLT art. 482): A inobservancia das condicoes deste termo constitui falta grave sujeita a penalidades disciplinares (advertencia, suspensao e demissao por justa causa), sem prejuizo das medidas judiciais civeis e penais cabiveis;',
        '7. VIGENCIA E VALIDADE DIGITAL (MP 2.200-2/2001): Este termo tem validade a partir da data de sua assinatura e permanecera vigente enquanto perdurar a posse do bem, possuindo plena eficacia probatoria e executiva.',
      ]
    : [
        '1. DECLARACAO DE DEVOLUCAO: Declaro que devolvo o ativo e acessorios acima identificados na condicao registrada neste termo de devolucao presencial;',
        '2. CONFERENCIA E VISTORIA: A conferencia fisica, funcional e estetica foi realizada presencialmente pela equipe de TI/Responsavel, com registros anexados quando aplicavel;',
        '3. QUITACAO DE CUSTODIA: A formalizacao deste termo atesta a devolucao do bem e a baixa de responsabilidade de guarda a partir desta data, ressalvada eventual apuracao de danos ou avarias ocultas constatadas.',
      ];

  clauses.forEach((clause) => {
    ensureSpace(25);
    y = drawWrapped(page, clause, 43, y, 515, 6.8, regular, ink, 2) - 1.5;
  });

  // 3. Declaracao de Pleno Conhecimento
  ensureSpace(40);
  y = drawWrapped(page, 'Declaro que recebi o equipamento em perfeitas condicoes e todas as informacoes necessarias para o pleno conhecimento e cumprimento das obrigacoes assumidas. Por ser expressao da verdade, firmo o presente Termo de Responsabilidade.', 43, y - 2, 515, 7, bold, ink, 2) - 12;

  // 4. Assinaturas
  const signatureImage = await pdf.embedPng(await dataUrlToBlob(args.signature).arrayBuffer());
  ensureSpace(145);
  const sigTop = y;

  page.drawText(sanitizePdfText('Assinatura do(a) Responsavel / Titular'), { x: 45, y: sigTop, size: 7.5, font: bold, color: ink });
  page.drawImage(signatureImage, { x: 50, y: sigTop - 46, width: 165, height: 42 });
  page.drawLine({ start: { x: 45, y: sigTop - 50 }, end: { x: 250, y: sigTop - 50 }, thickness: 0.7, color: ink });
  page.drawText(sanitizePdfText(args.recipientName), { x: 45, y: sigTop - 62, size: 7.5, font: bold, color: ink });
  page.drawText(sanitizePdfText(`CPF: ${formatCpf(args.recipientCpf)}`), { x: 45, y: sigTop - 74, size: 7, font: regular, color: ink });

  page.drawText(sanitizePdfText(args.kind === 'entrega' ? 'Responsavel pela Entrega / TI' : 'Conferente da Devolucao / TI'), { x: 315, y: sigTop, size: 7.5, font: bold, color: ink });
  page.drawLine({ start: { x: 315, y: sigTop - 50 }, end: { x: 525, y: sigTop - 50 }, thickness: 0.7, color: ink });
  page.drawText(sanitizePdfText(args.issuer.name), { x: 315, y: sigTop - 62, size: 7.5, font: bold, color: ink });
  page.drawText(sanitizePdfText(`Cargo: ${args.issuer.role} | Data/Hora: ${generatedAt}`), { x: 315, y: sigTop - 74, size: 7, font: regular, color: ink });

  // Carimbo de Autenticidade Digital
  page.drawRectangle({ x: 35, y: sigTop - 108, width: 525, height: 22, color: light, borderColor: line, borderWidth: 0.5 });
  page.drawText(sanitizePdfText(`AUTENTICACAO DIGITAL: Termo assinado eletronicamente com validade juridica conforme MP nº 2.200-2/2001 e Codigo Civil. Hash SHA-256 gerado no ato.`), { x: 42, y: sigTop - 100, size: 6, font: regular, color: muted });

  // Paginas de Evidencias Fotograficas (se houver)
  for (let start = 0; start < args.photos.length; start += 4) {
    currentPageNumber++;
    const photoPage = pdf.addPage([595, 842]);
    drawHeader(photoPage, 'EVIDENCIAS FOTOGRAFICAS DO EQUIPAMENTO', currentPageNumber);
    const slice = args.photos.slice(start, start + 4);
    for (let index = 0; index < slice.length; index += 1) {
      const photo = slice[index];
      const imageFile = await normalizeImage(photo.file);
      const image: PDFImage = await embedPdfImage(pdf, imageFile);
      const column = index % 2;
      const row = Math.floor(index / 2);
      const x = 45 + column * 265;
      const boxTop = 720 - row * 320;
      photoPage.drawRectangle({ x, y: boxTop - 280, width: 245, height: 295, borderColor: line, borderWidth: 0.7, color: rgb(1, 1, 1) });
      photoPage.drawText(sanitizePdfText(photo.label), { x: x + 10, y: boxTop, size: 8, font: bold, color: accent });
      const ratio = Math.min(225 / image.width, 250 / image.height);
      const width = image.width * ratio;
      const height = image.height * ratio;
      photoPage.drawImage(image, { x: x + (245 - width) / 2, y: boxTop - 270 + (250 - height) / 2, width, height });
    }
  }

  return new Blob([await pdf.save() as BlobPart], { type: 'application/pdf' });
}

interface Props {
  asset: ItAsset;
  currentEmployee: Employee;
  employees: Employee[];
  custodyCycle?: ItAssetCustodyCycle | null;
  onClose: () => void;
  onDone: () => void;
}

export function AssetCustodyModal({ asset, currentEmployee, employees, custodyCycle, onClose, onDone }: Props) {
  const kind = custodyCycle ? 'devolucao' : 'entrega';
  const isReturn = kind === 'devolucao';
  const requirements = photoRequirements[asset.type];
  const initialEmpId = custodyCycle?.recipient_employee_id || asset.assigned_to || '';
  const initialEmp = employees.find((e) => e.id === initialEmpId);
  const [recipientMode, setRecipientMode] = useState<'employee' | 'manual'>(
    employees.length > 0 ? 'employee' : (custodyCycle?.recipient_employee_id ? 'employee' : 'manual')
  );
  const [employeeId, setEmployeeId] = useState(initialEmpId);
  const [name, setName] = useState(custodyCycle?.recipient_name || initialEmp?.name || '');
  const [cpf, setCpf] = useState(custodyCycle?.recipient_cpf || (initialEmp as any)?.cpf || '');
  const [details, setDetails] = useState<AssetDetails>({ brand_model: asset.brand_model || '', serial_number: asset.serial_number || '', imei: asset.imei || '', serial_not_applicable: false, asset_metadata: { ...(asset.asset_metadata || {}) } });
  const [accessories, setAccessories] = useState<string[]>([]);
  const [accessoryInput, setAccessoryInput] = useState('');
  const [notes, setNotes] = useState('');
  const [signature, setSignature] = useState('');
  const [witnessed, setWitnessed] = useState(false);
  const [photos, setPhotos] = useState<EvidenceMap>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const selectedEmployee = useMemo(() => employees.find((employee) => employee.id === employeeId), [employees, employeeId]);

  const updateMetadata = (key: string, value: string | number) => setDetails((current) => ({ ...current, asset_metadata: { ...current.asset_metadata, [key]: value } }));
  const updateDetail = <Key extends keyof AssetDetails>(key: Key, value: AssetDetails[Key]) => setDetails((current) => ({ ...current, [key]: value }));
  const addAccessory = () => { const item = accessoryInput.trim(); if (!item || accessories.includes(item)) return; setAccessories((current) => [...current, item]); setAccessoryInput(''); };
  const changePhoto = (key: string, file: File | null) => { if (!file) return; if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > MAX_FILE_SIZE) { setError('Use foto JPG, PNG ou WebP de ate 10 MB.'); return; } setError(''); setPhotos((current) => ({ ...current, [key]: file })); };

  const validate = () => {
    const recipientName = isReturn ? custodyCycle?.recipient_name || '' : recipientMode === 'employee' ? selectedEmployee?.name || '' : name.trim();
    const recipientCpf = isReturn ? custodyCycle?.recipient_cpf || '' : onlyDigits(cpf);
    if (!recipientName || !validCpf(recipientCpf)) return 'Informe nome e CPF valido do recebedor.';
    if (!witnessed || !signature) return 'Confirme a identificacao presencial e salve a assinatura.';
    if (requirements.some((item) => !photos[item.key])) return 'Envie todas as fotos obrigatorias para este ativo.';
    if (!notes.trim()) return `Descreva a condicao ${isReturn ? 'final' : 'inicial'} do ativo.`;
    if (!isReturn && ['notebook', 'celular'].includes(asset.type) && (!details.brand_model.trim() || !details.serial_number.trim())) return 'Modelo e numero de serie sao obrigatorios.';
    if (!isReturn && asset.type === 'celular' && !details.imei.trim()) return 'IMEI e obrigatorio para celular.';
    if (!isReturn && asset.type === 'chip' && (!details.serial_number.trim() || !String(details.asset_metadata.carrier || '').trim() || !String(details.asset_metadata.line_number || '').trim())) return 'Informe ICCID, operadora e numero da linha.';
    if (!isReturn && asset.type === 'chave' && (!String(details.asset_metadata.key_code || '').trim() || Number(details.asset_metadata.key_quantity || 0) < 1)) return 'Informe codigo/descricao e quantidade das chaves.';
    if (!isReturn && ['monitor', 'desktop', 'impressora', 'rede', 'ferramenta'].includes(asset.type) && (!details.brand_model.trim() || (!details.serial_number.trim() && !details.serial_not_applicable))) return 'Informe modelo e numero de serie, ou marque que nao possui serie.';
    return null;
  };

  const save = async () => {
    const validationError = validate();
    if (validationError) { setError(validationError); return; }
    const recipientName = isReturn ? custodyCycle?.recipient_name || '' : recipientMode === 'employee' ? selectedEmployee?.name || '' : name.trim();
    const recipientCpf = isReturn ? custodyCycle?.recipient_cpf || '' : onlyDigits(cpf);
    setSaving(true);
    setError('');
    let draftId: string | null = null;
    try {
      if (!isReturn && asset.status !== 'disponivel') {
        await supabase.from('it_assets').update({ status: 'disponivel' }).eq('id', asset.id);
      }
      const { data: draft, error: startError } = await supabase.rpc('start_asset_custody_term', { p_asset_id: asset.id, p_kind: kind, p_custody_cycle_id: custodyCycle?.id || null, p_recipient_employee_id: isReturn ? custodyCycle?.recipient_employee_id || null : recipientMode === 'employee' ? employeeId : null, p_recipient_name: recipientName, p_recipient_cpf: recipientCpf, p_asset_details: details, p_accessories: accessories, p_condition_notes: notes || null, p_declaration_confirmed: witnessed });
      if (startError) throw startError;
      const term = draft as ItAssetCustodyTerm;
      draftId = term.id;
      const uploaded: Array<{ label: string; path: string; mime_type: string; file: File }> = [];
      for (const requirement of requirements) {
        const file = photos[requirement.key]!;
        const extension = file.name.split('.').pop() || 'jpg';
        const path = `${term.id}/evidence/${requirement.key}.${extension}`;
        const { error: uploadError } = await supabase.storage.from('private-asset-terms').upload(path, file, { contentType: file.type });
        if (uploadError) throw uploadError;
        uploaded.push({ label: requirement.key, path, mime_type: file.type, file });
      }
      const signaturePath = `${term.id}/signature.png`;
      const { error: signatureError } = await supabase.storage.from('private-asset-terms').upload(signaturePath, dataUrlToBlob(signature), { contentType: 'image/png' });
      if (signatureError) throw signatureError;
      const pdf = await createArchivedPdf({ termId: term.id, asset, kind, recipientName, recipientCpf, issuer: currentEmployee, details, accessories, notes, signature, photos: uploaded.map((item) => ({ label: requirements.find((requirement) => requirement.key === item.label)?.label || item.label, file: item.file })) });
      const pdfPath = `${term.id}/termo-${kind}.pdf`;
      const { error: pdfError } = await supabase.storage.from('private-asset-terms').upload(pdfPath, pdf, { contentType: 'application/pdf' });
      if (pdfError) throw pdfError;
      const { error: finalizeError } = await supabase.rpc('finalize_asset_custody_term', { p_term_id: term.id, p_signature_path: signaturePath, p_pdf_path: pdfPath, p_pdf_hash: await sha256(pdf), p_evidences: uploaded.map(({ label, path, mime_type }) => ({ label, path, mime_type })) });
      if (finalizeError) throw finalizeError;
      onDone();
    } catch (caught: any) {
      setError(caught.message || 'Nao foi possivel salvar o termo.');
      if (draftId) await supabase.rpc('cancel_asset_custody_draft', { p_term_id: draftId });
    } finally {
      setSaving(false);
    }
  };

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6"><div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#172545] bg-[#0b1428] shadow-2xl sm:max-h-[calc(100dvh-3rem)]"><header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#172545] p-4 sm:p-6"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-400">{isReturn ? 'Devolucao presencial' : 'Novo termo de entrega'}</p><h2 className="mt-1 text-lg font-bold text-white">{asset.asset_tag} - {asset.name}</h2><p className="mt-1 text-xs text-slate-400">{assetTypeLabel[asset.type]} - {companyName(asset)}</p></div><button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-[#121f3f] hover:text-white" aria-label="Fechar"><X /></button></header><main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6"><div className="space-y-6 text-sm">
    <section className="rounded-2xl border border-[#1e2d54] bg-[#070d1e] p-4"><div className="mb-3 flex items-center gap-2"><FileText className="h-4 w-4 text-blue-400" /><h3 className="font-bold text-white">1. Identificacao do ativo</h3></div><div className="grid gap-3 md:grid-cols-3"><label className="text-xs text-slate-300">Tipo<input disabled value={assetTypeLabel[asset.type]} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-slate-300" /></label>{asset.type !== 'chave' && <label className="text-xs text-slate-300">{asset.type === 'chip' ? 'ICCID' : 'Marca / modelo'}<input disabled={isReturn} value={asset.type === 'chip' ? details.serial_number : details.brand_model} onChange={(event) => asset.type === 'chip' ? updateDetail('serial_number', event.target.value) : updateDetail('brand_model', event.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label>}{asset.type !== 'chip' && asset.type !== 'chave' && <label className="text-xs text-slate-300">Numero de serie<input disabled={isReturn || details.serial_not_applicable} value={details.serial_number} onChange={(event) => updateDetail('serial_number', event.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label>}</div>{!isReturn && ['monitor', 'desktop', 'impressora', 'rede', 'ferramenta'].includes(asset.type) && <label className="mt-3 flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={details.serial_not_applicable} onChange={(event) => updateDetail('serial_not_applicable', event.target.checked)} />Este ativo nao possui numero de serie.</label>}{asset.type === 'celular' && <label className="mt-3 block text-xs text-slate-300">IMEI *<input disabled={isReturn} value={details.imei} onChange={(event) => updateDetail('imei', event.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label>}{asset.type === 'chip' && <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs text-slate-300">Operadora *<input disabled={isReturn} value={String(details.asset_metadata.carrier || '')} onChange={(event) => updateMetadata('carrier', event.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label><label className="text-xs text-slate-300">Numero da linha *<input disabled={isReturn} value={String(details.asset_metadata.line_number || '')} onChange={(event) => updateMetadata('line_number', event.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label></div>}{asset.type === 'chave' && <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs text-slate-300">Codigo / descricao *<input disabled={isReturn} value={String(details.asset_metadata.key_code || '')} onChange={(event) => updateMetadata('key_code', event.target.value)} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label><label className="text-xs text-slate-300">Quantidade *<input disabled={isReturn} type="number" min="1" value={String(details.asset_metadata.key_quantity || '')} onChange={(event) => updateMetadata('key_quantity', Number(event.target.value))} className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#0b1428] p-2.5 text-white disabled:opacity-70" /></label></div>}</section>
    <section className="rounded-2xl border border-[#1e2d54] p-4"><h3 className="mb-3 font-bold text-white">2. {isReturn ? 'Pessoa que devolve' : 'Pessoa que recebe'}</h3>{isReturn ? <div className="rounded-xl border border-blue-500/25 bg-blue-950/20 p-3"><p className="font-semibold text-blue-100">{custodyCycle?.recipient_name}</p><p className="mt-1 text-xs text-blue-200">Recebedor original bloqueado para preservar a cadeia de custodia.</p></div> : <><div className="mb-3 flex flex-wrap gap-4 text-xs"><label className="flex items-center gap-2"><input type="radio" checked={recipientMode === 'employee'} onChange={() => setRecipientMode('employee')} />Colaborador do Orbita</label><label className="flex items-center gap-2"><input type="radio" checked={recipientMode === 'manual'} onChange={() => setRecipientMode('manual')} />Nome + CPF manual</label></div>{recipientMode === 'employee' ? <select value={employeeId} onChange={(event) => { setEmployeeId(event.target.value); const person = employees.find((employee) => employee.id === event.target.value); if (person) setName(person.name); }} className="w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white"><option value="">Selecione o colaborador</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select> : <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nome completo" className="w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white" />}<label className="mt-3 block text-xs text-slate-300">CPF do recebedor *<input value={cpf} onChange={(event) => setCpf(onlyDigits(event.target.value).slice(0, 11))} placeholder="Somente numeros" className="mt-1 w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white" /></label></>}</section>
    {requirements.length > 0 && <section className="rounded-2xl border border-blue-500/25 bg-blue-950/20 p-4"><div className="mb-3 flex items-center gap-2"><ImagePlus className="h-4 w-4 text-blue-300" /><h3 className="font-bold text-blue-100">3. Fotos obrigatorias</h3></div><div className="grid gap-3 sm:grid-cols-2">{requirements.map((requirement) => <label key={requirement.key} className="rounded-xl border border-[#1e2d54] bg-[#070d1e] p-3 text-xs text-slate-200"><span className="mb-2 block font-semibold">{requirement.label} *</span><input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => changePhoto(requirement.key, event.target.files?.[0] || null)} />{photos[requirement.key] && <span className="mt-2 flex items-center gap-1 text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" />{photos[requirement.key]?.name}</span>}</label>)}</div></section>}
    <section className="rounded-2xl border border-[#1e2d54] p-4"><h3 className="mb-3 font-bold text-white">4. Acessorios e condicao {isReturn ? 'final' : 'inicial'}</h3><div className="flex gap-2"><input value={accessoryInput} onChange={(event) => setAccessoryInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addAccessory(); } }} placeholder="Ex.: carregador" className="min-w-0 flex-1 rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white" /><button type="button" onClick={addAccessory} className="rounded-xl border border-blue-500/40 px-3 text-xs font-bold text-blue-300">Adicionar</button></div>{accessories.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{accessories.map((item) => <button type="button" key={item} onClick={() => setAccessories((current) => current.filter((value) => value !== item))} className="rounded-full border border-[#1e2d54] bg-[#070d1e] px-2.5 py-1 text-xs text-slate-200">{item} x</button>)}</div>}<label className="mt-3 block text-xs text-slate-300">Condicao e observacoes *<textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={isReturn ? 'Descreva a condicao final e itens conferidos.' : 'Descreva a condicao inicial do ativo.'} className="mt-1 min-h-24 w-full rounded-xl border border-[#1e2d54] bg-[#070d1e] p-2.5 text-white" /></label></section>
    <section className="rounded-2xl border border-indigo-500/25 bg-indigo-950/20 p-4 space-y-2">
      <div className="flex items-center gap-2 text-indigo-200">
        <ShieldCheck className="h-4 w-4 text-indigo-400 shrink-0" />
        <h3 className="font-bold text-white text-xs sm:text-sm">5. Respaldo Jurídico & Obrigações (CLT & Código Civil)</h3>
      </div>
      <p className="text-[11px] text-slate-300 leading-relaxed">
        Este termo possui <strong>validade jurídica e executiva</strong> nos termos do <strong>Art. 462, § 1º e Art. 482 da CLT</strong>, <strong>Arts. 186 e 927 do Código Civil</strong> e <strong>MP nº 2.200-2/2001</strong>. O titular assume a responsabilidade pela guarda, conservação, uso estritamente profissional e ressarcimento por danos decorrentes de dolo, negligência ou descumprimento.
      </p>
      <div className="bg-[#070d1e] rounded-xl p-3 border border-[#1e2d54] text-[11px] text-slate-400 space-y-1">
        <p>• <strong>Finalidade:</strong> Uso exclusivamente corporativo/profissional, vedada a cessão a terceiros.</p>
        <p>• <strong>Incidentes:</strong> Obrigação de comunicação imediata e apresentação de Boletim de Ocorrência (B.O.) em até 24h em caso de furto/roubo.</p>
        <p>• <strong>Devolução:</strong> Restituição imediata na solicitação da empresa, mudança de cargo ou rescisão contratual.</p>
      </div>
    </section>

    <section className="rounded-2xl border border-amber-500/25 bg-amber-950/20 p-4">
      <h3 className="mb-3 font-bold text-amber-100 flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-amber-400" />
        6. Confirmação Presencial & Assinatura Digital
      </h3>
      <label className="flex items-start gap-2.5 text-xs text-amber-100 cursor-pointer">
        <input type="checkbox" checked={witnessed} onChange={(event) => setWitnessed(event.target.checked)} className="mt-0.5 rounded border-amber-500 text-amber-500 focus:ring-amber-500" />
        <span>Declaro que recebi o equipamento em perfeitas condições, estou ciente de todas as obrigações e assino este termo como expressão da verdade.</span>
      </label>
      <div className="mt-4 rounded-xl border border-[#1e2d54] bg-[#070d1e] p-3">
        <p className="mb-2 text-xs font-semibold text-slate-300">Assinatura do(a) Titular / Responsável *</p>
        <SignaturePad compact initialName={name} onSave={setSignature} onCancel={() => setSignature('')} />
        {signature && <p className="mt-2 text-xs text-emerald-400 flex items-center gap-1 font-semibold"><CheckCircle2 className="h-3.5 w-3.5" /> Assinatura capturada com sucesso e pronta para arquivamento no PDF oficial.</p>}
      </div>
    </section>
    {error && <p className="rounded-xl border border-red-500/30 bg-red-950/30 p-3 text-xs text-red-200">{error}</p>}
  </div></main><footer className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-[#172545] bg-[#0b1428] p-4 sm:px-6"><button type="button" onClick={onClose} className="rounded-xl border border-[#1e2d54] px-4 py-2.5 text-sm text-slate-300 hover:bg-[#121f3f] cursor-pointer">Cancelar</button><button type="button" disabled={saving} onClick={() => void save()} className="flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50 transition-all cursor-pointer shadow-lg"><ShieldCheck className="h-4 w-4" />{saving ? 'Gerando PDF oficial e arquivando...' : isReturn ? 'Assinar Devolução e Arquivar' : 'Assinar Entrega e Arquivar Termo'}</button></footer></div></div>;
}

export async function openOrRegenerateTermPdf(term: ItAssetCustodyTerm, print = false, download = false) {
  try {
    // Se tiver assinatura salva, regenerar com o novo layout perfeito
    if (term.signature_path) {
      const { data: sigBlob } = await supabase.storage.from('private-asset-terms').download(term.signature_path);
      if (sigBlob) {
        const signatureDataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(sigBlob);
        });

        // Buscar fotos de evidências se houver
        const evidences: Array<{ label: string; file: File }> = [];
        const { data: evidenceRecords } = await supabase
          .from('it_asset_custody_evidences')
          .select('*')
          .eq('custody_term_id', term.id);

        if (evidenceRecords && evidenceRecords.length > 0) {
          for (const ev of evidenceRecords) {
            const { data: evBlob } = await supabase.storage.from('private-asset-terms').download(ev.storage_path);
            if (evBlob) {
              evidences.push({
                label: ev.evidence_label || 'Evidência',
                file: new File([evBlob], `${ev.evidence_label || 'foto'}.jpg`, { type: ev.mime_type || 'image/jpeg' }),
              });
            }
          }
        }

        const snapshot = term.asset_snapshot || {};
        const asset: ItAsset = term.asset || {
          id: term.asset_id,
          asset_tag: snapshot.asset_tag || 'PAT-001',
          name: snapshot.name || 'Equipamento',
          type: snapshot.type || 'notebook',
          brand_model: snapshot.brand_model || '',
          serial_number: snapshot.serial_number || '',
          imei: snapshot.imei || '',
          status: 'em_uso',
          allocation_type: 'fixo',
          created_at: term.created_at,
        };

        let issuer: Employee = term.issuer || ({
          id: term.issuer_employee_id,
          name: 'Responsável TI',
          role: 'admin',
          email: '',
          department: 'TI',
          position: 'TI',
          created_at: term.created_at,
          account_status: 'aprovado',
        } as unknown as Employee);

        if (!term.issuer && term.issuer_employee_id) {
          const { data: emp } = await supabase.from('employees').select('*').eq('id', term.issuer_employee_id).single();
          if (emp) issuer = emp as Employee;
        }

        const details: AssetDetails = {
          brand_model: snapshot.brand_model || asset.brand_model || '',
          serial_number: snapshot.serial_number || asset.serial_number || '',
          imei: snapshot.imei || asset.imei || '',
          serial_not_applicable: Boolean(snapshot.serial_not_applicable),
          asset_metadata: snapshot.asset_metadata || {},
        };

        const newPdf = await createArchivedPdf({
          termId: term.id,
          asset,
          kind: term.kind,
          recipientName: term.recipient_name,
          recipientCpf: term.recipient_cpf,
          issuer,
          details,
          accessories: term.accessories || [],
          notes: term.condition_notes || '',
          signature: signatureDataUrl,
          photos: evidences,
        });

        const pdfPath = term.pdf_path || `${term.id}/termo-${term.kind}.pdf`;
        await supabase.storage.from('private-asset-terms').upload(pdfPath, newPdf, {
          contentType: 'application/pdf',
          upsert: true,
        });

        const { data: urlData } = await supabase.storage.from('private-asset-terms').createSignedUrl(pdfPath, 60);
        if (urlData?.signedUrl) {
          if (download) {
            const anchor = document.createElement('a');
            anchor.href = urlData.signedUrl;
            anchor.download = `termo-${term.id}.pdf`;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            return;
          }
          const tab = window.open(urlData.signedUrl, '_blank', 'noopener,noreferrer');
          if (print && tab) window.setTimeout(() => tab.print(), 1800);
          return;
        }
      }
    }
  } catch (err) {
    console.error('Tentando abrir PDF original após erro na regeneração:', err);
  }

  // Fallback para abrir o PDF existente
  if (!term.pdf_path) return;
  const { data, error } = await supabase.storage.from('private-asset-terms').createSignedUrl(term.pdf_path, 60);
  if (error || !data?.signedUrl) { alert('Não foi possível abrir o PDF arquivado.'); return; }
  if (download) { const anchor = document.createElement('a'); anchor.href = data.signedUrl; anchor.download = `termo-${term.id}.pdf`; document.body.appendChild(anchor); anchor.click(); anchor.remove(); return; }
  const tab = window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  if (print && tab) window.setTimeout(() => tab.print(), 1800);
}

export function AssetTermActions({ term, compact = false }: { term: ItAssetCustodyTerm; compact?: boolean }) {
  const [loading, setLoading] = useState(false);

  const handleAction = async (print = false, download = false) => {
    setLoading(true);
    try {
      await openOrRegenerateTermPdf(term, print, download);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-wrap gap-2 items-center">
      <button
        type="button"
        disabled={loading}
        onClick={() => void handleAction(false, false)}
        title="Visualizar termo com layout e margens corrigidos"
        className="flex items-center gap-1.5 rounded-lg border border-[#1e2d54] bg-[#070d1e] hover:bg-[#121f3f] px-2.5 py-1.5 text-xs font-semibold text-blue-300 disabled:opacity-50 transition-all cursor-pointer"
      >
        <FileText className="h-3.5 w-3.5" />
        {compact ? '' : loading ? 'Gerando...' : 'Visualizar'}
      </button>
      <button
        type="button"
        disabled={loading}
        onClick={() => void handleAction(true, false)}
        title="Imprimir termo oficial"
        className="flex items-center gap-1.5 rounded-lg border border-[#1e2d54] bg-[#070d1e] hover:bg-[#121f3f] px-2.5 py-1.5 text-xs font-semibold text-blue-300 disabled:opacity-50 transition-all cursor-pointer"
      >
        <Printer className="h-3.5 w-3.5" />
        {compact ? '' : 'Imprimir'}
      </button>
      <button
        type="button"
        disabled={loading}
        onClick={() => void handleAction(false, true)}
        title="Baixar PDF atualizado"
        className="flex items-center gap-1.5 rounded-lg border border-[#1e2d54] bg-[#070d1e] hover:bg-[#121f3f] px-2.5 py-1.5 text-xs font-semibold text-blue-300 disabled:opacity-50 transition-all cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" />
        {compact ? '' : 'Salvar PDF'}
      </button>
    </div>
  );
}
