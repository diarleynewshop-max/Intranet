export const trainingsTranslations = {
  pt: {
    title: 'Capacitação Contínua & Conquistas',
    subtitle: 'Aprenda os manuais de loja, regras operacionais, técnicas de atendimento e liderança. Complete as aulas, faça a prova e conquiste seu certificado oficial!',
    badge: 'Universidade Corporativa Órbita',
    adminBadge: 'Modo Administrador',
    myTrophies: 'Meus Troféus & Certificados',
    completedCount: '{count} concluído(s)',
    searchPlaceholder: 'Buscar cursos, manuais, caixa, estoquista, loja, liderança...',

    // Filtros
    filters: {
      allTracks: 'Todas as Trilhas',
      allStatuses: 'Todos os Status',
      inProgress: 'Em Andamento',
      completed: 'Concluídos 🏆',
      mandatoryOnly: '🚨 Meus Cursos Obrigatórios',
      allStores: 'Todas as Lojas',
      allPositions: 'Todos os Cargos',
      newCourse: 'Novo Curso / Treinamento',
    },

    // Categorias
    categories: {
      onboarding: 'Integração & Boas-Vindas',
      operacional: 'Operacional & Loja',
      vendas: 'Vendas & Atendimento',
      lideranca: 'Liderança & Gestão',
      seguranca: 'Segurança & EPIs',
      sistemas: 'Sistemas Órbita',
      institucional: 'Cultura & Valores Corporativos',
    },

    // Cards
    cards: {
      mandatoryMe: 'Obrigatório para Você',
      mandatory: 'Obrigatório',
      durationMinutes: '{minutes} min',
      finalQuizBadge: 'Prova Final ({count}q)',
      requiresRole: 'Requer cargo {role}',
      viewCertificate: 'Ver Certificado Oficial',
      continueCourse: 'Continuar Curso',
      startCourse: 'Iniciar Treinamento',
      completedPercent: '{progress}% Concluído',
      completedBadge: 'Concluído 🏆',
      editCourse: 'Editar Curso',
      deleteCourse: 'Excluir Curso',
    },

    // Player
    player: {
      trackTitle: 'Trilha de Aulas do Curso:',
      lessonPrefix: 'Aula {idx}:',
      markDone: 'Marcar Aula como Concluída',
      lessonDone: 'Aula Concluída',
      startQuiz: 'Iniciar Prova Final',
      finishCourse: 'Concluir Treinamento',
      prevLesson: 'Aula Anterior',
      nextLesson: 'Próxima Aula',
      videoNotSupported: 'Seu navegador não suporta a tag de vídeo.',
      viewAttachment: 'Abrir Anexo / Documento',
    },

    // Quiz
    quiz: {
      title: 'Prova Final de Avaliação',
      questionNumber: 'Questão {current} de {total}',
      passingRequired: 'Nota mínima para aprovação: {percent}%',
      submitAnswers: 'Enviar Respostas & Concluir',
      submitting: 'Avaliando respostas...',
      retake: 'Tentar Novamente',
      passedTitle: 'Parabéns! Você foi aprovado!',
      passedSubtitle: 'Você atingiu {score}% de acerto e conquistou seu certificado oficial emitido pela empresa.',
      failedTitle: 'Quase lá!',
      failedSubtitle: 'Você obteve {score}%. A nota mínima é {percent}%. Revise o material e tente novamente.',
      issuedCertificateBtn: 'Visualizar Certificado Conquistado',
    },

    // Modal Admin
    adminModal: {
      newTitle: 'Criar Novo Treinamento Corporativo',
      editTitle: 'Editar Treinamento Corporativo',
      fieldTitle: 'Título do Treinamento / Manual *',
      fieldTitlePlaceholder: 'Ex: Livro de Regras de como Arrumar a Seção',
      fieldCategory: 'Trilha / Categoria',
      fieldMinRole: 'Nível de Acesso (Cargo Mínimo)',
      roleAll: '🌐 Todos os Colaboradores',
      roleOperator: 'Operador ou Superior',
      roleSupervisor: 'Supervisor ou Superior',
      roleManager: 'Gerente ou Superior',
      roleAdmin: 'Apenas Diretoria / Admin',
      fieldDuration: 'Duração Total (Minutos)',
      targetingTitle: 'Direcionamento por Loja & Cargo',
      mandatoryCheckbox: 'Treinamento Obrigatório',
      targetStoresLabel: 'Lojas que podem/devem fazer:',
      targetStoresHint: '(Deixe vazio para liberar para todas as lojas)',
      targetPositionsLabel: 'Cargos Específicos:',
      targetPositionsHint: '(Ex: Somente Caixa ou Somente Estoquista)',
      fieldDesc: 'Descrição dos Objetivos *',
      fieldDescPlaceholder: 'Resuma os aprendizados e diretrizes corporativas...',
      fieldCover: 'URL da Imagem de Capa',
      fieldCoverPlaceholder: 'https://images.unsplash.com/...',
      lessonsSection: 'Aulas e Conteúdo ({count})',
      lessonPrefix: 'Aula {idx}:',
      lessonTitlePlaceholder: 'Título da Aula (Ex: Operação do Caixa)',
      lessonTypeTexto: '📖 Texto / Manual',
      lessonTypeVideo: '🎬 Vídeo Nativo / Embed',
      lessonTypeSlide: '📊 Slide / Apresentação',
      lessonTypeDoc: '📄 Documento / Anexo',
      lessonTypeAudio: '🎙️ Áudio / Podcast',
      uploadNativeTitle: 'Subir Arquivo Nativo para a Aula',
      uploadNativeSub: 'Suporta Vídeo (.mp4), Slide (.pdf/.png), Docs (.xlsx/.docx) ou Imagem',
      uploadSelectBtn: 'Selecionar Arquivo',
      uploading: 'Enviando...',
      slidesLoaded: '{count} slide(s) carregado(s) para esta aula',
      addMoreSlides: '+ Adicionar mais páginas/slides',
      lessonContentVideoPlaceholder: 'URL do Vídeo (ou arquivo enviado acima)',
      lessonContentSlidePlaceholder: 'URL da Apresentação / PDF (ou arquivo enviado acima)',
      lessonContentDocPlaceholder: 'URL do Documento (ou arquivo enviado acima)',
      lessonContentAudioPlaceholder: 'Cole a URL do Áudio MP3',
      lessonContentTextPlaceholder: 'Escreva o texto explicativo, passos, regras e checklists da aula...',
      btnAddLesson: 'Adicionar Aula',
      quizSection: 'Prova / Quiz Final ({count} questões)',
      passingScoreLabel: 'Nota de Corte (%):',
      quizQuestionPlaceholder: 'Enunciado da Questão (Ex: O que significa a sigla PEPS?)',
      quizOpt1: 'Opção 1',
      quizOpt2: 'Opção 2',
      quizOpt3: 'Opção 3 (Opcional)',
      quizOpt4: 'Opção 4 (Opcional)',
      quizCorrectAnswer: 'Alternativa Correta:',
      btnAddQuestion: 'Adicionar Questão',
      btnCancel: 'Cancelar',
      btnSave: 'Publicar Treinamento',
      saving: 'Salvando...',
    },
  },

  en: {
    title: 'Continuous Training & Achievements',
    subtitle: 'Learn store manuals, operational rules, customer service, and leadership. Complete lessons, take quizzes, and earn your official certificate!',
    badge: 'Órbita Corporate University',
    adminBadge: 'Administrator Mode',
    myTrophies: 'My Trophies & Certificates',
    completedCount: '{count} completed',
    searchPlaceholder: 'Search courses, manuals, cashier, store, leadership...',

    // Filters
    filters: {
      allTracks: 'All Tracks',
      allStatuses: 'All Statuses',
      inProgress: 'In Progress',
      completed: 'Completed 🏆',
      mandatoryOnly: '🚨 My Mandatory Courses',
      allStores: 'All Stores',
      allPositions: 'All Roles',
      newCourse: 'New Course / Training',
    },

    // Categories
    categories: {
      onboarding: 'Onboarding & Welcome',
      operacional: 'Operations & Store',
      vendas: 'Sales & Customer Service',
      lideranca: 'Leadership & Management',
      seguranca: 'Work Safety & PPE',
      sistemas: 'Órbita Systems',
      institucional: 'Culture & Values',
    },

    // Cards
    cards: {
      mandatoryMe: 'Mandatory for You',
      mandatory: 'Mandatory',
      durationMinutes: '{minutes} min',
      finalQuizBadge: 'Final Quiz ({count}q)',
      requiresRole: 'Requires role {role}',
      viewCertificate: 'View Official Certificate',
      continueCourse: 'Continue Course',
      startCourse: 'Start Training',
      completedPercent: '{progress}% Completed',
      completedBadge: 'Completed 🏆',
      editCourse: 'Edit Course',
      deleteCourse: 'Delete Course',
    },

    // Player
    player: {
      trackTitle: 'Course Lesson Trail:',
      lessonPrefix: 'Lesson {idx}:',
      markDone: 'Mark Lesson as Completed',
      lessonDone: 'Lesson Completed',
      startQuiz: 'Start Final Quiz',
      finishCourse: 'Finish Training',
      prevLesson: 'Previous Lesson',
      nextLesson: 'Next Lesson',
      videoNotSupported: 'Your browser does not support the video tag.',
      viewAttachment: 'Open Attachment / Document',
    },

    // Quiz
    quiz: {
      title: 'Final Assessment Quiz',
      questionNumber: 'Question {current} / {total}',
      passingRequired: 'Passing Grade Required: {percent}%',
      submitAnswers: 'Submit Answers & Calculate Score',
      submitting: 'Grading answers...',
      retake: 'Try Again',
      passedTitle: 'Congratulations! You passed!',
      passedSubtitle: 'You scored {score}% and earned your official certificate issued by the company.',
      failedTitle: 'Almost there!',
      failedSubtitle: 'You scored {score}%. The minimum passing grade is {percent}%. Please review the material and try again.',
      issuedCertificateBtn: 'View Earned Certificate',
    },

    // Admin Modal
    adminModal: {
      newTitle: 'Create Corporate Training Course',
      editTitle: 'Edit Corporate Training Course',
      fieldTitle: 'Training / Manual Title *',
      fieldTitlePlaceholder: 'E.g., Department Stock Shelving Rulebook',
      fieldCategory: 'Track / Category',
      fieldMinRole: 'Access Level (Minimum Role)',
      roleAll: '🌐 All Employees',
      roleOperator: 'Operator or Higher',
      roleSupervisor: 'Supervisor or Higher',
      roleManager: 'Store Manager or Higher',
      roleAdmin: 'Directors / Admin Only',
      fieldDuration: 'Total Duration (Minutes)',
      targetingTitle: 'Store & Role Targeting',
      mandatoryCheckbox: 'Mandatory Training',
      targetStoresLabel: 'Stores assigned to complete:',
      targetStoresHint: '(Leave blank to assign to all stores)',
      targetPositionsLabel: 'Specific Job Roles:',
      targetPositionsHint: '(E.g., Cashier only or Stockkeeper only)',
      fieldDesc: 'Objective Description *',
      fieldDescPlaceholder: 'Summarize learning goals and corporate policies...',
      fieldCover: 'Cover Image URL',
      fieldCoverPlaceholder: 'https://images.unsplash.com/...',
      lessonsSection: 'Lessons & Contents ({count})',
      lessonPrefix: 'Lesson {idx}:',
      lessonTitlePlaceholder: 'Lesson Title (E.g., Cashier Operation)',
      lessonTypeTexto: '📖 Text / Manual',
      lessonTypeVideo: '🎬 Native Video / Embed',
      lessonTypeSlide: '📊 Slides / Presentation',
      lessonTypeDoc: '📄 Document / Attachment',
      lessonTypeAudio: '🎙️ Audio / Podcast',
      uploadNativeTitle: 'Upload Native File for Lesson',
      uploadNativeSub: 'Supports Video (.mp4), Slides (.pdf/.png), Docs (.xlsx/.docx) or Images',
      uploadSelectBtn: 'Select File',
      uploading: 'Uploading...',
      slidesLoaded: '{count} slide(s) loaded for this lesson',
      addMoreSlides: '+ Add more pages/slides',
      lessonContentVideoPlaceholder: 'Video URL (or uploaded file above)',
      lessonContentSlidePlaceholder: 'Presentation / PDF URL (or uploaded file above)',
      lessonContentDocPlaceholder: 'Document URL (or uploaded file above)',
      lessonContentAudioPlaceholder: 'Paste MP3 Audio URL',
      lessonContentTextPlaceholder: 'Write instructional text, steps, standards, and checklists...',
      btnAddLesson: 'Add Lesson',
      quizSection: 'Final Exam / Quiz ({count} questions)',
      passingScoreLabel: 'Passing Grade (%):',
      quizQuestionPlaceholder: 'Question Prompt (E.g., What is FIFO inventory rule?)',
      quizOpt1: 'Option 1',
      quizOpt2: 'Option 2',
      quizOpt3: 'Option 3 (Optional)',
      quizOpt4: 'Option 4 (Optional)',
      quizCorrectAnswer: 'Correct Option:',
      btnAddQuestion: 'Add Question',
      btnCancel: 'Cancel',
      btnSave: 'Publish Training',
      saving: 'Saving...',
    },
  },

  zh: {
    title: '持续赋能与技能成长',
    subtitle: '在线研习门店标准规范、一线作业流程、客服技巧与高效管理。学完课程并测试通过，即可即时获取官方结业证书！',
    badge: 'Órbita 企业大学 LMS',
    adminBadge: '管理员模式',
    myTrophies: '我的结业荣誉与证书',
    completedCount: '已结业 {count} 门',
    searchPlaceholder: '搜索课程、标准手册、收银、仓管、店长、管理...',

    // Filtros
    filters: {
      allTracks: '全部学习专区',
      allStatuses: '全部学习进度',
      inProgress: '正在学习',
      completed: '已结业 🏆',
      mandatoryOnly: '🚨 我的必修课程',
      allStores: '全部门店',
      allPositions: '全部职位',
      newCourse: '新建课程 / 培训',
    },

    // Categorias
    categories: {
      onboarding: '新员工入职培训',
      operacional: '一线门店实操规范',
      vendas: '销售技巧与客户服务',
      lideranca: '基层管理与干部领导力',
      seguranca: '安全生产与劳保防护',
      sistemas: 'Órbita 软件与数字化系统',
      institucional: '企业文化与核心价值观',
    },

    // Cards
    cards: {
      mandatoryMe: '您的必修课程',
      mandatory: '必修课程',
      durationMinutes: '{minutes} 分钟',
      finalQuizBadge: '考核测试 ({count}道题)',
      requiresRole: '需要 {role} 权限',
      viewCertificate: '查看官方结业证书',
      continueCourse: '继续学习',
      startCourse: '开始学习',
      completedPercent: '已完成 {progress}%',
      completedBadge: '已结业 🏆',
      editCourse: '编辑课程',
      deleteCourse: '删除课程',
    },

    // Player
    player: {
      trackTitle: '课程章节列表：',
      lessonPrefix: '第 {idx} 讲：',
      markDone: '标记本节已学完',
      lessonDone: '本节已学完',
      startQuiz: '进入期末考核测试',
      finishCourse: '完成培训课程',
      prevLesson: '上一讲',
      nextLesson: '下一讲',
      videoNotSupported: '您的浏览器暂不支持此视频播放格式。',
      viewAttachment: '查阅相关课件附件',
    },

    // Quiz
    quiz: {
      title: '结业考核测试',
      questionNumber: '第 {current} / {total} 题',
      passingRequired: '结业及格线要求：{percent}%',
      submitAnswers: '提交答卷并核算成绩',
      submitting: '系统智能阅卷中...',
      retake: '重新挑战测试',
      passedTitle: '恭喜！您已顺利通过测试！',
      passedSubtitle: '您本次考核得分为 {score}%，已成功斩获企业官方认证颁发的结业证书。',
      failedTitle: '距离及格仅一步之遥！',
      failedSubtitle: '您本次考核得分为 {score}%，最低及格线为 {percent}%。请复习课件后重新挑战！',
      issuedCertificateBtn: '查看已斩获的结业证书',
    },

    // Modal Admin
    adminModal: {
      newTitle: '创建企业内训课程 / 实操手册',
      editTitle: '编辑企业内训课程 / 手册',
      fieldTitle: '课程 / 规范手册名称 *',
      fieldTitlePlaceholder: '例如：卖场陈列与补货陈列规程手册',
      fieldCategory: '所属专业专区',
      fieldMinRole: '岗位准入级别 (最低职位)',
      roleAll: '🌐 全体员工均可参加',
      roleOperator: '店员/操作员及以上',
      roleSupervisor: '主管/领班及以上',
      roleManager: '店长/经理及以上',
      roleAdmin: '仅限高管 / 系统管理员',
      fieldDuration: '总课时预估 (分钟)',
      targetingTitle: '定向指派（门店与职位划分）',
      mandatoryCheckbox: '全员/定向必修课程',
      targetStoresLabel: '需参与培训的门店/机构：',
      targetStoresHint: '（若不勾选，则全公司所有门店均可参与）',
      targetPositionsLabel: '特定指派岗位：',
      targetPositionsHint: '（例如：仅限收银员或仅限理货员）',
      fieldDesc: '课程培养目标与简介 *',
      fieldDescPlaceholder: '简明阐述学习目标、核心业务准则及考核重点...',
      fieldCover: '封面图片 URL',
      fieldCoverPlaceholder: 'https://images.unsplash.com/...',
      lessonsSection: '课时目录与教学课件 ({count})',
      lessonPrefix: '第 {idx} 讲：',
      lessonTitlePlaceholder: '课时标题（例如：收银机基础操作及扫码规范）',
      lessonTypeTexto: '📖 图文 / 操作指引',
      lessonTypeVideo: '🎬 视频课件 (本地/内嵌)',
      lessonTypeSlide: '📊 幻灯片 / 演示文稿',
      lessonTypeDoc: '📄 制度文档 / 附件表格',
      lessonTypeAudio: '🎙️ 语音播报 / 播客',
      uploadNativeTitle: '上传本课时原生教学课件',
      uploadNativeSub: '支持 MP4 视频、PDF/PNG 课件幻灯片、Excel/Word 文档或图片',
      uploadSelectBtn: '选择本地文件',
      uploading: '正在上传...',
      slidesLoaded: '已为本课时载入 {count} 页课件',
      addMoreSlides: '+ 追加更多幻灯片页面',
      lessonContentVideoPlaceholder: '视频网络直链（或使用上方按钮上传）',
      lessonContentSlidePlaceholder: '课件幻灯片 / PDF 链接（或使用上方按钮上传）',
      lessonContentDocPlaceholder: '制度文档下载链接（或使用上方按钮上传）',
      lessonContentAudioPlaceholder: '粘贴 MP3 录音直链',
      lessonContentTextPlaceholder: '在此编写课件详细图文讲解、操作步骤、作业指引及自查清单...',
      btnAddLesson: '添加课时',
      quizSection: '结业考核测试题库 ({count} 道题)',
      passingScoreLabel: '结业及格线 (%)：',
      quizQuestionPlaceholder: '题目描述（例如：零售库存管理中的先进先出原则是什么？）',
      quizOpt1: '选项 A',
      quizOpt2: '选项 B',
      quizOpt3: '选项 C (可选)',
      quizOpt4: '选项 D (可选)',
      quizCorrectAnswer: '正确标准答案：',
      btnAddQuestion: '添加考题',
      btnCancel: '取消',
      btnSave: '发布上线培训',
      saving: '正在发布...',
    },
  },
};

