import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  Plus,
  Megaphone,
  Trash2,
  X,
  Search,
  MessageSquare,
  Send,
  ThumbsUp,
  Heart,
  Sparkles,
  PartyPopper,
  Lightbulb,
  Flame,
  Rocket,
  Handshake,
  Pin,
  Image as ImageIcon,
  Link as LinkIcon,
  BarChart3,
  Building2,
  Filter,
  CheckCircle2,
  Award,
  Eye,
  UserCheck,
  UserX,
  Shield,
  Layers,
  Power,
  UploadCloud,
  FileImage,
} from 'lucide-react';
import {
  supabase,
  type Announcement,
  type Employee,
  type AnnouncementComment,
  type AnnouncementReaction,
  type AnnouncementCategory,
  type AnnouncementPriority,
  type AnnouncementPoll,
  type CampaignBanner as CampaignBannerType,
  type Company,
  priorityLabels,
  priorityColors,
  categoryLabels,
  categoryColors,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';
import { CampaignBanner } from './CampaignBanner';
import { BirthdayWidget } from './BirthdayWidget';
import { RichTextEditor, RichContentRenderer } from './RichTextEditor';
import { PollWidget } from './PollWidget';
import { KudosWidget } from './KudosWidget';
import { useI18n } from '@/lib/i18n';

interface Props {
  currentEmployee: Employee | null;
}

const EMOJI_OPTIONS = [
  { emoji: '👍', label: 'Curtir', Icon: ThumbsUp },
  { emoji: '❤️', label: 'Amei', Icon: Heart },
  { emoji: '👏', label: 'Parabéns', Icon: Sparkles },
  { emoji: '🎉', label: 'Comemorar', Icon: PartyPopper },
  { emoji: '💡', label: 'Ideia', Icon: Lightbulb },
  { emoji: '🔥', label: 'Fogo', Icon: Flame },
  { emoji: '🚀', label: 'Inovação', Icon: Rocket },
  { emoji: '🤝', label: 'Apoio', Icon: Handshake },
];

export function Announcements({ currentEmployee }: Props) {
  const { t, locale } = useI18n();

  // Helper para tradução dinâmica de campanhas corporativas conhecidas
  const getCampaignDisplay = useCallback(
    (camp: CampaignBannerType) => {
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
    },
    [t]
  );

  const getCategoryLabel = useCallback(
    (cat?: string | null) => {
      if (!cat) return '';
      return t(`announcements.categories.${cat}`);
    },
    [t]
  );

  const getPriorityLabel = useCallback(
    (p?: string | null) => {
      if (!p) return '';
      return t(`announcements.priorities.${p}`);
    },
    [t]
  );

  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<'feed' | 'birthdays' | 'kudos' | 'campaigns' | 'polls'>('feed');


  // Main Data
  const [items, setItems] = useState<Announcement[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignBannerType[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [commentsMap, setCommentsMap] = useState<Record<string, AnnouncementComment[]>>({});
  const [reactionsMap, setReactionsMap] = useState<Record<string, AnnouncementReaction[]>>({});
  const [pollsMap, setPollsMap] = useState<Record<string, AnnouncementPoll>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showCampaignForm, setShowCampaignForm] = useState(false);
  const [selectedImageModal, setSelectedImageModal] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [selectedPriority, setSelectedPriority] = useState<string>('todos');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('todos');
  const [campaignFilterStatus, setCampaignFilterStatus] = useState<'todos' | 'ativas' | 'inativas'>('todos');

  // New Announcement Form State
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('geral');
  const [priority, setPriority] = useState<AnnouncementPriority>('media');
  const [targetCompanyId, setTargetCompanyId] = useState<string>('todos');
  const [targetDepartment, setTargetDepartment] = useState<string>('todos');
  const [targetRole, setTargetRole] = useState<string>('todos');

  // Announcement Image upload state
  const [imageMode, setImageMode] = useState<'upload' | 'url'>('upload');
  const [imageUrl, setImageUrl] = useState('');
  const [announcementImageFile, setAnnouncementImageFile] = useState<File | null>(null);
  const [announcementImagePreview, setAnnouncementImagePreview] = useState<string>('');

  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [showOnHome, setShowOnHome] = useState(true);

  // Poll sub-form
  const [includePoll, setIncludePoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['Opção 1', 'Opção 2']);
  const [pollMultipleChoice, setPollMultipleChoice] = useState(false);

  // Campaign sub-form & Image Upload
  const [campaignTitle, setCampaignTitle] = useState('');
  const [campaignSubtitle, setCampaignSubtitle] = useState('');
  const [campaignType, setCampaignType] = useState<'outubro_rosa' | 'novembro_azul' | 'natal' | 'geral' | 'treinamento'>('geral');
  const [campaignImageMode, setCampaignImageMode] = useState<'upload' | 'url'>('upload');
  const [campaignBannerUrl, setCampaignBannerUrl] = useState('');
  const [campaignBannerFile, setCampaignBannerFile] = useState<File | null>(null);
  const [campaignBannerPreview, setCampaignBannerPreview] = useState<string>('');
  const [campaignIsActive, setCampaignIsActive] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [togglingCampaignId, setTogglingCampaignId] = useState<string | null>(null);

  const announcementFileInputRef = useRef<HTMLInputElement>(null);
  const campaignFileInputRef = useRef<HTMLInputElement>(null);

  const canCreate = hasPermission(currentEmployee?.role, 'create_announcements');
  const canDelete = hasPermission(currentEmployee?.role, 'delete_announcements');
  const isManagerOrAdmin = currentEmployee?.role === 'admin' || currentEmployee?.role === 'gerente';

  // Load All Data
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: annData },
        { data: campData },
        { data: compData },
        { data: empData },
      ] = await Promise.all([
        supabase
          .from('announcements')
          .select('*, author:employees(*), company:companies(*)')
          .order('is_pinned', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('campaign_banners')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('companies').select('*').order('name'),
        supabase.from('employees').select('*, company:companies(*)').order('name'),
      ]);

      const loadedAnn = (annData || []) as Announcement[];
      setItems(loadedAnn);
      if (compData) setCompanies(compData as Company[]);
      if (empData) setEmployees(empData as Employee[]);

      // Handle campaigns seeding if empty
      if (campData && campData.length > 0) {
        setCampaigns(campData as CampaignBannerType[]);
      } else {
        // Seed default rich corporate campaigns into database
        const defaultCampaigns = [
          {
            title: '🌸 Outubro Rosa — Conscientização & Saúde da Mulher',
            subtitle: 'A prevenção é o melhor caminho. Consulte o programa de exames preventivos pelo Plano de Saúde Órbita.',
            campaign_type: 'outubro_rosa',
            active: true,
          },
          {
            title: '🚀 Programa de Crescimento Interno: Conquiste sua Vaga!',
            subtitle: 'Novas vagas abertas exclusivas para colaboradores no mural de RH. Candidate-se com 1 clique.',
            campaign_type: 'geral',
            active: true,
          },
          {
            title: '🛡️ Gestão de Riscos & Segurança no Trabalho',
            subtitle: 'Participe do treinamento de prevenção de perdas e segurança operacional este mês.',
            campaign_type: 'treinamento',
            active: true,
          },
          {
            title: '💙 Novembro Azul — Saúde do Homem & Prevenção',
            subtitle: 'Cuidar da saúde também é atitude. Agende seus exames periódicos de rotina com facilidade.',
            campaign_type: 'novembro_azul',
            active: false,
          },
        ];

        const { data: seeded } = await supabase
          .from('campaign_banners')
          .insert(defaultCampaigns)
          .select();

        if (seeded) {
          setCampaigns(seeded as CampaignBannerType[]);
        }
      }

      if (loadedAnn.length > 0) {
        const ids = loadedAnn.map((a) => a.id);

        // 1. Comments
        const { data: comData } = await supabase
          .from('announcement_comments')
          .select('*, author:employees(*)')
          .in('announcement_id', ids)
          .order('created_at', { ascending: true });

        const cMap: Record<string, AnnouncementComment[]> = {};
        (comData || []).forEach((c: any) => {
          if (!cMap[c.announcement_id]) cMap[c.announcement_id] = [];
          cMap[c.announcement_id].push(c);
        });
        setCommentsMap(cMap);

        // 2. Reactions
        const { data: reactData } = await supabase
          .from('announcement_reactions')
          .select('*')
          .in('announcement_id', ids);

        const rMap: Record<string, AnnouncementReaction[]> = {};
        (reactData || []).forEach((r: any) => {
          if (!rMap[r.announcement_id]) rMap[r.announcement_id] = [];
          rMap[r.announcement_id].push(r);
        });
        setReactionsMap(rMap);

        // 3. Polls
        const { data: pollsData } = await supabase
          .from('announcement_polls')
          .select('*, options:announcement_poll_options(*), votes:announcement_poll_votes(*)')
          .in('announcement_id', ids);

        const pMap: Record<string, AnnouncementPoll> = {};
        (pollsData || []).forEach((p: any) => {
          pMap[p.announcement_id] = p as AnnouncementPoll;
        });
        setPollsMap(pMap);
      }
    } catch (err) {
      console.error('Erro ao carregar dados do mural:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();

    // Supabase Realtime Subscriptions
    const channel = supabase
      .channel('announcements-and-campaigns-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'campaign_banners' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcement_comments' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcement_reactions' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcement_poll_votes' }, () => load())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  // Handle Announcement Image File Pick
  const handleAnnouncementFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAnnouncementImageFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        setAnnouncementImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle Campaign Banner File Pick
  const handleCampaignFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCampaignBannerFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        setCampaignBannerPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Upload helper
  const uploadImageFile = async (file: File, folder: string): Promise<string> => {
    try {
      const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
      const filePath = `${folder}/${Date.now()}-${cleanFileName}`;
      const { error } = await supabase.storage
        .from('forms')
        .upload(filePath, file, { upsert: true });

      if (!error) {
        const { data } = supabase.storage.from('forms').getPublicUrl(filePath);
        if (data?.publicUrl) return data.publicUrl;
      }
    } catch (e) {
      console.warn('Storage upload warning, using base64 fallback:', e);
    }
    // Fallback: convert file to data URL
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
  };

  // Form Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSubmitting(true);

    try {
      // Resolve final image url
      let finalImageUrl: string | null = null;
      if (imageMode === 'upload' && announcementImageFile) {
        finalImageUrl = await uploadImageFile(announcementImageFile, 'announcements');
      } else if (imageUrl.trim()) {
        finalImageUrl = imageUrl.trim();
      }

      // 1. Insert announcement
      const { data: newAnn, error: annError } = await supabase
        .from('announcements')
        .insert({
          title: title.trim(),
          content: content.trim(),
          formatted_content: content.trim(),
          category,
          priority,
          author_id: currentEmployee?.id || null,
          target_company_id: targetCompanyId === 'todos' ? null : targetCompanyId,
          target_department: targetDepartment === 'todos' ? null : targetDepartment,
          target_role: targetRole === 'todos' ? null : targetRole,
          image_url: finalImageUrl,
          link_url: linkUrl.trim() || null,
          link_label: linkLabel.trim() || null,
          is_pinned: isPinned,
          show_on_home: showOnHome,
        })
        .select()
        .single();

      if (annError) throw annError;

      // 2. If poll is included, insert poll and options
      if (includePoll && newAnn && pollQuestion.trim()) {
        const validOptions = pollOptions.filter((opt) => opt.trim().length > 0);
        if (validOptions.length >= 2) {
          const { data: newPoll, error: pollError } = await supabase
            .from('announcement_polls')
            .insert({
              announcement_id: newAnn.id,
              question: pollQuestion.trim(),
              multiple_choice: pollMultipleChoice,
              is_active: true,
            })
            .select()
            .single();

          if (!pollError && newPoll) {
            const optionsToInsert = validOptions.map((optText, idx) => ({
              poll_id: newPoll.id,
              option_text: optText.trim(),
              position: idx,
            }));
            await supabase.from('announcement_poll_options').insert(optionsToInsert);
          }
        }
      }

      // Reset form
      setTitle('');
      setContent('');
      setCategory('geral');
      setPriority('media');
      setTargetCompanyId('todos');
      setTargetDepartment('todos');
      setTargetRole('todos');
      setImageUrl('');
      setAnnouncementImageFile(null);
      setAnnouncementImagePreview('');
      setLinkUrl('');
      setLinkLabel('');
      setIsPinned(false);
      setShowOnHome(true);
      setIncludePoll(false);
      setPollQuestion('');
      setPollOptions(['Opção 1', 'Opção 2']);
      setShowForm(false);

      await load();
    } catch (err: any) {
      alert('Erro ao publicar comunicado: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Institutional Campaign
  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignTitle.trim()) return;
    setSubmitting(true);

    try {
      // Resolve final banner url
      let finalBannerUrl: string | null = null;
      if (campaignImageMode === 'upload' && campaignBannerFile) {
        finalBannerUrl = await uploadImageFile(campaignBannerFile, 'campaigns');
      } else if (campaignBannerUrl.trim()) {
        finalBannerUrl = campaignBannerUrl.trim();
      }

      await supabase.from('campaign_banners').insert({
        title: campaignTitle.trim(),
        subtitle: campaignSubtitle.trim() || null,
        campaign_type: campaignType,
        banner_url: finalBannerUrl,
        active: campaignIsActive,
        created_by: currentEmployee?.id || null,
      });

      // Also create an announcement under category 'campanha' if active
      if (campaignIsActive) {
        await supabase.from('announcements').insert({
          title: `🌸 Campanha: ${campaignTitle.trim()}`,
          content: campaignSubtitle.trim() || `Participe da nova campanha institucional ${campaignTitle.trim()}`,
          formatted_content: campaignSubtitle.trim(),
          category: 'campanha',
          priority: 'alta',
          author_id: currentEmployee?.id || null,
          image_url: finalBannerUrl,
          is_pinned: true,
          show_on_home: true,
        });
      }

      setCampaignTitle('');
      setCampaignSubtitle('');
      setCampaignBannerUrl('');
      setCampaignBannerFile(null);
      setCampaignBannerPreview('');
      setCampaignIsActive(true);
      setShowCampaignForm(false);
      await load();
      alert('Campanha Institucional criada com sucesso!');
    } catch (err: any) {
      alert('Erro ao criar campanha: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Toggle Campaign Active/Inactive status
  const handleToggleCampaignActive = async (campaignId: string, currentActive: boolean) => {
    setTogglingCampaignId(campaignId);
    try {
      const nextActive = !currentActive;
      const { error } = await supabase
        .from('campaign_banners')
        .update({ active: nextActive })
        .eq('id', campaignId);

      if (error) throw error;

      // Optimistic update
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaignId ? { ...c, active: nextActive } : c))
      );
    } catch (err: any) {
      alert('Erro ao alterar status da campanha: ' + err.message);
    } finally {
      setTogglingCampaignId(null);
    }
  };

  // Delete Campaign
  const handleDeleteCampaign = async (campaignId: string) => {
    if (!window.confirm('Tem certeza que deseja excluir esta campanha institucional?')) return;
    try {
      await supabase.from('campaign_banners').delete().eq('id', campaignId);
      setCampaigns((prev) => prev.filter((c) => c.id !== campaignId));
    } catch (err: any) {
      alert('Erro ao excluir campanha: ' + err.message);
    }
  };

  // Delete Announcement
  const handleDelete = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja remover este comunicado?')) return;
    await supabase.from('announcements').delete().eq('id', id);
    load();
  };

  // Toggle Pinned
  const handleTogglePin = async (id: string, currentPinStatus?: boolean) => {
    await supabase.from('announcements').update({ is_pinned: !currentPinStatus }).eq('id', id);
    load();
  };

  // Toggle Reaction
  const handleToggleReaction = async (announcementId: string, emoji: string) => {
    if (!currentEmployee) return;
    const existing = reactionsMap[announcementId]?.find(
      (r) => r.employee_id === currentEmployee.id && r.emoji === emoji
    );

    if (existing) {
      await supabase.from('announcement_reactions').delete().eq('id', existing.id);
    } else {
      await supabase.from('announcement_reactions').insert({
        announcement_id: announcementId,
        employee_id: currentEmployee.id,
        emoji,
      });
    }
    load();
  };

  // Add Comment
  const handleAddComment = async (announcementId: string) => {
    const text = commentInputs[announcementId]?.trim();
    if (!text || !currentEmployee) return;

    await supabase.from('announcement_comments').insert({
      announcement_id: announcementId,
      author_id: currentEmployee.id,
      content: text,
    });

    setCommentInputs((prev) => ({ ...prev, [announcementId]: '' }));
    load();
  };

  // Delete Comment
  const handleDeleteComment = async (commentId: string) => {
    await supabase.from('announcement_comments').delete().eq('id', commentId);
    load();
  };

  // Filter and Target Audience Matching for Announcements
  const filteredItems = useMemo(() => {
    return items.filter((a) => {
      // 1. Audience filter (unless admin/manager is viewing all)
      if (currentEmployee && !isManagerOrAdmin) {
        if (a.target_company_id && a.target_company_id !== currentEmployee.company_id) {
          return false;
        }
        if (a.target_department && a.target_department !== currentEmployee.department) {
          return false;
        }
      }

      // 2. Search filter
      const matchesSearch =
        search === '' ||
        a.title.toLowerCase().includes(search.toLowerCase()) ||
        a.content.toLowerCase().includes(search.toLowerCase()) ||
        (a.author?.name && a.author.name.toLowerCase().includes(search.toLowerCase()));

      // 3. Category filter
      const matchesCategory =
        selectedCategory === 'todos' || a.category === selectedCategory;

      // 4. Priority filter
      const matchesPriority =
        selectedPriority === 'todos' ||
        (selectedPriority === 'fixados' ? a.is_pinned : a.priority === selectedPriority);

      // 5. Store filter
      const matchesCompany =
        selectedCompanyId === 'todos' || a.target_company_id === selectedCompanyId;

      return matchesSearch && matchesCategory && matchesPriority && matchesCompany;
    });
  }, [items, search, selectedCategory, selectedPriority, selectedCompanyId, currentEmployee, isManagerOrAdmin]);

  // Filtered Campaigns
  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (campaignFilterStatus === 'ativas') return c.active;
      if (campaignFilterStatus === 'inativas') return !c.active;
      return true;
    });
  }, [campaigns, campaignFilterStatus]);

  const activeCampaignsCount = campaigns.filter((c) => c.active).length;
  const inactiveCampaignsCount = campaigns.filter((c) => !c.active).length;

  // Distinct departments for filter & select
  const distinctDepartments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      if (e.department) set.add(e.department);
    });
    return Array.from(set);
  }, [employees]);

  // Category Icon helper
  const renderCategoryIcon = (cat?: AnnouncementCategory) => {
    switch (cat) {
      case 'demissao':
        return <UserX className="w-3.5 h-3.5" />;
      case 'contratacao':
        return <UserCheck className="w-3.5 h-3.5 text-emerald-400" />;
      case 'aniversario':
        return <PartyPopper className="w-3.5 h-3.5 text-pink-400" />;
      case 'regras':
        return <Shield className="w-3.5 h-3.5 text-amber-400" />;
      case 'campanha':
        return <Sparkles className="w-3.5 h-3.5 text-indigo-400" />;
      case 'novidades':
        return <Flame className="w-3.5 h-3.5 text-purple-400" />;
      default:
        return <Megaphone className="w-3.5 h-3.5 text-blue-400" />;
    }
  };

  // Campaign Type Styling helper
  const getCampaignStyle = (type: string) => {
    switch (type) {
      case 'outubro_rosa':
        return {
          border: 'border-pink-500/40',
          badge: 'bg-pink-500/20 text-pink-300 border-pink-500/40',
          bg: 'bg-gradient-to-br from-pink-950/40 via-[#0b1428] to-[#070d1e]',
          icon: Heart,
          label: t('announcements.campaignTypes.outubro_rosa'),
        };
      case 'novembro_azul':
        return {
          border: 'border-blue-500/40',
          badge: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
          bg: 'bg-gradient-to-br from-blue-950/40 via-[#0b1428] to-[#070d1e]',
          icon: Shield,
          label: t('announcements.campaignTypes.novembro_azul'),
        };
      case 'treinamento':
        return {
          border: 'border-amber-500/40',
          badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
          bg: 'bg-gradient-to-br from-amber-950/40 via-[#0b1428] to-[#070d1e]',
          icon: Award,
          label: t('announcements.campaignTypes.treinamento'),
        };
      default:
        return {
          border: 'border-indigo-500/40',
          badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
          bg: 'bg-gradient-to-br from-indigo-950/40 via-[#0b1428] to-[#070d1e]',
          icon: Sparkles,
          label: t('announcements.campaignTypes.geral'),
        };
    }
  };

  return (
    <div className="space-y-6">
      {/* Campaign Banner Header */}
      <CampaignBanner currentEmployee={currentEmployee} />

      {/* Main Module Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-lg shadow-blue-600/30 text-white">
              <Megaphone className="w-6 h-6" />
            </div>
            {t('announcements.title')}
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            {t('announcements.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {isManagerOrAdmin && (
            <button
              onClick={() => setShowCampaignForm(true)}
              className="flex items-center gap-2 px-3.5 py-2.5 bg-[#0b1428] hover:bg-[#121f3f] text-pink-400 border border-pink-500/30 rounded-xl font-semibold transition-all text-xs shadow-md shadow-pink-950/20 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-pink-400" />
              {t('announcements.newCampaign')}
            </button>
          )}

          {canCreate && (
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-semibold shadow-lg shadow-blue-600/30 transition-all text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t('announcements.newAnnouncement')}
            </button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-[#172545] pb-2 overflow-x-auto no-scrollbar flex-nowrap">
        <button
          onClick={() => setActiveTab('feed')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'feed'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>{t('announcements.tabs.feed')} ({filteredItems.length})</span>
          {items.filter((a) => a.priority === 'urgente').length > 0 && (
            <span className="flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span className="px-1.5 py-0.2 rounded-full bg-red-500 text-white text-[10px] font-extrabold shadow-sm">
                {items.filter((a) => a.priority === 'urgente').length}
              </span>
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('campaigns')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'campaigns'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>{t('announcements.tabs.campaigns')} ({t('announcements.tabs.campaignsActiveCount', { count: activeCampaignsCount })})</span>
        </button>

        <button
          onClick={() => setActiveTab('birthdays')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'birthdays'
              ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <PartyPopper className="w-4 h-4" />
          <span>{t('announcements.tabs.birthdays')}</span>
        </button>

        <button
          onClick={() => setActiveTab('kudos')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'kudos'
              ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>{t('announcements.tabs.kudos')}</span>
        </button>

        <button
          onClick={() => setActiveTab('polls')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === 'polls'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>{t('announcements.tabs.polls')}</span>
        </button>
      </div>

      {/* Tab: Mural de Elogios & Reconhecimento */}
      {activeTab === 'kudos' && (
        <div className="space-y-6">
          <KudosWidget currentEmployee={currentEmployee} employees={employees} />
        </div>
      )}

      {/* Tab: Aniversariantes */}
      {activeTab === 'birthdays' && (
        <div className="space-y-6">
          <BirthdayWidget
            employees={employees}
            companies={companies}
            currentEmployee={currentEmployee}
          />
        </div>
      )}

      {/* Tab: Campanhas & Endomarketing Corporativo */}
      {activeTab === 'campaigns' && (
        <div className="space-y-6">
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl space-y-5">
            {/* Header with Counters & Filters */}
            <div className="flex items-center justify-between flex-wrap gap-4 pb-4 border-b border-[#172545]">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-400" />
                  {t('announcements.campaigns.title')}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {t('announcements.campaigns.subtitle')}
                </p>
              </div>

              {/* Status Filter buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center bg-[#070d1e] p-1 rounded-xl border border-[#1e2d54]">
                  <button
                    onClick={() => setCampaignFilterStatus('todos')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      campaignFilterStatus === 'todos'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t('announcements.campaigns.filterAll')} ({campaigns.length})
                  </button>
                  <button
                    onClick={() => setCampaignFilterStatus('ativas')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                      campaignFilterStatus === 'ativas'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-emerald-400 hover:text-emerald-300'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    {t('announcements.campaigns.filterActive')} ({activeCampaignsCount})
                  </button>
                  <button
                    onClick={() => setCampaignFilterStatus('inativas')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      campaignFilterStatus === 'inativas'
                        ? 'bg-slate-700 text-white shadow-xs'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t('announcements.campaigns.filterInactive')} ({inactiveCampaignsCount})
                  </button>
                </div>

                {isManagerOrAdmin && (
                  <button
                    onClick={() => setShowCampaignForm(true)}
                    className="px-4 py-2 bg-gradient-to-r from-pink-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-pink-600/20 flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {t('announcements.newCampaign')}
                  </button>
                )}
              </div>
            </div>

            {/* Campaign Cards List */}
            {filteredCampaigns.length === 0 ? (
              <div className="py-12 text-center bg-[#070d1e] rounded-2xl border border-[#1e2d54]">
                <Sparkles className="w-10 h-10 text-slate-600 mx-auto mb-2 opacity-50" />
                <p className="text-sm font-semibold text-slate-300">Nenhuma campanha encontrada neste filtro.</p>
                <p className="text-xs text-slate-500 mt-1">Crie uma nova campanha ou altere os filtros acima.</p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {filteredCampaigns.map((c) => {
                  const style = getCampaignStyle(c.campaign_type);
                  const Icon = style.icon;
                  const isToggling = togglingCampaignId === c.id;

                  return (
                    <div
                      key={c.id}
                      className={`p-5 rounded-2xl border transition-all space-y-3 relative group ${
                        c.active
                          ? `${style.bg} ${style.border} shadow-lg shadow-black/40`
                          : 'bg-[#070d1e]/80 border-[#1e2d54] opacity-80 hover:opacity-100'
                      }`}
                    >
                      {/* Top Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase flex items-center gap-1 ${
                              c.active ? style.badge : 'bg-slate-800 text-slate-400 border-slate-700'
                            }`}
                          >
                            <Icon className="w-3 h-3" />
                            {style.label}
                          </span>

                          {/* Status Badge */}
                          {c.active ? (
                            <span className="flex items-center gap-1.5 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                              🟢 Ativa no Mural
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                              ⚪ Desativada (Oculta)
                            </span>
                          )}
                        </div>

                        {/* Admin Delete button */}
                        {isManagerOrAdmin && (
                          <button
                            onClick={() => handleDeleteCampaign(c.id)}
                            title="Excluir campanha"
                            className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {/* Title & Subtitle */}
                      <div>
                        <h3 className="text-base font-bold text-white tracking-tight">{getCampaignDisplay(c).title}</h3>
                        {getCampaignDisplay(c).subtitle && (
                          <p className="text-xs text-slate-300 mt-1 leading-relaxed">{getCampaignDisplay(c).subtitle}</p>
                        )}
                      </div>

                      {/* Banner Image Preview if attached */}
                      {c.banner_url && (
                        <div className="rounded-xl overflow-hidden max-h-36 border border-white/10 bg-black/40">
                          <img
                            src={c.banner_url}
                            alt={c.title}
                            className="w-full h-full object-cover max-h-36"
                          />
                        </div>
                      )}

                      {/* Footer Actions: Ativar / Desativar Switch */}
                      <div className="pt-3 border-t border-[#172545] flex items-center justify-between flex-wrap gap-2 text-xs">
                        <span className="text-[11px] text-slate-500">
                          {new Date(c.created_at).toLocaleDateString(locale)}
                        </span>

                        {isManagerOrAdmin ? (
                          <button
                            onClick={() => handleToggleCampaignActive(c.id, c.active)}
                            disabled={isToggling}
                            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all shadow-sm cursor-pointer ${
                              c.active
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{c.active ? t('announcements.campaigns.btnActive') : t('announcements.campaigns.btnActivate')}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium">
                            {c.active ? t('announcements.campaigns.statusActive') : t('announcements.campaigns.statusInactive')}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Enquetes Ativas */}
      {activeTab === 'polls' && (
        <div className="space-y-4">
          {Object.keys(pollsMap).length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <BarChart3 className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm font-semibold">Nenhuma enquete ativa no momento.</p>
              <p className="text-slate-500 text-xs mt-1">
                Crie um novo comunicado e marque a opção "Anexar Enquete / Votação".
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {Object.values(pollsMap).map((poll) => {
                const parentAnn = items.find((a) => a.id === poll.announcement_id);
                return (
                  <div key={poll.id} className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-3">
                    {parentAnn && (
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <Megaphone className="w-3.5 h-3.5 text-blue-400" />
                        <span>Comunicado associado: </span>
                        <strong className="text-slate-200">{parentAnn.title}</strong>
                      </div>
                    )}
                    <PollWidget
                      poll={poll}
                      currentEmployee={currentEmployee}
                      onVoteChanged={load}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab: Feed Principal do Mural */}
      {activeTab === 'feed' && (
        <div className="space-y-5">
          {/* Advanced Filter and Search Bar */}
          <div className="bg-[#0b1428] p-4 rounded-2xl border border-[#172545] space-y-3 shadow-xl">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              {/* Search */}
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('announcements.feed.searchPlaceholder')}
                  className="w-full pl-10 pr-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                />
              </div>

              {/* Loja / Unidade Filter */}
              <div className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={selectedCompanyId}
                  onChange={(e) => setSelectedCompanyId(e.target.value)}
                  className="bg-[#070d1e] border border-[#1e2d54] rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="todos">{t('announcements.feed.allCompanies')}</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Priority Filter */}
              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={selectedPriority}
                  onChange={(e) => setSelectedPriority(e.target.value)}
                  className="bg-[#070d1e] border border-[#1e2d54] rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="todos">{t('announcements.priorities.todos')}</option>
                  <option value="fixados">📌 {t('announcements.feed.pinnedBadge')}</option>
                  <option value="urgente">🚨 {t('announcements.priorities.urgente')}</option>
                  <option value="alta">{t('announcements.priorities.alta')}</option>
                  <option value="media">{t('announcements.priorities.media')}</option>
                  <option value="baixa">{t('announcements.priorities.baixa')}</option>
                </select>
              </div>
            </div>

            {/* Category Quick Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-1">
              <button
                onClick={() => setSelectedCategory('todos')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  selectedCategory === 'todos'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-[#070d1e] border border-[#1e2d54] text-slate-400 hover:text-slate-200'
                }`}
              >
                {t('announcements.categories.todos')}
              </button>

              {(
                [
                  'geral',
                  'contratacao',
                  'demissao',
                  'aniversario',
                  'regras',
                  'novidades',
                  'campanha',
                ] as AnnouncementCategory[]
              ).map((cat) => {
                const isActive = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-[#070d1e] border border-[#1e2d54] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {renderCategoryIcon(cat)}
                    <span>{getCategoryLabel(cat)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Feed Content */}
          {loading ? (
            <div className="text-center py-20 text-slate-500 flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs">{t('common.loading')}</span>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <Megaphone className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-300 font-semibold text-sm">{t('announcements.feed.noAnnouncementsFound')}</p>
              <p className="text-slate-500 text-xs mt-1">
                {t('announcements.feed.noAnnouncementsDesc')}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredItems.map((a) => {
                const comments = commentsMap[a.id] || [];
                const reactions = reactionsMap[a.id] || [];
                const poll = pollsMap[a.id];
                const isCommentsExpanded = expandedComments[a.id];

                // Group reaction counts
                const reactionCounts: Record<string, number> = {};
                reactions.forEach((r) => {
                  reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1;
                });

                const isUrgent = a.priority === 'urgente';
                const isAuthor = currentEmployee?.id === a.author_id;

                return (
                  <div
                    key={a.id}
                    className={`rounded-2xl border p-5 shadow-xl transition-all group ${
                      a.is_pinned
                        ? 'bg-gradient-to-b from-[#101b38] to-[#0b1428] border-indigo-500/50 ring-1 ring-indigo-500/30'
                        : isUrgent
                        ? 'bg-gradient-to-b from-rose-950/30 to-[#0b1428] border-rose-500/50 shadow-rose-950/20'
                        : 'bg-[#0b1428] border-[#172545] hover:border-blue-500/40'
                    }`}
                  >
                    {/* Top Badges & Actions */}
                    <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Pinned Badge */}
                        {a.is_pinned && (
                          <span className="flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 uppercase">
                            <Pin className="w-3 h-3" />
                            {t('announcements.feed.pinnedBadge')}
                          </span>
                        )}

                        {/* Category Badge */}
                        {a.category && (
                          <span
                            className={`flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase ${
                              categoryColors[a.category] || categoryColors.geral
                            }`}
                          >
                            {renderCategoryIcon(a.category)}
                            {getCategoryLabel(a.category)}
                          </span>
                        )}

                        {/* Priority Badge */}
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase ${
                            priorityColors[a.priority] || priorityColors.media
                          }`}
                        >
                          {getPriorityLabel(a.priority)}
                        </span>

                        {/* Target Store / Department Badge */}
                        {a.target_company_id && a.company && (
                          <span className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                            <Building2 className="w-3 h-3 text-slate-400" />
                            {a.company.name}
                          </span>
                        )}
                        {a.target_department && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                            Setor: {a.target_department}
                          </span>
                        )}
                      </div>

                      {/* Header Actions: Pin, Delete */}
                      <div className="flex items-center gap-1">
                        {isManagerOrAdmin && (
                          <button
                            onClick={() => handleTogglePin(a.id, a.is_pinned)}
                            title={a.is_pinned ? 'Desafixar do topo' : 'Fixar no topo'}
                            className={`p-1.5 rounded-lg transition-all text-xs ${
                              a.is_pinned
                                ? 'text-indigo-400 hover:text-indigo-300 bg-indigo-950/40'
                                : 'text-slate-500 hover:text-slate-300 hover:bg-[#142347]'
                            }`}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {(canDelete || isAuthor) && (
                          <button
                            onClick={() => handleDelete(a.id)}
                            title="Remover comunicado"
                            className="opacity-60 hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Announcement Title */}
                    <h3 className="font-bold text-white text-base sm:text-lg tracking-tight mb-2">
                      {a.title}
                    </h3>

                    {/* Attached Image (Banner) */}
                    {a.image_url && (
                      <div className="my-3 rounded-xl overflow-hidden border border-[#1e2d54] bg-[#070d1e] max-h-80 flex items-center justify-center group/img relative">
                        <img
                          src={a.image_url}
                          alt={a.title}
                          className="w-full object-cover max-h-80 cursor-pointer hover:scale-[1.01] transition-transform"
                          onClick={() => setSelectedImageModal(a.image_url || null)}
                        />
                        <div
                          onClick={() => setSelectedImageModal(a.image_url || null)}
                          className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 flex items-center justify-center gap-2 text-white text-xs font-semibold cursor-pointer transition-opacity backdrop-blur-xs"
                        >
                          <Eye className="w-4 h-4" />
                          <span>Clique para ampliar imagem</span>
                        </div>
                      </div>
                    )}

                    {/* Content Renderer (Rich text) */}
                    <div className="text-slate-200">
                      <RichContentRenderer content={a.formatted_content || a.content} />
                    </div>

                    {/* Attached Action Link (CTA Button) */}
                    {a.link_url && (
                      <div className="mt-3.5">
                        <a
                          href={a.link_url.startsWith('http') ? a.link_url : `https://${a.link_url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#070d1e] hover:bg-blue-600/20 border border-blue-500/40 text-blue-400 hover:text-blue-300 text-xs font-bold transition-all shadow-sm group/link"
                        >
                          <LinkIcon className="w-3.5 h-3.5 group-hover/link:translate-x-0.5 transition-transform" />
                          <span>{a.link_label || 'Acessar Link Oficial'}</span>
                          <span>↗</span>
                        </a>
                      </div>
                    )}

                    {/* Attached Poll */}
                    {poll && (
                      <PollWidget
                        poll={poll}
                        currentEmployee={currentEmployee}
                        onVoteChanged={load}
                      />
                    )}

                    {/* Author & Timestamp Footer */}
                    <div className="flex items-center justify-between flex-wrap gap-2 mt-4 pt-3 border-t border-[#172545] text-xs text-slate-400">
                      <div className="flex items-center gap-2">
                        {a.author && (
                          <div className="flex items-center gap-2 bg-[#070d1e] px-2.5 py-1 rounded-xl border border-[#172545]">
                            {a.author.avatar_url ? (
                              <img
                                src={a.author.avatar_url}
                                alt={a.author.name}
                                className="w-5 h-5 rounded-full object-cover border border-blue-400/50"
                              />
                            ) : (
                              <div className="w-5 h-5 rounded-full bg-blue-600 text-white font-bold text-[9px] flex items-center justify-center">
                                {a.author.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span className="font-semibold text-slate-300 text-[11px]">
                              {a.author.name}
                            </span>
                            {a.author.position && (
                              <span className="text-[10px] text-slate-500">
                                • {a.author.position}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <span className="text-[11px] text-slate-500">
                        {new Date(a.created_at).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    {/* Reactions and Comments Actions */}
                    <div className="mt-3 pt-2.5 border-t border-[#172545] flex items-center justify-between flex-wrap gap-2">
                      {/* Emojis Reactions */}
                      <div className="flex items-center gap-1 bg-[#070d1e] p-1 rounded-xl border border-[#1e2d54] flex-wrap">
                        {EMOJI_OPTIONS.map(({ emoji, label }) => {
                          const count = reactionCounts[emoji] || 0;
                          const userReacted = reactions.some(
                            (r) => r.employee_id === currentEmployee?.id && r.emoji === emoji
                          );
                          return (
                            <button
                              key={emoji}
                              onClick={() => handleToggleReaction(a.id, emoji)}
                              title={label}
                              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-all ${
                                userReacted
                                  ? 'bg-blue-600/30 text-blue-400 border border-blue-500/40 font-bold scale-105'
                                  : 'hover:bg-[#121f3f] text-slate-400'
                              }`}
                            >
                              <span className="text-sm leading-none">{emoji}</span>
                              {count > 0 && <span className="text-[10px] font-bold">{count}</span>}
                            </button>
                          );
                        })}
                      </div>

                      {/* Comments Toggle */}
                      <button
                        onClick={() =>
                          setExpandedComments((prev) => ({ ...prev, [a.id]: !prev[a.id] }))
                        }
                        className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white px-3 py-1.5 rounded-xl hover:bg-[#121f3f] transition-all cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-blue-400" />
                        <span>{t('announcements.feed.commentsTitle', { count: comments.length })}</span>
                      </button>
                    </div>

                    {/* Comments Thread Section */}
                    {isCommentsExpanded && (
                      <div className="mt-3 pt-3 border-t border-[#172545] space-y-3 animate-in fade-in duration-200">
                        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                          {comments.length === 0 ? (
                            <p className="text-xs text-slate-500 py-3 text-center">
                              {t('announcements.feed.noComments')}
                            </p>
                          ) : (
                            comments.map((c) => {
                              const isCommentAuthor = currentEmployee?.id === c.author_id;
                              return (
                                <div
                                  key={c.id}
                                  className="bg-[#070d1e] p-3 rounded-xl border border-[#1e2d54] text-xs relative group/c"
                                >
                                  <div className="flex items-center justify-between mb-1">
                                    <div className="flex items-center gap-2">
                                      {c.author?.avatar_url ? (
                                        <img
                                          src={c.author.avatar_url}
                                          alt={c.author.name}
                                          className="w-4 h-4 rounded-full object-cover border border-blue-400/40"
                                        />
                                      ) : (
                                        <div className="w-4 h-4 rounded-full bg-blue-600 text-white font-bold text-[9px] flex items-center justify-center">
                                          {c.author?.name ? c.author.name.charAt(0).toUpperCase() : '?'}
                                        </div>
                                      )}
                                      <span className="font-semibold text-slate-200">
                                        {c.author?.name || 'Funcionário'}
                                      </span>
                                      {c.author?.department && (
                                        <span className="text-[10px] text-slate-500">
                                          • {c.author.department}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-[10px] text-slate-500">
                                        {new Date(c.created_at).toLocaleTimeString(locale, {
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        })}
                                      </span>
                                      {(isCommentAuthor || isManagerOrAdmin) && (
                                        <button
                                          onClick={() => handleDeleteComment(c.id)}
                                          title={t('announcements.feed.deleteComment')}
                                          className="opacity-0 group-hover/c:opacity-100 text-slate-500 hover:text-red-400 p-0.5 transition-opacity cursor-pointer"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <p className="text-slate-300 ml-6 leading-relaxed">{c.content}</p>
                                </div>
                              );
                            })
                          )}
                        </div>

                        {/* Add Comment Input */}
                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="text"
                            placeholder={t('announcements.feed.commentInputPlaceholder')}
                            value={commentInputs[a.id] || ''}
                            onChange={(e) =>
                              setCommentInputs((prev) => ({ ...prev, [a.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleAddComment(a.id);
                            }}
                            className="flex-1 px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                          />
                          <button
                            onClick={() => handleAddComment(a.id)}
                            className="px-3.5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl transition-all flex items-center gap-1 text-xs font-semibold shadow-md shadow-blue-600/30 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{t('announcements.feed.sendComment')}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal: Novo Comunicado Supercharged */}
      {showForm && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowForm(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#1e2d54] rounded-3xl w-full max-w-2xl p-6 shadow-2xl space-y-5 my-8 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#172545]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-400">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">{t('announcements.form.title')}</h2>
                  <p className="text-xs text-slate-400">
                    {t('announcements.subtitle')}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowForm(false)}
                className="p-1.5 rounded-xl hover:bg-[#142347] text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Title */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('announcements.form.fieldTitle')} *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  autoFocus
                  placeholder={t('announcements.form.fieldTitlePlaceholder')}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all font-semibold"
                />
              </div>

              {/* Category & Priority Grid */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {t('announcements.form.fieldCategory')}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
                    className="w-full bg-[#070d1e] border border-[#1e2d54] text-slate-200 text-xs rounded-xl px-3 py-2.5 focus:outline-none focus:border-blue-500"
                  >
                    <option value="geral">📢 {getCategoryLabel('geral')}</option>
                    <option value="contratacao">🤝 {getCategoryLabel('contratacao')}</option>
                    <option value="demissao">🚪 {getCategoryLabel('demissao')}</option>
                    <option value="aniversario">🎂 {getCategoryLabel('aniversario')}</option>
                    <option value="regras">📜 {getCategoryLabel('regras')}</option>
                    <option value="novidades">📰 {getCategoryLabel('novidades')}</option>
                    <option value="campanha">🌸 {getCategoryLabel('campanha')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {t('announcements.form.fieldPriority')}
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
                    className="w-full bg-[#070d1e] border border-[#1e2d54] text-slate-200 text-xs rounded-xl px-3 py-2.5 focus:outline-none focus:border-blue-500 font-semibold"
                  >
                    <option value="urgente">🚨 {getPriorityLabel('urgente')}</option>
                    <option value="alta">⚡ {getPriorityLabel('alta')}</option>
                    <option value="media">🔹 {getPriorityLabel('media')}</option>
                    <option value="baixa">☕ {getPriorityLabel('baixa')}</option>
                  </select>
                </div>
              </div>

              {/* Target Audience Control */}
              <div className="p-3.5 bg-[#070d1e] rounded-2xl border border-[#1e2d54] space-y-2.5">
                <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-blue-400" />
                  {t('announcements.form.fieldCompany')}
                </span>

                <div className="grid sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">{t('announcements.feed.filterCompany')}</label>
                    <select
                      value={targetCompanyId}
                      onChange={(e) => setTargetCompanyId(e.target.value)}
                      className="w-full bg-[#0b1428] border border-[#1e2d54] text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500"
                    >
                      <option value="todos">🌐 {t('announcements.form.allCompanies')}</option>
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">{t('common.department')}</label>
                    <select
                      value={targetDepartment}
                      onChange={(e) => setTargetDepartment(e.target.value)}
                      className="w-full bg-[#0b1428] border border-[#1e2d54] text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500"
                    >
                      <option value="todos">👥 {t('common.all')}</option>
                      {distinctDepartments.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Rich Text Content Editor */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('announcements.form.fieldContent')} *
                </label>
                <RichTextEditor
                  value={content}
                  onChange={setContent}
                  placeholder={t('announcements.form.contentPlaceholder')}
                  rows={5}
                />
              </div>

              {/* Image Upload from PC vs URL */}
              <div className="p-3.5 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <FileImage className="w-4 h-4 text-blue-400" />
                    {t('announcements.form.fieldImage')}
                  </span>

                  {/* Mode switch */}
                  <div className="flex items-center bg-[#0b1428] p-0.5 rounded-xl border border-[#1e2d54]">
                    <button
                      type="button"
                      onClick={() => setImageMode('upload')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        imageMode === 'upload'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      📁 Upload
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageMode('url')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        imageMode === 'url'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      🔗 Link / URL
                    </button>
                  </div>
                </div>

                {imageMode === 'upload' ? (
                  <div>
                    <input
                      ref={announcementFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAnnouncementFileChange}
                      className="hidden"
                    />

                    {announcementImagePreview ? (
                      <div className="relative rounded-xl overflow-hidden border border-blue-500/40 bg-black/40 p-2 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={announcementImagePreview}
                            alt="Preview"
                            className="w-16 h-16 object-cover rounded-lg border border-white/20 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {announcementImageFile?.name || 'Preview'}
                            </p>
                            <p className="text-[11px] text-emerald-400 flex items-center gap-1 mt-0.5">
                              <CheckCircle2 className="w-3 h-3" />
                              OK
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => announcementFileInputRef.current?.click()}
                            className="px-2.5 py-1.5 bg-[#121f3f] hover:bg-[#1a2c5a] text-slate-200 text-xs font-semibold rounded-lg border border-[#1e2d54] transition-all cursor-pointer"
                          >
                            {t('common.edit')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAnnouncementImageFile(null);
                              setAnnouncementImagePreview('');
                              if (announcementFileInputRef.current) announcementFileInputRef.current.value = '';
                            }}
                            className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-950/40 rounded-lg transition-all cursor-pointer"
                            title={t('common.delete')}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        onClick={() => announcementFileInputRef.current?.click()}
                        className="border-2 border-dashed border-[#1e2d54] hover:border-blue-500/60 rounded-xl p-5 text-center cursor-pointer bg-[#0b1428]/60 hover:bg-[#101e3d]/60 transition-all group"
                      >
                        <UploadCloud className="w-8 h-8 text-blue-400 mx-auto mb-2 group-hover:scale-110 transition-transform" />
                        <p className="text-xs font-bold text-slate-200">
                          {t('announcements.form.fieldImage')}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          PNG, JPG, JPEG, WEBP, GIF
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3.5 py-2.5 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}
              </div>

              {/* Action Link (CTA) */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1">
                    <LinkIcon className="w-3.5 h-3.5 text-blue-400" />
                    URL / Link
                  </label>
                  <input
                    type="text"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    CTA / Label
                  </label>
                  <input
                    type="text"
                    value={linkLabel}
                    onChange={(e) => setLinkLabel(e.target.value)}
                    placeholder="Link"
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Pin & Home Highlights Toggles */}
              <div className="flex items-center gap-4 flex-wrap bg-[#070d1e] p-3 rounded-2xl border border-[#1e2d54]">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="rounded border-[#1e2d54] text-blue-600 focus:ring-0"
                  />
                  <span>📌 {t('announcements.form.fieldPin')}</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showOnHome}
                    onChange={(e) => setShowOnHome(e.target.checked)}
                    className="rounded border-[#1e2d54] text-blue-600 focus:ring-0"
                  />
                  <span>🏠 {t('announcements.form.fieldHome')}</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-indigo-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePoll}
                    onChange={(e) => setIncludePoll(e.target.checked)}
                    className="rounded border-[#1e2d54] text-indigo-600 focus:ring-0"
                  />
                  <span>📊 {t('announcements.form.withPoll')}</span>
                </label>
              </div>

              {/* Poll Configuration Area */}
              {includePoll && (
                <div className="p-4 bg-indigo-950/20 border border-indigo-500/30 rounded-2xl space-y-3 animate-in fade-in duration-200">
                  <h4 className="text-xs font-bold text-indigo-300 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4" />
                    {t('announcements.poll.badge')}
                  </h4>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">{t('announcements.form.pollQuestion')} *</label>
                    <input
                      type="text"
                      value={pollQuestion}
                      onChange={(e) => setPollQuestion(e.target.value)}
                      placeholder={t('announcements.form.pollQuestion')}
                      className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs text-slate-300">{t('announcements.form.pollOptions')}</label>
                    {pollOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-400 w-4">{idx + 1}.</span>
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const updated = [...pollOptions];
                            updated[idx] = e.target.value;
                            setPollOptions(updated);
                          }}
                          placeholder={`${t('announcements.form.pollOptions')} ${idx + 1}`}
                          className="flex-1 px-3 py-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                        />
                        {pollOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                            className="p-1.5 text-slate-400 hover:text-red-400 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {pollOptions.length < 6 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions([...pollOptions, `Opção ${pollOptions.length + 1}`])}
                        className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 pt-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t('announcements.form.addOption')}</span>
                      </button>
                    )}
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={pollMultipleChoice}
                      onChange={(e) => setPollMultipleChoice(e.target.checked)}
                      className="rounded border-[#1e2d54] text-indigo-600"
                    />
                    <span>{t('announcements.form.pollMultiple')}</span>
                  </label>
                </div>
              )}

              {/* Form Footer */}
              <div className="flex gap-3 justify-end pt-3 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#1e2d54] text-slate-300 text-xs font-semibold hover:bg-[#121f3f] transition-all cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? t('announcements.form.publishing') : t('announcements.form.btnPublish')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Nova Campanha Institucional */}
      {showCampaignForm && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowCampaignForm(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#1e2d54] rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#172545]">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-pink-400" />
                {t('announcements.campaigns.createTitle')}
              </h2>
              <button
                onClick={() => setShowCampaignForm(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCampaign} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('announcements.campaigns.fieldTitle')} *
                </label>
                <input
                  type="text"
                  value={campaignTitle}
                  onChange={(e) => setCampaignTitle(e.target.value)}
                  placeholder={t('announcements.campaigns.fieldTitle')}
                  required
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-pink-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('announcements.campaigns.fieldSubtitle')}
                </label>
                <textarea
                  value={campaignSubtitle}
                  onChange={(e) => setCampaignSubtitle(e.target.value)}
                  rows={3}
                  placeholder={t('announcements.campaigns.fieldSubtitle')}
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-pink-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('announcements.campaigns.fieldType')}
                </label>
                <select
                  value={campaignType}
                  onChange={(e) => setCampaignType(e.target.value as any)}
                  className="w-full bg-[#070d1e] border border-[#1e2d54] text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-pink-500"
                >
                  <option value="geral">Corporate / General</option>
                  <option value="outubro_rosa">🌸 Outubro Rosa</option>
                  <option value="novembro_azul">💙 Novembro Azul</option>
                  <option value="treinamento">🎓 Training / LMS</option>
                  <option value="natal">🎄 Holiday Season</option>
                </select>
              </div>

              {/* Campaign Banner Upload from PC vs URL */}
              <div className="p-3 bg-[#070d1e] rounded-xl border border-[#1e2d54] space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1">
                    <FileImage className="w-3.5 h-3.5 text-pink-400" />
                    {t('announcements.form.fieldImage')}
                  </span>

                  <div className="flex items-center bg-[#0b1428] p-0.5 rounded-lg border border-[#1e2d54]">
                    <button
                      type="button"
                      onClick={() => setCampaignImageMode('upload')}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-all cursor-pointer ${
                        campaignImageMode === 'upload'
                          ? 'bg-pink-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      📁 Upload
                    </button>
                    <button
                      type="button"
                      onClick={() => setCampaignImageMode('url')}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-all cursor-pointer ${
                        campaignImageMode === 'url'
                          ? 'bg-pink-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      🔗 URL
                    </button>
                  </div>
                </div>

                {campaignImageMode === 'upload' ? (
                  <div>
                    <input
                      ref={campaignFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleCampaignFileChange}
                      className="hidden"
                    />
                    {campaignBannerPreview ? (
                      <div className="relative rounded-lg overflow-hidden border border-pink-500/40 bg-black/40 p-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={campaignBannerPreview}
                            alt="Banner Preview"
                            className="w-12 h-12 object-cover rounded border border-white/20 shrink-0"
                          />
                          <p className="text-xs text-white truncate">
                            {campaignBannerFile?.name || 'Preview'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setCampaignBannerFile(null);
                            setCampaignBannerPreview('');
                            if (campaignFileInputRef.current) campaignFileInputRef.current.value = '';
                          }}
                          className="p-1 text-slate-400 hover:text-red-400 rounded cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div
                        onClick={() => campaignFileInputRef.current?.click()}
                        className="border border-dashed border-[#1e2d54] hover:border-pink-500/60 rounded-lg p-4 text-center cursor-pointer bg-[#0b1428]/60 hover:bg-[#101e3d]/60 transition-all"
                      >
                        <UploadCloud className="w-6 h-6 text-pink-400 mx-auto mb-1" />
                        <span className="text-xs text-slate-300 font-semibold block">
                          {t('announcements.form.fieldImage')}
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={campaignBannerUrl}
                    onChange={(e) => setCampaignBannerUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-pink-500"
                  />
                )}
              </div>

              {/* Active Toggle Switch */}
              <div className="p-3 bg-[#070d1e] rounded-xl border border-[#1e2d54] flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-white block">{t('announcements.campaigns.fieldActive')}</span>
                  <span className="text-[11px] text-slate-400">
                    {campaignIsActive
                      ? `🟢 ${t('announcements.campaigns.statusActive')}`
                      : `⚪ ${t('announcements.campaigns.statusInactive')}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCampaignIsActive(!campaignIsActive)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    campaignIsActive
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{campaignIsActive ? t('announcements.campaigns.filterActive') : t('announcements.campaigns.filterInactive')}</span>
                </button>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowCampaignForm(false)}
                  className="px-3.5 py-2 rounded-xl border border-[#1e2d54] text-slate-400 hover:text-white text-xs font-semibold cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-pink-600/30 cursor-pointer"
                >
                  {submitting ? t('announcements.campaigns.creating') : t('announcements.campaigns.btnCreate')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox / Image Viewer Modal */}
      {selectedImageModal && (
        <div
          className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setSelectedImageModal(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl border border-white/20 shadow-2xl">
            <button
              onClick={() => setSelectedImageModal(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors z-10"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={selectedImageModal}
              alt="Ampliada"
              className="w-full h-full object-contain max-h-[85vh]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
