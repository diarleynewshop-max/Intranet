import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  GraduationCap,
  PlayCircle,
  CheckCircle2,
  Clock,
  Award,
  Plus,
  Search,
  X,
  Lock,
  BookOpen,
  Headphones,
  Video,
  FileText,
  HelpCircle,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Check,
  Trash2,
  Layers,
  ShieldAlert,
  Download,
  Printer,
  Sliders,
  Filter,
  Upload,
  FileUp,
  Image as ImageIcon,
  Presentation,
  Building2,
  UserCheck,
  AlertOctagon,
  Eye,
  CheckCircle,
  FileCheck,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type EmployeeRole,
  type RhTraining,
  type RhTrainingEnrollment,
  type RhTrainingLesson,
  type RhTrainingQuizQuestion,
  type TrainingCategory,
  type TrainingContentType,
  roleLabels,
  roleColors,
} from '@/lib/supabase';
import { hasPermission, canAccessTraining, isAdmin } from '@/lib/permissions';
import { CertificateModal } from './CertificateModal';
import { useI18n } from '@/lib/i18n';
import { getTrainingDisplay } from '@/lib/translations/trainings';

interface TrainingsLMSProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

const categoryLabels: Record<TrainingCategory, string> = {
  onboarding: 'Integração & Boas-Vindas',
  operacional: 'Operacional & Loja',
  vendas: 'Vendas & Atendimento',
  lideranca: 'Liderança & Gestão',
  seguranca: 'Segurança do Trabalho & EPIs',
  sistemas: 'Sistemas & Ferramentas Órbita',
  institucional: 'Cultura & Valores Corporativos',
};

const categoryColors: Record<TrainingCategory, string> = {
  onboarding: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  operacional: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  vendas: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  lideranca: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
  seguranca: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
  sistemas: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
  institucional: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
};

// Cursos de referência corporativa de alto impacto com UUIDs válidos
export const DEFAULT_CORPORATE_TRAININGS: RhTraining[] = [
  {
    id: 'a0000000-0000-0000-0000-000000000101',
    title: 'Manual do Operador de Caixa: Atendimento, Sangria e Fechamento',
    category: 'sistemas',
    description:
      'Guia essencial para operadores: abertura de gaveta, registro ágil de itens, formas de pagamento (PIX, TEF, Cartão), procedimentos de sangria e fechamento cego sem quebra.',
    content_type: 'multimidia',
    duration_minutes: 40,
    cover_url: 'https://images.unsplash.com/photo-1556742049-0a67c5574f73?w=600&auto=format&fit=crop&q=80',
    min_role_level: 'todos',
    passing_score_percent: 75,
    lessons: [
      {
        id: 'l1',
        title: 'Aula 1: Abertura de Caixa e Fundo de Troco',
        type: 'texto',
        duration_minutes: 10,
        content: `### 1. Preparação Diária e Fundo de Troco
Antes de liberar o primeiro cliente na fila, siga o checklist obrigatório:
- **Conferência de Cédulas e Moedas**: Conte o fundo de troco fornecido pelo tesoureiro/fiscal na presença de um supervisor.
- **Teste de Equipamentos**: Verifique o leitor de código de barras (scanner), a impressora de cupom fiscal e o terminal PIN-pad de cartão.
- **Bobinas de Papel Reserva**: Tenha sempre ao menos 2 bobinas de papel térmico sob a bancada para evitar pausas no atendimento.

> 💡 **Dica de Ouro**: Nunca compartilhe sua senha de operador de caixa com outros colegas. Toda movimentação na gaveta é de sua responsabilidade pessoal.`,
      },
      {
        id: 'l2',
        title: 'Aula 2: Vídeo Prático - Agilidade no Scanner e Registro de Itens',
        type: 'video',
        duration_minutes: 15,
        content: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      },
      {
        id: 'l3',
        title: 'Aula 3: Procedimento de Sangria e Fechamento sem Quebra de Caixa',
        type: 'texto',
        duration_minutes: 15,
        content: `### 3. Sangrias de Segurança e Fechamento
- **Limite de Gaveta**: Quando o valor acumulado em dinheiro ultrapassar o teto da loja (ex: R$ 500,00), chame o fiscal para a sangria imediata.
- **Conferência das Vias**: Assine e guarde a via de sangria lacrada no cofre do PDV.
- **Fechamento Cego**: No término do turno, emita a leitura X e conte os valores com atenção, separando comprovantes de cartão e dinheiro vivo.`,
      },
    ],
    quiz: [
      {
        id: 'q1',
        question: 'O que deve ser feito ao atingir o valor limite de dinheiro em espécie na gaveta do caixa?',
        options: [
          'Guardar o dinheiro no bolso até o fim do expediente',
          'Solicitar a presença do fiscal/tesoureiro para efetuar a sangria imediata',
          'Interromper o atendimento e levar o dinheiro sozinho ao cofre',
          'Transferir o dinheiro para o caixa do colega ao lado',
        ],
        correct_option_index: 1,
        explanation: 'A sangria de segurança deve ser feita pelo fiscal autorizado com emissão de comprovante em duas vias.',
      },
      {
        id: 'q2',
        question: 'É permitido que outro colaborador utilize o caixa logado na sua matrícula/senha?',
        options: [
          'Sim, em horários de pico ou almoço',
          'Não, o acesso do operador é pessoal e intransferível',
          'Sim, desde que autorizado verbalmente por um colega',
          'Apenas aos finais de semana',
        ],
        correct_option_index: 1,
        explanation: 'A responsabilidade financeira do caixa é estritamente individual do operador cadastrado.',
      },
    ],
    created_at: new Date().toISOString(),
  },
  {
    id: 'a0000000-0000-0000-0000-000000000102',
    title: 'Livro de Regras: Organização, Reposição e Precificação de Seção',
    category: 'sistemas',
    description:
      'Padrão visual corporativo Órbita: aplicação da regra PEPS (Primeiro que Entra, Primeiro que Sai), etiquetagem correta, facing de produtos e limpeza de gôndolas.',
    content_type: 'texto',
    duration_minutes: 30,
    cover_url: 'https://images.unsplash.com/photo-1578916171728-46686eac8d58?w=600&auto=format&fit=crop&q=80',
    min_role_level: 'operador',
    passing_score_percent: 70,
    lessons: [
      {
        id: 'l1',
        title: 'Aula 1: A Regra de Ouro do PEPS / FIFO',
        type: 'texto',
        duration_minutes: 15,
        content: `### 📦 Regra PEPS (Primeiro que Entra, Primeiro que Sai)
Ao abastecer as prateleiras e gôndolas da loja:
1. **Puxe os itens mais antigos para a frente**: Os produtos com data de validade mais próxima devem ficar sempre na linha de frente do cliente.
2. **Abasteça os itens novos no fundo**: Nunca coloque caixas recém-chegadas na frente das que já estavam expostas.
3. **Auditoria de Validade Diária**: Reporte ao supervisor produtos com menos de 15 dias para o vencimento para inclusão na etiqueta de desconto rápido.`,
      },
      {
        id: 'l2',
        title: 'Aula 2: Padrão Visual de Facing e Precificação',
        type: 'texto',
        duration_minutes: 15,
        content: `### 🏷️ Facing e Etiquetas de Preço
- **Rótulo sempre voltado para a frente**: Nenhum produto deve ficar virado de costas ou deitado sem necessidade.
- **Alinhamento do Bloco**: Não deixe buracos na prateleira ("espaço dente de vampiro"). Use o espelho de reposição.
- **Preço Visível**: Toda etiqueta de preço deve estar posicionada exatamente abaixo da primeira unidade da esquerda do produto.`,
      },
    ],
    quiz: [
      {
        id: 'q1',
        question: 'Qual o significado e a correta aplicação do método PEPS na reposição?',
        options: [
          'Produtos mais novos ficam na frente e antigos atrás',
          'Primeiro que Entra, Primeiro que Sai (itens com validade mais próxima ficam na frente)',
          'Repor apenas o que o cliente pedir no balcão',
          'Colocar os produtos mais caros na altura dos olhos',
        ],
        correct_option_index: 1,
        explanation: 'PEPS garante giro correto do estoque e evita perdas por vencimento.',
      },
    ],
    created_at: new Date().toISOString(),
  },
  {
    id: 'a0000000-0000-0000-0000-000000000103',
    title: 'Gestão de Metas, Escalas e Liderança de Equipes de Loja',
    category: 'lideranca',
    description:
      'Exclusivo para Supervisores e Gerentes: gestão de indicadores diários (ticket médio, conversão), elaboração de escala 6x1, feedbacks assertivos e engajamento.',
    content_type: 'multimidia',
    duration_minutes: 60,
    cover_url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=600&auto=format&fit=crop&q=80',
    min_role_level: 'supervisor',
    passing_score_percent: 80,
    lessons: [
      {
        id: 'l1',
        title: 'Aula 1: Podcast Corporativo - O Papel do Líder Inspirador',
        type: 'audio',
        duration_minutes: 20,
        content: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
        summary: 'Áudio-aula sobre comunicação não-violenta e alinhamento de expectativas com o time.',
      },
      {
        id: 'l2',
        title: 'Aula 2: Elaboração de Escalas Trabalhistas e Alocação de Ponto',
        type: 'texto',
        duration_minutes: 20,
        content: `### 🗓️ Planejamento de Escalas & Legislação
- **Descanso Semanal Remunerado (DSR)**: Obrigatório conceder 1 folga semanal, sendo ao menos um domingo no mês para mulheres e a cada 3 semanas para homens.
- **Intervalo Interjornada**: Respeitar o intervalo mínimo de 11 horas consecutivas entre um expediente e outro.
- **Turnos de Pico**: Concentre operadores nos horários de maior fluxo de vendas (11h-14h e 17h-20h).`,
      },
    ],
    quiz: [
      {
        id: 'q1',
        question: 'Qual o intervalo mínimo obrigatório entre o fim de uma jornada de trabalho e o início da próxima (interjornada)?',
        options: ['8 horas', '11 horas', '24 horas', '6 horas'],
        correct_option_index: 1,
        explanation: 'A CLT estipula no artigo 66 o descanso interjornada mínimo de 11 horas consecutivas.',
      },
    ],
    created_at: new Date().toISOString(),
  },
];

