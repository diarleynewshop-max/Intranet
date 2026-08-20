import React, { useState, useRef } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Highlighter,
  Heading1,
  Heading2,
  List,
  Quote,
  Smile,
  Link as LinkIcon,
  Eye,
  Edit3,
} from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  rows?: number;
  minHeight?: string;
}

const EMOJI_CATEGORIES = [
  {
    name: 'Reações & Emoções',
    emojis: ['👍', '👏', '🎉', '❤️', '🔥', '🚀', '⭐', '✨', '💡', '🏆', '🙌', '💪', '🎯', '💯'],
  },
  {
    name: 'Rostos & Expressões',
    emojis: ['😊', '😄', '😎', '🥳', '🤝', '👋', '🤩', '🤔', '🙏', '🫡', '😍', '👀', '📢', '💬'],
  },
  {
    name: 'Corporativo & Trabalho',
    emojis: ['💼', '📊', '📈', '📋', '📁', '📌', '📎', '🗓️', '⏰', '🏢', '💻', '✉️', '🔒', '🔑'],
  },
  {
    name: 'Avisos & Destaques',
    emojis: ['🚨', '⚠️', '🔔', '📣', '🌸', '💙', '🎂', '🎁', '🎈', '⭐', '✅', '❌', 'ℹ️', '🛑'],
  },
];

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Escreva sua mensagem com formatação...',
  rows = 5,
  minHeight = '140px',
}: RichTextEditorProps) {
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Helper to wrap selected text or insert format tags
  const applyFormat = (prefix: string, suffix: string = prefix, defaultPlaceholder: string = '') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = value.substring(start, end);
    const contentToWrap = selected || defaultPlaceholder;

    const newText =
      value.substring(0, start) +
      prefix +
      contentToWrap +
      suffix +
      value.substring(end);

    onChange(newText);

    setTimeout(() => {
      textarea.focus();
      const cursorPosition = selected
        ? start + prefix.length + contentToWrap.length + suffix.length
        : start + prefix.length;
      textarea.setSelectionRange(cursorPosition, cursorPosition + (selected ? 0 : defaultPlaceholder.length));
    }, 0);
  };

  const handleInsertEmoji = (emoji: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      onChange(value + emoji);
      setShowEmojiPicker(false);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const newText = value.substring(0, start) + emoji + value.substring(end);
    onChange(newText);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + emoji.length, start + emoji.length);
    }, 0);

    setShowEmojiPicker(false);
  };

  const handleInsertLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrl.trim()) return;

    const formattedLink = `[${linkText.trim() || linkUrl.trim()}](${linkUrl.trim().startsWith('http') ? linkUrl.trim() : `https://${linkUrl.trim()}`})`;
    applyFormat('', '', formattedLink);

    setLinkText('');
    setLinkUrl('');
    setShowLinkModal(false);
  };

  return (
    <div className="border border-[#1e2d54] rounded-2xl bg-[#070d1e] overflow-hidden focus-within:border-blue-500 transition-all shadow-inner">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#0b1428] border-b border-[#172545] flex-wrap gap-1">
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            title="Negrito (**texto**)"
            onClick={() => applyFormat('**', '**', 'texto em negrito')}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#152449] transition-all"
          >
            <Bold className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Itálico (*texto*)"
            onClick={() => applyFormat('*', '*', 'texto em itálico')}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#152449] transition-all"
          >
            <Italic className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Sublinhado (<u>texto</u>)"
            onClick={() => applyFormat('<u>', '</u>', 'texto sublinhado')}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#152449] transition-all"
          >
            <Underline className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Destaque / Marca-texto (<mark>texto</mark>)"
            onClick={() => applyFormat('<mark>', '</mark>', 'texto destacado')}
            className="p-1.5 rounded-lg text-amber-400 hover:text-amber-300 hover:bg-amber-950/40 transition-all"
          >
            <Highlighter className="w-4 h-4" />
          </button>

          <div className="w-[1px] h-4 bg-[#1e2d54] mx-1" />

          <button
            type="button"
            title="Título Principal (# Título)"
            onClick={() => applyFormat('# ', '', 'Título')}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#152449] transition-all"
          >
            <Heading1 className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Subtítulo (## Subtítulo)"
            onClick={() => applyFormat('## ', '', 'Subtítulo')}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#152449] transition-all"
          >
            <Heading2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Lista com Marcadores (- Item)"
            onClick={() => applyFormat('- ', '', 'Item da lista')}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#152449] transition-all"
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Citação / Bloco de Alerta (> Mensagem)"
            onClick={() => applyFormat('> ', '', 'Destaque ou citação importante')}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#152449] transition-all"
          >
            <Quote className="w-4 h-4" />
          </button>

          <div className="w-[1px] h-4 bg-[#1e2d54] mx-1" />

          {/* Emoji Picker Trigger */}
          <div className="relative">
            <button
              type="button"
              title="Inserir Emoji"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className={`p-1.5 rounded-lg transition-all flex items-center gap-1 text-xs font-medium ${
                showEmojiPicker
                  ? 'bg-blue-600 text-white'
                  : 'text-amber-400 hover:text-amber-300 hover:bg-[#152449]'
              }`}
            >
              <Smile className="w-4 h-4" />
              <span>Emoji</span>
            </button>

            {showEmojiPicker && (
              <div className="absolute left-0 top-full mt-2 z-50 bg-[#0b1428] border border-[#1e2d54] rounded-2xl shadow-2xl p-3 w-72 max-h-72 overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-[#172545] mb-2">
                  <span className="text-xs font-bold text-slate-200">Escolha um Emoji</span>
                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker(false)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    ✕
                  </button>
                </div>
                <div className="space-y-3">
                  {EMOJI_CATEGORIES.map((cat) => (
                    <div key={cat.name}>
                      <span className="text-[10px] font-semibold text-slate-400 block mb-1 uppercase tracking-wider">
                        {cat.name}
                      </span>
                      <div className="grid grid-cols-7 gap-1">
                        {cat.emojis.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => handleInsertEmoji(emoji)}
                            className="w-8 h-8 rounded-lg hover:bg-blue-600/30 hover:scale-110 active:scale-95 flex items-center justify-center text-base transition-all"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Link Button */}
          <button
            type="button"
            title="Inserir Link"
            onClick={() => setShowLinkModal(true)}
            className="p-1.5 rounded-lg text-slate-300 hover:text-blue-400 hover:bg-[#152449] transition-all"
          >
            <LinkIcon className="w-4 h-4" />
          </button>
        </div>

        {/* View Mode Toggle: Edit vs Preview */}
        <div className="flex items-center bg-[#070d1e] p-0.5 rounded-xl border border-[#1e2d54]">
          <button
            type="button"
            onClick={() => setActiveTab('edit')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'edit'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Editar</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'preview'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Visualizar</span>
          </button>
        </div>
      </div>

      {/* Editor Content Area */}
      {activeTab === 'edit' ? (
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows}
          style={{ minHeight }}
          className="w-full p-3.5 bg-transparent text-slate-100 placeholder-slate-500 text-sm focus:outline-none resize-y leading-relaxed font-sans"
        />
      ) : (
        <div
          style={{ minHeight }}
          className="p-3.5 bg-[#081024] text-slate-100 text-sm overflow-y-auto leading-relaxed"
        >
          {value.trim() ? (
            <RichContentRenderer content={value} />
          ) : (
            <span className="text-slate-500 italic text-xs">Nada digitado ainda para pré-visualização.</span>
          )}
        </div>
      )}

      {/* Insert Link Modal */}
      {showLinkModal && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowLinkModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#1e2d54] rounded-2xl w-full max-w-sm p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <LinkIcon className="w-4 h-4 text-blue-400" />
              Inserir Link no Texto
            </h3>
            <form onSubmit={handleInsertLink} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Texto do Link (Âncora)</label>
                <input
                  type="text"
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  placeholder="Ex: Clique aqui, Manual da Empresa"
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">URL de Destino</label>
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://exemplo.com.br"
                  required
                  className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLinkModal(false)}
                  className="px-3 py-1.5 rounded-xl border border-[#1e2d54] text-slate-400 hover:text-white text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-600/30"
                >
                  Inserir Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * RichContentRenderer
 * Parses markdown-like and safe HTML formatting for display across the application.
 */
export function RichContentRenderer({ content, className = '' }: { content: string; className?: string }) {
  if (!content) return null;

  // Split lines to handle markdown headings, lists, quotes, and paragraphs
  const lines = content.split('\n');

  const renderFormattedInline = (text: string) => {
    // 1. Process Links [title](url)
    const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
    const parts: (string | React.ReactNode)[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = linkRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(text.substring(lastIndex, match.index));
      }
      const title = match[1];
      const url = match[2];
      parts.push(
        <a
          key={`link-${match.index}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-400 hover:text-blue-300 underline font-medium inline-flex items-center gap-0.5 hover:underline"
        >
          {title} ↗
        </a>
      );
      lastIndex = linkRegex.lastIndex;
    }
    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }

    // 2. Further process string segments for bold, italic, underline, mark
    return parts.map((part, pIdx) => {
      if (typeof part !== 'string') return part;

      // Handle raw tags: <mark>, <u>, <b>, <i>, **, *
      let html = part
        .replace(/<mark>(.*?)<\/mark>/gi, '<mark class="bg-amber-400/20 text-amber-200 px-1 py-0.5 rounded border border-amber-400/30 font-semibold">$1</mark>')
        .replace(/<u>(.*?)<\/u>/gi, '<u class="underline decoration-blue-400 decoration-2 underline-offset-2">$1</u>')
        .replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-white">$1</strong>')
        .replace(/\*(.*?)\*/g, '<em class="italic text-slate-200">$1</em>');

      return <span key={pIdx} dangerouslySetInnerHTML={{ __html: html }} />;
    });
  };

  return (
    <div className={`space-y-2 text-slate-300 leading-relaxed break-words ${className}`}>
      {lines.map((line, idx) => {
        const trimmed = line.trim();

        // Empty line
        if (!trimmed) {
          return <div key={idx} className="h-2" />;
        }

        // Heading 1 (# )
        if (trimmed.startsWith('# ')) {
          return (
            <h2 key={idx} className="text-lg font-bold text-white tracking-tight mt-2 mb-1">
              {renderFormattedInline(trimmed.substring(2))}
            </h2>
          );
        }

        // Heading 2 (## )
        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={idx} className="text-base font-semibold text-blue-300 mt-2 mb-1">
              {renderFormattedInline(trimmed.substring(3))}
            </h3>
          );
        }

        // Quote / Callout (> )
        if (trimmed.startsWith('> ')) {
          return (
            <blockquote
              key={idx}
              className="border-l-4 border-blue-500 bg-blue-950/30 px-3.5 py-2 rounded-r-xl text-slate-200 text-xs my-1.5 shadow-sm italic"
            >
              {renderFormattedInline(trimmed.substring(2))}
            </blockquote>
          );
        }

        // List item (- or * )
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 text-xs text-slate-200 pl-2">
              <span className="text-blue-400 font-bold">•</span>
              <span className="flex-1">{renderFormattedInline(trimmed.substring(2))}</span>
            </div>
          );
        }

        // Default paragraph
        return (
          <p key={idx} className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {renderFormattedInline(line)}
          </p>
        );
      })}
    </div>
  );
}