export function getTrainingDisplay(training: { title: string; description: string; category?: string }, t: (key: string) => string, lang: string) {
  if (lang === 'zh') {
    const titleNorm = (training.title || '').toLowerCase();
    if (titleNorm.includes('caixa') || titleNorm.includes('sangria')) {
      return {
        title: '收银员实操指引：收银结算、中途缴款与日终平账',
        description: '一线收银人员核心教程：开银箱准备、扫描快速入账、多种结算支付方式（移动支付/银行卡/现金）、防损中途交接与零差错平账规范。',
      };
    }
    if (titleNorm.includes('vendas') || titleNorm.includes('atendimento')) {
      return {
        title: '零售门店卓越客户服务与导购实战销售秘籍',
        description: '零售一线沟通手册：迎客黄金准则、客流需求洞察、关联推销与连带销售法、客诉与退换货温和化解技巧。',
      };
    }
    if (titleNorm.includes('seguran') || titleNorm.includes('epi')) {
      return {
        title: '零售与物流安全生产规程及劳保用品（EPI）正确佩戴标准',
        description: '职业健康与安全培训：高空防坠落防护、仓库重物正确搬运姿势、消防灭火器材快速使用与突发紧急疏散预案。',
      };
    }
    if (titleNorm.includes('lideran') || titleNorm.includes('gest')) {
      return {
        title: '基层运营管理与卓越高绩效团队领导力打造',
        description: '店长与领班进阶课程：晨会高能调动技巧、合理排班与工时优化、员工情绪疏导辅导与目标绩效拆解落地。',
      };
    }
    if (titleNorm.includes('integra') || titleNorm.includes('boas-vindas') || titleNorm.includes('cultura')) {
      return {
        title: '新员工入职融合：走进企业文化、制度与行为准则',
        description: '新人第一课：公司发展历程与未来愿景、核心价值观、日常考勤与请休假制度、内部保密与合规底线。',
      };
    }
  }

  if (lang === 'en') {
    const titleNorm = (training.title || '').toLowerCase();
    if (titleNorm.includes('caixa') || titleNorm.includes('sangria')) {
      return {
        title: 'Cashier Manual: Customer Service, Drop Cash & Closing',
        description: 'Essential guide for cashiers: opening drawer, fast item scanning, payment methods, security cash drops, and accurate shift closing.',
      };
    }
    if (titleNorm.includes('vendas') || titleNorm.includes('atendimento')) {
      return {
        title: 'Retail Customer Service & Sales Techniques Manual',
        description: 'Customer greeting rules, customer needs assessment, cross-selling methods, and polite dispute resolution.',
      };
    }
    if (titleNorm.includes('seguran') || titleNorm.includes('epi')) {
      return {
        title: 'Work Safety & Proper PPE Usage in Retail and Warehouse',
        description: 'Occupational health: fall protection, ergonomic lifting, fire extinguisher usage, and emergency evacuation drills.',
      };
    }
    if (titleNorm.includes('lideran') || titleNorm.includes('gest')) {
      return {
        title: 'Operational Leadership & High-Performance Team Management',
        description: 'Shift coordination, smart scheduling, employee coaching, conflict resolution, and performance milestone tracking.',
      };
    }
    if (titleNorm.includes('integra') || titleNorm.includes('boas-vindas') || titleNorm.includes('cultura')) {
      return {
        title: 'Company Onboarding & Welcome to Órbita Network',
        description: 'Company history, core corporate values, attendance policies, and code of professional conduct.',
      };
    }
  }

  return {
    title: training.title,
    description: training.description,
  };
}
