import React, { useState, useRef, useEffect } from 'react';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { useI18n, type SupportedLanguage } from '@/lib/i18n';

interface LanguageSelectorProps {
  variant?: 'compact' | 'segmented' | 'dropdown';
  className?: string;
  showIcon?: boolean;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  variant = 'compact',
  className = '',
  showIcon = true,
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
        className={`inline-flex items-center gap-1 p-1 rounded-2xl bg-[#0b1428]/80 border border-[#172545] backdrop-blur-md shadow-xs ${className}`}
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
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 active:scale-95 ${
                active
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-1 ring-blue-400/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#121f3f]'
              }`}
              title={item.nativeName}
            >
              <span className="text-sm leading-none">{item.flag}</span>
              <span className="tracking-wide">{item.short}</span>
            </button>
          );
        })}
      </div>
    );
  }

  // Modo Compacto / Dropdown (ótimo para barra lateral e cabeçalho mobile)
  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-300 bg-[#091124] border border-[#172545] hover:bg-[#121f3f] hover:text-white hover:border-blue-500/40 transition-all duration-150 active:scale-95 shadow-xs"
        aria-expanded={isOpen}
        aria-haspopup="true"
        title={`Idioma atual: ${currentOption.nativeName}`}
      >
        {showIcon && <Globe className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
        <span className="text-sm leading-none">{currentOption.flag}</span>
        <span className="font-semibold tracking-wide">{currentOption.short}</span>
        <ChevronDown
          className={`w-3 h-3 text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-blue-400' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 bottom-full mb-1.5 sm:bottom-auto sm:top-full sm:mt-1.5 w-44 rounded-2xl bg-[#070d1e] border border-[#1e2d54] shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-xl">
          <div className="px-2 py-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider border-b border-[#172545] mb-1 flex items-center justify-between">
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
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition-colors text-left ${
                    active
                      ? 'bg-blue-600/20 text-blue-300 font-bold border border-blue-500/30'
                      : 'text-slate-300 hover:bg-[#142347] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base leading-none">{item.flag}</span>
                    <div className="flex flex-col">
                      <span className="font-medium text-slate-100">{item.nativeName}</span>
                      <span className="text-[10px] text-slate-400">{item.name}</span>
                    </div>
                  </div>
                  {active && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
