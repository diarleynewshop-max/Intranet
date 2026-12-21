export const itTranslations = {
  pt: {
    title: 'TI & Suporte / Helpdesk',
    subtitle: 'Central de chamados técnicos, inventário de ativos corporativos e monitoramento de sistemas.',
    badge: 'Tecnologia da Informação',

    // Buttons
    openTicket: 'Abrir Chamado de TI',
    newAsset: 'Novo Ativo / Equipamento',

    // KPI Cards
    kpi: {
      openTickets: 'Chamados Abertos',
      waitingSupport: 'Aguardando atendimento',
      criticalTickets: 'Chamados Críticos',
      highPriority: 'Alta prioridade / Urgência',
      inUseAssets: 'Ativos em Uso',
      distributedDevices: 'Dispositivos distribuídos',
      generalStatus: 'Status Geral',
      allOperational: '100% Operacional',
      servicesOnline: 'Serviços online',
    },

    // Tabs
    tabs: {
      tickets: 'Chamados',
      dailyCustody: 'Controle Diário',
      assets: 'Inventário de Ativos',
      statusPage: 'Status dos Sistemas',
    },

    // Ticket Categories
    categories: {
      hardware: 'Hardware / Computador',
      software: 'Software / Programas',
      rede: 'Rede & Internet',
      email: 'E-mail Corporativo',
      impressora: 'Impressora / Periféricos',
      acessos: 'Acessos & Senhas',
      outros: 'Outros Assuntos',
    },

    // Priorities
    priorities: {
      baixa: 'Baixa',
      media: 'Média',
      alta: 'Alta',
      critica: 'Crítica / Urgente',
    },

    // Statuses
    statuses: {
      aberto: 'Aberto / Na Fila',
      em_atendimento: 'Em Atendimento',
      aguardando_usuario: 'Aguardando Usuário',
      resolvido: 'Resolvido & Concluído',
      cancelado: 'Cancelado',
    },

    // Asset Allocation
    allocation: {
      todos: 'Todos os Ativos',
      fixo: 'Equipamentos Fixos',
      compartilhado: 'Equipamentos Compartilhados',
    },

    // Asset Statuses
    assetStatuses: {
      disponivel: 'Disponível',
      em_uso: 'Em Uso',
      manutencao: 'Em Manutenção',
      descartado: 'Descartado / Baixado',
    },

    // Asset Types
    assetTypes: {
      notebook: 'Notebook / Laptop',
      desktop: 'Computador Desktop',
      monitor: 'Monitor / Tela',
      celular: 'Smartphone Corporativo',
      tablet: 'Tablet',
      impressora: 'Impressora / Multifuncional',
      rede: 'Equipamento de Rede',
      outro: 'Outro Periférico',
    },

    // System Status Page
    systemStatus: {
      operacional: 'Operacional',
      instavel: 'Degradação / Instabilidade',
      fora_do_ar: 'Interrupção / Fora do Ar',
      manutencao: 'Manutenção Programada',
    },

    // Ticket List & Filters
    ticketList: {
      searchPlaceholder: 'Buscar por protocolo, título ou solicitante...',
      filterAllCategories: 'Todas as Categorias',
      filterAllStatuses: 'Todos os Status',
      filterAll: 'Todos os Chamados',
      filterMine: 'Criados por Mim',
      filterAssigned: 'Atribuídos a Mim',
      emptyTitle: 'Nenhum chamado encontrado',
      emptyDesc: 'Tente alterar os filtros ou abra um novo chamado técnico de TI.',
      protocol: 'Chamado #{number}',
      slaEstimate: 'SLA estimado de resposta: {hours}h',
      slaBreached: 'SLA excedido',
      requester: 'Solicitante',
      technician: 'Técnico Responsável',
      unassigned: 'Aguardando Atribuição',
      openedAt: 'Aberto em',
      lastUpdate: 'Atualizado em',
      interact: 'Visualizar & Conversar',
    },

    // Ticket Modal / Chat
    ticketModal: {
      title: 'Atendimento do Chamado #{number}',
      detailsTitle: 'Informações do Chamado',
      descriptionTitle: 'Descrição Inicial do Problema',
      chatTitle: 'Histórico & Respostas',
      typeMessagePlaceholder: 'Digite sua mensagem para o suporte de TI...',
      send: 'Enviar Resposta',
      sending: 'Enviando...',
      changeStatus: 'Atualizar Status do Chamado:',
      rateService: 'Avaliar Atendimento',
      alreadyRated: 'Chamado avaliado com nota {rating}/5',
      company: 'Empresa / Unidade:',
      priority: 'Urgência:',
      category: 'Categoria:',
      status: 'Status Atual:',
    },

    // Rating Modal
    ratingModal: {
      title: 'Avaliação do Atendimento Técnico',
      subtitle: 'Sua avaliação nos ajuda a melhorar constantemente nosso suporte de TI.',
      scoreLabel: 'Como você avalia a resolução do seu chamado?',
      feedbackPlaceholder: 'Deixe um elogio, sugestão ou observação para a equipe de TI...',
      cancel: 'Agora Não',
      submit: 'Confirmar Avaliação',
      saving: 'Salvando...',
    },

    // New Ticket Modal
    newTicketModal: {
      title: 'Abertura de Chamado Técnico de TI',
      subtitle: 'Informe o problema com clareza para agilizarmos seu atendimento.',
      subject: 'Título do Problema *',
      subjectPlaceholder: 'Ex: Computador não liga após atualização do sistema',
      category: 'Categoria do Chamado *',
      priority: 'Nível de Urgência *',
      company: 'Empresa / Unidade de Atendimento *',
      description: 'Descrição Detalhada do Problema *',
      descriptionPlaceholder: 'Descreva detalhadamente o ocorrido, telas de erro, programas afetados e o que já foi feito...',
      cancel: 'Cancelar',
      submit: 'Registrar Chamado',
      submitting: 'Enviando Chamado...',
    },

    // Assets Inventory Tab
    assetsTab: {
      searchPlaceholder: 'Buscar por patrimônio, nome, modelo ou usuário...',
      emptyTitle: 'Nenhum ativo de TI encontrado',
      emptyDesc: 'Cadastre novos computadores e equipamentos corporativos.',
      tag: 'Patrimônio',
      name: 'Dispositivo',
      model: 'Marca / Modelo',
      serial: 'Nº Série',
      assignedTo: 'Usuário em Posse',
      notAssigned: 'Disponível em Estoque TI',
      actions: 'Ações',
      custodyTerm: 'Termo de Custódia',
      deleteAsset: 'Excluir Ativo',
      confirmDelete: 'Tem certeza que deseja excluir o dispositivo "{name}" ({tag}) do inventário?',
    },

    // New Asset Modal
    newAssetModal: {
      title: 'Cadastrar Novo Equipamento de TI',
      subtitle: 'Controle patrimonial de computadores, monitores e periféricos corporativos.',
      tag: 'Número de Patrimônio *',
      tagPlaceholder: 'Ex: PAT-2024-001',
      name: 'Nome do Dispositivo *',
      namePlaceholder: 'Ex: Notebook Dell Latitude 3420',
      type: 'Tipo de Ativo *',
      allocation: 'Modalidade de Uso *',
      model: 'Marca / Modelo',
      modelPlaceholder: 'Ex: Dell Latitude 3420 Core i5',
      serial: 'Número de Série / Service Tag',
      serialPlaceholder: 'Ex: 8XJ4KL2',
      company: 'Empresa / Unidade Proprietária *',
      assignedTo: 'Atribuir Imediatamente a Colaborador',
      noneAssigned: 'Nenhum (Disponível em estoque de TI)',
      cancel: 'Cancelar',
      submit: 'Salvar Dispositivo',
      submitting: 'Salvando Equipamento...',
    },

    // Status Page Tab
    statusPageTab: {
      title: 'Painel de Status dos Sistemas & Infraestrutura',
      subtitle: 'Monitoramento contínuo de disponibilidade e integridade dos serviços corporativos.',
      updateStatusTitle: 'Atualizar Status do Serviço',
      selectStatus: 'Novo Status:',
      incidentDetails: 'Mensagem de Incidente / Manutenção (Opcional):',
      incidentPlaceholder: 'Descreva a ocorrência ou previsão de normalização...',
      update: 'Salvar Status',
      updatedAt: 'Última verificação:',
    },
  },

  en: {
    title: 'IT & Support / Helpdesk',
    subtitle: 'Technical ticket center, corporate asset inventory, and system monitoring.',
    badge: 'Information Technology',

    // Buttons
    openTicket: 'Open IT Ticket',
    newAsset: 'New Asset / Device',

    // KPI Cards
    kpi: {
      openTickets: 'Open Tickets',
      waitingSupport: 'Awaiting support',
      criticalTickets: 'Critical Tickets',
      highPriority: 'High priority / Urgent',
      inUseAssets: 'Assets in Use',
      distributedDevices: 'Distributed devices',
      generalStatus: 'General Status',
      allOperational: '100% Operational',
      servicesOnline: 'Services online',
    },

    // Tabs
    tabs: {
      tickets: 'Tickets',
      dailyCustody: 'Daily Custody',
      assets: 'Asset Inventory',
      statusPage: 'System Status',
    },

    // Ticket Categories
    categories: {
      hardware: 'Hardware / Computer',
      software: 'Software / Applications',
      rede: 'Network & Internet',
      email: 'Corporate Email',
      impressora: 'Printers & Peripherals',
      acessos: 'Access & Passwords',
      outros: 'Other Inquiries',
    },

    // Priorities
    priorities: {
      baixa: 'Low',
      media: 'Medium',
      alta: 'High',
      critica: 'Critical / Urgent',
    },

    // Statuses
    statuses: {
      aberto: 'Open / In Queue',
      em_atendimento: 'In Progress',
      aguardando_usuario: 'Awaiting User',
      resolvido: 'Resolved & Closed',
      cancelado: 'Cancelled',
    },

    // Asset Allocation
    allocation: {
      todos: 'All Assets',
      fixo: 'Fixed Equipment',
      compartilhado: 'Shared Equipment',
    },

    // Asset Statuses
    assetStatuses: {
      disponivel: 'Available',
      em_uso: 'In Use',
      manutencao: 'In Maintenance',
      descartado: 'Disposed / Written Off',
    },

    // Asset Types
    assetTypes: {
      notebook: 'Notebook / Laptop',
      desktop: 'Desktop Computer',
      monitor: 'Monitor / Display',
      celular: 'Corporate Smartphone',
      tablet: 'Tablet',
      impressora: 'Printer / Copier',
      rede: 'Network Equipment',
      outro: 'Other Peripheral',
    },

    // System Status Page
    systemStatus: {
      operacional: 'Operational',
      instavel: 'Degraded Performance',
      fora_do_ar: 'Major Outage',
      manutencao: 'Scheduled Maintenance',
    },

    // Ticket List & Filters
    ticketList: {
      searchPlaceholder: 'Search by protocol, title, or requester...',
      filterAllCategories: 'All Categories',
      filterAllStatuses: 'All Statuses',
      filterAll: 'All Tickets',
      filterMine: 'Created by Me',
      filterAssigned: 'Assigned to Me',
      emptyTitle: 'No tickets found',
      emptyDesc: 'Try adjusting your filters or open a new IT technical ticket.',
      protocol: 'Ticket #{number}',
      slaEstimate: 'Estimated SLA response: {hours}h',
      slaBreached: 'SLA exceeded',
      requester: 'Requester',
      technician: 'Assigned Technician',
      unassigned: 'Awaiting Assignment',
      openedAt: 'Opened on',
      lastUpdate: 'Updated on',
      interact: 'View & Chat',
    },

    // Ticket Modal / Chat
    ticketModal: {
      title: 'Ticket #{number} Support',
      detailsTitle: 'Ticket Details',
      descriptionTitle: 'Initial Problem Description',
      chatTitle: 'History & Technical Replies',
      typeMessagePlaceholder: 'Type your message or technical update...',
      send: 'Send Reply',
      sending: 'Sending...',
      changeStatus: 'Update Ticket Status:',
      rateService: 'Rate Support',
      alreadyRated: 'Ticket rated with score {rating}/5',
      company: 'Company / Branch:',
      priority: 'Priority:',
      category: 'Category:',
      status: 'Current Status:',
    },

    // Rating Modal
    ratingModal: {
      title: 'Technical Support Rating',
      subtitle: 'Your rating helps us continually improve IT support.',
      scoreLabel: 'How do you rate the resolution of your ticket?',
      feedbackPlaceholder: 'Leave a compliment, suggestion, or feedback for the IT team...',
      cancel: 'Not Now',
      submit: 'Submit Rating',
      saving: 'Saving...',
    },

    // New Ticket Modal
    newTicketModal: {
      title: 'Open IT Technical Support Ticket',
      subtitle: 'State the issue clearly so we can prioritize and resolve it quickly.',
      subject: 'Issue Summary *',
      subjectPlaceholder: 'Ex: Computer will not boot after system update',
      category: 'Issue Category *',
      priority: 'Urgency Level *',
      company: 'Branch / Company Unit *',
      description: 'Detailed Problem Description *',
      descriptionPlaceholder: 'Detail what occurred, error dialogs, affected programs, and steps already tried...',
      cancel: 'Cancel',
      submit: 'Submit Ticket',
      submitting: 'Submitting Ticket...',
    },

    // Assets Inventory Tab
    assetsTab: {
      searchPlaceholder: 'Search by asset tag, name, model, or user...',
      emptyTitle: 'No IT assets found',
      emptyDesc: 'Register new computers and corporate equipment.',
      tag: 'Asset Tag',
      name: 'Device Name',
      model: 'Brand / Model',
      serial: 'Serial No.',
      assignedTo: 'Assigned User',
      notAssigned: 'Available in IT Stock',
      actions: 'Actions',
      custodyTerm: 'Custody Term',
      deleteAsset: 'Delete Asset',
      confirmDelete: 'Are you sure you want to delete device "{name}" ({tag}) from the inventory?',
    },

    // New Asset Modal
    newAssetModal: {
      title: 'Register New IT Equipment',
      subtitle: 'Asset tracking for computers, monitors, and corporate peripherals.',
      tag: 'Asset Tag Number *',
      tagPlaceholder: 'Ex: PAT-2024-001',
      name: 'Device Name *',
      namePlaceholder: 'Ex: Dell Latitude 3420 Laptop',
      type: 'Asset Type *',
      allocation: 'Allocation Mode *',
      model: 'Brand / Model',
      modelPlaceholder: 'Ex: Dell Latitude 3420 Core i5',
      serial: 'Serial Number / Service Tag',
      serialPlaceholder: 'Ex: 8XJ4KL2',
      company: 'Owning Company / Branch *',
      assignedTo: 'Assign Directly to Employee',
      noneAssigned: 'None (Available in IT inventory)',
      cancel: 'Cancel',
      submit: 'Save Device',
      submitting: 'Saving Device...',
    },

    // Status Page Tab
    statusPageTab: {
      title: 'Systems & Infrastructure Status Dashboard',
      subtitle: 'Continuous monitoring of corporate services, networks, and server health.',
      updateStatusTitle: 'Update Service Status',
      selectStatus: 'New Status:',
      incidentDetails: 'Incident / Maintenance Message (Optional):',
      incidentPlaceholder: 'Describe the issue or estimated restoration time...',
      update: 'Save Status',
      updatedAt: 'Last checked:',
    },
  },

  zh: {
    title: 'IT 运维与技术支持工单',
    subtitle: '技术工单中心、企业固定资产盘点及系统健康监控平台。',
    badge: '信息技术部',

    // Buttons
    openTicket: '创建 IT 工单',
    newAsset: '录入新 IT 资产',

    // KPI Cards
    kpi: {
      openTickets: '待处理工单',
      waitingSupport: '等待技术排队响应',
      criticalTickets: '严重紧急工单',
      highPriority: '最高优先级 / 紧急',
      inUseAssets: '在用资产设备',
      distributedDevices: '已领用并在账设备',
      generalStatus: '服务运行大盘',
      allOperational: '100% 运行正常',
      servicesOnline: '所有系统在线',
    },

    // Tabs
    tabs: {
      tickets: '工单中心',
      dailyCustody: '日常领用交接',
      assets: 'IT 资产台账',
      statusPage: '系统运行状态',
    },

    // Ticket Categories
    categories: {
      hardware: '硬件故障 / 电脑主机',
      software: '办公软件 / 系统应用',
      rede: '网络连接 & Wi-Fi',
      email: '企业邮箱故障',
      impressora: '打印机 & 外设设备',
      acessos: '账号权限 & 密码重置',
      outros: '其他综合事项',
    },

    // Priorities
    priorities: {
      baixa: '低',
      media: '中',
      alta: '高',
      critica: '紧急 / 严重',
    },

    // Statuses
    statuses: {
      aberto: '已提交 / 排队中',
      em_atendimento: '技术处理中',
      aguardando_usuario: '等待用户反馈',
      resolvido: '已解决并结单',
      cancelado: '已取消',
    },

    // Asset Allocation
    allocation: {
      todos: '全部资产类型',
      fixo: '固定领用资产',
      compartilhado: '公共公用设备',
    },

    // Asset Statuses
    assetStatuses: {
      disponivel: '在库空闲',
      em_uso: '在用领用中',
      manutencao: '维修维护中',
      descartado: '已报废 / 下线',
    },

    // Asset Types
    assetTypes: {
      notebook: '便携笔记本电脑',
      desktop: '台式电脑主机',
      monitor: '独立显示器',
      celular: '工作手机',
      tablet: '平板电脑',
      impressora: '办公打印机',
      rede: '网络交换机/路由',
      outro: '其他办公外设',
    },

    // System Status Page
    systemStatus: {
      operacional: '运行正常',
      instavel: '性能劣化 / 偶发异常',
      fora_do_ar: '服务中断 / 停机',
      manutencao: '计划停机维护',
    },

    // Ticket List & Filters
    ticketList: {
      searchPlaceholder: '搜索工单编号、问题主题或申请人...',
      filterAllCategories: '全部问题类别',
      filterAllStatuses: '全部工单状态',
      filterAll: '全部工单',
      filterMine: '我提交的工单',
      filterAssigned: '指派给我的工单',
      emptyTitle: '暂无匹配工单记录',
      emptyDesc: '请调整筛选条件，或创建新的 IT 运维支持工单。',
      protocol: '工单号 #{number}',
      slaEstimate: '预计响应 SLA: {hours} 小时',
      slaBreached: '已超过 SLA 响应时限',
      requester: '申请人',
      technician: '负责工程师',
      unassigned: '等待主管分配',
      openedAt: '创建时间',
      lastUpdate: '更新时间',
      interact: '查看详情与沟通',
    },

    // Ticket Modal / Chat
    ticketModal: {
      title: '工单详情与处理进展 #{number}',
      detailsTitle: '工单信息详情',
      descriptionTitle: '用户问题初始描述',
      chatTitle: '处理记录与交互留言',
      typeMessagePlaceholder: '输入给 IT 运维人员的留言或处理说明...',
      send: '发送留言',
      sending: '发送中...',
      changeStatus: '更新工单状态：',
      rateService: '评价本次服务',
      alreadyRated: '用户已评星：{rating}/5 星',
      company: '所属公司 / 门店：',
      priority: '紧急程度：',
      category: '问题类别：',
      status: '当前状态：',
    },

    // Rating Modal
    ratingModal: {
      title: 'IT 技术支持服务满意度评价',
      subtitle: '您的打分有助于我们持续改善企业 IT 运维服务品质。',
      scoreLabel: '您对本次工单处理结果与效率满意吗？',
      feedbackPlaceholder: '输入对本次运维工程师的表扬、意见或改进建议...',
      cancel: '稍后再评',
      submit: '提交评价',
      saving: '正在提交...',
    },

    // New Ticket Modal
    newTicketModal: {
      title: '提交 IT 运维技术支持工单',
      subtitle: '请尽可能详尽填写故障现象，以便运维团队快速定位解决。',
      subject: '故障摘要 / 简短标题 *',
      subjectPlaceholder: '例如：系统升级后电脑黑屏无法进入桌面',
      category: '故障分类 *',
      priority: '紧急程度 *',
      company: '所属公司主体 / 分支机构 *',
      description: '故障详细描述 *',
      descriptionPlaceholder: '请详细描述发生经过、报错弹窗提示、受影响的办公软件及已尝试的操作...',
      cancel: '取消',
      submit: '立即提交工单',
      submitting: '正在创建工单...',
    },

    // Assets Inventory Tab
    assetsTab: {
      searchPlaceholder: '搜索资产编码、设备名称、型号或使用人员...',
      emptyTitle: '暂无资产设备记录',
      emptyDesc: '请点击右上角录入企业电脑及办公 IT 设备。',
      tag: '资产编号',
      name: '设备名称',
      model: '品牌规格型号',
      serial: '出厂序列号 (S/N)',
      assignedTo: '当前领用人',
      notAssigned: '在库闲置备用',
      actions: '操作',
      custodyTerm: '签署交接单',
      deleteAsset: '移除资产',
      confirmDelete: '确定要从 IT 资产台账中彻底移除设备“{name}”({tag})吗？',
    },

    // New Asset Modal
    newAssetModal: {
      title: '录入新 IT 硬件设备',
      subtitle: '登记并跟踪企业电脑、显示器与外设设备的资产全生命周期。',
      tag: '固定资产编码 *',
      tagPlaceholder: '例如：PAT-2024-001',
      name: '设备描述名称 *',
      namePlaceholder: '例如：戴尔 Latitude 3420 笔记本',
      type: '设备分类 *',
      allocation: '使用模式 *',
      model: '品牌与型号',
      modelPlaceholder: '例如：Dell Latitude 3420 i5/16G/512G',
      serial: '出厂序列号 (Service Tag)',
      serialPlaceholder: '例如：8XJ4KL2',
      company: '资产所属公司主体 *',
      assignedTo: '直接分配领用员工',
      noneAssigned: '暂不分配（存入 IT 备件库）',
      cancel: '取消',
      submit: '保存资产台账',
      submitting: '正在保存...',
    },

    // Status Page Tab
    statusPageTab: {
      title: 'IT 系统与基础设施运行监控大盘',
      subtitle: '实时监控企业核心服务、局域网链路与服务器运行可用性。',
      updateStatusTitle: '修改服务状态',
      selectStatus: '服务健康等级：',
      incidentDetails: '故障或维护说明内容（选填）：',
      incidentPlaceholder: '说明故障原因、当前影响范围或预计恢复时间...',
      update: '保存状态更新',
      updatedAt: '最后监测同步：',
    },
  },
} as const;

