import { useRef, useState, useEffect, useCallback } from 'react';
import {
  Eraser,
  Check,
  Type,
  Upload,
  PenTool,
  Sparkles,
  Sliders,
  Maximize2,
  Image as ImageIcon,
  CheckCircle2,
  Eye,
  RefreshCw,
} from 'lucide-react';

interface SignaturePadProps {
  onSave: (dataUrl: string) => void;
  onCancel: () => void;
  initialData?: string | null;
  initialName?: string | null;
  compact?: boolean;
}

interface FontOption {
  id: string;
  name: string;
  fontFamily: string;
  label: string;
  description: string;
  sizeMultiplier: number;
}

const FORMAL_FONTS: FontOption[] = [
  {
    id: 'great-vibes',
    name: 'Great Vibes',
    fontFamily: '"Great Vibes", cursive',
    label: '1. Caligrafia Clássica',
    description: 'Tradicional, fluida e imponente',
    sizeMultiplier: 1.15,
  },
  {
    id: 'alex-brush',
    name: 'Alex Brush',
    fontFamily: '"Alex Brush", cursive',
    label: '2. Executiva Tradicional',
    description: 'Elegante, equilibrada e formal',
    sizeMultiplier: 1.1,
  },
  {
    id: 'pinyon-script',
    name: 'Pinyon Script',
    fontFamily: '"Pinyon Script", cursive',
    label: '3. Notarial & Solene',
    description: 'Estilo cartório e documentos solenes',
    sizeMultiplier: 1.1,
  },
  {
    id: 'allura',
    name: 'Allura',
    fontFamily: '"Allura", cursive',
    label: '4. Elegante & Fina',
    description: 'Traços refinados e sofisticados',
    sizeMultiplier: 1.05,
  },
  {
    id: 'dancing-script',
    name: 'Dancing Script',
    fontFamily: '"Dancing Script", cursive',
    label: '5. Moderna Dinâmica',
    description: 'Ágil, expressiva e corporativa',
    sizeMultiplier: 0.95,
  },
  {
    id: 'sacramento',
    name: 'Sacramento',
    fontFamily: '"Sacramento", cursive',
    label: '6. Manuscrita Contínua',
    description: 'Fluidez limpa e conectada',
    sizeMultiplier: 1.1,
  },
  {
    id: 'marck-script',
    name: 'Marck Script',
    fontFamily: '"Marck Script", cursive',
    label: '7. Tinteiro Formal',
    description: 'Firme com acabamento de caneta-tinteiro',
    sizeMultiplier: 0.95,
  },
  {
    id: 'monte-carlo',
    name: 'MonteCarlo',
    fontFamily: '"MonteCarlo", cursive',
    label: '8. Cursiva Nobre',
    description: 'Capitulares nobres e clássicas',
    sizeMultiplier: 1.0,
  },
  {
    id: 'caveat',
    name: 'Caveat',
    fontFamily: '"Caveat", cursive',
    label: '9. Autêntica Espontânea',
    description: 'Escrita manual natural e autêntica',
    sizeMultiplier: 0.9,
  },
  {
    id: 'satisfy',
    name: 'Satisfy',
    fontFamily: '"Satisfy", cursive',
    label: '10. Pincelada Corporativa',
    description: 'Traço suave com peso equilibrado',
    sizeMultiplier: 0.95,
  },
];

const INK_COLORS = [
  { id: 'black', label: 'Preto Formal', color: '#0f172a' },
  { id: 'darkblue', label: 'Azul Caneta', color: '#1e3a8a' },
  { id: 'royalblue', label: 'Azul Real', color: '#2563eb' },
  { id: 'darkgray', label: 'Grafite', color: '#334155' },
];

/**
 * Crops transparent or white bounding-box padding from a canvas
 * so the output PNG is tightly trimmed and won't take excessive space on documents.
 */
