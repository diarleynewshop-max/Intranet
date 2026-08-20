import React, { useState, useEffect } from 'react';
import { Sparkles, Megaphone, Heart, Shield, Award, ChevronRight, X } from 'lucide-react';
import { type CampaignBanner as CampaignBannerType, type Employee, supabase } from '@/lib/supabase';

interface CampaignBannerProps {
  currentEmployee?: Employee | null;
  onActionClick?: (campaign: CampaignBannerType) => void;
}

export function CampaignBanner({ currentEmployee, onActionClick }: CampaignBannerProps) {
  const [banners, setBanners] = useState<CampaignBannerType[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Load active banners or fallback to default corporate campaigns
    (async () => {
      try {
        const { data, error } = await supabase
          .from('campaign_banners')
          .select('*')
          .eq('active', true)
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          setBanners(data as CampaignBannerType[]);
        } else {
          // Default rich corporate campaigns
          setBanners([
            {
              id: 'camp-1',
              title: '🌸 Outubro Rosa — Conscientização & Saúde da Mulher',
              subtitle: 'A prevenção é o melhor caminho. Consulte o programa de exames preventivos pelo Plano de Saúde Órbita.',
              campaign_type: 'outubro_rosa',
              active: true,
              created_at: new Date().toISOString(),
            },
            {
              id: 'camp-2',
              title: '🚀 Programa de Crescimento Interno: Conquiste sua Vaga!',
              subtitle: 'Novas vagas abertas exclusivas para colaboradores no mural de RH. Candidate-se com 1 clique.',
              campaign_type: 'geral',
              active: true,
              created_at: new Date().toISOString(),
            },
            {
              id: 'camp-3',
              title: '🛡️ Gestão de Riscos & Segurança no Trabalho',
              subtitle: 'Participe do treinamento de prevenção de perdas e segurança operacional este mês.',
              campaign_type: 'treinamento',
              active: true,
              created_at: new Date().toISOString(),
            },
          ]);
        }
      } catch (err) {
        console.warn('Erro ao carregar banners:', err);
      }
    })();
  }, []);

  if (dismissed || banners.length === 0) return null;

  const current = banners[currentIndex % banners.length];

  const getStyleForType = (type: string) => {
    switch (type) {
      case 'outubro_rosa':
        return {
          bg: 'bg-gradient-to-r from-pink-950/80 via-rose-900/60 to-[#0b1428]',
          border: 'border-pink-500/40',
          badge: 'bg-pink-500/20 text-pink-300 border-pink-500/40',
          icon: Heart,
          iconColor: 'text-pink-400',
        };
      case 'novembro_azul':
        return {
          bg: 'bg-gradient-to-r from-blue-950/80 via-indigo-900/60 to-[#0b1428]',
          border: 'border-blue-500/40',
          badge: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
          icon: Shield,
          iconColor: 'text-blue-400',
        };
      case 'treinamento':
        return {
          bg: 'bg-gradient-to-r from-amber-950/80 via-orange-900/60 to-[#0b1428]',
          border: 'border-amber-500/40',
          badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
          icon: Award,
          iconColor: 'text-amber-400',
        };
      default:
        return {
          bg: 'bg-gradient-to-r from-indigo-950/80 via-blue-900/60 to-[#0b1428]',
          border: 'border-indigo-500/40',
          badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
          icon: Sparkles,
          iconColor: 'text-indigo-400',
        };
    }
  };

  const style = getStyleForType(current.campaign_type);
  const Icon = style.icon;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border p-4 sm:p-5 shadow-xl transition-all ${style.bg} ${style.border}`}
    >
      <button
        onClick={() => setDismissed(true)}
        className="absolute top-3 right-3 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-black/30 transition-colors"
        title="Dispensar banner"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-6">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-black/40 border border-white/10 shrink-0">
            <Icon className={`w-5 h-5 ${style.iconColor}`} />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase ${style.badge}`}>
                Campanha Institucional
              </span>
              {banners.length > 1 && (
                <span className="text-[10px] text-slate-400 font-medium">
                  {currentIndex + 1} de {banners.length}
                </span>
              )}
            </div>
            <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">{current.title}</h3>
            {current.subtitle && (
              <p className="text-xs text-slate-300 mt-0.5 max-w-2xl leading-relaxed">{current.subtitle}</p>
            )}
          </div>
        </div>

        {banners.length > 1 && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setCurrentIndex((prev) => (prev + 1) % banners.length)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-semibold text-white transition-all flex items-center gap-1"
            >
              <span>Próximo</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