/**
 * Dynamic helper to translate pre-seeded or default IT ticket titles
 */
export function getTicketTitleDisplay(title: string, t: (key: string) => string, lang: string): string {
  if (lang === 'pt') return title;

  const lower = title.toLowerCase();
  if (lower.includes('impressora') || lower.includes('printer')) {
    return lang === 'zh' ? '财务部热敏打印机离线不打单' : 'Finance department printer offline';
  }
  if (lower.includes('internet') || lower.includes('rede') || lower.includes('wi-fi')) {
    return lang === 'zh' ? '办公室 Wi-Fi 网络经常中断掉线' : 'Office Wi-Fi frequently disconnecting';
  }
  if (lower.includes('email') || lower.includes('e-mail')) {
    return lang === 'zh' ? 'Outlook 无法同步最新收件箱邮件' : 'Outlook unable to sync corporate inbox';
  }
  if (lower.includes('computador') || lower.includes('notebook') || lower.includes('tela')) {
    return lang === 'zh' ? '办公电脑开机蓝屏无法启动' : 'Computer bluescreen on boot';
  }
  if (lower.includes('senha') || lower.includes('acesso')) {
    return lang === 'zh' ? '重置 ERP 业务系统登录密码' : 'Reset ERP system access password';
  }

  return title;
}
