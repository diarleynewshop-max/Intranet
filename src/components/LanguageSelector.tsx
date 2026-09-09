import React, { useState, useRef, useEffect } from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { useI18n, type SupportedLanguage } from '@/lib/i18n';

// Bandeiras em SVG com alta fidelidade (evita o problema do Windows que renderiza emojis de bandeira como texto "BR", "US", "CN")
export function FlagBR({ className = 'w-4 h-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 720 504" className={`rounded-xs object-cover shrink-0 shadow-xs ${className}`}>
      <rect width="720" height="504" fill="#009b3a" />
      <polygon points="360,42 672,252 360,462 48,252" fill="#fedf00" />
      <circle cx="360" cy="252" r="126" fill="#002776" />
      <path d="M 234 252 A 126 126 0 0 0 486 252 A 126 100 0 0 1 234 252" fill="#ffffff" />
    </svg>
  );
}

export function FlagUS({ className = 'w-4 h-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 741 390" className={`rounded-xs object-cover shrink-0 shadow-xs ${className}`}>
      <rect width="741" height="390" fill="#b22234" />
      <path d="M0,30H741M0,90H741M0,150H741M0,210H741M0,270H741M0,330H741" stroke="#ffffff" strokeWidth="30" />
      <rect width="296" height="210" fill="#3c3b6e" />
      <circle cx="50" cy="35" r="9" fill="#ffffff" />
      <circle cx="110" cy="35" r="9" fill="#ffffff" />
      <circle cx="170" cy="35" r="9" fill="#ffffff" />
      <circle cx="230" cy="35" r="9" fill="#ffffff" />
      <circle cx="80" cy="70" r="9" fill="#ffffff" />
      <circle cx="140" cy="70" r="9" fill="#ffffff" />
      <circle cx="200" cy="70" r="9" fill="#ffffff" />
      <circle cx="50" cy="105" r="9" fill="#ffffff" />
      <circle cx="110" cy="105" r="9" fill="#ffffff" />
      <circle cx="170" cy="105" r="9" fill="#ffffff" />
      <circle cx="230" cy="105" r="9" fill="#ffffff" />
      <circle cx="80" cy="140" r="9" fill="#ffffff" />
      <circle cx="140" cy="140" r="9" fill="#ffffff" />
      <circle cx="200" cy="140" r="9" fill="#ffffff" />
      <circle cx="50" cy="175" r="9" fill="#ffffff" />
      <circle cx="110" cy="175" r="9" fill="#ffffff" />
      <circle cx="170" cy="175" r="9" fill="#ffffff" />
      <circle cx="230" cy="175" r="9" fill="#ffffff" />
    </svg>
  );
}

export function FlagCN({ className = 'w-4 h-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 900 600" className={`rounded-xs object-cover shrink-0 shadow-xs ${className}`}>
      <rect width="900" height="600" fill="#de2910" />
      <polygon points="150,50 180,140 270,140 200,195 230,285 150,230 70,285 100,195 30,140 120,140" fill="#ffde00" />
      <polygon points="300,50 310,80 340,80 315,98 325,128 300,110 275,128 285,98 260,80 290,80" fill="#ffde00" />
      <polygon points="360,110 370,140 400,140 375,158 385,188 360,170 335,188 345,158 320,140 350,140" fill="#ffde00" />
      <polygon points="360,200 370,230 400,230 375,248 385,278 360,260 335,278 345,248 320,230 350,230" fill="#ffde00" />
      <polygon points="300,260 310,290 340,290 315,308 325,338 300,320 275,338 285,308 260,290 290,290" fill="#ffde00" />
    </svg>
  );
}

export function LanguageFlag({ code, className = 'w-4 h-3' }: { code: SupportedLanguage; className?: string }) {
  if (code === 'pt') return <FlagBR className={className} />;
  if (code === 'en') return <FlagUS className={className} />;
  if (code === 'zh') return <FlagCN className={className} />;
  return null;
}

interface LanguageSelectorProps {
  variant?: 'compact' | 'segmented';
  direction?: 'up' | 'down';
  showIcon?: boolean;
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  variant = 'compact',
  direction = 'up',
  showIcon = true,
  className = '',
}) => {
  const { language, setLanguage, languages, currentOption } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fecha o dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Modo Segmentado (3 botões em pílula, ótimo para a tela de login)
  if (variant === 'segmented') {
    return (
      <div
        className={`inline-flex items-center gap-1 p-1 rounded-2xl bg-[#0b1428]/90 border border-[#172545] backdrop-blur-md shadow-lg ${className}`}
        role="group"
        aria-label="Seleção de Idioma"
      >
        {languages.map((item) => {
          const active = item.code === language;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => setLanguage(item.code)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 active:scale-95 cursor-pointer ${
                active
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-1 ring-blue-400/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#121f3f]'
              }`}
              title={item.nativeName}
            >
              <LanguageFlag code={item.code} className="w-4 h-3" />
              <span className="tracking-wide">{item.short}</span>
            </button>
          );
        })}
      </div>
    );
  }

  // Modo Compacto / Dropdown
  const isUp = direction === 'up';

  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 bg-[#091124] border border-[#172545] hover:bg-[#121f3f] hover:text-white hover:border-blue-500/50 transition-all duration-150 active:scale-95 shadow-xs cursor-pointer"
        aria-expanded={isOpen}
        aria-haspopup="true"
        title={`Idioma atual: ${currentOption.nativeName}`}
      >
        {showIcon && <LanguageFlag code={currentOption.code} className="w-4 h-3" />}
        <span className="font-bold tracking-wide">{currentOption.short}</span>
        {isUp ? (
          <ChevronUp
            className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
              isOpen ? 'text-blue-400' : ''
            }`}
          />
        ) : (
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-blue-400' : ''
            }`}
          />
        )}
      </button>

      {isOpen && (
        <div
          className={`absolute right-0 ${
            isUp ? 'bottom-full mb-2' : 'top-full mt-2'
          } w-52 rounded-2xl bg-[#070d1e] border border-[#1e2d54] shadow-2xl p-1.5 z-[100] animate-in fade-in zoom-in-95 duration-150 backdrop-blur-2xl ring-1 ring-black/50`}
        >
          <div className="px-2.5 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-[#172545] mb-1 flex items-center justify-between">
            <span>Idioma / Language / 语言</span>
          </div>

          <div className="space-y-0.5">
            {languages.map((item) => {
              const active = item.code === language;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    setLanguage(item.code);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition-colors text-left cursor-pointer ${
                    active
                      ? 'bg-blue-600/20 text-blue-300 font-bold border border-blue-500/40 shadow-xs'
                      : 'text-slate-300 hover:bg-[#142347] hover:text-white border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <LanguageFlag code={item.code} className="w-5 h-3.5" />
                    <div className="flex flex-col">
                      <span className="font-semibold text-slate-100">{item.nativeName}</span>
                      <span className="text-[10px] text-slate-400">{item.name}</span>
                    </div>
                  </div>
                  {active && <Check className="w-4 h-4 text-blue-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
