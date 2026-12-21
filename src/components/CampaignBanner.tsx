import { useState, useEffect, useCallback } from 'react';
import { Sparkles, Heart, Shield, Award, ChevronRight, ChevronLeft, X } from 'lucide-react';
import { type CampaignBanner as CampaignBannerType, type Employee, supabase } from '@/lib/supabase';
import { useI18n } from '@/lib/i18n';

interface CampaignBannerProps {
  currentEmployee?: Employee | null;
  onActionClick?: (campaign: CampaignBannerType) => void;
}

export function CampaignBanner({ currentEmployee, onActionClick }: CampaignBannerProps) {
  const { t } = useI18n();
  const [banners, setBanners] = useState<CampaignBannerType[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  const loadBanners = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('campaign_banners')
        .select('*')
        .eq('active', true)
        .order('created_at', { ascending: false });

      if (!error && data) {
        setBanners(data as CampaignBannerType[]);
      }
    } catch (err) {
      console.warn('Erro ao carregar banners de campanha:', err);
    }
  }, []);

  useEffect(() => {
    loadBanners();

    // Listen to realtime changes on campaign_banners
    const channel = supabase
      .channel('campaign_banners_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'campaign_banners' },
        () => {
          loadBanners();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadBanners]);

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

  const getCampaignDisplay = (camp: CampaignBannerType) => {
    if (camp.title.includes('Outubro Rosa')) {
      return {
        title: t('announcements.seededCampaigns.outubroRosaTitle'),
        subtitle: t('announcements.seededCampaigns.outubroRosaSub'),
      };
    }
    if (camp.title.includes('Crescimento Interno')) {
      return {
        title: t('announcements.seededCampaigns.crescimentoTitle'),
        subtitle: t('announcements.seededCampaigns.crescimentoSub'),
      };
    }
    if (camp.title.includes('Segurança no Trabalho') || camp.title.includes('Gestão de Riscos')) {
      return {
        title: t('announcements.seededCampaigns.segurancaTitle'),
        subtitle: t('announcements.seededCampaigns.segurancaSub'),
      };
    }
    if (camp.title.includes('Novembro Azul')) {
      return {
        title: t('announcements.seededCampaigns.novembroAzulTitle'),
        subtitle: t('announcements.seededCampaigns.novembroAzulSub'),
      };
    }
    return {
      title: camp.title,
      subtitle: camp.subtitle,
    };
  };

  const style = getStyleForType(current.campaign_type);
  const Icon = style.icon;
  const currentDisplay = getCampaignDisplay(current);

  return (
    <div
      className={`campaign-banner relative overflow-hidden rounded-xl sm:rounded-2xl border p-2.5 sm:p-5 shadow-xl transition-all ${style.bg} ${style.border}`}
    >
      <button
        onClick={() => setDismissed(true)}
        className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-black/30 transition-colors"
        title={t('announcements.banner.dismissTooltip')}
      >
        <X className="w-3.5 h-3.5" />
      </button>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 pr-5 sm:pr-6">
        <div className="flex items-start gap-2 sm:gap-3.5 min-w-0">
          <div className="p-1.5 sm:p-2.5 rounded-lg sm:rounded-xl bg-black/40 border border-white/10 shrink-0">
            <Icon className={`w-3.5 h-3.5 sm:w-5 sm:h-5 ${style.iconColor}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 mb-0.5 sm:mb-1 flex-wrap">
              <span className={`text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full border uppercase ${style.badge}`}>
                {t('announcements.banner.activeBadge')}
              </span>
              {banners.length > 1 && (
                <span className="text-[9px] sm:text-[10px] text-slate-400 font-medium">
                  {t('announcements.banner.pageIndicator', { curr: currentIndex + 1, total: banners.length })}
                </span>
              )}
            </div>
            <h3
              onClick={() => onActionClick && onActionClick(current)}
              className={`text-xs sm:text-base font-bold text-white tracking-tight truncate ${
                onActionClick ? 'cursor-pointer hover:underline' : ''
              }`}
            >
              {currentDisplay.title}
            </h3>
            {currentDisplay.subtitle && (
              <p className="text-[10px] sm:text-xs text-slate-300 mt-0.5 max-w-2xl leading-relaxed line-clamp-1 sm:line-clamp-2">
                {currentDisplay.subtitle}
              </p>
            )}
          </div>
        </div>

        {banners.length > 1 && (
          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
            <button
              onClick={() =>
                setCurrentIndex((prev) => (prev - 1 + banners.length) % banners.length)
              }
              className="p-1 sm:p-1.5 rounded-lg sm:rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white transition-all cursor-pointer active:scale-95"
              title={t('announcements.banner.prevTooltip')}
            >
              <ChevronLeft className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </button>
            <button
              onClick={() => setCurrentIndex((prev) => (prev + 1) % banners.length)}
              className="px-2 py-0.5 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-[10px] sm:text-xs font-semibold text-white transition-all flex items-center gap-1 cursor-pointer active:scale-95"
              title={t('announcements.banner.nextBtn')}
            >
              <span>{t('announcements.banner.nextBtn')}</span>
              <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

