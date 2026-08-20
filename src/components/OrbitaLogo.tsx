import React from 'react';

interface OrbitaLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  className?: string;
  variant?: 'light' | 'dark';
  layout?: 'horizontal' | 'vertical';
  suffix?: string;
}

export const OrbitaLogo: React.FC<OrbitaLogoProps> = ({
  size = 'md',
  showSubtitle = true,
  className = '',
  variant = 'light',
  layout = 'horizontal',
  suffix,
}) => {
  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-14 h-14',
    xl: 'w-24 h-24',
  };

  const titleSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
    xl: 'text-4xl',
  };

  const subtitleSizes = {
    sm: 'text-[8px]',
    md: 'text-[9px]',
    lg: 'text-xs',
    xl: 'text-sm',
  };

  const textColor = variant === 'dark' ? 'text-slate-900' : 'text-white';
  const iconColor = variant === 'dark' ? 'text-slate-900' : 'text-slate-100';

  return (
    <div
      className={`flex items-center select-none ${
        layout === 'vertical' ? 'flex-col text-center' : 'flex-row gap-3 text-left'
      } ${className}`}
    >
      {/* Emblem based exactly on the official Orbita logo */}
      <div className={`relative ${iconSizes[size]} shrink-0 flex items-center justify-center`}>
        {variant !== 'dark' && (
          <div className="absolute inset-0 rounded-full bg-blue-500/20 blur-sm animate-pulse" />
        )}

        <svg
          viewBox="0 0 120 120"
          className={`w-full h-full relative z-10 ${iconColor}`}
          fill="none"
          stroke="currentColor"
        >
          {/* Outer circle of planetary system */}
          <circle cx="60" cy="55" r="40" strokeWidth="4.5" />

          {/* Central main planet */}
          <circle cx="55" cy="50" r="16" fill="currentColor" stroke="none" />

          {/* Orbiting Ring Ellipse */}
          <ellipse
            cx="60"
            cy="55"
            rx="56"
            ry="24"
            strokeWidth="4.5"
            transform="rotate(-28 60 55)"
          />

          {/* Small Moon on Orbit Ring */}
          <circle cx="75" cy="67" r="6" fill="currentColor" stroke="none" />
        </svg>
      </div>

      {/* Typography matching official logo */}
      <div className="flex flex-col leading-none">
        <h1 className={`font-bold ${titleSizes[size]} tracking-tight ${textColor} font-sans`}>
          <span className="font-extrabold">OR</span>
          <span className="font-semibold">bita</span>
          {suffix && <span className="font-light text-blue-400 ml-1.5">{suffix}</span>}
        </h1>
        {showSubtitle && (
          <span
            className={`font-semibold tracking-[0.2em] uppercase text-slate-400 mt-1 ${subtitleSizes[size]}`}
          >
            COMUNICAÇÃO FACILITADA
          </span>
        )}
      </div>
    </div>
  );
};
