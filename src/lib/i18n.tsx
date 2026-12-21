import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { announcementsTranslations } from './translations/announcements';
import { calendarTranslations } from './translations/calendar';
import { meetingsTranslations } from './translations/meetings';
import { chatTranslations } from './translations/chat';
import { trainingsTranslations } from './translations/trainings';
import { popsTranslations } from './translations/pops';
import { benefitsTranslations } from './translations/benefits';
import { itTranslations } from './translations/it';
import { dpTranslations } from './translations/dp';

export type SupportedLanguage = 'pt' | 'en' | 'zh';

export interface LanguageOption {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  flag: string;
  short: string;
  htmlLang: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'pt',
    name: 'Português',
    nativeName: 'Português (Brasil)',
    flag: '🇧🇷',
    short: 'PT',
    htmlLang: 'pt-BR',
  },
  {
    code: 'en',
    name: 'English',
    nativeName: 'English (US)',
    flag: '🇺🇸',
    short: 'EN',
    htmlLang: 'en-US',
  },
  {
    code: 'zh',
    name: 'Chinês Simplificado',
    nativeName: '简体中文',
    flag: '🇨🇳',
    short: '中文',
    htmlLang: 'zh-CN',
  },
];

// Dicionário de traduções
export const translations = {
  pt: {
    // Ações e termos comuns
    common: {
      save: 'Salvar',
      saving: 'Salvando...',
      saved: 'Salvo com sucesso!',
      cancel: 'Cancelar',
      confirm: 'Confirmar',
      close: 'Fechar',
      delete: 'Excluir',
      edit: 'Editar',
      back: 'Voltar',
      next: 'Próximo',
      search: 'Buscar',
      filter: 'Filtrar',
      loading: 'Carregando...',
      loadingApp: 'Carregando Órbita...',
      error: 'Erro',
      success: 'Sucesso',
      refresh: 'Atualizar',
      all: 'Todos',
      none: 'Nenhum',
      actions: 'Ações',
      details: 'Detalhes',
      view: 'Visualizar',
      copy: 'Copiar',
      copied: 'Copiado!',
      download: 'Baixar',
      export: 'Exportar',
      status: 'Status',
      date: 'Data',
      time: 'Hora',
      yes: 'Sim',
      no: 'Não',
      active: 'Ativo',
      inactive: 'Inativo',
      optional: 'Opcional',
      required: 'Obrigatório',
      developedBy: 'Aplicativo feito por',
      selectOption: 'Selecione uma opção',
      noData: 'Nenhum registro encontrado',
      retry: 'Tentar novamente',
    },

    // Cargos / Perfis de Acesso
    roles: {
      admin: 'Administrador',
      gerente: 'Gerente',
      supervisor: 'Supervisor',
      operador: 'Operador',
      funcionario: 'Funcionário',
    },

    // Grupos e Módulos da Barra Lateral
    nav: {
      // Grupos
      groupOverview: 'Visão Geral & Mural',
      groupPersonal: 'Pessoal & Carreira',
      groupGovernance: 'Governança & Jurídico',
      groupManagement: 'Gestão & Operações',
      groupSupport: 'Suporte & Tecnologia',
      groupAdmin: 'Administração Geral',

      // Módulos
      dashboard: 'Início & Painel',
      dashboardShort: 'Início',
      dashboardDesc: 'Visão geral da empresa',

      announcements: 'Comunicados & Mural',
      announcementsShort: 'Mural',
      announcementsDesc: 'Notícias, avisos e campanhas',

      calendar: 'Agenda Corporativa',
      calendarShort: 'Agenda',
      calendarDesc: 'Eventos e convites Google',

      meetings: 'Salas de Reunião & Meet',
      meetingsShort: 'Reuniões',
      meetingsDesc: 'Salas virtuais Meet e reservas físicas',

      chat: 'Chat Interno',
      chatShort: 'Chat',
      chatDesc: 'Mensagens diretas e canais',

      dp: 'Ponto Eletrônico & DP',
      dpShort: 'Ponto',
      dpDesc: 'Registro de ponto, holerites e férias',

      trainings: 'Universidade LMS',
      trainingsShort: 'Cursos',
      trainingsDesc: 'Trilhas de aprendizado e certificados',

      pops: 'Procedimentos & POPs',
      popsShort: 'POPs',
      popsDesc: 'Instruções de trabalho e manuais',

      rh: 'Recrutamento & RH',
      rhShort: 'Vagas RH',
      rhDesc: 'Vagas abertas e banco de talentos',

      benefits: 'Benefícios & Reembolsos',
      benefitsShort: 'Benefícios',
      benefitsDesc: 'VT, VR, plano de saúde e despesas',

      executive: 'Diretoria Executiva',
      executiveShort: 'Diretoria',
      executiveDesc: 'Indicadores executivos e atas confidenciais',

      gris: 'Gestão de Riscos (GRIS)',
      grisShort: 'Riscos',
      grisDesc: 'Checklist de sinistros e auditorias de segurança',

      it: 'Chamados & Suporte TI',
      itShort: 'TI',
      itDesc: 'Abertura de chamados e parque de máquinas',

      asset_terms: 'Termos de Custódia',
      asset_termsShort: 'Custódia',
      asset_termsDesc: 'Atribuição e devolução de equipamentos',

      forms: 'Formulários & Pesquisas',
      formsShort: 'Formulários',
      formsDesc: 'Pesquisas internas e solicitações',

      employees: 'Colaboradores & Diretório',
      employeesShort: 'Equipe',
      employeesDesc: 'Gestão de equipe e perfis de acesso',

      companies: 'Empresas & Unidades',
      companiesShort: 'Empresas',
      companiesDesc: 'Cadastro de CNPJ e filiais',

      profile: 'Meu Perfil',
      profileShort: 'Perfil',
      profileDesc: 'Configurações de conta e foto',

      payments: 'Orçamentos & Pagamentos',
      paymentsShort: 'Pagamentos',
      paymentsDesc: 'Aprovação financeira e notas fiscais',

      modules: 'Módulos',
      searchModulePlaceholder: 'Buscar setor ou módulo...',
      allModules: 'Todos os Módulos',
      noModuleFound: 'Nenhum módulo encontrado',
    },

    // Cabeçalho e Shell
    header: {
      notifications: 'Notificações',
      noNotifications: 'Nenhuma notificação no momento',
      markAllRead: 'Marcar todas como lidas',
      closeMenu: 'Fechar menu',
      openMenu: 'Abrir Menu de Módulos',
      installApp: 'Instalar App Órbita',
      installAppTitle: 'Como instalar o Órbita:',
      themeLight: 'Tema claro',
      themeDark: 'Tema escuro',
      useThemeLight: 'Usar tema claro',
      useThemeDark: 'Usar tema escuro',
      logout: 'Sair',
      logoutTooltip: 'Sair / Trocar Conta',
      profileTooltip: 'Acessar Meu Perfil',
      language: 'Idioma',
      chooseLanguage: 'Selecionar Idioma',
    },

    // Busca Global
    search: {
      placeholder: 'Buscar em toda a intranet (colaboradores, eventos, comunicados, pagamentos)...',
      searching: 'Buscando resultados...',
      noResults: 'Nenhum resultado para',
      typeMinChars: 'Digite ao menos 2 caracteres para buscar...',
      categoryEmployee: 'Colaborador',
      categoryAnnouncement: 'Comunicado & Mural',
      categoryEvent: 'Agenda Corporativa',
      categoryPayment: 'Orçamento & Pagamento',
      categoryTicket: 'Chamado de TI',
    },

    // Tempo Relativo
    time: {
      now: 'Agora',
      minAgo: 'Há {count} min',
      hoursAgo: 'Há {count}h',
      yesterday: 'Ontem',
      daysAgo: 'Há {count} dias',
    },

    // Tela de Login
    login: {
      platformBadge: 'Plataforma Corporativa Integrada',
      heroTitlePart1: 'A conexão inteligente da sua empresa em uma',
      heroTitleHighlight: 'única órbita',
      heroDesc: 'Comunicação interna ágil, governança corporativa, departamento pessoal, agenda de reuniões e gestão de pessoas unificadas em tempo real.',

      // 6 Pilares
      pilarMuralTitle: 'Mural & Notícias',
      pilarMuralDesc: 'Comunicados oficiais, aniversariantes e campanhas com alcance garantido.',
      pilarAgendaTitle: 'Google Agenda & Meet',
      pilarAgendaDesc: 'Sincronização bidirecional de eventos e salas de reunião virtuais e físicas.',
      pilarDpTitle: 'Ponto & DP',
      pilarDpDesc: 'Bater ponto, espelho mensal, holerites em PDF e gestão de férias.',
      pilarChatTitle: 'Chat & Canais',
      pilarChatDesc: 'Mensagens 1:1, grupos de setor, atas de reunião e status de presença.',
      pilarLmsTitle: 'Universidade LMS & POPs',
      pilarLmsDesc: 'Treinamentos com videoaulas, quizzes, certificados e procedimentos padrão.',
      pilarGrisTitle: 'Diretoria & Riscos',
      pilarGrisDesc: 'Auditorias, controle patrimonial, compliance LGPD e atas com assinatura digital.',

      // Abas e Formulário
      tabSignIn: 'Acessar Conta',
      tabSignUp: 'Solicitar Cadastro',
      welcomeTitle: 'Bem-vindo de volta',
      welcomeSubtitle: 'Insira suas credenciais para acessar sua área de trabalho.',
      requestTitle: 'Novo Cadastro de Colaborador',
      requestSubtitle: 'Preencha seus dados para solicitar acesso à intranet Órbita.',

      emailLabel: 'E-mail corporativo ou pessoal',
      emailPlaceholder: 'seu.email@empresa.com.br',
      passwordLabel: 'Senha de acesso',
      passwordPlaceholder: '••••••••',
      forgotPassword: 'Esqueceu a senha?',

      fullNameLabel: 'Nome completo',
      fullNamePlaceholder: 'Ex: Maria Silva Santos',
      companyLabel: 'Empresa / Razão Social',
      companyPlaceholder: 'Ex: New Shop Comércio Ltda',
      cnpjLabel: 'CNPJ da Empresa',
      cnpjPlaceholder: '00.000.000/0000-00',
      cpfLabel: 'CPF do Colaborador',
      cpfPlaceholder: '000.000.000-00',
      birthDateLabel: 'Data de Nascimento',
      positionLabel: 'Cargo / Função',
      positionPlaceholder: 'Selecione seu cargo',

      btnSignIn: 'Entrar no Órbita',
      btnSignUp: 'Enviar Solicitação de Acesso',
      submitting: 'Autenticando...',
      submittingRequest: 'Enviando solicitação...',

      orDivider: 'ou continue com',
      googleBtn: 'Entrar com Google Workspace',

      legalNotice: 'Ao continuar, você confirma que leu e concorda com a nossa',
      privacyPolicy: 'Política de Privacidade',
      termsOfUse: 'Termos de Uso',
      lgpdNotice: 'Conformidade LGPD',
      andText: 'e',

      authNoticePrefix: 'Aviso:',
      needHelp: 'Precisa de ajuda para acessar?',
      contactSupport: 'Falar com TI / Suporte',
    },

    // Painel / Dashboard
    dashboard: {
      statsPendingPayments: 'Orçamentos Pendentes',
      statsUpcomingEvents: 'Próximos Eventos',
      statsOpenJobs: 'Vagas Abertas (RH)',
      statsTeam: 'Equipe em Órbita',

      quickActionsTitle: 'Ações Rápidas & Atalhos',
      actionDp: 'Férias & Holerites (DP)',
      actionRh: 'Vagas de Carreira (RH)',
      actionBenefits: 'Meus Benefícios & Reembolsos',
      actionNewPayment: 'Novo Orçamento',
      actionNewAnnouncement: 'Novo Comunicado',
      actionNewEvent: 'Novo Evento',
      actionGris: 'Gestão de Riscos (GRIS)',
      actionExecutive: 'Painel da Diretoria',

      feedTitle: 'Mural de Comunicados',
      feedSubtitle: 'Novidades, diretrizes e informativos corporativos',
      viewAll: 'Ver todos',
      noAnnouncements: 'Nenhum comunicado recente publicado.',
      pinnedNotice: 'Comunicado Fixado',
      urgentNotice: 'Aviso Urgente',
      weekEventsTitle: 'Eventos & Compromissos',
      noEvents: 'Nenhum evento agendado para os próximos dias.',
      birthdaysTitle: 'Aniversariantes do Mês',
    },

    // Perfil
    profile: {
      title: 'Meu Perfil',
      subtitle: 'Visualize e gerencie suas informações pessoais na intranet.',
      personalData: 'Dados Pessoais',
      accountInfo: 'Informações de Conta',
      role: 'Nível de Acesso',
      department: 'Departamento',
      changePhoto: 'Alterar foto de perfil',
      saveChanges: 'Salvar Alterações',
    },

    // Notificações
    notificationsModal: {
      title: 'Notificações Corporativas',
      all: 'Todas',
      unread: 'Não lidas',
      financial: 'Financeiro',
      events: 'Eventos',
      chat: 'Chat',
      announcements: 'Comunicados',
      markAllRead: 'Limpar todas',
      everythingUpToDate: 'Tudo em dia',
      pendingCount: '{count} pendente(s) de leitura',
      noNotifications: 'Nenhuma notificação encontrada nesta categoria.',
      rsvpAccept: 'Confirmar Presença',
      rsvpDecline: 'Recusar',
      viewItem: 'Ver Item',
    },

    // Aceite de Políticas Obrigatórias
    policyGate: {
      title: 'Aceite obrigatório de políticas',
      subtitle: 'Olá, {name}. Leia e aceite as versões vigentes para acessar o Órbita.',
      loading: 'Validando políticas...',
      agreeText: 'Li e concordo com esta versão da política.',
      confirmAndAccess: 'Confirmar aceites e acessar',
      registering: 'Registrando...',
      retry: 'Tentar novamente',
    },

    // Aniversariantes
    birthdayWidget: {
      title: 'Aniversariantes',
      subtitle: 'Celebre com a equipe',
      filterAll: 'Todas as unidades',
      filterMonth: 'Do Mês',
      filterToday: 'De Hoje',
      sendWish: 'Parabenizar',
      wishing: 'Enviando...',
      wishSent: 'Parabéns enviado!',
      noBirthdaysMonth: 'Nenhum aniversariante neste mês.',
      noBirthdaysToday: 'Nenhum aniversariante hoje.',
      birthdayTodayBadge: 'Hoje!',
    },
    announcements: announcementsTranslations.pt,
    calendar: calendarTranslations.pt,
    meetings: meetingsTranslations.pt,
    chat: chatTranslations.pt,
    trainings: trainingsTranslations.pt,
    pops: popsTranslations.pt,
    benefits: benefitsTranslations.pt,
    it: itTranslations.pt,
    dp: dpTranslations.pt,
  },

  en: {
    // Common actions and terms
    common: {
      save: 'Save',
      saving: 'Saving...',
      saved: 'Saved successfully!',
      cancel: 'Cancel',
      confirm: 'Confirm',
      close: 'Close',
      delete: 'Delete',
      edit: 'Edit',
      back: 'Back',
      next: 'Next',
      search: 'Search',
      filter: 'Filter',
      loading: 'Loading...',
      loadingApp: 'Loading Órbita...',
      error: 'Error',
      success: 'Success',
      refresh: 'Refresh',
      all: 'All',
      none: 'None',
      actions: 'Actions',
      details: 'Details',
      view: 'View',
      copy: 'Copy',
      copied: 'Copied!',
      download: 'Download',
      export: 'Export',
      status: 'Status',
      date: 'Date',
      time: 'Time',
      yes: 'Yes',
      no: 'No',
      active: 'Active',
      inactive: 'Inactive',
      optional: 'Optional',
      required: 'Required',
      developedBy: 'Application developed by',
      selectOption: 'Select an option',
      noData: 'No records found',
      retry: 'Try again',
    },

    // Access Roles
    roles: {
      admin: 'Administrator',
      gerente: 'Manager',
      supervisor: 'Supervisor',
      operador: 'Operator',
      funcionario: 'Employee',
    },

    // Navigation Groups and Modules
    nav: {
      // Groups
      groupOverview: 'Overview & Bulletin',
      groupPersonal: 'Personnel & Career',
      groupGovernance: 'Governance & Legal',
      groupManagement: 'Operations & Management',
      groupSupport: 'Support & Technology',
      groupAdmin: 'General Administration',

      // Modules
      dashboard: 'Home & Dashboard',
      dashboardShort: 'Home',
      dashboardDesc: 'Company overview & metrics',

      announcements: 'Announcements & Feed',
      announcementsShort: 'Feed',
      announcementsDesc: 'Official news and company campaigns',

      calendar: 'Corporate Calendar',
      calendarShort: 'Calendar',
      calendarDesc: 'Google Calendar sync and invites',

      meetings: 'Meeting Rooms & Meet',
      meetingsShort: 'Meetings',
      meetingsDesc: 'Virtual Meet rooms & physical booking',

      chat: 'Internal Chat',
      chatShort: 'Chat',
      chatDesc: 'Direct messaging & sector channels',

      dp: 'Time Clock & HR Admin',
      dpShort: 'Clock',
      dpDesc: 'Time punching, pay stubs & vacations',

      trainings: 'LMS University',
      trainingsShort: 'Courses',
      trainingsDesc: 'Learning tracks & certificates',

      pops: 'Standard Procedures (SOP)',
      popsShort: 'SOPs',
      popsDesc: 'Work instructions & operational manuals',

      rh: 'Recruiting & Careers',
      rhShort: 'Jobs',
      rhDesc: 'Open job positions & talent pool',

      benefits: 'Benefits & Expenses',
      benefitsShort: 'Benefits',
      benefitsDesc: 'Meal vouchers, health insurance & claims',

      executive: 'Executive Board',
      executiveShort: 'Executive',
      executiveDesc: 'Board metrics & confidential minutes',

      gris: 'Risk Management',
      grisShort: 'Risks',
      grisDesc: 'Incident checklists & security audits',

      it: 'IT Support & Tickets',
      itShort: 'IT',
      itDesc: 'Helpdesk tickets & hardware inventory',

      asset_terms: 'Asset Custody Terms',
      asset_termsShort: 'Custody',
      asset_termsDesc: 'Equipment assignment & returns',

      forms: 'Forms & Surveys',
      formsShort: 'Forms',
      formsDesc: 'Internal polls & service requests',

      employees: 'Employees & Directory',
      employeesShort: 'Team',
      employeesDesc: 'Team directory & access permissions',

      companies: 'Companies & Branches',
      companiesShort: 'Companies',
      companiesDesc: 'Business legal entities & branch registry',

      profile: 'My Profile',
      profileShort: 'Profile',
      profileDesc: 'Account settings and avatar',

      payments: 'Budgets & Payments',
      paymentsShort: 'Payments',
      paymentsDesc: 'Financial approval & invoice review',

      modules: 'Modules',
      searchModulePlaceholder: 'Search sector or module...',
      allModules: 'All Modules',
      noModuleFound: 'No module found',
    },

    // Header and Shell
    header: {
      notifications: 'Notifications',
      noNotifications: 'No notifications at this moment',
      markAllRead: 'Mark all as read',
      closeMenu: 'Close menu',
      openMenu: 'Open Modules Menu',
      installApp: 'Install Órbita App',
      installAppTitle: 'How to install Órbita:',
      themeLight: 'Light theme',
      themeDark: 'Dark theme',
      useThemeLight: 'Switch to light theme',
      useThemeDark: 'Switch to dark theme',
      logout: 'Log out',
      logoutTooltip: 'Log out / Switch account',
      profileTooltip: 'Go to My Profile',
      language: 'Language',
      chooseLanguage: 'Select Language',
    },

    // Global Search
    search: {
      placeholder: 'Search intranet (employees, events, announcements, payments)...',
      searching: 'Searching results...',
      noResults: 'No results found for',
      typeMinChars: 'Type at least 2 characters to search...',
      categoryEmployee: 'Employee',
      categoryAnnouncement: 'Announcement & Feed',
      categoryEvent: 'Corporate Calendar',
      categoryPayment: 'Budget & Payment',
      categoryTicket: 'IT Ticket',
    },

    // Relative Time
    time: {
      now: 'Just now',
      minAgo: '{count} min ago',
      hoursAgo: '{count}h ago',
      yesterday: 'Yesterday',
      daysAgo: '{count} days ago',
    },

    // Login Screen
    login: {
      platformBadge: 'Unified Enterprise Platform',
      heroTitlePart1: 'Your enterprise intelligent connection in a',
      heroTitleHighlight: 'single orbit',
      heroDesc: 'Agile internal communication, corporate governance, personnel administration, meeting schedules, and people management in real time.',

      // 6 Pillars
      pilarMuralTitle: 'Feed & Bulletin',
      pilarMuralDesc: 'Official announcements, birthdays, and high-impact corporate updates.',
      pilarAgendaTitle: 'Google Calendar & Meet',
      pilarAgendaDesc: 'Two-way sync of events, virtual Meet conferences, and physical room bookings.',
      pilarDpTitle: 'Time Clock & HR',
      pilarDpDesc: 'Clock-in, monthly attendance reports, PDF pay stubs, and vacation requests.',
      pilarChatTitle: 'Chat & Channels',
      pilarChatDesc: '1:1 direct messages, department channels, meeting minutes, and presence status.',
      pilarLmsTitle: 'LMS University & SOPs',
      pilarLmsDesc: 'Video courses, training quizzes, certificates, and standard operating procedures.',
      pilarGrisTitle: 'Board & Risk Control',
      pilarGrisDesc: 'Audits, asset tracking, data compliance, and digitally signed minutes.',

      // Tabs and Form
      tabSignIn: 'Sign In',
      tabSignUp: 'Request Access',
      welcomeTitle: 'Welcome back',
      welcomeSubtitle: 'Enter your credentials to access your workspace.',
      requestTitle: 'New Employee Registration',
      requestSubtitle: 'Fill in your details to request an account on the Órbita intranet.',

      emailLabel: 'Work or personal email',
      emailPlaceholder: 'your.name@company.com',
      passwordLabel: 'Password',
      passwordPlaceholder: '••••••••',
      forgotPassword: 'Forgot password?',

      fullNameLabel: 'Full name',
      fullNamePlaceholder: 'e.g. Jane Doe',
      companyLabel: 'Company / Business Entity',
      companyPlaceholder: 'e.g. New Shop Logistics Inc',
      cnpjLabel: 'Company Tax ID / CNPJ',
      cnpjPlaceholder: '00.000.000/0000-00',
      cpfLabel: 'Employee Personal ID / CPF',
      cpfPlaceholder: '000.000.000-00',
      birthDateLabel: 'Date of Birth',
      positionLabel: 'Job Title / Position',
      positionPlaceholder: 'Select your job position',

      btnSignIn: 'Sign In to Órbita',
      btnSignUp: 'Submit Access Request',
      submitting: 'Signing in...',
      submittingRequest: 'Submitting request...',

      orDivider: 'or continue with',
      googleBtn: 'Sign In with Google Workspace',

      legalNotice: 'By continuing, you confirm that you have read and agree to our',
      privacyPolicy: 'Privacy Policy',
      termsOfUse: 'Terms of Use',
      lgpdNotice: 'Data Protection Policy',
      andText: 'and',

      authNoticePrefix: 'Notice:',
      needHelp: 'Need help accessing?',
      contactSupport: 'Contact IT Support',
    },

    // Dashboard
    dashboard: {
      statsPendingPayments: 'Pending Budgets',
      statsUpcomingEvents: 'Upcoming Events',
      statsOpenJobs: 'Open Careers (HR)',
      statsTeam: 'Team in Orbit',

      quickActionsTitle: 'Quick Actions & Shortcuts',
      actionDp: 'Vacations & Pay Stubs',
      actionRh: 'Career Openings (HR)',
      actionBenefits: 'My Benefits & Claims',
      actionNewPayment: 'New Budget Request',
      actionNewAnnouncement: 'New Announcement',
      actionNewEvent: 'New Calendar Event',
      actionGris: 'Risk Management (GRIS)',
      actionExecutive: 'Executive Dashboard',

      feedTitle: 'Company Announcements',
      feedSubtitle: 'Official news, updates, and corporate guidelines',
      viewAll: 'View all',
      noAnnouncements: 'No recent announcements published.',
      pinnedNotice: 'Pinned Notice',
      urgentNotice: 'Urgent Alert',
      weekEventsTitle: 'Events & Appointments',
      noEvents: 'No events scheduled for the upcoming days.',
      birthdaysTitle: 'Birthdays This Month',
    },

    // Profile
    profile: {
      title: 'My Profile',
      subtitle: 'View and manage your personal info in the intranet.',
      personalData: 'Personal Information',
      accountInfo: 'Account Details',
      role: 'Access Role',
      department: 'Department',
      changePhoto: 'Change profile avatar',
      saveChanges: 'Save Changes',
    },

    // Notifications Modal
    notificationsModal: {
      title: 'Corporate Notifications',
      all: 'All',
      unread: 'Unread',
      financial: 'Financial',
      events: 'Events',
      chat: 'Chat',
      announcements: 'Announcements',
      markAllRead: 'Clear all',
      everythingUpToDate: 'All caught up',
      pendingCount: '{count} pending to read',
      noNotifications: 'No notifications found in this category.',
      rsvpAccept: 'Accept Invite',
      rsvpDecline: 'Decline',
      viewItem: 'View Item',
    },

    // Policy Gate
    policyGate: {
      title: 'Mandatory Policy Acceptance',
      subtitle: 'Hello, {name}. Please read and accept current policies to access Órbita.',
      loading: 'Validating policies...',
      agreeText: 'I have read and agree to this version of the policy.',
      confirmAndAccess: 'Confirm acceptance & enter',
      registering: 'Recording...',
      retry: 'Try again',
    },

    // Birthdays
    birthdayWidget: {
      title: 'Birthdays',
      subtitle: 'Celebrate with the team',
      filterAll: 'All branches',
      filterMonth: 'This Month',
      filterToday: 'Today',
      sendWish: 'Congratulate',
      wishing: 'Sending...',
      wishSent: 'Wishes sent!',
      noBirthdaysMonth: 'No birthdays this month.',
      noBirthdaysToday: 'No birthdays today.',
      birthdayTodayBadge: 'Today!',
    },
    announcements: announcementsTranslations.en,
    calendar: calendarTranslations.en,
    meetings: meetingsTranslations.en,
    chat: chatTranslations.en,
    trainings: trainingsTranslations.en,
    pops: popsTranslations.en,
    benefits: benefitsTranslations.en,
    it: itTranslations.en,
    dp: dpTranslations.en,
  },

  zh: {
    // 通用词汇与操作 (Common terms & actions)
    common: {
      save: '保存',
      saving: '保存中...',
      saved: '保存成功！',
      cancel: '取消',
      confirm: '确认',
      close: '关闭',
      delete: '删除',
      edit: '编辑',
      back: '返回',
      next: '下一步',
      search: '搜索',
      filter: '筛选',
      loading: '加载中...',
      loadingApp: '正在加载 Órbita 智能系统...',
      error: '错误',
      success: '成功',
      refresh: '刷新',
      all: '全部',
      none: '无',
      actions: '操作',
      details: '详情',
      view: '查看',
      copy: '复制',
      copied: '已复制！',
      download: '下载',
      export: '导出',
      status: '状态',
      date: '日期',
      time: '时间',
      yes: '是',
      no: '否',
      active: '激活',
      inactive: '已停用',
      optional: '可选',
      required: '必填',
      developedBy: '系统开发者：',
      selectOption: '请选择一项',
      noData: '未找到相关数据',
      retry: '重试',
    },

    // 角色与权限 (Access roles)
    roles: {
      admin: '系统管理员',
      gerente: '部门经理',
      supervisor: '主管 / 领班',
      operador: '操作员',
      funcionario: '正式员工',
    },

    // 导航分组与模块 (Navigation groups & modules)
    nav: {
      // 分组 (Groups)
      groupOverview: '系统概览与公告',
      groupPersonal: '人事考勤与职业',
      groupGovernance: '公司治理与法务',
      groupManagement: '运营与经营管理',
      groupSupport: '技术支持与资产',
      groupAdmin: '系统综合管理',

      // 模块 (Modules)
      dashboard: '首页与控制台',
      dashboardShort: '首页',
      dashboardDesc: '企业概况与核心指标',

      announcements: '企业公告与动态',
      announcementsShort: '公告',
      announcementsDesc: '官方新闻、通知与活动',

      calendar: '企业日程中心',
      calendarShort: '日程',
      calendarDesc: '谷歌日历联动与会议日程',

      meetings: '会议室与线上会议',
      meetingsShort: '会议',
      meetingsDesc: 'Jitsi 虚拟会议与实体会议室预订',

      chat: '企业内部即时通讯',
      chatShort: '聊天',
      chatDesc: '单聊、部门群组与会议纪要',

      dp: '考勤打卡与人事薪酬',
      dpShort: '考勤',
      dpDesc: '电子打卡、工资单下载与假期审批',

      trainings: 'LMS 企业大学',
      trainingsShort: '培训',
      trainingsDesc: '课程视频、考核测验与证书认证',

      pops: '标准作业程序 (SOP)',
      popsShort: 'SOP',
      popsDesc: '操作规范、作业流程与规章手册',

      rh: '人力资源与招聘',
      rhShort: '招聘',
      rhDesc: '企业岗位招聘与人才资源库',

      benefits: '员工福利与报销',
      benefitsShort: '福利',
      benefitsDesc: '交通餐饮补贴、医疗保险与报销',

      executive: '执行董事会',
      executiveShort: '董事会',
      executiveDesc: '高级经营指标与保密董事会纪要',

      gris: '风险控制管理 (GRIS)',
      grisShort: '风控',
      grisDesc: '安全检查清单、突发事件与审计',

      it: 'IT技术支持与工单',
      itShort: 'IT支持',
      itDesc: '技术支持工单与电脑硬件管理',

      asset_terms: '资产托管与借还',
      asset_termsShort: '资产',
      asset_termsDesc: '办公设备领用签署与归还凭据',

      forms: '内部表单与问卷',
      formsShort: '表单',
      formsDesc: '内部调研问卷与业务申请表',

      employees: '员工通讯录与团队',
      employeesShort: '团队',
      employeesDesc: '企业员工名录与权限设置',

      companies: '公司实体与分部',
      companiesShort: '企业',
      companiesDesc: '法人实体、分店与分支机构',

      profile: '个人资料与账户',
      profileShort: '个人',
      profileDesc: '个人设置与头像修改',

      payments: '预算申请与支付',
      paymentsShort: '财务',
      paymentsDesc: '支出审批、发票对账与付款流',

      modules: '全部模块',
      searchModulePlaceholder: '搜索部门或系统模块...',
      allModules: '全部模块',
      noModuleFound: '未找到匹配模块',
    },

    // 头部与外壳 (Header and Shell)
    header: {
      notifications: '消息通知',
      noNotifications: '暂无未读通知',
      markAllRead: '全部标记为已读',
      closeMenu: '关闭菜单',
      openMenu: '打开功能模块导航',
      installApp: '安装 Órbita 桌面/手机应用',
      installAppTitle: '如何安装 Órbita 应用：',
      themeLight: '浅色模式',
      themeDark: '深色模式',
      useThemeLight: '切换至浅色外观',
      useThemeDark: '切换至深色外观',
      logout: '退出登录',
      logoutTooltip: '退出登录 / 切换账号',
      profileTooltip: '查看个人资料',
      language: '界面语言',
      chooseLanguage: '选择语言',
    },

    // 全局搜索 (Global Search)
    search: {
      placeholder: '在企业内网中全局搜索（员工、日程、公告、财务预算）...',
      searching: '正在搜索中...',
      noResults: '未找到相关结果：',
      typeMinChars: '请输入至少 2 个字符以开始搜索...',
      categoryEmployee: '企业员工',
      categoryAnnouncement: '企业公告',
      categoryEvent: '日程安排',
      categoryPayment: '预算与报销',
      categoryTicket: 'IT 工单',
    },

    // 相对时间 (Relative Time)
    time: {
      now: '刚刚',
      minAgo: '{count} 分钟前',
      hoursAgo: '{count} 小时前',
      yesterday: '昨天',
      daysAgo: '{count} 天前',
    },

    // 登录界面 (Login screen)
    login: {
      platformBadge: '一体化智能企业工作平台',
      heroTitlePart1: '连接企业一切业务，汇聚在',
      heroTitleHighlight: '统一轨道 (Órbita)',
      heroDesc: '敏捷内部沟通、公司治理、人事考勤、日程会议与人才管理的一站式实时协同系统。',

      // 六大支柱 (6 Pillars)
      pilarMuralTitle: '公告动态与宣传',
      pilarMuralDesc: '官方决议通报、寿星祝福与重大活动，全员实时触达。',
      pilarAgendaTitle: '谷歌日历与会议',
      pilarAgendaDesc: '双向同步个人与团队日程，无缝对接线上视频会议与会议室预订。',
      pilarDpTitle: '考勤打卡与人事',
      pilarDpDesc: '移动打卡、出勤月报、PDF电子工资条与带薪年假管理。',
      pilarChatTitle: '即时通讯与群组',
      pilarChatDesc: '1对1私聊、部门频道、会议纪要生成与在岗在线状态。',
      pilarLmsTitle: '企业大学与SOP',
      pilarLmsDesc: '在线视频培训、考核题库、结业证书与标准作业操作手册。',
      pilarGrisTitle: '董事会与风控治理',
      pilarGrisDesc: '安全检查、资产托管、数据合规以及数字化电子签名纪要。',

      // 选项卡与表单 (Tabs and Form)
      tabSignIn: '登录账号',
      tabSignUp: '申请开户',
      welcomeTitle: '欢迎回来',
      welcomeSubtitle: '请输入您的账号凭据以进入数字化工作台。',
      requestTitle: '新员工账号申请',
      requestSubtitle: '请填写您的基本信息，以申请 Órbita 内部账号。',

      emailLabel: '企业邮箱或个人邮箱',
      emailPlaceholder: 'your.name@company.com',
      passwordLabel: '登录密码',
      passwordPlaceholder: '••••••••',
      forgotPassword: '忘记密码？',

      fullNameLabel: '真实姓名',
      fullNamePlaceholder: '例如：张伟 / Jane Doe',
      companyLabel: '所属公司 / 企业主体',
      companyPlaceholder: '例如：New Shop 商贸有限公司',
      cnpjLabel: '企业纳税人识别号 / CNPJ',
      cnpjPlaceholder: '00.000.000/0000-00',
      cpfLabel: '员工身份证号 / CPF',
      cpfPlaceholder: '000.000.000-00',
      birthDateLabel: '出生日期',
      positionLabel: '工作岗位 / 职级',
      positionPlaceholder: '请选择您的岗位',

      btnSignIn: '立即登录 Órbita',
      btnSignUp: '提交开户申请',
      submitting: '正在验证身份...',
      submittingRequest: '正在提交申请...',

      orDivider: '或通过第三方登录',
      googleBtn: '使用 Google Workspace 快速登录',

      legalNotice: '继续操作即表示您已阅读并完全同意我们的',
      privacyPolicy: '隐私政策',
      termsOfUse: '服务条款',
      lgpdNotice: '个人数据保护规程',
      andText: '以及',

      authNoticePrefix: '提示：',
      needHelp: '登录遇到困难？',
      contactSupport: '联系 IT 技术人员',
    },

    // 控制台仪表板 (Dashboard)
    dashboard: {
      statsPendingPayments: '待审批预算',
      statsUpcomingEvents: '近期日程安排',
      statsOpenJobs: '招聘中岗位 (HR)',
      statsTeam: '在轨协同员工',

      quickActionsTitle: '常用功能与快捷入口',
      actionDp: '考勤假勤与工资单',
      actionRh: '职位招聘与人才',
      actionBenefits: '员工福利与报销',
      actionNewPayment: '新建财务预算',
      actionNewAnnouncement: '发布企业公告',
      actionNewEvent: '发起日程会议',
      actionGris: '风险合规管理 (GRIS)',
      actionExecutive: '董事会领导视窗',

      feedTitle: '企业公告栏',
      feedSubtitle: '最新企业决议、规范指南与官方动态',
      viewAll: '查看全部',
      noAnnouncements: '近期暂无新发布的公告。',
      pinnedNotice: '置顶公告',
      urgentNotice: '紧急通告',
      weekEventsTitle: '本周重要日程',
      noEvents: '近期没有即将进行的日程事项。',
      birthdaysTitle: '本月寿星榜',
    },

    // 个人中心 (Profile)
    profile: {
      title: '个人中心',
      subtitle: '查看并管理您在企业内网中的个人基本档案。',
      personalData: '个人基础资料',
      accountInfo: '账号系统信息',
      role: '权限级别',
      department: '所属部门',
      changePhoto: '更换个人头像',
      saveChanges: '保存个人资料',
    },

    // 消息通知弹窗 (Notifications Modal)
    notificationsModal: {
      title: '企业消息通知',
      all: '全部',
      unread: '未读',
      financial: '财务审批',
      events: '日程会议',
      chat: '即时通讯',
      announcements: '企业公告',
      markAllRead: '全部标记为已读',
      everythingUpToDate: '全部已读，暂无新事项',
      pendingCount: '{count} 条待查阅事项',
      noNotifications: '此分类下暂无通知。',
      rsvpAccept: '确认参加',
      rsvpDecline: '婉拒邀请',
      viewItem: '查看详情',
    },

    // 政策合规签署门禁 (Policy Gate)
    policyGate: {
      title: '企业规章与政策签署',
      subtitle: '您好，{name}。请阅读并同意最新规章制度，以正常进入 Órbita 工作台。',
      loading: '正在验证签署状态...',
      agreeText: '我已阅读并完全同意此版本规章政策。',
      confirmAndAccess: '确认签署并进入系统',
      registering: '正在提交签署记录...',
      retry: '重试',
    },

    // 员工生日祝福 (Birthday Widget)
    birthdayWidget: {
      title: '寿星榜与祝福',
      subtitle: '与团队共同庆祝生日',
      filterAll: '全部公司主体/门店',
      filterMonth: '本月寿星',
      filterToday: '今日寿星',
      sendWish: '发送祝福',
      wishing: '发送中...',
      wishSent: '祝福已送达！',
      noBirthdaysMonth: '本月暂无员工过生日。',
      noBirthdaysToday: '今日暂无过生日的员工。',
      birthdayTodayBadge: '今日生辰！',
    },
    announcements: announcementsTranslations.zh,
    calendar: calendarTranslations.zh,
    meetings: meetingsTranslations.zh,
    chat: chatTranslations.zh,
    trainings: trainingsTranslations.zh,
    pops: popsTranslations.zh,
    benefits: benefitsTranslations.zh,
    it: itTranslations.zh,
    dp: dpTranslations.zh,
  },
} as const;

