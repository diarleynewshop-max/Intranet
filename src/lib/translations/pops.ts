export const popsTranslations = {
  pt: {
    title: 'Normas, Checklists & Procedimentos de Loja',
    subtitle: 'Consulte as diretrizes oficiais de abertura de loja, operação de caixa, recebimento de mercadorias e segurança. Declare sua leitura com assinatura digital obrigatória.',
    badge: 'Procedimentos Operacionais Padrão (POPs)',
    accessAllBadge: 'Acesso de Todos os Colaboradores',
    mySignedPops: 'Meus POPs Assinados',
    ofProcedures: 'de {total} procedimento{plural}',
    searchPlaceholder: 'Buscar POP por código, título, caixa, estoque, regras...',

    // Categorias
    allCategories: 'Todas as Áreas / Categorias',
    categories: {
      operacoes: 'Operações & Loja',
      lojas: 'Frente de Caixa & Estoque',
      ti: 'TI & Segurança Digital',
      rh: 'Gente & Gestão (RH)',
      seguranca: 'Segurança do Trabalho & EPIs',
      financeiro: 'Financeiro & Controladoria',
      logistica: 'Logística & Frota',
    },

    // Status
    status: {
      all: 'Todos os Status',
      signed: 'Assinados por Mim ✅',
      pending: 'Pendentes de Assinatura ✍️',
    },

    newPopBtn: 'Novo POP',
    filterByStore: 'Filtrar por Loja:',
    allStores: 'Todas as Lojas',

    // Cards
    card: {
      mandatory: 'Obrigatório',
      signed: 'Assinado',
      pending: 'Pendente',
      roleLevel: 'Nível {role}+',
      signaturesInTeam: '{count} assinatura{plural} na equipe',
      attachmentsCount: '{count} anexo{plural}',
      restricted: 'Restrito ao seu Cargo/Loja',
      openDetailsSigned: 'Abrir Detalhes & Assinatura',
      openToSign: 'Ler & Assinar POP',
      editTooltip: 'Editar POP',
      deleteTooltip: 'Excluir POP',
      defaultSummary: 'Clique para abrir o procedimento operacional completo com instruções, anexos e checklists.',
      confirmDelete: 'Deseja realmente excluir este Procedimento Operacional Padrão?',
      deleteSuccess: 'POP excluído com sucesso.',
    },

    // Leitor
    readerModal: {
      version: 'Versão {version}',
      applicableStores: 'Lojas Aplicáveis',
      applicablePositions: 'Cargos Abrangidos',
      minRole: 'Nível Mínimo',
      allStores: '🌐 Todas as Lojas e Unidades',
      allPositions: '👥 Todos os Colaboradores',
      contentSection: 'Conteúdo & Procedimento Operacional Detalhado:',
      noContent: 'Procedimento sem conteúdo de texto adicional.',
      attachmentsSection: 'Documentos & Anexos do POP',
      officialManual: 'Manual Oficial (.pdf)',
      signedTitle: 'Leitura & Ciência Declaradas',
      signedAt: 'Assinado em {date} às {time}',
      mandatorySignatureTitle: 'Assinatura Obrigatória',
      mandatorySignatureDesc: 'Ao assinar, você declara ter lido, compreendido e concordado com as diretrizes deste POP.',
      signDigitallyBtn: 'Assinar Procedimento Digitalmente',
      signedTeamListTitle: 'Colaboradores que Assinaram este POP ({count})',
      noSignaturesYet: 'Nenhum colaborador assinou este POP até o momento.',
    },

    // Assinatura
    signModal: {
      tag: 'Termo de Ciência & Assinatura Digital',
      codePrefix: 'Código: {code} • Versão {version}',
      statement: 'Eu, {name}, declaro que li, compreendi e assumo o compromisso de aplicar integralmente os padrões descritos neste Procedimento Operacional Padrão.',
      savedSignatureTitle: 'Sua Assinatura Digital Salva:',
      useSavedBtn: 'Usar Esta Assinatura',
      signing: 'Assinando...',
      orDrawNew: 'Ou desenhe uma nova assinatura abaixo:',
      drawTitle: 'Desenhe sua Assinatura:',
      successAlert: '✍️ Assinatura e termo de ciência registrados com sucesso no sistema!',
    },

    // Admin
    adminModal: {
      newTitle: 'Criar Novo POP',
      editTitle: 'Editar Procedimento Operacional',
      codeLabel: 'Código do POP *',
      codePlaceholder: 'Ex: POP-CX-005',
      categoryLabel: 'Área / Categoria',
      versionLabel: 'Versão',
      titleLabel: 'Título do Procedimento *',
      titlePlaceholder: 'Ex: Checklist de Fechamento do Caixa e Sangrias',
      restrictionTitle: 'Restrição por Loja e Nível de Acesso',
      targetStoresLabel: 'Lojas que podem ver este POP:',
      minRoleLabel: 'Nível de Cargo Mínimo:',
      summaryLabel: 'Resumo Rápido',
      summaryPlaceholder: 'Explicação breve das diretrizes...',
      contentLabel: 'Conteúdo & Instruções Detalhadas',
      contentPlaceholder: 'Descreva passo a passo o procedimento, regras de segurança, prazos e responsabilidades...',
      attachmentsTitle: 'Adicionar Anexos ao POP',
      attachmentsSub: 'PDFs, Manuais, Imagens ou Modelos',
      uploadBtn: 'Subir Anexo',
      uploading: 'Enviando...',
      btnCancel: 'Cancelar',
      btnSave: 'Publicar POP',
      saving: 'Salvando...',
      updateSuccess: 'POP atualizado com sucesso!',
      createSuccess: '🎉 Novo Procedimento Operacional Padrão publicado!',
    },
  },

  en: {
    title: 'Store Operating Procedures, Checklists & Rules',
    subtitle: 'Consult official procedures for store opening, cashier operation, inventory reception, and safety guidelines. Confirm your reading with a mandatory digital signature.',
    badge: 'Standard Operating Procedures (SOPs)',
    accessAllBadge: 'Open to All Employees',
    mySignedPops: 'My Signed SOPs',
    ofProcedures: 'of {total} procedure{plural}',
    searchPlaceholder: 'Search SOP by code, title, cashier, warehouse, rules...',

    // Categories
    allCategories: 'All Areas / Categories',
    categories: {
      operacoes: 'Store Operations',
      lojas: 'Front Cashier & Stock',
      ti: 'IT & Digital Security',
      rh: 'People & HR',
      seguranca: 'Work Safety & PPE',
      financeiro: 'Finance & Controlling',
      logistica: 'Logistics & Fleet',
    },

    // Status
    status: {
      all: 'All Statuses',
      signed: 'Signed by Me ✅',
      pending: 'Pending Signature ✍️',
    },

    newPopBtn: 'New SOP',
    filterByStore: 'Filter by Store:',
    allStores: 'All Stores',

    // Cards
    card: {
      mandatory: 'Mandatory',
      signed: 'Signed',
      pending: 'Pending',
      roleLevel: 'Level {role}+',
      signaturesInTeam: '{count} team signature{plural}',
      attachmentsCount: '{count} attachment{plural}',
      restricted: 'Restricted to your Role/Store',
      openDetailsSigned: 'View Details & Signature',
      openToSign: 'Read & Sign SOP',
      editTooltip: 'Edit SOP',
      deleteTooltip: 'Delete SOP',
      defaultSummary: 'Click to open full operating procedure with instructions, attachments, and checklists.',
      confirmDelete: 'Are you sure you want to delete this Standard Operating Procedure?',
      deleteSuccess: 'SOP successfully deleted.',
    },

    // Reader
    readerModal: {
      version: 'Version {version}',
      applicableStores: 'Applicable Stores',
      applicablePositions: 'Covered Roles',
      minRole: 'Minimum Role Level',
      allStores: '🌐 All Stores and Branches',
      allPositions: '👥 All Employees',
      contentSection: 'Detailed Operating Content & Guidelines:',
      noContent: 'Procedure has no additional text content.',
      attachmentsSection: 'SOP Documents & Attachments',
      officialManual: 'Official Manual (.pdf)',
      signedTitle: 'Reading & Acknowledgment Confirmed',
      signedAt: 'Signed on {date} at {time}',
      mandatorySignatureTitle: 'Mandatory Signature',
      mandatorySignatureDesc: 'By signing, you confirm that you have read, understood, and agreed to follow these standard guidelines.',
      signDigitallyBtn: 'Sign Procedure Digitally',
      signedTeamListTitle: 'Team Members Who Signed this SOP ({count})',
      noSignaturesYet: 'No team members have signed this SOP yet.',
    },

    // Signature
    signModal: {
      tag: 'Acknowledgment & Digital Signature',
      codePrefix: 'Code: {code} • Version {version}',
      statement: 'I, {name}, declare that I have read, understood, and commit to fully applying the standards described in this Standard Operating Procedure.',
      savedSignatureTitle: 'Your Saved Digital Signature:',
      useSavedBtn: 'Use This Signature',
      signing: 'Signing...',
      orDrawNew: 'Or draw a new signature below:',
      drawTitle: 'Draw Your Signature:',
      successAlert: '✍️ Signature and acknowledgment successfully registered in the system!',
    },

    // Admin
    adminModal: {
      newTitle: 'Create New SOP',
      editTitle: 'Edit Standard Operating Procedure',
      codeLabel: 'SOP Code *',
      codePlaceholder: 'E.g., SOP-CX-005',
      categoryLabel: 'Area / Category',
      versionLabel: 'Version',
      titleLabel: 'Procedure Title *',
      titlePlaceholder: 'E.g., Cashier Closing & Cash Drop Checklist',
      restrictionTitle: 'Store & Role Level Restrictions',
      targetStoresLabel: 'Stores allowed to see this SOP:',
      minRoleLabel: 'Minimum Role Level:',
      summaryLabel: 'Quick Summary',
      summaryPlaceholder: 'Brief explanation of guidelines...',
      contentLabel: 'Detailed Content & Instructions',
      contentPlaceholder: 'Describe step-by-step procedure, safety guidelines, deadlines, and responsibilities...',
      attachmentsTitle: 'Add Attachments to SOP',
      attachmentsSub: 'PDFs, Manuals, Images, or Templates',
      uploadBtn: 'Upload File',
      uploading: 'Uploading...',
      btnCancel: 'Cancel',
      btnSave: 'Publish SOP',
      saving: 'Saving...',
      updateSuccess: 'SOP updated successfully!',
      createSuccess: '🎉 New Standard Operating Procedure published!',
    },
  },

  zh: {
    title: '门店标准作业程序、规范与自查清单 (SOP/POP)',
    subtitle: '查阅开闭店准则、收银结账规范、物流收货验收标准及安全生产条例。请认真阅读并依法完成强制电子签名确认。',
    badge: '标准作业程序 (SOP / POP)',
    accessAllBadge: '全体在岗员工均可查阅',
    mySignedPops: '我已完成签署的规程',
    ofProcedures: '/ 共 {total} 项作业规程',
    searchPlaceholder: '通过编号、标题、收银、仓储理货、管理准则进行搜索...',

    // Categorias
    allCategories: '全部分类与业务板块',
    categories: {
      operacoes: '门店一线营运',
      lojas: '收银结算与后仓',
      ti: 'IT 与网络信息安全',
      rh: '人力资源与组织管理',
      seguranca: '安全生产与劳保防护',
      financeiro: '财务核算与审计内控',
      logistica: '物流仓储与车队配送',
    },

    // Status
    status: {
      all: '全部签署状态',
      signed: '本人已签署 ✅',
      pending: '待我签署 ✍️',
    },

    newPopBtn: '新建标准规程',
    filterByStore: '按所属门店筛选：',
    allStores: '全部门店机构',

    // Cards
    card: {
      mandatory: '全员必修 / 强制签署',
      signed: '已签署',
      pending: '待签署',
      roleLevel: '{role} 及以上',
      signaturesInTeam: '团队共 {count} 人签署',
      attachmentsCount: '{count} 份附件',
      restricted: '您的岗位或所在门店无权查阅',
      openDetailsSigned: '查阅规程及签字凭证',
      openToSign: '阅读并完成合规签署',
      editTooltip: '编辑规程',
      deleteTooltip: '删除规程',
      defaultSummary: '点击查阅完整标准作业程序、操作步骤说明、附件手册及自查清单。',
      confirmDelete: '确定要彻底删除此项标准作业程序 (SOP) 吗？',
      deleteSuccess: '规程已成功删除。',
    },

    // Leitor
    readerModal: {
      version: '版本号 {version}',
      applicableStores: '适用门店',
      applicablePositions: '适用岗位',
      minRole: '最低职级要求',
      allStores: '🌐 全部门店与分支机构',
      allPositions: '👥 全体在职员工',
      contentSection: '标准作业规程详细细则与操作步骤：',
      noContent: '本项规程暂无更多文字细则。',
      attachmentsSection: '规程附录与制度文档',
      officialManual: '官方制度规范手册 (.pdf)',
      signedTitle: '已阅读并郑重确认签署',
      signedAt: '签署时间：{date} {time}',
      mandatorySignatureTitle: '强制合规签署',
      mandatorySignatureDesc: '签署本文件即代表您已完整阅读、透彻理解并承诺在日常作业中严格遵守本规程准则。',
      signDigitallyBtn: '立即在线完成数字签名',
      signedTeamListTitle: '已签署本规程的员工列表 ({count})',
      noSignaturesYet: '暂无员工签署记录。',
    },

    // Assinatura
    signModal: {
      tag: '合规知悉确认函与数字签名',
      codePrefix: '规程编号：{code} • 版本：{version}',
      statement: '本人【{name}】郑重声明：已认真阅读、完全理解并承诺在工作中坚决贯彻执行本《标准作业规程》的各项操作要求与责任准则。',
      savedSignatureTitle: '系统保存的本人签名印鉴：',
      useSavedBtn: '使用已存签名',
      signing: '正在提交签名...',
      orDrawNew: '或者在下方手写板重新书写签名：',
      drawTitle: '请在下方手写板亲笔签字：',
      successAlert: '✍️ 签名确认已成功登记并永久归档至合规系统！',
    },

    // Admin
    adminModal: {
      newTitle: '新建标准作业规程 (SOP / POP)',
      editTitle: '编辑标准作业规程',
      codeLabel: '规程编号 *',
      codePlaceholder: '例如：POP-CX-005',
      categoryLabel: '所属专业专区',
      versionLabel: '版本号',
      titleLabel: '规程名称 *',
      titlePlaceholder: '例如：收银台日终盘点与防损交接标准规范',
      restrictionTitle: '适用门店与岗位准入控制',
      targetStoresLabel: '受控可见门店：',
      minRoleLabel: '最低准入职级：',
      summaryLabel: '核心要点概述',
      summaryPlaceholder: '简明阐述规程核心要旨与目的...',
      contentLabel: '详细规程正文与操作指引',
      contentPlaceholder: '按序描述操作细则、安全规范、作业节点与责任分工...',
      attachmentsTitle: '上传规程附录文件',
      attachmentsSub: '支持 PDF 手册、操作截图或表格模板',
      uploadBtn: '选择本地文件',
      uploading: '正在上传...',
      btnCancel: '取消',
      btnSave: '发布规程',
      saving: '正在发布...',
      updateSuccess: '标准规程已更新！',
      createSuccess: '🎉 新标准作业程序发布成功！',
    },
  },
};

