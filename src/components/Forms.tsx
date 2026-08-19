import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Plus, FileText, Trash2, X, Download, Upload, File, PenLine, Check, ImageIcon, Search, History, Shield, Eye } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { supabase, type FormDoc, type Employee, type EmployeeSignature } from '@/lib/supabase';
import { SignaturePad } from '@/components/SignaturePad';
import { hasPermission } from '@/lib/permissions';

interface Props {
  currentEmployee: Employee | null;
}

export function Forms({ currentEmployee }: Props) {
  const [items, setItems] = useState<FormDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [search, setSearch] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState('todos');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [signingDoc, setSigningDoc] = useState<FormDoc | null>(null);

  const canUpload = hasPermission(currentEmployee?.role, 'upload_forms');
  const canDelete = hasPermission(currentEmployee?.role, 'delete_forms');

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('forms')
      .select('*, author:employees!created_by(*), signer:employees!signed_by(*)')
      .order('created_at', { ascending: false });
    setItems((data || []) as FormDoc[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !file) return;
    setSubmitting(true);
    setUploadProgress('Enviando arquivo...');

    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
    const filePath = `forms/${fileName}`;

    const { error: uploadError } = await supabase.storage.from('forms').upload(filePath, file);
    if (uploadError) {
      setUploadProgress('');
      setSubmitting(false);
      alert('Erro ao enviar arquivo: ' + uploadError.message);
      return;
    }

    const { data: urlData } = supabase.storage.from('forms').getPublicUrl(filePath);

    setUploadProgress('Salvando registro...');
    await supabase.from('forms').insert({
      title: title.trim(),
      description: description.trim() || null,
      file_url: urlData.publicUrl,
      file_name: file.name,
      created_by: currentEmployee?.id || null,
      visibility,
    });

    setTitle('');
    setDescription('');
    setFile(null);
    setUploadProgress('');
    setShowForm(false);
    setSubmitting(false);
    load();
  };

  const handleDelete = async (item: FormDoc) => {
    const path = item.file_url.split('/forms/')[1];
    if (path) await supabase.storage.from('forms').remove([`forms/${path}`]);
    if (item.signed_file_url) {
      const signedPath = item.signed_file_url.split('/forms/')[1];
      if (signedPath) await supabase.storage.from('forms').remove([`forms/${signedPath}`]);
    }
    await supabase.from('forms').delete().eq('id', item.id);
    load();
  };

  const isImageFile = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    return ext === 'jpg' || ext === 'jpeg' || ext === 'png' || ext === 'webp';
  };

  const isPdfFile = (fileName: string) => {
    return fileName.split('.').pop()?.toLowerCase() === 'pdf';
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const filteredItems = items.filter((f) => {
    const matchesSearch =
      f.title.toLowerCase().includes(search.toLowerCase()) ||
      (f.description && f.description.toLowerCase().includes(search.toLowerCase()));
    
    // Visibility filter
    if (f.visibility === 'diretoria' && currentEmployee?.role !== 'admin' && currentEmployee?.role !== 'gerente') {
      return false;
    }
    return matchesSearch;
  });

  const signedHistory = items.filter((f) => f.signed_file_url && f.signed_at);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Formulários & Documentos</h1>
          <p className="text-slate-400 text-sm mt-1">Gerencie documentos oficiais e aplique sua assinatura digital diretamente no Órbita.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowHistory(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#0b1428] border border-[#172545] text-slate-200 rounded-xl font-medium text-sm hover:bg-[#121f3f] transition-all shadow-md"
          >
            <History className="w-4 h-4 text-blue-400" />
            Histórico de Assinaturas
          </button>
          {canUpload && (
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium text-sm shadow-lg shadow-blue-600/30 transition-all"
            >
              <Plus className="w-4 h-4" />
              Subir Formulário
            </button>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-[#0b1428] p-4 rounded-2xl border border-[#172545] flex items-center justify-between gap-4 shadow-xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar documentos por nome ou descrição..."
            className="w-full pl-10 pr-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-500">Carregando documentos...</div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
          <FileText className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
          <p className="text-slate-400 text-sm">Nenhum formulário encontrado.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((f) => (
            <div key={f.id} className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 hover:border-blue-500/30 transition-all shadow-xl group">
              <div className="flex items-start gap-3">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                  isImageFile(f.file_name) ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-400' : 'bg-blue-950/40 border-blue-500/30 text-blue-400'
                }`}>
                  {isImageFile(f.file_name) ? (
                    <ImageIcon className="w-5 h-5" />
                  ) : (
                    <File className="w-5 h-5" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-white text-sm truncate">{f.title}</h3>
                  {f.description && <p className="text-xs text-slate-400 mt-1 line-clamp-2">{f.description}</p>}
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#070d1e] border border-[#1e2d54] text-slate-400 font-semibold">
                      Visibilidade: {f.visibility === 'diretoria' ? '🔒 Diretoria' : '🌐 Todos'}
                    </span>
                  </div>
                </div>
              </div>

              {f.signed_at && (
                <div className="mt-3 p-2.5 bg-emerald-950/40 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>Assinado por <strong>{f.signer?.name || 'Funcionário'}</strong> em {new Date(f.signed_at).toLocaleDateString('pt-BR')}</span>
                </div>
              )}

              <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#172545]">
                <div className="flex items-center gap-3">
                  <a
                    href={f.signed_file_url || f.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 font-semibold"
                  >
                    <Download className="w-4 h-4" />
                    {f.signed_file_url ? 'Baixar Assinado' : 'Baixar'}
                  </a>
                  {(isImageFile(f.file_name) || isPdfFile(f.file_name)) && !f.signed_file_url && (
                    <button
                      onClick={() => setSigningDoc(f)}
                      className="flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 font-semibold"
                    >
                      <PenLine className="w-4 h-4" />
                      Assinar
                    </button>
                  )}
                </div>
                {canDelete && (
                  <button
                    onClick={() => handleDelete(f)}
                    className="opacity-0 group-hover:opacity-100 p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4" onClick={() => !submitting && setShowForm(false)}>
          <div className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-white">Subir Formulário / Documento</h2>
              <button onClick={() => !submitting && setShowForm(false)} className="p-2 rounded-lg hover:bg-[#142347] text-slate-400" disabled={submitting}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Título do Documento</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Nome do formulário ou documento"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Descrição</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all resize-none"
                  placeholder="Instruções ou resumo do documento..."
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Visibilidade</label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all"
                >
                  <option value="todos">🌐 Todos os funcionários</option>
                  <option value="diretoria">🔒 Apenas Diretoria / Gerência</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Arquivo</label>
                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-[#1e2d54] bg-[#070d1e] rounded-xl cursor-pointer hover:border-blue-500 hover:bg-[#121f3f] transition-all">
                  <div className="flex flex-col items-center gap-2">
                    {file ? (
                      <>
                        <File className="w-8 h-8 text-blue-400" />
                        <span className="text-xs text-slate-200 font-semibold">{file.name}</span>
                        <span className="text-[11px] text-slate-400">{formatFileSize(file.size)}</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-8 h-8 text-slate-400" />
                        <span className="text-xs text-slate-300 font-medium">Clique para selecionar um arquivo</span>
                        <span className="text-[11px] text-slate-500">PDF, JPG, PNG, DOCX, etc.</span>
                      </>
                    )}
                  </div>
                  <input
                    type="file"
                    required
                    className="hidden"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
              {uploadProgress && (
                <div className="flex items-center gap-2 text-sm text-blue-600">
                  <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                  {uploadProgress}
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => !submitting && setShowForm(false)}
                  disabled={submitting}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting || !file}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Enviando...' : 'Enviar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Signature Audit History Modal */}
      {showHistory && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setShowHistory(false)}>
          <div className="bg-white rounded-2xl w-full max-w-2xl p-6 shadow-xl max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-blue-600" />
                <h2 className="text-lg font-bold text-slate-800">Histórico Auditado de Assinaturas</h2>
              </div>
              <button onClick={() => setShowHistory(false)} className="p-2 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {signedHistory.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-sm">
                  Nenhum documento foi assinado ainda.
                </div>
              ) : (
                signedHistory.map((doc) => (
                  <div key={doc.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-4">
                    <div>
                      <h4 className="font-semibold text-slate-800 text-sm">{doc.title}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Assinado por <strong className="text-slate-700">{doc.signer?.name || 'Funcionário'}</strong>
                      </p>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Data/Hora: {doc.signed_at ? new Date(doc.signed_at).toLocaleString('pt-BR') : '-'}
                      </p>
                    </div>
                    {doc.signed_file_url && (
                      <a
                        href={doc.signed_file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Baixar Cópia
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {signingDoc && (
        <SigningModal
          doc={signingDoc}
          currentEmployee={currentEmployee}
          onClose={() => setSigningDoc(null)}
          onSigned={() => { setSigningDoc(null); load(); }}
          isImage={isImageFile(signingDoc.file_name)}
          isPdf={isPdfFile(signingDoc.file_name)}
        />
      )}
    </div>
  );
}

// --- Signing Modal ---

interface SigningModalProps {
  doc: FormDoc;
  currentEmployee: Employee | null;
  onClose: () => void;
  onSigned: () => void;
  isImage: boolean;
  isPdf: boolean;
}

function SigningModal({ doc, currentEmployee, onClose, onSigned, isImage, isPdf }: SigningModalProps) {
  const [savedSignature, setSavedSignature] = useState<EmployeeSignature | null>(null);
  const [loadingSig, setLoadingSig] = useState(true);
  const [mode, setMode] = useState<'choose' | 'draw' | 'saved'>('choose');
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [signing, setSigning] = useState(false);
  const [position, setPosition] = useState({ x: 50, y: 80 });
  const [sigSize, setSigSize] = useState({ w: 200, h: 80 });
  const [dragging, setDragging] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    (async () => {
      if (!currentEmployee) return;
      const { data } = await supabase
        .from('employee_signatures')
        .select('*')
        .eq('employee_id', currentEmployee.id)
        .maybeSingle();
      setSavedSignature((data || null) as EmployeeSignature | null);
      setLoadingSig(false);
    })();
  }, [currentEmployee]);

  const handleStartDrag = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setDragging(true);
  };

  const handleDrag = (e: React.MouseEvent | React.TouchEvent) => {
    if (!dragging || !containerRef.current) return;
    e.preventDefault();
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    setPosition({
      x: Math.max(0, Math.min(90, x)),
      y: Math.max(0, Math.min(95, y)),
    });
  };

  const handleEndDrag = () => setDragging(false);

  const handleSign = async () => {
    if (!signatureData || !currentEmployee) return;
    setSigning(true);

    try {
      if (isImage) {
        // Overlay signature on image using canvas
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = doc.file_url;
        await new Promise((resolve) => { img.onload = resolve; });

        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0);

        const sigImg = new Image();
        sigImg.src = signatureData;
        await new Promise((resolve) => { sigImg.onload = resolve; });

        const sigW = (sigSize.w / 100) * img.naturalWidth;
        const sigH = (sigSize.h / 100) * img.naturalHeight;
        const sigX = (position.x / 100) * img.naturalWidth;
        const sigY = (position.y / 100) * img.naturalHeight;
        ctx.drawImage(sigImg, sigX, sigY, sigW, sigH);

        const dataUrl = canvas.toDataURL('image/png');
        const blob = await (await fetch(dataUrl)).blob();
        const signedFileName = `signed-${Date.now()}-${Math.random().toString(36).substring(2)}.png`;
        const signedPath = `forms/${signedFileName}`;
        await supabase.storage.from('forms').upload(signedPath, blob);
        const { data: urlData } = supabase.storage.from('forms').getPublicUrl(signedPath);

        await supabase.from('forms').update({
          signed_file_url: urlData.publicUrl,
          signed_by: currentEmployee.id,
          signed_at: new Date().toISOString(),
        }).eq('id', doc.id);
      } else if (isPdf) {
        // Overlay signature on PDF using pdf-lib
        const pdfRes = await fetch(doc.file_url);
        const pdfBytes = await pdfRes.arrayBuffer();
        const pdfDoc = await PDFDocument.load(pdfBytes);
        const pages = pdfDoc.getPages();
        const firstPage = pages[0];
        const { width: pageW, height: pageH } = firstPage.getSize();

        const sigImg = new Image();
        sigImg.src = signatureData;
        await new Promise((resolve) => { sigImg.onload = resolve; });

        const sigBase64 = signatureData.split(',')[1];
        const sigBytes = Uint8Array.from(atob(sigBase64), (c) => c.charCodeAt(0));
        const embeddedSig = await pdfDoc.embedPng(sigBytes);

        const sigW = (sigSize.w / 100) * pageW;
        const sigH = (sigSize.h / 100) * pageW * (embeddedSig.height / embeddedSig.width);
        const sigX = (position.x / 100) * pageW;
        const sigY = pageH - (position.y / 100) * pageH - sigH;

        firstPage.drawImage(embeddedSig, { x: sigX, y: sigY, width: sigW, height: sigH });

        const signedPdfBytes = await pdfDoc.save();
        const signedBlob = new Blob([signedPdfBytes as BlobPart], { type: 'application/pdf' });
        const signedFileName = `signed-${Date.now()}-${Math.random().toString(36).substring(2)}.pdf`;
        const signedPath = `forms/${signedFileName}`;
        await supabase.storage.from('forms').upload(signedPath, signedBlob);
        const { data: urlData } = supabase.storage.from('forms').getPublicUrl(signedPath);

        await supabase.from('forms').update({
          signed_file_url: urlData.publicUrl,
          signed_by: currentEmployee.id,
          signed_at: new Date().toISOString(),
        }).eq('id', doc.id);
      }

      onSigned();
    } catch (err) {
      alert('Erro ao assinar documento: ' + (err as Error).message);
    }
    setSigning(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-3xl p-6 shadow-xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-slate-800">Assinar Documento</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        {/* Document preview with signature overlay */}
        <div
          ref={containerRef}
          className="relative border-2 border-slate-200 rounded-xl overflow-hidden bg-slate-50 mb-4"
          onMouseMove={handleDrag}
          onMouseUp={handleEndDrag}
          onMouseLeave={handleEndDrag}
          onTouchMove={handleDrag}
          onTouchEnd={handleEndDrag}
        >
          {isImage ? (
            <img
              ref={imgRef}
              src={doc.file_url}
              alt={doc.title}
              className="w-full h-auto select-none"
              draggable={false}
            />
          ) : (
            <iframe
              src={doc.file_url}
              className="w-full h-[400px] border-0"
              title={doc.title}
            />
          )}
          {signatureData && isImage && (
            <img
              src={signatureData}
              alt="Assinatura"
              className="absolute opacity-80 pointer-events-none"
              style={{
                left: `${position.x}%`,
                top: `${position.y}%`,
                width: `${sigSize.w}%`,
                height: 'auto',
              }}
            />
          )}
          {signatureData && isImage && (
            <div
              className="absolute cursor-move border-2 border-blue-500 rounded bg-blue-500/10"
              style={{
                left: `${position.x}%`,
                top: `${position.y}%`,
                width: `${sigSize.w}%`,
                height: `${sigSize.h}%`,
              }}
              onMouseDown={handleStartDrag}
              onTouchStart={handleStartDrag}
            >
              <div className="flex items-center justify-center h-full text-xs text-blue-500 select-none">
                Arraste para posicionar
              </div>
            </div>
          )}
        </div>

        {/* Signature size slider */}
        {signatureData && (
          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Tamanho da Assinatura: {sigSize.w}%</label>
            <input
              type="range"
              min={100}
              max={400}
              step={10}
              value={sigSize.w}
              onChange={(e) => setSigSize({ w: parseInt(e.target.value), h: parseInt(e.target.value) * 0.4 })}
              className="w-full"
            />
          </div>
        )}

        {/* Signature source */}
        {loadingSig ? (
          <p className="text-center text-slate-400 text-sm py-4">Carregando...</p>
        ) : !signatureData ? (
          mode === 'choose' ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-600 font-medium">Escolha como assinar:</p>
              <div className="grid grid-cols-2 gap-3">
                {savedSignature && (
                  <button
                    onClick={() => { setSignatureData(savedSignature.signature_data); setMode('saved'); }}
                    className="flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-slate-200 hover:border-blue-400 hover:bg-blue-50 transition-all"
                  >
                    <div className="bg-slate-50 rounded-lg p-2">
                      <img src={savedSignature.signature_data} alt="Assinatura salva" className="h-12 w-auto" />
                    </div>
                    <span className="text-sm font-medium text-slate-700">Usar Assinatura Salva</span>
                  </button>
                )}
                <button
                  onClick={() => setMode('draw')}
                  className="flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-slate-200 hover:border-blue-400 hover:bg-blue-50 transition-all"
                >
                  <PenLine className="w-8 h-8 text-blue-600" />
                  <span className="text-sm font-medium text-slate-700">Fazer Nova Assinatura</span>
                </button>
              </div>
              {!savedSignature && (
                <p className="text-xs text-slate-400 text-center">
                  Você ainda não tem assinatura salva. Crie uma no seu perfil para reutilizar depois.
                </p>
              )}
            </div>
          ) : (
            <SignaturePad
              onSave={(data) => { setSignatureData(data); setMode('saved'); }}
              onCancel={() => setMode('choose')}
              initialData={savedSignature?.signature_data}
            />
          )
        ) : (
          <div className="flex items-center gap-3 p-3 bg-green-50 rounded-xl border border-green-200">
            <Check className="w-5 h-5 text-green-600" />
            <span className="text-sm text-green-700 font-medium">Assinatura pronta! Posicione no documento acima.</span>
            <button
              onClick={() => { setSignatureData(null); setMode('choose'); }}
              className="ml-auto text-sm text-slate-500 hover:text-slate-700"
            >
              Trocar
            </button>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex gap-3 mt-5">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-medium hover:bg-slate-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleSign}
            disabled={!signatureData || signing}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {signing ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Assinando...
              </>
            ) : (
              <>
                <PenLine className="w-4 h-4" />
                Aplicar Assinatura
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