export type TranslationKeys = typeof translations.pt;

interface I18nContextType {
  language: SupportedLanguage;
  locale: string;
  setLanguage: (lang: SupportedLanguage) => void;
  currentOption: LanguageOption;
  languages: LanguageOption[];
  t: (keyPath: string, params?: Record<string, string | number>) => string;
  formatRelativeTime: (dateStr: string) => string;
}

const I18nContext = createContext<I18nContextType | null>(null);

const STORAGE_KEY = 'orbita-language';

function getInitialLanguage(): SupportedLanguage {
  if (typeof window === 'undefined') return 'pt';
  const saved = window.localStorage.getItem(STORAGE_KEY) as SupportedLanguage | null;
  if (saved && (saved === 'pt' || saved === 'en' || saved === 'zh')) {
    return saved;
  }
  // Detect browser language
  const navLang = navigator.language?.toLowerCase() || '';
  if (navLang.startsWith('zh')) return 'zh';
  if (navLang.startsWith('en')) return 'en';
  return 'pt';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>(getInitialLanguage);

  const setLanguage = useCallback((lang: SupportedLanguage) => {
    setLanguageState(lang);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, lang);
    }
  }, []);

  const currentOption = useMemo(() => {
    return SUPPORTED_LANGUAGES.find((item) => item.code === language) || SUPPORTED_LANGUAGES[0];
  }, [language]);

  // Sincroniza tag <html lang="...">
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = currentOption.htmlLang;
    }
  }, [currentOption]);

  // Função de tradução profunda com fallback para Português
  const t = useCallback(
    (keyPath: string, params?: Record<string, string | number>): string => {
      const keys = keyPath.split('.');

      let value: any = translations[language];
      for (const k of keys) {
        if (value && typeof value === 'object' && k in value) {
          value = value[k];
        } else {
          value = undefined;
          break;
        }
      }

      // Fallback para Português se não encontrado no idioma ativo
      if (value === undefined || value === null) {
        let fallbackVal: any = translations.pt;
        for (const k of keys) {
          if (fallbackVal && typeof fallbackVal === 'object' && k in fallbackVal) {
            fallbackVal = fallbackVal[k];
          } else {
            fallbackVal = undefined;
            break;
          }
        }
        value = fallbackVal ?? keyPath;
      }

      if (typeof value !== 'string') {
        return keyPath;
      }

      if (params) {
        return Object.entries(params).reduce((acc, [paramKey, paramVal]) => {
          return acc.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(paramVal));
        }, value);
      }

      return value;
    },
    [language]
  );

  // Formatação de tempo relativo multilíngue
  const formatRelativeTime = useCallback(
    (dateStr: string): string => {
      const diffMs = Date.now() - new Date(dateStr).getTime();
      const diffSec = Math.floor(diffMs / 1000);

      if (diffSec < 60) {
        return t('time.now');
      }
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) {
        return t('time.minAgo', { count: diffMin });
      }
      const diffHours = Math.floor(diffMin / 60);
      if (diffHours < 24) {
        return t('time.hoursAgo', { count: diffHours });
      }
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays === 1) {
        return t('time.yesterday');
      }
      return t('time.daysAgo', { count: diffDays });
    },
    [t]
  );

  const contextValue = useMemo(
    () => ({
      language,
      locale: currentOption.htmlLang,
      setLanguage,
      currentOption,
      languages: SUPPORTED_LANGUAGES,
      t,
      formatRelativeTime,
    }),
    [language, setLanguage, currentOption, t, formatRelativeTime]
  );

  return <I18nContext.Provider value={contextValue}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n deve ser utilizado dentro de um <I18nProvider>');
  }
  return context;
}