export function getProcedureDisplay(
  pop: { code?: string; title: string; summary?: string | null; content?: string | null },
  t: (key: string) => string,
  lang: string
) {
  if (lang === 'zh') {
    const code = (pop.code || '').toUpperCase();
    const titleNorm = (pop.title || '').toLowerCase();

    if (code.includes('POP-OP-001') || titleNorm.includes('abertura') || titleNorm.includes('fechamento')) {
      return {
        title: '门店日常开店准备与闭店巡查作业规程',
        summary: '实体门店物理防损、安防报警系统撤布防、收银钱箱分发、灯光能耗管控及日终闭店巡检自查清单。',
        content: `1. 目的与宗旨：规范各分店晨间开店与夜间闭店标准流程，切实保障企业资产完整与员工人身安全。
2. 晨间开店程序（正式营业前30分钟）：
   - 使用个人专属密码解除安防入侵警报系统。
   - 进行外围防损巡视，仔细检查玻璃橱窗、卷帘门锁具是否完好无损。
   - 开启营业大厅照明灯组及新风空调温控系统。
   - 将备用金钱箱安全交接给各收银机台值班员。
3. 夜间闭店程序（营业结束后）：
   - 确认卖场、试衣间及公共卫生间无滞留顾客。
   - 执行日终结账防损缴款（日结平账），关闭收银台POS主机电源。
   - 逐一检查并锁闭所有消防应急安全门及仓库通道。
   - 启动防盗报警监控联动系统（CFTV及红外布防）。`,
      };
    }

    if (code.includes('POP-CX-004') || titleNorm.includes('recebimento') || titleNorm.includes('mercadorias')) {
      return {
        title: '货物入库验收、破损处理与先进先出操作手册',
        summary: '采购订单核对、发票单据比对、箱件清点称重、保质期抽验（PEPS/先进先出）及破损短少异常即时上报流程。',
        content: `1. 目的：确保物流仓储调拨及厂商送货验收的库存账实绝对相符。
2. 实物核对验收流程：
   - 核对发票税单编号是否与系统采购订单（PO）完全一致。
   - 逐箱清点到货件数，查验物流封签与防拆扎带是否完整。
   - 按品类抽样检验生产批号、有效期（严格执行先进先出标准）。
3. 破损与异常处理准则：
   - 如发现货物外箱破损、变质或少件，必须立即在货运签收回单上拍照批注。
   - 2小时内在 ERP 数字化系统中完成异常登记与报损申请。`,
      };
    }

    if (code.includes('POP-TI-009') || titleNorm.includes('seguran') || titleNorm.includes('senhas')) {
      return {
        title: '企业网络与信息安全防范、密码策略及终端规范',
        summary: '办公终端锁屏规范、账户强密码策略、商业机密与客户隐私保护及企业数字化系统安全使用守则。',
        content: `1. 账号与密码安全策略：
   - 密码长度不得少于8位，且必须包含大小写字母、数字和特殊字符组合。
   - 严禁借用、外借或向他人透露内网个人登录凭据。
2. 办公终端离席锁屏要求：
   - 离开工位时必须立即按下 Win + L 锁闭电脑屏幕，杜绝未授权访问。
3. 核心商业机密保护：
   - 严禁通过外部非加密个人聊天工具传输公司客户名册、财务报表或经营流水。`,
      };
    }
  }

  if (lang === 'en') {
    const code = (pop.code || '').toUpperCase();
    const titleNorm = (pop.title || '').toLowerCase();

    if (code.includes('POP-OP-001') || titleNorm.includes('abertura') || titleNorm.includes('fechamento')) {
      return {
        title: 'Store Opening & Closing Standard Operating Procedure',
        summary: 'Mandatory guidelines for physical security, alarm checks, cashier drawers, lighting controls, and store opening checklist.',
        content: `1. OBJECTIVE: Standardize opening and closing branch routines to ensure asset security and staff safety.
2. OPENING (30 min before store opens):
   - Deactivate security alarm using individual personal code.
   - Perform perimeter patrol and inspect windows, doors, and showcases.
   - Turn on sales floor lighting and air conditioning systems.
   - Hand over cash drawers and starting change to designated cashier operators.
3. CLOSING (After closing to customers):
   - Verify no customers remain inside the store premises.
   - Perform final cash drop and register closing balances.
   - Verify all emergency exits and warehouse doors are securely locked.
   - Arm security alarm and CCTV recording systems.`,
      };
    }

    if (code.includes('POP-CX-004') || titleNorm.includes('recebimento') || titleNorm.includes('mercadorias')) {
      return {
        title: 'Goods Reception, Inspection & Breakage Protocol Manual',
        summary: 'Step-by-step invoice verification, volume counting, weighing, and immediate reporting of damaged or missing items.',
        content: `1. OBJECTIVE: Ensure stock accuracy when receiving and checking items delivered by distribution centers or vendors.
2. PHYSICAL INSPECTION:
   - Compare invoice number with purchase order in the system.
   - Count physical packages and inspect seals integrity.
   - Inspect batch numbers and expiry dates (FIFO rule).
3. BREAKAGE PROTOCOL:
   - In case of damage or missing units, note details on delivery receipt and photograph packages.
   - Register items in system immediately with corresponding discrepancy notes.`,
      };
    }

    if (code.includes('POP-TI-009') || titleNorm.includes('seguran') || titleNorm.includes('senhas')) {
      return {
        title: 'Information Security Policy, Passwords & Access Control',
        summary: 'Screen lock rules, password complexity, data confidentiality, and corporate systems acceptable use policy.',
        content: `1. PASSWORD GUIDELINES:
   - Minimum 8 characters containing uppercase, lowercase, numbers, and symbols.
   - Strictly forbidden to share credentials with fellow employees.
2. WORKSTATION LOCK:
   - When stepping away from desk, press Win + L immediately.
3. CONFIDENTIALITY:
   - Customer and financial data must never be transmitted through personal chat apps or external emails.`,
      };
    }
  }

  return {
    title: pop.title,
    summary: pop.summary,
    content: pop.content,
  };
}
