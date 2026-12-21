export const meetingsTranslations = {
  pt: {
    title: 'Salas de Reunião & Meet',
    connectedBadge: 'Órbita Conectado',
    subtitle: 'Videoconferências corporativas, reservas físicas inteligentes, display de porta e apoio de copa/TI.',

    // Ações Rápidas
    actions: {
      instantMeeting: 'Reunião Instantânea',
      bookPhysical: 'Reservar Sala Física',
      newVirtual: '+ Sala Virtual',
      newPhysical: '+ Sala Física',
    },

    // Abas
    tabs: {
      virtual: 'Salas Virtuais (Órbita Meet)',
      physical: 'Salas Físicas & Ocupação',
      myReservations: 'Minhas Reuniões & Convites',
      metrics: 'Métricas & Uso',
    },

    // Salas Virtuais
    virtual: {
      searchPlaceholder: 'Buscar sala virtual...',
      categoryLabel: 'Categoria:',
      categories: {
        todos: 'Todas',
        agenda: 'Reuniões da Agenda',
        geral: 'Geral',
        setor: 'Setoriais',
        ti: 'TI & Suporte',
        diretoria: 'Diretoria',
        rapida: 'Chamada Rápida',
      },
      openAccess: 'Livre Acesso',
      joinMeeting: 'Entrar na Reunião',
      copyLink: 'Copiar link da sala',
      copyInvite: 'Copiar link de convite',
      deleteRoom: 'Excluir sala virtual',
      emptyTitle: 'Nenhuma sala virtual encontrada',
      emptyDesc: 'Tente ajustar os filtros ou crie uma nova reunião instantânea no botão acima.',
      liveBadge: 'Ao Vivo',
      connectedAs: 'Conectado como:',
      leaveMeeting: 'Sair da Reunião',
      openExternal: 'Abrir em Nova Aba',
      defaultRooms: {
        geral: {
          name: 'Sala Geral – Órbita',
          desc: 'Espaço virtual para alinhamentos gerais, comunicados e apresentações da equipe.',
        },
        ti: {
          name: 'Sala TI & Inovação',
          desc: 'Ponto de encontro técnico para equipe de infraestrutura, chamados e desenvolvimento.',
        },
        rh: {
          name: 'Sala RH & Gente e Gestão',
          desc: 'Entrevistas, acolhimento, feedback e treinamentos corporativos.',
        },
        diretoria: {
          name: 'Sala Executiva & Diretoria',
          desc: 'Reuniões restritas de governança corporativa, conselho e diretoria.',
        },
        cafe: {
          name: 'Café Virtual & Convivência',
          desc: 'Espaço aberto para pausas, bate-papo informal e integração entre equipes.',
        },
      },
    },

    // Salas Físicas
    physical: {
      searchPlaceholder: 'Buscar sala física por nome ou localização...',
      filterCompany: 'Filtrar por Unidade:',
      allCompanies: 'Todas as Unidades',
      availableNow: 'Disponível Agora',
      occupiedNow: 'Ocupada no Momento',
      capacity: 'Capacidade: {count} pessoas',
      amenitiesTitle: 'Recursos disponíveis:',
      bookRoom: 'Reservar Esta Sala',
      doorDisplay: 'Abrir Display de Porta (Totem)',
      inProgress: 'Em andamento:',
      nextMeeting: 'Próxima reunião:',
      noMoreToday: 'Sem mais reuniões hoje',
      emptyTitle: 'Nenhuma sala física encontrada',
      amenities: {
        tv: 'Smart TV',
        projetor: 'Projetor HD',
        ar_condicionado: 'Ar Condicionado',
        wifi: 'Wi-Fi Dedicado',
        videoconferencia: 'Equipamento de Vídeo',
        notebook: 'Ponto de Rede / Conexão',
      },
    },

    // Minhas Reservas
    myReservations: {
      title: 'Minhas Reservas Ativas e Histórico',
      emptyText: 'Você ainda não possui reservas ou convites de reuniões.',
      checkIn: 'Check-in Presencial',
      checkInConfirmed: 'Check-in Realizado',
      endMeeting: 'Finalizar Reunião',
      downloadIcs: 'Baixar .ICS',
      copyFormattedInvite: 'Copiar Convite Formatado',
      editMinutes: 'Editar ATA / Pauta',
      joinHybrid: 'Entrar no Vídeo Híbrido',
      conflictAlert: 'Conflito de horário com outra reserva existente.',
      minutesModalTitle: 'ATA da Reunião / Pauta Corporativa',
      saveMinutesBtn: 'Salvar ATA',
      savingMinutes: 'Salvando ATA...',
      copyText: 'Copiar Texto',
      copiedSuccess: 'Texto da ATA copiado para a área de transferência!',
    },

    // Modo Display de Porta (Totem)
    totem: {
      roomFree: 'SALA DISPONÍVEL AGORA',
      roomOccupied: 'SALA OCUPADA ATÉ {time}',
      freeSpace: 'Espaço Livre para Uso',
      organizedBy: 'Organizado por:',
      people: 'pessoas',
      remainingTime: 'Tempo Restante',
      endMeetingNow: 'Encerrar Reunião / Liberar Sala Agora',
      nextMeetingAt: 'Próxima reunião agendada às',
      noMoreToday: 'Nenhum outro agendamento pendente para esta sala hoje.',
      quickBook15: 'Reserva Rápida (15 min)',
      quickBook30: 'Reserva Rápida (30 min)',
      todaySchedule: 'Agenda do Dia nesta Sala',
      noMeetingsToday: 'Sem reuniões programadas para hoje.',
      exitMode: 'Sair do Modo Display de Porta',
      defaultLocation: 'Localização Padrão',
      defaultBranch: 'Matriz',
    },

    // Métricas
    metrics: {
      title: 'Indicadores de Uso das Salas (Hoje)',
      confirmedBookings: 'Total de Reservas Hoje',
      totalHours: 'Horas Reservadas Hoje',
      coffeeBreak: 'Reuniões com Coffee Break',
      itSupport: 'Apoio de TI Solicitado',
      hybridCount: 'Reuniões Híbridas (Vídeo)',
    },

    // Modais
    modals: {
      cancel: 'Cancelar',
      close: 'Fechar',
      saving: 'Salvando...',
      newVirtual: {
        title: 'Criar Nova Sala Virtual',
        name: 'Nome da Sala *',
        namePlaceholder: 'Ex: Sala Comercial & Vendas, Reunião Semanal...',
        category: 'Categoria',
        categoryOptions: {
          geral: 'Geral / Equipe',
          setor: 'Setorial',
          ti: 'TI & Suporte',
          diretoria: 'Diretoria / Confidencial',
        },
        minRole: 'Nível de Acesso Mínimo',
        roleOptions: {
          todos: 'Livre para Todos',
          supervisor: 'Supervisor ou superior',
          gerente: 'Gerente ou superior',
          admin: 'Apenas Administrador',
        },
        description: 'Descrição da Finalidade (Opcional)',
        descPlaceholder: 'Finalidade e orientações para os participantes...',
        submit: 'Criar Sala Virtual',
      },
      newPhysical: {
        title: 'Cadastrar Sala Física de Reunião',
        name: 'Nome da Sala *',
        namePlaceholder: 'Ex: Sala de Reunião 01, Auditório Matriz...',
        company: 'Filial / Empresa *',
        capacity: 'Capacidade (Pessoas)',
        location: 'Localização / Andar',
        locationPlaceholder: 'Ex: 2º Andar, Bloco B, ao lado da recepção',
        amenities: 'Equipamentos & Recursos Disponíveis',
        submit: 'Cadastrar Sala',
      },
      reservation: {
        title: 'Agendar Sala de Reunião Inteligente',
        room: 'Sala de Reunião *',
        subject: 'Assunto da Reunião *',
        subjectPlaceholder: 'Ex: Alinhamento Semanal de Metas, Apresentação de Resultados...',
        date: 'Data *',
        start: 'Início *',
        end: 'Término *',
        internalGuests: 'Convidados Internos ({count} selecionados)',
        bellNotification: 'Notificação automática no sininho',
        searchGuestPlaceholder: 'Pesquisar colega por nome ou cargo...',
        inMeeting: '🔴 Em reunião',
        externalGuests: 'Visitantes Externos / Portaria (Opcional)',
        guestNamePlaceholder: 'Nome do Visitante',
        guestCompanyPlaceholder: 'Empresa / Fornecedor',
        guestDocPlaceholder: 'CPF ou RG',
        hybridCall: '🔄 Gerar Sala de Videoconferência Híbrida (Órbita Meet) automaticamente',
        coffeeBreak: 'Solicitar Coffee Break / Serviço de Copa',
        coffeePlaceholder: 'Ex: Água mineral e garrafa de café para 8 pessoas às 14h',
        itSupport: 'Solicitar Apoio Técnico de TI',
        itPlaceholder: 'Ex: Auxílio para conexão HDMI do projetor e notebook reserva',
        minutesPre: 'ATA Prévia / Pauta da Reunião (Tópicos a Tratar)',
        minutesPlaceholder: 'Ex:\n1. Alinhamento das metas de vendas\n2. Apresentação do novo processo de compras\n3. Dúvidas e deliberações',
        notes: 'Observações Gerais',
        notesPlaceholder: 'Informações adicionais e orientações...',
        submit: 'Confirmar Reserva & Notificar',
        confirming: 'Confirmando...',
      },
      minutes: {
        title: 'ATA da Reunião & Deliberações',
        instructions: 'Registre os pontos discutidos, decisões tomadas, plano de ação e conclusões da reunião. O texto fica acessível a todos os participantes.',
        copyText: 'Copiar Texto',
        copiedSuccess: 'Texto da ATA copiado para a área de transferência!',
        submit: 'Salvar ATA',
      },
    },

    // Modal de Reserva (atalho de compatibilidade)
    modal: {
      title: 'Reservar Sala de Reunião Física',
      fieldRoom: 'Selecione a Sala',
      fieldTitle: 'Título / Pauta da Reunião',
      fieldTitlePlaceholder: 'Ex: Apresentação de Resultados Mensais...',
      fieldDate: 'Data',
      fieldStartTime: 'Horário de Início',
      fieldEndTime: 'Horário de Término',
      fieldAttendeesCount: 'Quantidade de Pessoas',
      fieldAttendees: 'Convidar Colaboradores',
      fieldCoffee: 'Solicitar Coffee Break / Copa',
      fieldCoffeeNotes: 'Observações do Coffee Break (ex: café, água, biscoitos)',
      fieldIt: 'Solicitar Apoio de TI na Sala',
      fieldItNotes: 'Necessidades de TI (ex: projetor, cabos, chamada)',
      fieldHybrid: 'Criar Sala Virtual Híbrida (Órbita Meet) automaticamente',
      fieldMinutes: 'Pauta Prévia / Objetivos da Reunião',
      btnConfirm: 'Confirmar Reserva',
      confirming: 'Confirmando...',
    },
  },

  en: {
    title: 'Meeting Rooms & Meet',
    connectedBadge: 'Órbita Connected',
    subtitle: 'Corporate video conferences, smart physical room bookings, door display, and pantry/IT support.',

    // Quick Actions
    actions: {
      instantMeeting: 'Instant Meeting',
      bookPhysical: 'Book Physical Room',
      newVirtual: '+ Virtual Room',
      newPhysical: '+ Physical Room',
    },

    // Tabs
    tabs: {
      virtual: 'Virtual Rooms (Órbita Meet)',
      physical: 'Physical Rooms & Occupancy',
      myReservations: 'My Meetings & Invites',
      metrics: 'Metrics & Usage',
    },

    // Virtual Rooms
    virtual: {
      searchPlaceholder: 'Search virtual room...',
      categoryLabel: 'Category:',
      categories: {
        todos: 'All',
        agenda: 'Calendar Meetings',
        geral: 'General',
        setor: 'Departmental',
        ti: 'IT & Support',
        diretoria: 'Executive Board',
        rapida: 'Quick Call',
      },
      openAccess: 'Open Access',
      joinMeeting: 'Join Meeting',
      copyLink: 'Copy room link',
      copyInvite: 'Copy invite link',
      deleteRoom: 'Delete virtual room',
      emptyTitle: 'No virtual rooms found',
      emptyDesc: 'Try adjusting your filters or create a new instant meeting using the button above.',
      liveBadge: 'Live',
      connectedAs: 'Connected as:',
      leaveMeeting: 'Leave Meeting',
      openExternal: 'Open in New Tab',
      defaultRooms: {
        geral: {
          name: 'General Room – Órbita',
          desc: 'Virtual space for general team alignments, announcements and presentations.',
        },
        ti: {
          name: 'IT & Innovation Room',
          desc: 'Technical meeting space for infrastructure, support tickets, and development.',
        },
        rh: {
          name: 'HR & People Management',
          desc: 'Interviews, onboarding, feedback sessions, and corporate training.',
        },
        diretoria: {
          name: 'Executive & Board Room',
          desc: 'Confidential corporate governance, advisory board, and executive meetings.',
        },
        cafe: {
          name: 'Virtual Lounge & Coffee Break',
          desc: 'Open space for breaks, casual chatting, and team integration.',
        },
      },
    },

    // Physical Rooms
    physical: {
      searchPlaceholder: 'Search physical room by name or location...',
      filterCompany: 'Filter by Branch:',
      allCompanies: 'All Branches',
      availableNow: 'Available Now',
      occupiedNow: 'Currently Occupied',
      capacity: 'Capacity: {count} people',
      amenitiesTitle: 'Amenities available:',
      bookRoom: 'Book this Room',
      doorDisplay: 'Open Door Display (Totem)',
      inProgress: 'In progress:',
      nextMeeting: 'Next meeting:',
      noMoreToday: 'No more meetings today',
      emptyTitle: 'No physical rooms found',
      amenities: {
        tv: 'Smart TV',
        projetor: 'HD Projector',
        ar_condicionado: 'Air Conditioning',
        wifi: 'Dedicated Wi-Fi',
        videoconferencia: 'Video Equipment',
        notebook: 'Network Port / Cable',
      },
    },

    // My Reservations
    myReservations: {
      title: 'Active Bookings & Meeting History',
      emptyText: 'You have no active bookings or meeting invitations yet.',
      checkIn: 'In-person Check-in',
      checkInConfirmed: 'Checked-in',
      endMeeting: 'End Meeting',
      downloadIcs: 'Download .ICS',
      copyFormattedInvite: 'Copy Formatted Invite',
      editMinutes: 'Edit Minutes / Agenda',
      joinHybrid: 'Join Hybrid Video',
      conflictAlert: 'Schedule conflict with another existing reservation.',
      minutesModalTitle: 'Meeting Minutes / Corporate Agenda',
      saveMinutesBtn: 'Save Minutes',
      savingMinutes: 'Saving Minutes...',
      copyText: 'Copy Text',
      copiedSuccess: 'Meeting minutes copied to clipboard!',
    },

    // Door Display / Totem
    totem: {
      roomFree: 'ROOM AVAILABLE NOW',
      roomOccupied: 'ROOM IN USE UNTIL {time}',
      freeSpace: 'Available Space for Use',
      organizedBy: 'Organized by:',
      people: 'people',
      remainingTime: 'Remaining Time',
      endMeetingNow: 'End Meeting / Free Room Now',
      nextMeetingAt: 'Next meeting scheduled at',
      noMoreToday: 'No further bookings scheduled for this room today.',
      quickBook15: 'Quick Booking (15 min)',
      quickBook30: 'Quick Booking (30 min)',
      todaySchedule: "Today's Schedule in this Room",
      noMeetingsToday: 'No meetings scheduled for today.',
      exitMode: 'Exit Door Display Mode',
      defaultLocation: 'Standard Location',
      defaultBranch: 'HQ',
    },

    // Metrics
    metrics: {
      title: 'Room Usage Indicators (Today)',
      confirmedBookings: 'Total Bookings Today',
      totalHours: 'Hours Booked Today',
      coffeeBreak: 'Meetings with Coffee Break',
      itSupport: 'IT Support Requested',
      hybridCount: 'Hybrid Meetings (Video)',
    },

    // Modals
    modals: {
      cancel: 'Cancel',
      close: 'Close',
      saving: 'Saving...',
      newVirtual: {
        title: 'Create New Virtual Room',
        name: 'Room Name *',
        namePlaceholder: 'E.g.: Sales & Commercial Room, Weekly Sync...',
        category: 'Category',
        categoryOptions: {
          geral: 'General / Team',
          setor: 'Departmental',
          ti: 'IT & Support',
          diretoria: 'Executive / Confidential',
        },
        minRole: 'Minimum Access Level',
        roleOptions: {
          todos: 'Open to All',
          supervisor: 'Supervisor or higher',
          gerente: 'Manager or higher',
          admin: 'Administrator only',
        },
        description: 'Purpose Description (Optional)',
        descPlaceholder: 'Purpose and guidelines for attendees...',
        submit: 'Create Virtual Room',
      },
      newPhysical: {
        title: 'Register Physical Meeting Room',
        name: 'Room Name *',
        namePlaceholder: 'E.g.: Meeting Room 01, Main Auditorium...',
        company: 'Branch / Company *',
        capacity: 'Capacity (People)',
        location: 'Location / Floor',
        locationPlaceholder: 'E.g.: 2nd Floor, Block B, next to reception',
        amenities: 'Available Equipment & Amenities',
        submit: 'Register Room',
      },
      reservation: {
        title: 'Schedule Smart Meeting Room',
        room: 'Meeting Room *',
        subject: 'Meeting Subject *',
        subjectPlaceholder: 'E.g.: Weekly Goal Alignment, Results Presentation...',
        date: 'Date *',
        start: 'Start Time *',
        end: 'End Time *',
        internalGuests: 'Internal Guests ({count} selected)',
        bellNotification: 'Automatic notification bell alert',
        searchGuestPlaceholder: 'Search colleague by name or position...',
        inMeeting: '🔴 In meeting',
        externalGuests: 'External Visitors / Reception (Optional)',
        guestNamePlaceholder: 'Visitor Name',
        guestCompanyPlaceholder: 'Company / Vendor',
        guestDocPlaceholder: 'ID / Document',
        hybridCall: '🔄 Automatically generate hybrid conference (Órbita Meet)',
        coffeeBreak: 'Request Coffee Break / Pantry Service',
        coffeePlaceholder: 'E.g.: Mineral water and coffee flask for 8 people at 2 PM',
        itSupport: 'Request IT Technical Support',
        itPlaceholder: 'E.g.: Assistance with projector HDMI and backup laptop',
        minutesPre: 'Initial Meeting Agenda / Topics',
        minutesPlaceholder: 'E.g.:\n1. Sales goal alignment\n2. New purchasing workflow walkthrough\n3. Q&A and action items',
        notes: 'General Notes',
        notesPlaceholder: 'Additional information and guidelines...',
        submit: 'Confirm Reservation & Notify',
        confirming: 'Confirming...',
      },
      minutes: {
        title: 'Meeting Minutes & Resolutions',
        instructions: 'Record the discussion points, decisions taken, action items, and conclusions. Accessible to all attendees.',
        copyText: 'Copy Text',
        copiedSuccess: 'Meeting minutes copied to clipboard!',
        submit: 'Save Minutes',
      },
    },

    // Booking Modal (Compatibility)
    modal: {
      title: 'Book Physical Meeting Room',
      fieldRoom: 'Select Room',
      fieldTitle: 'Meeting Subject / Title',
      fieldTitlePlaceholder: 'E.g.: Monthly Business Review...',
      fieldDate: 'Date',
      fieldStartTime: 'Start Time',
      fieldEndTime: 'End Time',
      fieldAttendeesCount: 'Estimated People',
      fieldAttendees: 'Invite Teammates',
      fieldCoffee: 'Request Pantry / Coffee Break',
      fieldCoffeeNotes: 'Pantry details (e.g. coffee, water, cookies)',
      fieldIt: 'Request IT Support in Room',
      fieldItNotes: 'IT requirements (e.g. projector, cables, video setup)',
      fieldHybrid: 'Automatically generate hybrid video call (Órbita Meet)',
      fieldMinutes: 'Initial Agenda / Meeting Goals',
      btnConfirm: 'Confirm Booking',
      confirming: 'Confirming...',
    },
  },

  zh: {
    title: '会议室与线上会议',
    connectedBadge: 'Órbita 已联通',
    subtitle: '企业视频会议、智能实体会议室预约、门禁门牌显示与茶水/IT保障。',

    // Ações Rápidas
    actions: {
      instantMeeting: '即时会议',
      bookPhysical: '预约实体会议室',
      newVirtual: '+ 虚拟会议室',
      newPhysical: '+ 实体会议室',
    },

    // Abas
    tabs: {
      virtual: '虚拟会议室 (Órbita Meet)',
      physical: '实体会议室与占用状态',
      myReservations: '我的会议与邀请',
      metrics: '使用指标与统计',
    },

    // Salas Virtuais
    virtual: {
      searchPlaceholder: '搜索虚拟会议室...',
      categoryLabel: '分类：',
      categories: {
        todos: '全部',
        agenda: '日程关联会议',
        geral: '常规会议',
        setor: '部门会议',
        ti: 'IT与技术支持',
        diretoria: '董事会与高管',
        rapida: '即时快会',
      },
      openAccess: '全员可用',
      joinMeeting: '进入会议',
      copyLink: '复制房间链接',
      copyInvite: '复制邀请链接',
      deleteRoom: '删除虚拟会议室',
      emptyTitle: '未找到虚拟会议室',
      emptyDesc: '请尝试调整筛选条件，或点击上方“即时会议”按钮发起新通话。',
      liveBadge: '进行中',
      connectedAs: '当前参会身份：',
      leaveMeeting: '退出会议',
      openExternal: '在新标签页中打开',
      defaultRooms: {
        geral: {
          name: '综合会议室 – Órbita',
          desc: '用于全员战略对齐、全员通报和团队汇报的虚拟会议空间。',
        },
        ti: {
          name: 'IT 与技术创新室',
          desc: '基础设施团队、技术工单与系统开发的技术对接交流空间。',
        },
        rh: {
          name: '人力资源与组织发展室',
          desc: '面试招聘、员工入职、绩效面谈与企业培训专属会议空间。',
        },
        diretoria: {
          name: '高管与董事会专属室',
          desc: '公司治理、董事会决策和高层战略保密会议空间。',
        },
        cafe: {
          name: '虚拟咖啡角与休闲交流',
          desc: '自由茶歇、轻松闲聊和跨部门团队凝聚的开放空间。',
        },
      },
    },

    // Salas Físicas
    physical: {
      searchPlaceholder: '按名称或位置搜索实体会议室...',
      filterCompany: '按所属公司单位筛选：',
      allCompanies: '全部单位',
      availableNow: '当前空闲',
      occupiedNow: '使用中',
      capacity: '容纳人数：{count} 人',
      amenitiesTitle: '配套设备：',
      bookRoom: '预约此会议室',
      doorDisplay: '打开电子门牌 (Totem)',
      inProgress: '正在进行：',
      nextMeeting: '下一场会议：',
      noMoreToday: '今日后续无其他预约',
      emptyTitle: '未找到实体会议室',
      amenities: {
        tv: '智能电视',
        projetor: '高清投影仪',
        ar_condicionado: '独立空调',
        wifi: '高速专线 Wi-Fi',
        videoconferencia: '专业视频会议终端',
        notebook: '千兆网口 / 线缆',
      },
    },

    // Minhas Reservas
    myReservations: {
      title: '我的有效预约与历史记录',
      emptyText: '您当前暂无会议室预约或参会邀请。',
      checkIn: '现场签到',
      checkInConfirmed: '已签到入座',
      endMeeting: '提前结束',
      downloadIcs: '下载日历文件 (.ICS)',
      copyFormattedInvite: '复制格式化邀请函',
      editMinutes: '编辑会议纪要 / 议程',
      joinHybrid: '进入融合线上会议',
      conflictAlert: '与该会议室已存在的其他预约时间冲突。',
      minutesModalTitle: '会议纪要 / 企业议程记录',
      saveMinutesBtn: '保存会议纪要',
      savingMinutes: '保存中...',
      copyText: '复制纪要文本',
      copiedSuccess: '会议纪要已复制到剪贴板！',
    },

    // Modo Display de Porta (Totem)
    totem: {
      roomFree: '会议室当前空闲',
      roomOccupied: '会议室占用至 {time}',
      freeSpace: '随时可用空间',
      organizedBy: '预订发起人：',
      people: '人',
      remainingTime: '剩余时间',
      endMeetingNow: '提前结束 / 立即释放会议室',
      nextMeetingAt: '下一场会议安排于',
      noMoreToday: '今日该会议室暂无其他预约。',
      quickBook15: '快捷预订 (15分钟)',
      quickBook30: '快捷预订 (30分钟)',
      todaySchedule: '该会议室今日日程',
      noMeetingsToday: '今日暂无预订会议。',
      exitMode: '退出电子门牌模式',
      defaultLocation: '默认位置',
      defaultBranch: '总部大楼',
    },

    // Métricas
    metrics: {
      title: '今日会议室使用指标',
      confirmedBookings: '今日预约总数',
      totalHours: '今日预约总时长',
      coffeeBreak: '含茶歇会议',
      itSupport: '申请IT保障',
      hybridCount: '融合视频会议',
    },

    // Modais
    modals: {
      cancel: '取消',
      close: '关闭',
      saving: '保存中...',
      newVirtual: {
        title: '创建新虚拟会议室',
        name: '会议室名称 *',
        namePlaceholder: '例如：商务与销售室、每周全员例会...',
        category: '分类',
        categoryOptions: {
          geral: '通用 / 团队',
          setor: '业务部门',
          ti: 'IT与技术支持',
          diretoria: '高管 / 保密决策',
        },
        minRole: '最低访问权限',
        roleOptions: {
          todos: '全员开放',
          supervisor: '主管及以上',
          gerente: '经理及以上',
          admin: '仅系统管理员',
        },
        description: '会议室用途说明 (选填)',
        descPlaceholder: '说明会议室用途及参会指引...',
        submit: '创建虚拟会议室',
      },
      newPhysical: {
        title: '登记实体会议室',
        name: '会议室名称 *',
        namePlaceholder: '例如：1号会议室、总部学术报告厅...',
        company: '所属分公司 / 机构 *',
        capacity: '容纳人数',
        location: '具体位置 / 楼层',
        locationPlaceholder: '例如：2楼B座，前台旁',
        amenities: '配套设施与可用资源',
        submit: '登记会议室',
      },
      reservation: {
        title: '智能预订实体会议室',
        room: '选择会议室 *',
        subject: '会议主题 *',
        subjectPlaceholder: '例如：周度业绩指标对齐、季度财报汇报...',
        date: '会议日期 *',
        start: '开始时间 *',
        end: '结束时间 *',
        internalGuests: '内部参会人员 (已选 {count} 人)',
        bellNotification: '系统将自动发送站内铃铛通知',
        searchGuestPlaceholder: '按姓名或职务搜索同事...',
        inMeeting: '🔴 会议冲突',
        externalGuests: '外部访客 / 前台登记 (选填)',
        guestNamePlaceholder: '访客姓名',
        guestCompanyPlaceholder: '来访公司 / 供应商',
        guestDocPlaceholder: '身份证件号',
        hybridCall: '🔄 自动生成线上融合视频会议室 (Órbita Meet)',
        coffeeBreak: '申请茶水 / 茶歇保障服务',
        coffeePlaceholder: '例如：下午2点准备8人份矿泉水与热咖啡',
        itSupport: '申请现场 IT 技术支持',
        itPlaceholder: '例如：调试投影仪HDMI接口及备用笔记本',
        minutesPre: '预设会议议程 / 待讨论要点',
        minutesPlaceholder: '例如：\n1. 销售目标对齐与进度跟进\n2. 新采购流程宣贯\n3. 答疑与行动计划',
        notes: '其他说明备注',
        notesPlaceholder: '附加说明及参会注意事项...',
        submit: '确认预订并发送通知',
        confirming: '提交预订中...',
      },
      minutes: {
        title: '会议纪要与决议事项',
        instructions: '记录本次会议讨论要点、决策结论、行动项及负责人。参会人员均可查阅。',
        copyText: '复制纪要文本',
        copiedSuccess: '会议纪要已复制到剪贴板！',
        submit: '保存会议纪要',
      },
    },

    // Modal de Reserva
    modal: {
      title: '预约实体会议室',
      fieldRoom: '选择实体会议室',
      fieldTitle: '会议主题 / 议题',
      fieldTitlePlaceholder: '例如：月度业务指标复盘与决策...',
      fieldDate: '会议日期',
      fieldStartTime: '开始时间',
      fieldEndTime: '结束时间',
      fieldAttendeesCount: '参会人数',
      fieldAttendees: '邀请内网同事',
      fieldCoffee: '申请茶歇 / 饮品保障',
      fieldCoffeeNotes: '茶歇需求备注 (如咖啡、瓶装水、点心等)',
      fieldIt: '申请IT现场技术支持',
      fieldItNotes: '技术支持需求 (如投影连线、音响调试、远程连线等)',
      fieldHybrid: '自动创建线上融合视频会议室 (Órbita Meet)',
      fieldMinutes: '初始议程或会议讨论目标',
      btnConfirm: '提交并确认预约',
      confirming: '提交中...',
    },
  },
};

