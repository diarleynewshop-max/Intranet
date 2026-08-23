import React from 'react';
import { Loader2 } from 'lucide-react';

interface ModuleLoadingSkeletonProps {
  title?: string;
  subtitle?: string;
}

export function ModuleLoadingSkeleton({
  title = 'Carregando módulo...',
  subtitle = 'Sincronizando dados e permissões com a nuvem Órbita',
}: ModuleLoadingSkeletonProps) {
  return (
    <div className="space-y-6 animate-pulse select-none">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#172545]/60">
        <div className="space-y-2">
          <div className="h-8 w-64 bg-slate-800/80 rounded-xl" />
          <div className="h-4 w-96 max-w-full bg-slate-800/40 rounded-lg" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-10 w-28 bg-slate-800/70 rounded-xl" />
          <div className="h-10 w-32 bg-blue-600/30 rounded-xl border border-blue-500/20" />
        </div>
      </div>

      {/* Metric Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="p-5 rounded-2xl bg-[#0b1428]/80 border border-[#172545] space-y-3 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-24 bg-slate-800/70 rounded" />
              <div className="w-8 h-8 rounded-xl bg-slate-800/80" />
            </div>
            <div className="h-7 w-20 bg-slate-700/80 rounded-lg" />
            <div className="h-3 w-36 bg-slate-800/40 rounded" />
          </div>
        ))}
      </div>

      {/* Main Content Skeleton Area */}
      <div className="p-6 rounded-2xl bg-[#0b1428]/60 border border-[#172545] min-h-[320px] flex flex-col items-center justify-center text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-200">{title}</h3>
          <p className="text-xs text-slate-400 max-w-md">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}