function trimCanvas(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const alpha = data[idx + 3];
      // If pixel is not fully transparent
      if (alpha > 15) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // If nothing drawn, return small empty canvas
  if (minX > maxX || minY > maxY) {
    const emptyCanvas = document.createElement('canvas');
    emptyCanvas.width = 100;
    emptyCanvas.height = 40;
    return emptyCanvas;
  }

  // Add a small safe padding (10px)
  const padding = 12;
  const trimmedWidth = Math.min(w, maxX - minX + padding * 2);
  const trimmedHeight = Math.min(h, maxY - minY + padding * 2);

  const trimmedCanvas = document.createElement('canvas');
  trimmedCanvas.width = trimmedWidth;
  trimmedCanvas.height = trimmedHeight;

  const trimmedCtx = trimmedCanvas.getContext('2d');
  if (!trimmedCtx) return canvas;

  trimmedCtx.drawImage(
    canvas,
    Math.max(0, minX - padding),
    Math.max(0, minY - padding),
    trimmedWidth,
    trimmedHeight,
    0,
    0,
    trimmedWidth,
    trimmedHeight
  );

  return trimmedCanvas;
}

export function SignaturePad({
  onSave,
  onCancel,
  initialData,
  initialName,
  compact = false,
}: SignaturePadProps) {
  const [tab, setTab] = useState<'fonts' | 'upload' | 'draw'>('fonts');

  // Mode 1: Font Generator State
  const [typedName, setTypedName] = useState(initialName || '');
  const [selectedFont, setSelectedFont] = useState<string>('great-vibes');
  const [inkColor, setInkColor] = useState<string>('#0f172a');
  const [fontSize, setFontSize] = useState<number>(36);
  const [includeLine, setIncludeLine] = useState(false);

  // Mode 2: Upload State
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [removeWhiteBg, setRemoveWhiteBg] = useState(true);
  const [uploadScale, setUploadScale] = useState<number>(85);

  // Mode 3: Draw Canvas State
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawHasContent, setDrawHasContent] = useState(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  // Preview generated signature
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialData || null);

  // Initial load
  useEffect(() => {
    if (initialData) {
      setPreviewUrl(initialData);
      setTab('draw');
    }
  }, [initialData]);

  // Generate Font Signature to Canvas
  const generateFontSignature = useCallback(
    (name: string, fontId: string, color: string, size: number, withLine: boolean) => {
      const font = FORMAL_FONTS.find((f) => f.id === fontId) || FORMAL_FONTS[0];
      if (!name.trim()) return null;

      const canvas = document.createElement('canvas');
      canvas.width = 700;
      canvas.height = 200;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const computedSize = Math.round(size * font.sizeMultiplier);
      ctx.font = `${computedSize}px ${font.fontFamily}`;
      ctx.fillStyle = color;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';

      // Draw text centered
      const centerY = withLine ? 85 : 100;
      ctx.fillText(name.trim(), canvas.width / 2, centerY);

      // Optional baseline under signature
      if (withLine) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const textMetrics = ctx.measureText(name.trim());
        const lineWidth = Math.min(canvas.width - 60, textMetrics.width + 40);
        const startX = (canvas.width - lineWidth) / 2;
        ctx.moveTo(startX, 130);
        ctx.lineTo(startX + lineWidth, 130);
        ctx.stroke();
      }

      const trimmed = trimCanvas(canvas);
      return trimmed.toDataURL('image/png');
    },
    []
  );

  // Recompute preview when font/name/color changes
  useEffect(() => {
    if (tab === 'fonts') {
      if (typedName.trim()) {
        const url = generateFontSignature(typedName, selectedFont, inkColor, fontSize, includeLine);
        setPreviewUrl(url);
      } else {
        setPreviewUrl(null);
      }
    }
  }, [tab, typedName, selectedFont, inkColor, fontSize, includeLine, generateFontSignature]);

  // Process Uploaded Image & Transparent Removal
  const processUploadedImage = useCallback(
    (dataUrl: string, autoRemoveBg: boolean, scalePct: number) => {
      const img = new Image();
      img.onload = () => {
        const maxTargetW = Math.round(500 * (scalePct / 100));
        const maxTargetH = Math.round(180 * (scalePct / 100));

        let width = img.width;
        let height = img.height;

        if (width > maxTargetW || height > maxTargetH) {
          const ratio = Math.min(maxTargetW / width, maxTargetH / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(img, 0, 0, width, height);

        if (autoRemoveBg) {
          const imgData = ctx.getImageData(0, 0, width, height);
          const d = imgData.data;

          for (let i = 0; i < d.length; i += 4) {
            const r = d[i];
            const g = d[i + 1];
            const b = d[i + 2];

            // If near white / light gray paper background, make transparent
            if (r > 200 && g > 200 && b > 200) {
              d[i + 3] = 0;
            } else if (r > 165 && g > 165 && b > 165) {
              // Fade out off-white
              const avg = (r + g + b) / 3;
              const alphaRatio = Math.max(0, 1 - (avg - 165) / (255 - 165));
              d[i + 3] = Math.round(d[i + 3] * alphaRatio);
            }
          }
          ctx.putImageData(imgData, 0, 0);
        }

        const trimmed = trimCanvas(canvas);
        setPreviewUrl(trimmed.toDataURL('image/png'));
      };
      img.src = dataUrl;
    },
    []
  );

  // Mode 2: Handle File Input
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      setUploadedImage(result);
      processUploadedImage(result, removeWhiteBg, uploadScale);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (tab === 'upload' && uploadedImage) {
      processUploadedImage(uploadedImage, removeWhiteBg, uploadScale);
    }
  }, [tab, uploadedImage, removeWhiteBg, uploadScale, processUploadedImage]);

  // Mode 3: Canvas Setup
  useEffect(() => {
    if (tab !== 'draw') return;
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = canvas.offsetWidth * 2;
    canvas.height = canvas.offsetHeight * 2;
    ctx.scale(2, 2);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = inkColor;

    if (initialData && tab === 'draw') {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.offsetWidth, canvas.offsetHeight);
        setDrawHasContent(true);
      };
      img.src = initialData;
    }
  }, [tab, initialData, inkColor]);

  const getDrawPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ('touches' in e) {
      return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setIsDrawing(true);
    lastPoint.current = getDrawPos(e);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !lastPoint.current) return;
    e.preventDefault();
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;
    const pos = getDrawPos(e);
    ctx.beginPath();
    ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastPoint.current = pos;
    setDrawHasContent(true);
  };

  const endDraw = () => {
    setIsDrawing(false);
    lastPoint.current = null;
    if (drawCanvasRef.current) {
      const trimmed = trimCanvas(drawCanvasRef.current);
      setPreviewUrl(trimmed.toDataURL('image/png'));
    }
  };

  const clearDraw = () => {
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, canvas.offsetWidth, canvas.offsetHeight);
    setDrawHasContent(false);
    setPreviewUrl(null);
  };

  // Final Save Handler
  const handleConfirmSave = () => {
    if (tab === 'fonts') {
      const url = generateFontSignature(typedName, selectedFont, inkColor, fontSize, includeLine);
      if (url) onSave(url);
    } else if (tab === 'upload') {
      if (previewUrl) onSave(previewUrl);
    } else {
      if (drawCanvasRef.current) {
        const trimmed = trimCanvas(drawCanvasRef.current);
        onSave(trimmed.toDataURL('image/png'));
      } else if (previewUrl) {
        onSave(previewUrl);
      }
    }
  };

  const canSave = Boolean(
    (tab === 'fonts' && typedName.trim() && previewUrl) ||
      (tab === 'upload' && previewUrl) ||
      (tab === 'draw' && (drawHasContent || previewUrl))
  );

  return (
    <div className="space-y-4 [color-scheme:dark]">
      {/* Tab Switcher */}
      <div className="flex items-center gap-1.5 p-1 bg-[#070d1e] rounded-xl border border-[#1e2d54]">
        <button
          type="button"
          onClick={() => setTab('fonts')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            tab === 'fonts'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#121f3f]'
          }`}
        >
          <Type className="w-4 h-4 text-amber-400" />
          <span>Digitar Nome (10 Fontes)</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('upload')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            tab === 'upload'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#121f3f]'
          }`}
        >
          <Upload className="w-4 h-4 text-emerald-400" />
          <span>Enviar Foto / PNG</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('draw')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            tab === 'draw'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#121f3f]'
          }`}
        >
          <PenTool className="w-4 h-4 text-cyan-400" />
          <span>Desenhar Manualmente</span>
        </button>
      </div>

      {/* ========================================================
          TAB 1: DIGITAR NOME COM 10 FONTES FORMAIS
         ======================================================== */}
      {tab === 'fonts' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Seu Nome Completo ou Rubrica *
              </label>
              <input
                type="text"
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                placeholder="Ex: Diarley Duarte"
                className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Cor da Tinta</label>
              <div className="flex items-center gap-2">
                {INK_COLORS.map((ink) => (
                  <button
                    key={ink.id}
                    type="button"
                    onClick={() => setInkColor(ink.color)}
                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      inkColor === ink.color
                        ? 'border-blue-500 bg-blue-950/50 text-white ring-1 ring-blue-500'
                        : 'border-[#1e2d54] bg-[#070d1e] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-slate-700"
                      style={{ backgroundColor: ink.color }}
                    />
                    <span className="hidden sm:inline">{ink.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 10 Formal Fonts Grid Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Escolha o Estilo Formal da sua Assinatura (10 opções)
              </label>
              <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeLine}
                  onChange={(e) => setIncludeLine(e.target.checked)}
                  className="rounded border-[#1e2d54]"
                />
                Incluir linha de apoio
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto p-1 border border-[#1e2d54] rounded-2xl bg-[#070d1e]/80 custom-scrollbar">
              {FORMAL_FONTS.map((font) => {
                const isSelected = selectedFont === font.id;
                const sampleName = typedName.trim() || 'Diarley Duarte';

                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() => setSelectedFont(font.id)}
                    className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-blue-500 bg-gradient-to-r from-blue-950/60 to-indigo-950/60 ring-2 ring-blue-500/30'
                        : 'border-[#1e2d54] bg-[#0b1428] hover:border-slate-600 hover:bg-[#0f1d3d]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-bold text-slate-300">{font.label}</span>
                      {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                    </div>

                    <div
                      className="text-center py-2 px-1 text-slate-100 truncate"
                      style={{
                        fontFamily: font.fontFamily,
                        fontSize: `${Math.round(26 * font.sizeMultiplier)}px`,
                        color: isSelected ? '#ffffff' : '#cbd5e1',
                      }}
                    >
                      {sampleName}
                    </div>

                    <span className="text-[10px] text-slate-500 truncate block mt-0.5">
                      {font.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: ENVIAR IMAGEM / PNG (TAMANHO PEQUENO E COMPACTO)
         ======================================================== */}
      {tab === 'upload' && (
        <div className="space-y-4">
          <div className="p-5 bg-[#070d1e] border-2 border-dashed border-[#1e2d54] rounded-2xl text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <ImageIcon className="w-6 h-6" />
            </div>

            <div>
              <p className="text-sm font-bold text-white">Selecione uma imagem ou PNG da sua assinatura</p>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                Dica: O sistema otimiza o tamanho para caber perfeitamente no espaço de assinatura da folha sem ficar gigante.
              </p>
            </div>

            <label className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-lg shadow-emerald-950/40">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadedFileName ? 'Trocar Imagem' : 'Escolher Arquivo (PNG / JPG)'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {uploadedFileName && (
              <p className="text-[11px] text-emerald-400 font-mono">Arquivo: {uploadedFileName}</p>
            )}
          </div>

          {uploadedImage && (
            <div className="p-3.5 bg-[#0b1428] border border-[#1e2d54] rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={removeWhiteBg}
                  onChange={(e) => setRemoveWhiteBg(e.target.checked)}
                  className="rounded border-[#1e2d54]"
                />
                Remover fundo branco da foto automaticamente
              </label>

              <div className="flex items-center gap-2">
                <span className="text-slate-400">Tamanho na folha:</span>
                <button
                  type="button"
                  onClick={() => setUploadScale(65)}
                  className={`px-2.5 py-1 rounded-lg font-bold ${
                    uploadScale === 65 ? 'bg-blue-600 text-white' : 'bg-[#070d1e] text-slate-400'
                  }`}
                >
                  Pequeno
                </button>
                <button
                  type="button"
                  onClick={() => setUploadScale(85)}
                  className={`px-2.5 py-1 rounded-lg font-bold ${
                    uploadScale === 85 ? 'bg-blue-600 text-white' : 'bg-[#070d1e] text-slate-400'
                  }`}
                >
                  Médio
                </button>
                <button
                  type="button"
                  onClick={() => setUploadScale(100)}
                  className={`px-2.5 py-1 rounded-lg font-bold ${
                    uploadScale === 100 ? 'bg-blue-600 text-white' : 'bg-[#070d1e] text-slate-400'
                  }`}
                >
                  Original
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          TAB 3: DESENHO MANUAL NO CANVAS
         ======================================================== */}
      {tab === 'draw' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300">Desenhe no espaço abaixo:</span>
            <div className="flex items-center gap-2">
              {INK_COLORS.map((ink) => (
                <button
                  key={ink.id}
                  type="button"
                  onClick={() => setInkColor(ink.color)}
                  className={`w-5 h-5 rounded-full border transition-all ${
                    inkColor === ink.color ? 'scale-125 ring-2 ring-white border-transparent' : 'border-slate-700'
                  }`}
                  style={{ backgroundColor: ink.color }}
                  title={ink.label}
                />
              ))}
            </div>
          </div>

          <div
            className={`relative bg-white border-2 border-dashed border-[#1e2d54] rounded-2xl overflow-hidden cursor-crosshair ${
              compact ? 'h-32' : 'h-44'
            }`}
          >
            <canvas
              ref={drawCanvasRef}
              className="w-full h-full touch-none"
              onMouseDown={startDraw}
              onMouseMove={draw}
              onMouseUp={endDraw}
              onMouseLeave={endDraw}
              onTouchStart={startDraw}
              onTouchMove={draw}
              onTouchEnd={endDraw}
            />
            {!drawHasContent && !previewUrl && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="text-xs text-slate-400 font-medium select-none">
                  Desenhe sua assinatura com o dedo ou mouse aqui
                </span>
              </div>
            )}
          </div>

          <div className="flex justify-start">
            <button
              type="button"
              onClick={clearDraw}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#1e2d54] text-slate-300 text-xs font-medium hover:bg-[#121f3f] transition-colors cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" />
              Limpar Desenho
            </button>
          </div>
        </div>
      )}

      {/* ========================================================
          LIVE PREVIEW BOX (HOW IT LOOKS ON THE DOCUMENT / SHEET)
         ======================================================== */}
      {previewUrl && (
        <div className="bg-[#070d1e] rounded-2xl border border-[#1e2d54] p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
            <span className="flex items-center gap-1.5 text-blue-400">
              <Eye className="w-3.5 h-3.5" /> Prévia da Assinatura (Fundo Transparente)
            </span>
            <span className="text-emerald-400 font-semibold">Tamanho Compacto Otimizado</span>
          </div>

          <div className="bg-white rounded-xl p-3 flex items-center justify-center min-h-[75px] border border-slate-300 shadow-inner">
            <img
              src={previewUrl}
              alt="Prévia da Assinatura"
              className="max-h-16 max-w-full object-contain filter drop-shadow-sm"
            />
          </div>
        </div>
      )}

      {/* Action Footer */}
      <div className="flex items-center gap-2 pt-2 border-t border-[#172545]">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 rounded-xl border border-[#1e2d54] text-slate-300 text-xs font-semibold hover:bg-[#121f3f] transition-colors cursor-pointer"
        >
          Cancelar
        </button>

        <button
          type="button"
          onClick={handleConfirmSave}
          disabled={!canSave}
          className="flex-1 flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold transition-all disabled:opacity-40 cursor-pointer shadow-lg shadow-blue-600/30"
        >
          <Check className="w-4 h-4" />
          <span>Confirmar e Usar Esta Assinatura</span>
        </button>
      </div>
    </div>
  );
}