export function getVirtualRoomDisplay(
  room: { name: string; description?: string | null; slug?: string },
  t: (key: string) => string
): { name: string; description: string } {
  const norm = (room.name || '').toLowerCase();
  const slugNorm = (room.slug || '').toLowerCase();

  if (norm.includes('geral') || slugNorm.includes('geral')) {
    return {
      name: t('meetings.virtual.defaultRooms.geral.name'),
      desc: t('meetings.virtual.defaultRooms.geral.desc'),
    };
  }
  if (norm.includes('ti') || norm.includes('inova') || slugNorm.includes('ti')) {
    return {
      name: t('meetings.virtual.defaultRooms.ti.name'),
      desc: t('meetings.virtual.defaultRooms.ti.desc'),
    };
  }
  if (norm.includes('rh') || norm.includes('gente') || slugNorm.includes('rh')) {
    return {
      name: t('meetings.virtual.defaultRooms.rh.name'),
      desc: t('meetings.virtual.defaultRooms.rh.desc'),
    };
  }
  if (norm.includes('execut') || norm.includes('diret') || slugNorm.includes('diretoria')) {
    return {
      name: t('meetings.virtual.defaultRooms.diretoria.name'),
      desc: t('meetings.virtual.defaultRooms.diretoria.desc'),
    };
  }
  if (norm.includes('caf') || norm.includes('convi') || slugNorm.includes('cafe')) {
    return {
      name: t('meetings.virtual.defaultRooms.cafe.name'),
      desc: t('meetings.virtual.defaultRooms.cafe.desc'),
    };
  }

  return {
    name: room.name,
    desc: room.description || '',
  };
}