export function TrainingsLMS({ currentEmployee, employees }: TrainingsLMSProps) {
  const { t, language, locale } = useI18n();
  const [trainings, setTrainings] = useState<RhTraining[]>([]);
  const [enrollments, setEnrollments] = useState<RhTrainingEnrollment[]>([]);
  const [loading, setLoading] = useState(true);

  const getCategoryLabel = useCallback(
    (cat: TrainingCategory) => {
      switch (cat) {
        case 'onboarding':
          return t('trainings.categories.onboarding');
        case 'operacional':
          return t('trainings.categories.operacional');
        case 'vendas':
          return t('trainings.categories.vendas');
        case 'lideranca':
          return t('trainings.categories.lideranca');
        case 'seguranca':
          return t('trainings.categories.seguranca');
        case 'sistemas':
          return t('trainings.categories.sistemas');
        case 'institucional':
          return t('trainings.categories.institucional');
        default:
          return categoryLabels[cat] || cat;
      }
    },
    [t]
  );

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('todos');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'concluidos' | 'em_andamento'>('todos');
  const [mandatoryOnlyFilter, setMandatoryOnlyFilter] = useState(false);
  const [storeFilter, setStoreFilter] = useState('todos');
  const [positionFilter, setPositionFilter] = useState('todos');

  // Player / Student Area State
  const [activeCourse, setActiveCourse] = useState<RhTraining | null>(null);
  const [currentLessonIndex, setCurrentLessonIndex] = useState(0);
  const [completedLessonIds, setCompletedLessonIds] = useState<Set<string>>(new Set());
  const [videoWatched, setVideoWatched] = useState(false);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [currentSlidePage, setCurrentSlidePage] = useState(0);
  const [slideConfirmed, setSlideConfirmed] = useState(false);

  // Quiz Modal State
  const [takingQuiz, setTakingQuiz] = useState<RhTraining | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [passedQuiz, setPassedQuiz] = useState(false);

  // Certificate Modal State
  const [certModalTraining, setCertModalTraining] = useState<RhTraining | null>(null);

  // Admin New/Edit Course Modal State
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [editingTrainingId, setEditingTrainingId] = useState<string | null>(null);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseCategory, setCourseCategory] = useState<TrainingCategory>('operacional');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseCoverUrl, setCourseCoverUrl] = useState('');
  const [courseDuration, setCourseDuration] = useState(30);
  const [courseMinRole, setCourseMinRole] = useState<'todos' | 'operador' | 'supervisor' | 'gerente' | 'admin'>('todos');
  const [coursePassingScore, setCoursePassingScore] = useState(70);
  const [isMandatory, setIsMandatory] = useState(false);
  const [targetCompanies, setTargetCompanies] = useState<string[]>([]);
  const [targetPositions, setTargetPositions] = useState<string[]>([]);

  // Lessons Builder State
  const [lessonsList, setLessonsList] = useState<RhTrainingLesson[]>([]);
  const [tempLessonTitle, setTempLessonTitle] = useState('');
  const [tempLessonType, setTempLessonType] = useState<'texto' | 'video' | 'audio' | 'slide' | 'documento'>('texto');
  const [tempLessonContent, setTempLessonContent] = useState('');
  const [tempSlidePages, setTempSlidePages] = useState<string[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);

  // Quiz Builder State
  const [quizQuestions, setQuizQuestions] = useState<RhTrainingQuizQuestion[]>([]);
  const [tempQQuestion, setTempQQuestion] = useState('');
  const [tempQOpt1, setTempQOpt1] = useState('');
  const [tempQOpt2, setTempQOpt2] = useState('');
  const [tempQOpt3, setTempQOpt3] = useState('');
  const [tempQOpt4, setTempQOpt4] = useState('');
  const [tempQCorrectIdx, setTempQCorrectIdx] = useState(0);

  const [savingCourse, setSavingCourse] = useState(false);

  // Admin, Gerente ou Supervisor podem criar e gerenciar treinamentos
  const canManageCourses = Boolean(
    currentEmployee &&
    (['admin', 'gerente', 'supervisor'].includes(currentEmployee.role) ||
     hasPermission(currentEmployee.role, 'manage_trainings'))
  );

  // Helper para verificar se um curso é obrigatório para o colaborador atual
  const isMandatoryForMe = useCallback(
    (t: RhTraining) => {
      if (!t.is_mandatory) return false;
      if (!currentEmployee) return true;

      const empCompany = (currentEmployee.company?.name || (currentEmployee as any).unit || (currentEmployee as any).store_id || '').toLowerCase();
      const empPosition = (currentEmployee.position || currentEmployee.role || '').toLowerCase();

      const matchesStore =
        !t.target_companies ||
        t.target_companies.length === 0 ||
        t.target_companies.some(
          (c) => c.toLowerCase() === empCompany || empCompany.includes(c.toLowerCase()) || c.toLowerCase().includes(empCompany)
        );

      const matchesPosition =
        !t.target_positions ||
        t.target_positions.length === 0 ||
        t.target_positions.some(
          (p) => p.toLowerCase() === empPosition || empPosition.includes(p.toLowerCase()) || p.toLowerCase().includes(empPosition)
        );

      return matchesStore && matchesPosition;
    },
    [currentEmployee]
  );

  // Lista única de lojas e cargos para filtros
  const availableStores = useMemo(() => {
    const set = new Set<string>(['Loja 1', 'Loja 2', 'Loja 3', 'Matriz', 'Centro de Distribuição']);
    trainings.forEach((t) => (t.target_companies || []).forEach((c) => set.add(c)));
    employees.forEach((e) => {
      if (e.company) set.add(typeof e.company === 'string' ? e.company : (e.company as any).name);
      if ((e as any).unit) set.add((e as any).unit);
    });
    return Array.from(set).filter(Boolean);
  }, [trainings, employees]);

  const availablePositions = useMemo(() => {
    const set = new Set<string>([
      'Operador de Caixa',
      'Estoquista',
      'Fiscal de Loja',
      'Repositor',
      'Vendedor',
      'Supervisor',
      'Gerente',
      'Auxiliar de Limpeza',
    ]);
    trainings.forEach((t) => (t.target_positions || []).forEach((p) => set.add(p)));
    employees.forEach((e) => {
      if (e.position) set.add(e.position);
    });
    return Array.from(set).filter(Boolean);
  }, [trainings, employees]);

  // Save to LocalStorage and broadcast custom event
  const syncLocalEnrollments = (updated: RhTrainingEnrollment[]) => {
    if (!currentEmployee) return;
    try {
      localStorage.setItem(`orbita_lms_enrollments_${currentEmployee.id}`, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('orbita_achievement_updated', { detail: { employeeId: currentEmployee.id } }));
    } catch (e) {
      console.warn('Storage sync:', e);
    }
  };

  // Load Data
  const loadData = useCallback(async () => {
    if (!currentEmployee) return;
    setLoading(true);
    try {
      // 1. Carregar do localStorage primeiro para resposta instantânea
      let localList: RhTrainingEnrollment[] = [];
      try {
        const raw = localStorage.getItem(`orbita_lms_enrollments_${currentEmployee.id}`);
        if (raw) localList = JSON.parse(raw);
      } catch (e) {
        console.warn('Local read:', e);
      }

      // 2. Buscar cursos do Supabase
      const [{ data: trainData }, { data: enrollData }] = await Promise.all([
        supabase.from('rh_trainings').select('*, creator:employees(*)').order('created_at', { ascending: false }),
        supabase.from('rh_training_enrollments').select('*').eq('employee_id', currentEmployee.id),
      ]);

      if (trainData && trainData.length > 0) {
        // Mesclar com cursos padrão caso algum não esteja no banco
        const existingIds = new Set(trainData.map((t) => t.id));
        const missingDefaults = DEFAULT_CORPORATE_TRAININGS.filter((d) => !existingIds.has(d.id));
        setTrainings([...(trainData as RhTraining[]), ...missingDefaults]);

        // Auto-seed no banco em background se faltar os padrão
        if (missingDefaults.length > 0) {
          Promise.resolve(supabase.from('rh_trainings').upsert(DEFAULT_CORPORATE_TRAININGS)).catch(() => {});
        }
      } else {
        setTrainings(DEFAULT_CORPORATE_TRAININGS);
        Promise.resolve(supabase.from('rh_trainings').upsert(DEFAULT_CORPORATE_TRAININGS)).catch(() => {});
      }

      // 3. Mesclar inscrições do Supabase com localStorage
      const mergedMap = new Map<string, RhTrainingEnrollment>();
      localList.forEach((e) => mergedMap.set(e.training_id, e));
      if (enrollData) {
        enrollData.forEach((e: any) => {
          const current = mergedMap.get(e.training_id);
          if (!current || e.progress_percent >= current.progress_percent) {
            mergedMap.set(e.training_id, e);
          }
        });
      }

      const mergedList = Array.from(mergedMap.values());
      setEnrollments(mergedList);
      syncLocalEnrollments(mergedList);
    } catch (err) {
      console.error('Erro ao carregar treinamentos:', err);
      // Fallback em caso de erro de rede
      setTrainings(DEFAULT_CORPORATE_TRAININGS);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Open Course Viewer
  const handleOpenCourse = (training: RhTraining) => {
    if (!canAccessTraining(currentEmployee?.role, training.min_role_level)) {
      alert(`🔒 Curso Restrito: Este treinamento é exclusivo para colaboradores de nível ${roleLabels[training.min_role_level as EmployeeRole] || training.min_role_level} ou superior.`);
      return;
    }

    const enrollment = enrollments.find((e) => e.training_id === training.id);
    const completedSet = new Set<string>(enrollment?.completed_lessons || []);
    setCompletedLessonIds(completedSet);
    setCurrentLessonIndex(0);
    setVideoWatched(false);
    setVideoCurrentTime(0);
    setVideoDuration(0);
    setCurrentSlidePage(0);
    setSlideConfirmed(false);
    setActiveCourse(training);
  };

  // Upload file for lesson media (Video, Slide, Doc, Image)
  const handleUploadLessonMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFile(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const fileId = `lms_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${ext}`;
      const path = `trainings/${fileId}`;

      const { data, error } = await supabase.storage
        .from('documents')
        .upload(path, file, { upsert: true });

      let publicUrl = '';
      if (!error) {
        const { data: pubData } = supabase.storage.from('documents').getPublicUrl(path);
        publicUrl = pubData.publicUrl;
      } else {
        publicUrl = URL.createObjectURL(file);
      }

      if (['mp4', 'webm', 'mov', 'm4v', 'avi', 'mkv'].includes(ext)) {
        setTempLessonType('video');
        setTempLessonContent(publicUrl);
      } else if (['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'].includes(ext)) {
        setTempLessonType('slide');
        setTempSlidePages((prev) => [...prev, publicUrl]);
        if (!tempLessonContent) setTempLessonContent(publicUrl);
      } else if (['pdf', 'pptx', 'ppt'].includes(ext)) {
        setTempLessonType('slide');
        setTempSlidePages((prev) => [...prev, publicUrl]);
        setTempLessonContent(publicUrl);
      } else {
        setTempLessonType('documento');
        setTempLessonContent(publicUrl);
      }

      if (!tempLessonTitle) {
        setTempLessonTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    } catch (err) {
      console.error('Erro no upload da aula:', err);
    } finally {
      setUploadingFile(false);
    }
  };

  // Complete a single lesson
  const handleToggleLessonComplete = async (lessonId: string) => {
    if (!activeCourse || !currentEmployee) return;

    const newSet = new Set(completedLessonIds);
    if (newSet.has(lessonId)) {
      newSet.delete(lessonId);
    } else {
      newSet.add(lessonId);
    }
    setCompletedLessonIds(newSet);

    const totalLessons = activeCourse.lessons && activeCourse.lessons.length > 0 ? activeCourse.lessons.length : 1;
    const progress = Math.min(100, Math.round((newSet.size / totalLessons) * 100));

    const updatedItem: RhTrainingEnrollment = {
      id: enrollments.find((e) => e.training_id === activeCourse.id)?.id || 'enr-' + Date.now(),
      training_id: activeCourse.id,
      employee_id: currentEmployee.id,
      progress_percent: progress,
      completed: progress === 100,
      completed_lessons: Array.from(newSet),
      created_at: new Date().toISOString(),
    };

    const newEnrollments = enrollments.some((e) => e.training_id === activeCourse.id)
      ? enrollments.map((e) => (e.training_id === activeCourse.id ? { ...e, ...updatedItem } : e))
      : [updatedItem, ...enrollments];

    setEnrollments(newEnrollments);
    syncLocalEnrollments(newEnrollments);

    try {
      const existing = enrollments.find((e) => e.training_id === activeCourse.id);
      if (existing && !existing.id.startsWith('temp-') && !existing.id.startsWith('enr-')) {
        await supabase
          .from('rh_training_enrollments')
          .update({
            progress_percent: progress,
            completed_lessons: Array.from(newSet),
          })
          .eq('id', existing.id);
      } else {
        await supabase.from('rh_training_enrollments').upsert({
          training_id: activeCourse.id,
          employee_id: currentEmployee.id,
          progress_percent: progress,
          completed: false,
          completed_lessons: Array.from(newSet),
        });
      }
    } catch (err) {
      console.warn('Erro ao atualizar progresso no Supabase:', err);
    }
  };

  // Finish Course and Issue Certificate
  const handleFinalizeCourse = async (training: RhTraining, finalScore?: number) => {
    if (!currentEmployee) return;
    const certCode = `ORB-LMS-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const updatedItem: RhTrainingEnrollment = {
      id: enrollments.find((e) => e.training_id === training.id)?.id || 'enr-' + Date.now(),
      training_id: training.id,
      employee_id: currentEmployee.id,
      progress_percent: 100,
      completed: true,
      score: finalScore || 100,
      certificate_code: certCode,
      completed_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      training: training,
    };

    const newEnrollments = enrollments.some((e) => e.training_id === training.id)
      ? enrollments.map((e) => (e.training_id === training.id ? { ...e, ...updatedItem } : e))
      : [updatedItem, ...enrollments];

    setEnrollments(newEnrollments);
    syncLocalEnrollments(newEnrollments);

    try {
      await supabase.from('rh_training_enrollments').upsert(
        {
          training_id: training.id,
          employee_id: currentEmployee.id,
          progress_percent: 100,
          completed: true,
          score: finalScore || 100,
          certificate_code: certCode,
          completed_at: new Date().toISOString(),
        },
        { onConflict: 'training_id,employee_id' }
      );

      // Notificar no App
      await supabase.from('notifications').insert({
        employee_id: currentEmployee.id,
        type: 'hr',
        title: `🏆 Certificado Conquistado: ${training.title}`,
        subtitle: `Parabéns! Você concluiu o curso com sucesso. Seu certificado e troféu já estão disponíveis no seu perfil.`,
        target_view: 'trainings',
        read: false,
      });
    } catch (err: any) {
      console.warn('Registro no Supabase com aviso:', err.message);
    }

    // Abrir visualizador do certificado com comemoração
    setCertModalTraining(training);
  };

  // Submit Quiz Answers
  const handleSubmitQuiz = () => {
    if (!takingQuiz) return;
    const questions = takingQuiz.quiz || [];
    if (questions.length === 0) {
      handleFinalizeCourse(takingQuiz);
      setTakingQuiz(null);
      return;
    }

    let correctCount = 0;
    questions.forEach((q) => {
      const selected = quizAnswers[q.id];
      if (selected === q.correct_option_index) {
        correctCount += 1;
      }
    });

    const score = Math.round((correctCount / questions.length) * 100);
    const passingScore = takingQuiz.passing_score_percent || 70;
    const passed = score >= passingScore;

    setQuizScore(score);
    setPassedQuiz(passed);
    setQuizSubmitted(true);

    if (passed) {
      handleFinalizeCourse(takingQuiz, score);
    }
  };

  // Add Lesson to Builder
  const handleAddLesson = () => {
    if (!tempLessonTitle.trim()) return;
    const newLesson: RhTrainingLesson = {
      id: 'les-' + Date.now(),
      title: tempLessonTitle.trim(),
      type: tempLessonType,
      content: tempLessonContent.trim() || 'Conteúdo em elaboração.',
      slide_pages: tempLessonType === 'slide' ? (tempSlidePages.length > 0 ? tempSlidePages : [tempLessonContent.trim()]) : undefined,
      duration_minutes: 10,
    };
    setLessonsList((prev) => [...prev, newLesson]);
    setTempLessonTitle('');
    setTempLessonContent('');
    setTempSlidePages([]);
  };

  // Add Quiz Question to Builder
  const handleAddQuizQuestion = () => {
    if (!tempQQuestion.trim() || !tempQOpt1.trim() || !tempQOpt2.trim()) {
      alert('Preencha a pergunta e pelo menos duas opções de resposta.');
      return;
    }

    const options = [tempQOpt1.trim(), tempQOpt2.trim()];
    if (tempQOpt3.trim()) options.push(tempQOpt3.trim());
    if (tempQOpt4.trim()) options.push(tempQOpt4.trim());

    const newQ: RhTrainingQuizQuestion = {
      id: 'q-' + Date.now(),
      question: tempQQuestion.trim(),
      options,
      correct_option_index: tempQCorrectIdx,
    };

    setQuizQuestions((prev) => [...prev, newQ]);
    setTempQQuestion('');
    setTempQOpt1('');
    setTempQOpt2('');
    setTempQOpt3('');
    setTempQOpt4('');
    setTempQCorrectIdx(0);
  };

  // Save / Update Training (Admin / Gerente / Supervisor)
  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !canManageCourses || !courseTitle.trim() || !courseDesc.trim()) return;

    setSavingCourse(true);
    try {
      const courseData = {
        title: courseTitle.trim(),
        category: courseCategory,
        description: courseDesc.trim(),
        cover_url: courseCoverUrl.trim() || 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=600&auto=format&fit=crop&q=80',
        duration_minutes: courseDuration,
        min_role_level: courseMinRole,
        passing_score_percent: coursePassingScore,
        is_mandatory: isMandatory,
        target_companies: targetCompanies,
        target_positions: targetPositions,
        lessons: lessonsList,
        quiz: quizQuestions,
        created_by: currentEmployee.id,
      };

      if (editingTrainingId) {
        const { data, error } = await supabase
          .from('rh_trainings')
          .update(courseData)
          .eq('id', editingTrainingId)
          .select('*, creator:employees(*)')
          .single();

        if (error) throw error;
        setTrainings((prev) => prev.map((t) => (t.id === editingTrainingId ? (data as RhTraining) : t)));
        alert('Curso atualizado com sucesso!');
      } else {
        const { data, error } = await supabase
          .from('rh_trainings')
          .insert(courseData)
          .select('*, creator:employees(*)')
          .single();

        if (error) throw error;
        setTrainings((prev) => [data as RhTraining, ...prev]);
        alert('🎉 Novo curso publicado com sucesso na Universidade Corporativa!');
      }

      setShowAdminModal(false);
      setEditingTrainingId(null);
      setCourseTitle('');
      setCourseDesc('');
      setCourseCoverUrl('');
      setIsMandatory(false);
      setTargetCompanies([]);
      setTargetPositions([]);
      setLessonsList([]);
      setQuizQuestions([]);
    } catch (err: any) {
      alert('Erro ao salvar treinamento: ' + err.message);
    } finally {
      setSavingCourse(false);
    }
  };

  // Delete Course (Admin Only)
  const handleDeleteCourse = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canManageCourses) return;
    if (!confirm('Deseja realmente excluir este treinamento e suas avaliações?')) return;

    try {
      await supabase.from('rh_trainings').delete().eq('id', id);
      setTrainings((prev) => prev.filter((t) => t.id !== id));
      alert('Curso excluído com sucesso.');
    } catch (err: any) {
      alert('Erro ao excluir: ' + err.message);
    }
  };

  // Filtered List
  const filteredTrainings = useMemo(() => {
    return trainings.filter((t) => {
      const q = search.toLowerCase();
      const matchesSearch =
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.target_positions || []).some((p) => p.toLowerCase().includes(q)) ||
        (t.target_companies || []).some((c) => c.toLowerCase().includes(q));

      const matchesCat = categoryFilter === 'todos' || t.category === categoryFilter;

      const enroll = enrollments.find((e) => e.training_id === t.id);
      let matchesStatus = true;
      if (statusFilter === 'concluidos') {
        matchesStatus = Boolean(enroll?.completed);
      } else if (statusFilter === 'em_andamento') {
        matchesStatus = Boolean(enroll && !enroll.completed && enroll.progress_percent > 0);
      }

      const matchesMandatory = !mandatoryOnlyFilter || isMandatoryForMe(t);

      const matchesStore =
        storeFilter === 'todos' ||
        !t.target_companies ||
        t.target_companies.length === 0 ||
        t.target_companies.some((c) => c.toLowerCase() === storeFilter.toLowerCase());

      const matchesPosition =
        positionFilter === 'todos' ||
        !t.target_positions ||
        t.target_positions.length === 0 ||
        t.target_positions.some((p) => p.toLowerCase() === positionFilter.toLowerCase());

      return matchesSearch && matchesCat && matchesStatus && matchesMandatory && matchesStore && matchesPosition;
    });
  }, [trainings, search, categoryFilter, statusFilter, mandatoryOnlyFilter, storeFilter, positionFilter, enrollments, isMandatoryForMe]);

  // Statistics for top bar
  const myCompletedCount = enrollments.filter((e) => e.completed).length;
  const myTotalCertificates = myCompletedCount;

  return (
    <div className="space-y-6">
      {/* Top Banner & Stats */}
      <div className="bg-gradient-to-r from-[#0b1428] via-[#101d3b] to-[#0b1428] rounded-3xl border border-[#1e2d54] p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-80 h-full bg-gradient-to-l from-blue-600/10 to-transparent pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-blue-500/20 text-blue-300 text-[10px] font-extrabold uppercase tracking-wider rounded-full border border-blue-500/30 flex items-center gap-1">
                <GraduationCap className="w-3.5 h-3.5" /> {t('trainings.badge')}
              </span>
              {canManageCourses && (
                <span className="px-2.5 py-0.5 bg-red-500/20 text-red-300 text-[10px] font-bold rounded-full border border-red-500/30">
                  {t('trainings.adminBadge')}
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {t('trainings.title')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              {t('trainings.subtitle')}
            </p>
          </div>

          {/* User Trophy Badge */}
          <div className="flex items-center gap-4 bg-[#070d1e]/80 border border-[#1e2d54] p-4 rounded-2xl shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-400/30 flex items-center justify-center text-amber-400 shadow-lg">
              <Award className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                {t('trainings.myTrophies')}
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-2xl font-bold text-amber-300">{myTotalCertificates}</span>
                <span className="text-xs text-slate-400">{t('trainings.completedCount', { count: myTotalCertificates })}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Controls & Search */}
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 flex flex-col gap-4 shadow-xl">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={t('trainings.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap w-full md:w-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-medium"
            >
              <option value="todos">{t('trainings.filters.allTracks')}</option>
              <option value="operacional">{t('trainings.categories.operacional')}</option>
              <option value="vendas">{t('trainings.categories.vendas')}</option>
              <option value="lideranca">{t('trainings.categories.lideranca')}</option>
              <option value="onboarding">{t('trainings.categories.onboarding')}</option>
              <option value="seguranca">{t('trainings.categories.seguranca')}</option>
              <option value="sistemas">{t('trainings.categories.sistemas')}</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-medium"
            >
              <option value="todos">{t('trainings.filters.allStatuses')}</option>
              <option value="em_andamento">{t('trainings.filters.inProgress')}</option>
              <option value="concluidos">{t('trainings.filters.completed')}</option>
            </select>

            {canManageCourses && (
              <button
                onClick={() => {
                  setEditingTrainingId(null);
                  setCourseTitle('');
                  setCourseDesc('');
                  setCourseCoverUrl('');
                  setIsMandatory(false);
                  setTargetCompanies([]);
                  setTargetPositions([]);
                  setLessonsList([]);
                  setQuizQuestions([]);
                  setShowAdminModal(true);
                }}
                className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t('trainings.filters.newCourse')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Store, Position and Mandatory Quick Filters */}
        <div className="flex items-center gap-2 pt-2 border-t border-[#172545]/80 overflow-x-auto text-xs">
          <button
            type="button"
            onClick={() => setMandatoryOnlyFilter(!mandatoryOnlyFilter)}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
              mandatoryOnlyFilter
                ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                : 'bg-[#070d1e] text-slate-300 hover:text-white border border-[#1e2d54]'
            }`}
          >
            <AlertOctagon className="w-3.5 h-3.5 text-rose-400" />
            <span>{t('trainings.filters.mandatoryOnly')}</span>
          </button>

          <div className="flex items-center gap-1.5 bg-[#070d1e] border border-[#1e2d54] px-2.5 py-1 rounded-xl shrink-0">
            <Building2 className="w-3.5 h-3.5 text-blue-400" />
            <select
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              className="bg-transparent text-slate-200 text-xs focus:outline-none"
            >
              <option value="todos">{t('trainings.filters.allStores')}</option>
              {availableStores.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-[#070d1e] border border-[#1e2d54] px-2.5 py-1 rounded-xl shrink-0">
            <UserCheck className="w-3.5 h-3.5 text-indigo-400" />
            <select
              value={positionFilter}
              onChange={(e) => setPositionFilter(e.target.value)}
              className="bg-transparent text-slate-200 text-xs focus:outline-none"
            >
              <option value="todos">{t('trainings.filters.allPositions')}</option>
              {availablePositions.map((pos) => (
                <option key={pos} value={pos}>
                  {pos}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Courses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTrainings.map((t) => {
          const enrollment = enrollments.find((e) => e.training_id === t.id);
          const isCompleted = Boolean(enrollment?.completed);
          const progress = enrollment?.progress_percent || 0;
          const isLocked = !canAccessTraining(currentEmployee?.role, t.min_role_level);
          const isMandatoryMe = isMandatoryForMe(t);
          const display = getTrainingDisplay(t, t, language);

          return (
            <div
              key={t.id}
              onClick={() => !isLocked && handleOpenCourse(t)}
              className={`bg-[#0b1428] border rounded-3xl overflow-hidden transition-all duration-300 shadow-xl flex flex-col group relative ${
                isMandatoryMe && !isCompleted
                  ? 'border-rose-500/60 shadow-rose-500/10 hover:border-rose-400'
                  : isLocked
                  ? 'border-red-900/40 opacity-75 cursor-not-allowed bg-[#080d1a]'
                  : 'border-[#172545] hover:border-blue-500/50 hover:shadow-blue-500/10 hover:-translate-y-1 cursor-pointer'
              }`}
            >
              {/* Cover Image & Category Badges */}
              <div className="h-44 relative overflow-hidden bg-slate-900">
                <img
                  src={t.cover_url || 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=600&auto=format&fit=crop&q=80'}
                  alt={display.title}
                  className={`w-full h-full object-cover transition-transform duration-500 ${
                    isLocked ? 'grayscale' : 'group-hover:scale-105'
                  }`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b1428] via-black/30 to-transparent" />

                {/* Category & Mandatory Tag */}
                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 items-center">
                  <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border backdrop-blur-md ${
                    categoryColors[t.category] || 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}>
                    {getCategoryLabel(t.category)}
                  </span>
                  {t.is_mandatory && (
                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase bg-rose-600/90 text-white border border-rose-400 shadow-md flex items-center gap-1">
                      <AlertOctagon className="w-3 h-3" />
                      {isMandatoryMe ? t('trainings.cards.mandatoryMe') : t('trainings.cards.mandatory')}
                    </span>
                  )}
                </div>

                {/* Access Level or Completed Badge */}
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  {isLocked ? (
                    <span className="px-2.5 py-1 rounded-lg bg-red-950/90 text-red-300 border border-red-700/50 text-[10px] font-bold flex items-center gap-1 shadow-lg">
                      <Lock className="w-3 h-3" />
                      {t('trainings.cards.requiresRole', { role: roleLabels[t.min_role_level as EmployeeRole] || t.min_role_level })}
                    </span>
                  ) : isCompleted ? (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/90 text-white text-[10px] font-bold flex items-center gap-1 shadow-lg backdrop-blur-xs">
                      <Award className="w-3.5 h-3.5 text-amber-300" />
                      {t('trainings.cards.completedBadge')}
                    </span>
                  ) : progress > 0 ? (
                    <span className="px-2.5 py-1 rounded-lg bg-blue-600/90 text-white text-[10px] font-bold shadow-lg">
                      {t('trainings.cards.completedPercent', { progress })}
                    </span>
                  ) : null}
                </div>

                {/* Duration & Quizzes in Card Footer Image */}
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-slate-200">
                  <span className="flex items-center gap-1 bg-black/60 px-2 py-0.5 rounded-md backdrop-blur-xs">
                    <Clock className="w-3.5 h-3.5 text-blue-400" />
                    {t('trainings.cards.durationMinutes', { minutes: t.duration_minutes })}
                  </span>
                  {t.quiz && t.quiz.length > 0 && (
                    <span className="flex items-center gap-1 bg-purple-950/80 text-purple-300 border border-purple-800/40 px-2 py-0.5 rounded-md text-[11px] font-semibold">
                      <HelpCircle className="w-3 h-3" />
                      {t('trainings.cards.finalQuizBadge', { count: t.quiz.length })}
                    </span>
                  )}
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <h3 className="font-bold text-white text-base leading-snug group-hover:text-blue-300 transition-colors line-clamp-2">
                    {display.title}
                  </h3>
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {display.description}
                  </p>

                  {/* Target Company & Position tags */}
                  {((t.target_companies && t.target_companies.length > 0) ||
                    (t.target_positions && t.target_positions.length > 0)) && (
                    <div className="flex items-center gap-2 flex-wrap pt-1 text-[11px]">
                      {t.target_companies && t.target_companies.length > 0 && (
                        <span className="text-blue-400 bg-blue-950/40 border border-blue-800/30 px-2 py-0.5 rounded-md">
                          🏬 {t.target_companies.join(', ')}
                        </span>
                      )}
                      {t.target_positions && t.target_positions.length > 0 && (
                        <span className="text-purple-400 bg-purple-950/40 border border-purple-800/30 px-2 py-0.5 rounded-md">
                          👤 {t.target_positions.join(', ')}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Progress Bar */}
                <div className="space-y-3 pt-3 border-t border-[#172545]/80">
                  <div className="w-full bg-[#070d1e] rounded-full h-2 overflow-hidden border border-[#1e2d54]">
                    <div
                      className={`h-full transition-all duration-500 rounded-full ${
                        isCompleted ? 'bg-emerald-500' : 'bg-gradient-to-r from-blue-600 to-indigo-500'
                      }`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    {isLocked ? (
                      <span className="text-xs text-red-400 font-semibold flex items-center gap-1">
                        <Lock className="w-3.5 h-3.5" /> {t('trainings.cards.requiresRole', { role: roleLabels[t.min_role_level as EmployeeRole] || t.min_role_level })}
                      </span>
                    ) : isCompleted ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCertModalTraining(t);
                        }}
                        className="w-full py-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <Award className="w-4 h-4 text-amber-300" />
                        <span>{t('trainings.cards.viewCertificate')}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenCourse(t)}
                        className={`w-full py-2 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-md cursor-pointer ${
                          isMandatoryMe
                            ? 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 shadow-rose-600/30'
                            : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-600/20'
                        }`}
                      >
                        <PlayCircle className="w-4 h-4" />
                        <span>{progress > 0 ? t('trainings.cards.continueCourse') : t('trainings.cards.startCourse')}</span>
                      </button>
                    )}

                    {/* Admin Edit/Delete Action */}
                    {canManageCourses && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingTrainingId(t.id);
                            setCourseTitle(t.title);
                            setCourseCategory(t.category);
                            setCourseDesc(t.description);
                            setCourseCoverUrl(t.cover_url || '');
                            setCourseDuration(t.duration_minutes);
                            setCourseMinRole(t.min_role_level as any);
                            setCoursePassingScore(t.passing_score_percent || 70);
                            setIsMandatory(Boolean(t.is_mandatory));
                            setTargetCompanies(t.target_companies || []);
                            setTargetPositions(t.target_positions || []);
                            setLessonsList(t.lessons || []);
                            setQuizQuestions(t.quiz || []);
                            setShowAdminModal(true);
                          }}
                          className="p-2 text-slate-400 hover:text-blue-300 hover:bg-blue-950/40 rounded-xl transition-colors"
                          title={t('trainings.cards.editCourse')}
                        >
                          <Sliders className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteCourse(t.id, e)}
                          className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-950/40 rounded-xl transition-colors"
                          title={t('trainings.cards.deleteCourse')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Student Course Player Modal */}
      {activeCourse && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#1e2d54] rounded-3xl max-w-4xl w-full p-4 sm:p-8 shadow-2xl space-y-6 my-auto max-h-[92vh] overflow-y-auto custom-scrollbar">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-[#172545] pb-4 gap-4">
              <div className="space-y-1">
                <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                  categoryColors[activeCourse.category] || 'bg-blue-500/20 text-blue-300'
                }`}>
                  {getCategoryLabel(activeCourse.category)}
                </span>
                <h2 className="text-lg sm:text-xl font-bold text-white leading-tight">
                  {getTrainingDisplay(activeCourse, t, language).title}
                </h2>
              </div>
              <button
                onClick={() => setActiveCourse(null)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f] transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Course Lessons Navigation Tabs */}
            {activeCourse.lessons && activeCourse.lessons.length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  {t('trainings.player.trackTitle')}
                </span>
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {activeCourse.lessons.map((lesson, idx) => {
                    const isDone = completedLessonIds.has(lesson.id);
                    const isActive = currentLessonIndex === idx;
                    return (
                      <button
                        key={lesson.id}
                        onClick={() => setCurrentLessonIndex(idx)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 transition-all flex items-center gap-2 ${
                          isActive
                            ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/30 ring-1 ring-blue-400'
                            : isDone
                            ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-800/40 hover:bg-emerald-950/60'
                            : 'bg-[#070d1e] text-slate-300 border border-[#1e2d54] hover:bg-[#121f3f]'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : lesson.type === 'video' ? (
                          <Video className="w-3.5 h-3.5 text-blue-400" />
                        ) : lesson.type === 'audio' ? (
                          <Headphones className="w-3.5 h-3.5 text-purple-400" />
                        ) : (
                          <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                        )}
                        <span>{t('trainings.player.lessonPrefix', { idx: idx + 1 })} {lesson.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Lesson Content Area */}
            {activeCourse.lessons && activeCourse.lessons[currentLessonIndex] ? (
              (() => {
                const currentLesson = activeCourse.lessons[currentLessonIndex];
                const isDone = completedLessonIds.has(currentLesson.id);
                const isDirectVideo =
                  currentLesson.type === 'video' &&
                  (currentLesson.content.includes('.mp4') ||
                   currentLesson.content.includes('.webm') ||
                   currentLesson.content.includes('.mov') ||
                   currentLesson.content.includes('supabase') ||
                   currentLesson.content.includes('blob:'));
                const slidePages =
                  currentLesson.slide_pages && currentLesson.slide_pages.length > 0
                    ? currentLesson.slide_pages
                    : [currentLesson.content];
                const videoPct =
                  videoDuration > 0 ? Math.min(100, Math.round((videoCurrentTime / videoDuration) * 100)) : 0;
                const isVideoBlocked = isDirectVideo && !videoWatched && !isDone;
                const isSlideBlocked = currentLesson.type === 'slide' && !slideConfirmed && !isDone;

                return (
                  <div className="space-y-5 bg-[#070d1e] border border-[#1e2d54] rounded-2xl p-5 sm:p-7">
                    <div className="flex items-center justify-between border-b border-[#172545] pb-3 flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                          {currentLesson.type === 'video' ? (
                            <Video className="w-4 h-4" />
                          ) : currentLesson.type === 'audio' ? (
                            <Headphones className="w-4 h-4" />
                          ) : currentLesson.type === 'slide' ? (
                            <Presentation className="w-4 h-4 text-purple-400" />
                          ) : (
                            <FileText className="w-4 h-4 text-amber-400" />
                          )}
                        </span>
                        <div>
                          <h3 className="font-bold text-white text-base">{currentLesson.title}</h3>
                          <span className="text-xs text-slate-400">
                            {currentLesson.type.toUpperCase()} • {currentLesson.duration_minutes} min
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleToggleLessonComplete(currentLesson.id)}
                        disabled={isVideoBlocked || isSlideBlocked}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                          isDone
                            ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                            : isVideoBlocked || isSlideBlocked
                            ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed opacity-60'
                            : 'bg-[#0b1428] hover:bg-[#121f3f] text-slate-300 border border-[#1e2d54]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isDone ? t('trainings.player.lessonDone') : t('trainings.player.markDone')}</span>
                      </button>
                    </div>

                    {/* Content Rendering by Type */}
                    {currentLesson.type === 'video' ? (
                      <div className="space-y-3">
                        <div className="rounded-2xl overflow-hidden aspect-video bg-black border border-[#1e2d54] shadow-2xl flex items-center justify-center">
                          {isDirectVideo ? (
                            <video
                              key={currentLesson.content}
                              controls
                              playsInline
                              src={currentLesson.content}
                              onTimeUpdate={(e) => {
                                const v = e.currentTarget;
                                setVideoCurrentTime(v.currentTime);
                                setVideoDuration(v.duration || 0);
                                if (v.duration > 0 && (v.currentTime >= v.duration * 0.95 || v.ended)) {
                                  setVideoWatched(true);
                                }
                              }}
                              onEnded={() => {
                                setVideoWatched(true);
                                handleToggleLessonComplete(currentLesson.id);
                              }}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <iframe
                              src={currentLesson.content}
                              title={currentLesson.title}
                              className="w-full h-full"
                              allowFullScreen
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            />
                          )}
                        </div>

                        {isDirectVideo && (
                          <div className="p-3 bg-[#0b1428] rounded-xl border border-[#172545] flex items-center justify-between text-xs">
                            <span className="text-slate-400 font-medium">Progresso do Vídeo:</span>
                            {videoWatched || isDone ? (
                              <span className="text-emerald-400 font-bold flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Vídeo 100% Assistido
                              </span>
                            ) : (
                              <span className="text-amber-400 font-bold flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 animate-spin" /> Assista até o final ({videoPct}%) para liberar a próxima etapa
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    ) : currentLesson.type === 'slide' ? (
                      /* Native Page-by-Page Slide Viewer */
                      <div className="space-y-4">
                        <div className="bg-[#0b1428] border border-purple-900/40 rounded-2xl p-4 sm:p-6 space-y-4">
                          <div className="flex items-center justify-between border-b border-[#172545] pb-3">
                            <div className="flex items-center gap-2">
                              <Presentation className="w-4 h-4 text-purple-400" />
                              <span className="text-xs font-bold text-slate-200">
                                Apresentação de Slides — Página {currentSlidePage + 1} de {slidePages.length}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={currentSlidePage === 0}
                                onClick={() => setCurrentSlidePage((p) => Math.max(0, p - 1))}
                                className="p-1.5 rounded-lg bg-[#070d1e] border border-[#1e2d54] text-slate-300 disabled:opacity-30 hover:text-white cursor-pointer"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <span className="text-xs font-mono px-2 text-slate-400">
                                {currentSlidePage + 1} / {slidePages.length}
                              </span>
                              <button
                                type="button"
                                disabled={currentSlidePage >= slidePages.length - 1}
                                onClick={() => setCurrentSlidePage((p) => Math.min(slidePages.length - 1, p + 1))}
                                className="p-1.5 rounded-lg bg-[#070d1e] border border-[#1e2d54] text-slate-300 disabled:opacity-30 hover:text-white cursor-pointer"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div className="min-h-[220px] max-h-[460px] overflow-y-auto bg-[#070d1e] rounded-xl border border-[#1e2d54] p-5 flex items-center justify-center">
                            {slidePages[currentSlidePage]?.startsWith('http') ? (
                              <img
                                src={slidePages[currentSlidePage]}
                                alt={`Slide ${currentSlidePage + 1}`}
                                className="max-h-[420px] max-w-full object-contain rounded-lg shadow-md"
                              />
                            ) : (
                              <div className="prose prose-invert max-w-none text-slate-200 text-sm whitespace-pre-line leading-relaxed w-full">
                                {slidePages[currentSlidePage]}
                              </div>
                            )}
                          </div>

                          {/* Slide Action Bar: OK confirmation button */}
                          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                            <p className="text-xs text-slate-400">
                              Navegue por todos os slides e confirme a leitura no botão ao lado.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setSlideConfirmed(true);
                                handleToggleLessonComplete(currentLesson.id);
                              }}
                              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                                slideConfirmed || isDone
                                  ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30'
                              }`}
                            >
                              <CheckCircle className="w-4 h-4" />
                              <span>
                                {slideConfirmed || isDone
                                  ? 'Slide Lido & Compreendido (OK) ✓'
                                  : 'Marcar como Lido e Compreendido (OK)'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : currentLesson.type === 'documento' ? (
                      /* Document / Attachment Viewer */
                      <div className="p-5 rounded-2xl bg-[#0b1428] border border-amber-900/30 space-y-4">
                        <div className="flex items-center justify-between flex-wrap gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                              <FileCheck className="w-5 h-5" />
                            </div>
                            <div>
                              <h4 className="font-bold text-white text-sm">{currentLesson.title}</h4>
                              <p className="text-xs text-slate-400">Documento / Manual Anexo de Instrução</p>
                            </div>
                          </div>
                          <a
                            href={currentLesson.content}
                            target="_blank"
                            rel="noreferrer"
                            download
                            className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{t('trainings.player.viewAttachment')}</span>
                          </a>
                        </div>

                        {currentLesson.content.endsWith('.pdf') && (
                          <div className="rounded-xl overflow-hidden border border-[#1e2d54] h-[400px]">
                            <iframe
                              src={currentLesson.content}
                              title={currentLesson.title}
                              className="w-full h-full"
                            />
                          </div>
                        )}
                      </div>
                    ) : currentLesson.type === 'audio' ? (
                      <div className="p-6 rounded-2xl bg-gradient-to-r from-purple-950/30 via-[#0b1428] to-[#070d1e] border border-purple-800/40 space-y-4 text-center">
                        <div className="w-16 h-16 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center justify-center mx-auto shadow-lg">
                          <Headphones className="w-8 h-8 animate-pulse" />
                        </div>
                        <div>
                          <h4 className="font-bold text-white text-sm">{currentLesson.title}</h4>
                          <p className="text-xs text-slate-400 mt-1">{currentLesson.summary || 'Ouça com atenção a aula corporativa'}</p>
                        </div>
                        <audio controls className="w-full max-w-md mx-auto pt-2">
                          <source src={currentLesson.content} type="audio/mp3" />
                          {t('trainings.player.videoNotSupported')}
                        </audio>
                      </div>
                    ) : (
                      /* Text / Rich Reading */
                      <div className="prose prose-invert max-w-none text-xs sm:text-sm text-slate-200 leading-relaxed space-y-3 whitespace-pre-line bg-[#0b1428]/60 p-5 rounded-2xl border border-[#172545]">
                        {currentLesson.content}
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="p-6 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-3">
                <p className="text-sm text-slate-300 leading-relaxed">{getTrainingDisplay(activeCourse, t, language).description}</p>
                {activeCourse.video_url && (
                  <div className="rounded-2xl overflow-hidden aspect-video bg-black border border-[#1e2d54]">
                    <iframe src={activeCourse.video_url} title={getTrainingDisplay(activeCourse, t, language).title} className="w-full h-full" allowFullScreen />
                  </div>
                )}
              </div>
            )}

            {/* Footer Navigation & Exam Trigger */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[#172545]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentLessonIndex === 0}
                  onClick={() => {
                    setCurrentLessonIndex((prev) => Math.max(0, prev - 1));
                    setVideoWatched(false);
                    setCurrentSlidePage(0);
                    setSlideConfirmed(false);
                  }}
                  className="px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] text-slate-300 text-xs font-semibold rounded-xl disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> {t('trainings.player.prevLesson')}
                </button>
                <button
                  type="button"
                  disabled={!activeCourse.lessons || currentLessonIndex === activeCourse.lessons.length - 1}
                  onClick={() => {
                    setCurrentLessonIndex((prev) => prev + 1);
                    setVideoWatched(false);
                    setCurrentSlidePage(0);
                    setSlideConfirmed(false);
                  }}
                  className="px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] text-slate-300 text-xs font-semibold rounded-xl disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  {t('trainings.player.nextLesson')} <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-3">
                {activeCourse.quiz && activeCourse.quiz.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCourse(null);
                      setTakingQuiz(activeCourse);
                      setQuizAnswers({});
                      setQuizSubmitted(false);
                      setQuizScore(null);
                    }}
                    className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-purple-600/30 flex items-center gap-2 transition-all cursor-pointer"
                  >
                    <HelpCircle className="w-4 h-4" />
                    <span>{t('trainings.player.startQuiz')} ({activeCourse.quiz.length})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      handleFinalizeCourse(activeCourse);
                      setActiveCourse(null);
                    }}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30 flex items-center gap-2 transition-all cursor-pointer"
                  >
                    <Award className="w-4 h-4" />
                    <span>{t('trainings.player.finishCourse')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quiz / Evaluation Modal */}
      {takingQuiz && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#1e2d54] rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-auto max-h-[92vh] overflow-y-auto custom-scrollbar">
            {/* Quiz Header */}
            <div className="flex items-start justify-between border-b border-[#172545] pb-4">
              <div className="space-y-1">
                <span className="px-2.5 py-0.5 bg-purple-500/20 text-purple-300 text-[10px] font-extrabold uppercase rounded-full border border-purple-500/30">
                  {t('trainings.quiz.title')}
                </span>
                <h3 className="text-lg font-bold text-white">{getTrainingDisplay(takingQuiz, t, language).title}</h3>
                <p className="text-xs text-slate-400">
                  {t('trainings.quiz.passingRequired', { percent: takingQuiz.passing_score_percent || 70 })}
                </p>
              </div>
              <button onClick={() => setTakingQuiz(null)} className="p-2 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quiz Questions */}
            {!quizSubmitted ? (
              <div className="space-y-6">
                {(takingQuiz.quiz || []).map((q, qIdx) => (
                  <div key={q.id} className="p-5 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-3">
                    <h4 className="text-sm font-bold text-white flex items-start gap-2">
                      <span className="w-6 h-6 rounded-full bg-blue-600/30 text-blue-300 border border-blue-500/30 text-xs flex items-center justify-center shrink-0">
                        {qIdx + 1}
                      </span>
                      <span>{q.question}</span>
                    </h4>

                    <div className="space-y-2 pt-1">
                      {q.options.map((opt, optIdx) => {
                        const isSelected = quizAnswers[q.id] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                            className={`w-full text-left p-3 rounded-xl text-xs font-semibold transition-all border flex items-center justify-between ${
                              isSelected
                                ? 'bg-blue-600/20 text-blue-300 border-blue-500 shadow-md ring-1 ring-blue-500/40'
                                : 'bg-[#0b1428] text-slate-300 border-[#172545] hover:bg-[#121f3f]'
                            }`}
                          >
                            <span>{opt}</span>
                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              isSelected ? 'border-blue-400 bg-blue-500 text-white' : 'border-slate-600'
                            }`}>
                              {isSelected && <Check className="w-3 h-3" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                  <button
                    type="button"
                    onClick={() => setTakingQuiz(null)}
                    className="px-4 py-2.5 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                  >
                    {t('trainings.player.prevLesson')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmitQuiz}
                    disabled={Object.keys(quizAnswers).length < (takingQuiz.quiz || []).length}
                    className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-40 text-white text-xs font-bold rounded-xl shadow-lg shadow-purple-600/30 transition-all cursor-pointer"
                  >
                    {t('trainings.quiz.submitAnswers')}
                  </button>
                </div>
              </div>
            ) : (
              /* Quiz Results */
              <div className="text-center py-6 space-y-5">
                <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto border-2 shadow-2xl ${
                  passedQuiz
                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-400 shadow-emerald-500/30'
                    : 'bg-rose-500/20 text-rose-400 border-rose-400 shadow-rose-500/30'
                }`}>
                  {passedQuiz ? <Award className="w-10 h-10" /> : <RotateCcw className="w-10 h-10" />}
                </div>

                <div className="space-y-1">
                  <h3 className="text-2xl font-bold text-white">
                    {passedQuiz ? t('trainings.quiz.passedTitle') : t('trainings.quiz.failedTitle')}
                  </h3>
                  <p className="text-sm text-slate-300">
                    {passedQuiz
                      ? t('trainings.quiz.passedSubtitle', { score: quizScore || 0 })
                      : t('trainings.quiz.failedSubtitle', { score: quizScore || 0, percent: takingQuiz.passing_score_percent || 70 })}
                  </p>
                </div>

                <div className="flex justify-center gap-3 pt-4">
                  {passedQuiz ? (
                    <button
                      type="button"
                      onClick={() => {
                        setTakingQuiz(null);
                        setCertModalTraining(takingQuiz);
                      }}
                      className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30 flex items-center gap-2"
                    >
                      <Award className="w-4 h-4 text-amber-300" />
                      {t('trainings.quiz.issuedCertificateBtn')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setQuizSubmitted(false);
                        setQuizAnswers({});
                      }}
                      className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-lg flex items-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4" />
                      {t('trainings.quiz.retake')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Admin New / Edit Course Modal */}
      {showAdminModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#1e2d54] rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-auto max-h-[92vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  <GraduationCap className="w-5 h-5" />
                </span>
                <h3 className="text-lg font-bold text-white">
                  {editingTrainingId ? t('trainings.adminModal.editTitle') : t('trainings.adminModal.newTitle')}
                </h3>
              </div>
              <button onClick={() => setShowAdminModal(false)} className="p-2 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCourse} className="space-y-5">
              {/* Basic Fields */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {t('trainings.adminModal.fieldTitle')}
                  </label>
                  <input
                    type="text"
                    required
                    value={courseTitle}
                    onChange={(e) => setCourseTitle(e.target.value)}
                    placeholder={t('trainings.adminModal.fieldTitlePlaceholder')}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      {t('trainings.adminModal.fieldCategory')}
                    </label>
                    <select
                      value={courseCategory}
                      onChange={(e) => setCourseCategory(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                    >
                      <option value="operacional">{t('trainings.categories.operacional')}</option>
                      <option value="vendas">{t('trainings.categories.vendas')}</option>
                      <option value="lideranca">{t('trainings.categories.lideranca')}</option>
                      <option value="onboarding">{t('trainings.categories.onboarding')}</option>
                      <option value="seguranca">{t('trainings.categories.seguranca')}</option>
                      <option value="sistemas">{t('trainings.categories.sistemas')}</option>
                      <option value="institucional">{t('trainings.categories.institucional')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      {t('trainings.adminModal.fieldMinRole')}
                    </label>
                    <select
                      value={courseMinRole}
                      onChange={(e) => setCourseMinRole(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                    >
                      <option value="todos">{t('trainings.adminModal.roleAll')}</option>
                      <option value="operador">{t('trainings.adminModal.roleOperator')}</option>
                      <option value="supervisor">{t('trainings.adminModal.roleSupervisor')}</option>
                      <option value="gerente">{t('trainings.adminModal.roleManager')}</option>
                      <option value="admin">{t('trainings.adminModal.roleAdmin')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      {t('trainings.adminModal.fieldDuration')}
                    </label>
                    <input
                      type="number"
                      min={5}
                      value={courseDuration}
                      onChange={(e) => setCourseDuration(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                {/* Store and Position Targeting & Mandatory Flag */}
                <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-blue-400" /> {t('trainings.adminModal.targetingTitle')}
                    </span>
                    <label className="flex items-center gap-2 cursor-pointer bg-rose-950/40 border border-rose-800/40 px-3 py-1 rounded-xl">
                      <input
                        type="checkbox"
                        checked={isMandatory}
                        onChange={(e) => setIsMandatory(e.target.checked)}
                        className="rounded text-rose-600 focus:ring-rose-500"
                      />
                      <span className="text-xs font-bold text-rose-300 flex items-center gap-1">
                        <AlertOctagon className="w-3.5 h-3.5" /> {t('trainings.adminModal.mandatoryCheckbox')}
                      </span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Stores Checkboxes */}
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-300">
                        {t('trainings.adminModal.targetStoresLabel')}
                        <span className="text-[11px] text-slate-400 font-normal block">
                          {t('trainings.adminModal.targetStoresHint')}
                        </span>
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {['Loja 1', 'Loja 2', 'Loja 3', 'Matriz', 'Centro de Distribuição'].map((storeName) => {
                          const isSelected = targetCompanies.includes(storeName);
                          return (
                            <button
                              key={storeName}
                              type="button"
                              onClick={() => {
                                setTargetCompanies((prev) =>
                                  isSelected ? prev.filter((s) => s !== storeName) : [...prev, storeName]
                                );
                              }}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border ${
                                isSelected
                                  ? 'bg-blue-600/30 text-blue-300 border-blue-500'
                                  : 'bg-[#0b1428] text-slate-400 border-[#172545] hover:text-white'
                              }`}
                            >
                              {storeName} {isSelected && '✓'}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Positions Checkboxes */}
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-300">
                        {t('trainings.adminModal.targetPositionsLabel')}
                        <span className="text-[11px] text-slate-400 font-normal block">
                          {t('trainings.adminModal.targetPositionsHint')}
                        </span>
                      </label>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto custom-scrollbar">
                        {[
                          'Operador de Caixa',
                          'Estoquista',
                          'Fiscal de Loja',
                          'Repositor',
                          'Vendedor',
                          'Supervisor',
                          'Gerente',
                          'Auxiliar de Limpeza',
                        ].map((posName) => {
                          const isSelected = targetPositions.includes(posName);
                          return (
                            <button
                              key={posName}
                              type="button"
                              onClick={() => {
                                setTargetPositions((prev) =>
                                  isSelected ? prev.filter((p) => p !== posName) : [...prev, posName]
                                );
                              }}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border ${
                                isSelected
                                  ? 'bg-purple-600/30 text-purple-300 border-purple-500'
                                  : 'bg-[#0b1428] text-slate-400 border-[#172545] hover:text-white'
                              }`}
                            >
                              {posName} {isSelected && '✓'}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {t('trainings.adminModal.fieldDesc')}
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={courseDesc}
                    onChange={(e) => setCourseDesc(e.target.value)}
                    placeholder={t('trainings.adminModal.fieldDescPlaceholder')}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500 resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {t('trainings.adminModal.fieldCover')}
                  </label>
                  <input
                    type="url"
                    value={courseCoverUrl}
                    onChange={(e) => setCourseCoverUrl(e.target.value)}
                    placeholder={t('trainings.adminModal.fieldCoverPlaceholder')}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Lessons Builder */}
              <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-blue-400" /> {t('trainings.adminModal.lessonsSection', { count: lessonsList.length })}
                  </span>
                </div>

                {lessonsList.length > 0 && (
                  <div className="space-y-2">
                    {lessonsList.map((les, idx) => (
                      <div key={les.id} className="p-3 rounded-xl bg-[#0b1428] border border-[#172545] flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-blue-400">
                            {t('trainings.adminModal.lessonPrefix', { idx: idx + 1 })}
                          </span>
                          <span className="font-semibold text-white">{les.title}</span>
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300 uppercase font-mono">{les.type}</span>
                          {les.slide_pages && les.slide_pages.length > 1 && (
                            <span className="text-[10px] text-purple-400 font-mono">({les.slide_pages.length} slides)</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setLessonsList((prev) => prev.filter((l) => l.id !== les.id))}
                          className="text-red-400 hover:text-red-300 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-3 pt-2 border-t border-[#172545]/60">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      placeholder={t('trainings.adminModal.lessonTitlePlaceholder')}
                      value={tempLessonTitle}
                      onChange={(e) => setTempLessonTitle(e.target.value)}
                      className="sm:col-span-2 px-3 py-2 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none"
                    />
                    <select
                      value={tempLessonType}
                      onChange={(e) => setTempLessonType(e.target.value as any)}
                      className="px-3 py-2 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none"
                    >
                      <option value="texto">{t('trainings.adminModal.lessonTypeTexto')}</option>
                      <option value="video">{t('trainings.adminModal.lessonTypeVideo')}</option>
                      <option value="slide">{t('trainings.adminModal.lessonTypeSlide')}</option>
                      <option value="documento">{t('trainings.adminModal.lessonTypeDoc')}</option>
                      <option value="audio">{t('trainings.adminModal.lessonTypeAudio')}</option>
                    </select>
                  </div>

                  {/* Upload Field for Native Video, Slides, Docs, Images */}
                  <div className="p-3 bg-[#0b1428] rounded-xl border border-dashed border-[#1e2d54] flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center">
                        <Upload className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-white block">
                          {t('trainings.adminModal.uploadNativeTitle')}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {t('trainings.adminModal.uploadNativeSub')}
                        </span>
                      </div>
                    </div>

                    <label className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 shadow-md">
                      <FileUp className="w-3.5 h-3.5" />
                      <span>{uploadingFile ? t('trainings.adminModal.uploading') : t('trainings.adminModal.uploadSelectBtn')}</span>
                      <input
                        type="file"
                        accept="video/*,image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                        onChange={handleUploadLessonMedia}
                        disabled={uploadingFile}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {tempSlidePages.length > 0 && (
                    <div className="p-2.5 bg-[#0b1428] rounded-xl border border-purple-800/40 text-xs flex items-center justify-between">
                      <span className="text-purple-300 font-semibold">
                        {t('trainings.adminModal.slidesLoaded', { count: tempSlidePages.length })}
                      </span>
                      <label className="text-[11px] text-purple-400 hover:text-purple-300 underline cursor-pointer">
                        {t('trainings.adminModal.addMoreSlides')}
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          onChange={handleUploadLessonMedia}
                          className="hidden"
                        />
                      </label>
                    </div>
                  )}

                  <textarea
                    rows={3}
                    placeholder={
                      tempLessonType === 'video'
                        ? t('trainings.adminModal.lessonContentVideoPlaceholder')
                        : tempLessonType === 'slide'
                        ? t('trainings.adminModal.lessonContentSlidePlaceholder')
                        : tempLessonType === 'documento'
                        ? t('trainings.adminModal.lessonContentDocPlaceholder')
                        : tempLessonType === 'audio'
                        ? t('trainings.adminModal.lessonContentAudioPlaceholder')
                        : t('trainings.adminModal.lessonContentTextPlaceholder')
                    }
                    value={tempLessonContent}
                    onChange={(e) => setTempLessonContent(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none resize-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddLesson}
                    className="px-4 py-2 bg-blue-600/30 hover:bg-blue-600/40 text-blue-300 border border-blue-500/40 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> {t('trainings.adminModal.btnAddLesson')}
                  </button>
                </div>
              </div>

              {/* Quiz Builder */}
              <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4 text-purple-400" /> {t('trainings.adminModal.quizSection', { count: quizQuestions.length })}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">{t('trainings.adminModal.passingScoreLabel')}</span>
                    <input
                      type="number"
                      min={50}
                      max={100}
                      value={coursePassingScore}
                      onChange={(e) => setCoursePassingScore(Number(e.target.value))}
                      className="w-16 px-2 py-1 bg-[#0b1428] border border-[#1e2d54] rounded-lg text-xs text-center text-white"
                    />
                  </div>
                </div>

                {quizQuestions.length > 0 && (
                  <div className="space-y-2">
                    {quizQuestions.map((q, idx) => (
                      <div key={q.id} className="p-3 rounded-xl bg-[#0b1428] border border-[#172545] flex items-center justify-between gap-3 text-xs">
                        <span className="text-white font-medium">Q{idx + 1}: {q.question}</span>
                        <button
                          type="button"
                          onClick={() => setQuizQuestions((prev) => prev.filter((item) => item.id !== q.id))}
                          className="text-red-400 hover:text-red-300 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-3 pt-2 border-t border-[#172545]/60">
                  <input
                    type="text"
                    placeholder={t('trainings.adminModal.quizQuestionPlaceholder')}
                    value={tempQQuestion}
                    onChange={(e) => setTempQQuestion(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder={t('trainings.adminModal.quizOpt1')}
                      value={tempQOpt1}
                      onChange={(e) => setTempQOpt1(e.target.value)}
                      className="px-3 py-1.5 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                    />
                    <input
                      type="text"
                      placeholder={t('trainings.adminModal.quizOpt2')}
                      value={tempQOpt2}
                      onChange={(e) => setTempQOpt2(e.target.value)}
                      className="px-3 py-1.5 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                    />
                    <input
                      type="text"
                      placeholder={t('trainings.adminModal.quizOpt3')}
                      value={tempQOpt3}
                      onChange={(e) => setTempQOpt3(e.target.value)}
                      className="px-3 py-1.5 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                    />
                    <input
                      type="text"
                      placeholder={t('trainings.adminModal.quizOpt4')}
                      value={tempQOpt4}
                      onChange={(e) => setTempQOpt4(e.target.value)}
                      className="px-3 py-1.5 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-400">{t('trainings.adminModal.quizCorrectAnswer')}</span>
                    <select
                      value={tempQCorrectIdx}
                      onChange={(e) => setTempQCorrectIdx(Number(e.target.value))}
                      className="px-3 py-1.5 bg-[#0b1428] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                    >
                      <option value={0}>{t('trainings.adminModal.quizOpt1')}</option>
                      <option value={1}>{t('trainings.adminModal.quizOpt2')}</option>
                      <option value={2}>{t('trainings.adminModal.quizOpt3')}</option>
                      <option value={3}>{t('trainings.adminModal.quizOpt4')}</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleAddQuizQuestion}
                      className="ml-auto px-4 py-1.5 bg-purple-600/30 hover:bg-purple-600/40 text-purple-300 border border-purple-500/40 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> {t('trainings.adminModal.btnAddQuestion')}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowAdminModal(false)}
                  className="px-4 py-2.5 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  {t('trainings.adminModal.btnCancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingCourse}
                  className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
                >
                  {savingCourse ? t('trainings.adminModal.saving') : t('trainings.adminModal.btnSave')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Certificate Viewer Modal */}
      {certModalTraining && currentEmployee && (
        <CertificateModal
          isOpen={Boolean(certModalTraining)}
          onClose={() => setCertModalTraining(null)}
          training={certModalTraining}
          enrollment={enrollments.find((e) => e.training_id === certModalTraining.id)}
          employee={currentEmployee}
        />
      )}
    </div>
  );
}
