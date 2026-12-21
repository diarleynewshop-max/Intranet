export const benefitsTranslations = {
  pt: {
    title: 'Benefícios Corporativos & Reembolsos',
    subtitle: 'Confira seus benefícios ativos, solicite novas adesões com regras de CCT e envie comprovantes de despesas para reembolso.',
    badge: 'Benefícios & Qualidade de Vida',

    // Tabs
    tabs: {
      myBenefits: 'Meus Benefícios',
      catalog: 'Catálogo & Adesão',
      reimbursements: 'Reembolsos',
      requests: 'Solicitações',
      rhManagement: 'Gestão RH',
    },

    // RH Sub-tabs
    rhSubTabs: {
      requests: 'Solicitações de Adesão',
      catalog: 'Catálogo de Benefícios',
      assignments: 'Atribuições por Colaborador',
    },

    // Categories
    categories: {
      todas: 'Todas as Categorias',
      alimentacao: 'Alimentação & Refeição',
      transporte: 'Transporte & Mobilidade',
      saude: 'Saúde & Medicina',
      odonto: 'Odontologia',
      bem_estar: 'Bem-Estar & Fitness',
      educacao: 'Educação & Treinamento',
      seguro: 'Seguro & Proteção',
      outro: 'Outros Benefícios',
    },

    // Reimbursement Categories
    reimbCategories: {
      combustivel_km: 'Combustível / Km Rodado',
      alimentacao: 'Alimentação em Viagem',
      estacionamento_pedagio: 'Estacionamento & Pedágio',
      hospedagem: 'Hospedagem & Hotel',
      cursos: 'Cursos & Capacitação',
      outros: 'Outras Despesas',
    },

    // Status
    status: {
      ativo: 'Ativo',
      inativo: 'Inativo',
      pendente: 'Em Análise',
      aprovado: 'Aprovado',
      recusado: 'Recusado',
      pago: 'Reembolsado / Pago',
    },

    // Meus Beneficios tab
    myTab: {
      activeCount: '{count} benefício{plural} ativo{plural}',
      emptyTitle: 'Nenhum benefício ativo encontrado',
      emptySubtitle: 'Acesse a aba de Catálogo para conhecer os benefícios corporativos disponíveis e solicitar sua adesão.',
      exploreCatalog: 'Explorar Catálogo de Benefícios',
      viewDetailsBtn: 'Ver Regras & Detalhes',
      optInDate: 'Adesão em {date}',
      providerPrefix: 'Fornecedor: {provider}',
      valueSubsidized: 'Valor / Subsídio:',
      payrollDeduction: 'Desconto em Folha:',
    },

    // Catalogo tab
    catalogTab: {
      searchPlaceholder: 'Buscar benefícios por nome, fornecedor, categoria...',
      availableCount: '{count} benefício{plural} disponível{plural}',
      enrolledBadge: 'Já Ativo no seu Perfil ✅',
      prereqRequired: 'Requer {prereq}',
      requestEnrollmentBtn: 'Solicitar Adesão',
      detailsBtn: 'Ver Diretrizes & Regras',
      mandatoryCorp: 'Benefício Corporativo Geral',
      freePayroll: 'Custeio 100% Empresa (Sem desconto)',
    },

    // Reembolsos tab
    reimbTab: {
      newRequestBtn: 'Novo Pedido de Reembolso',
      emptyTitle: 'Nenhuma solicitação de reembolso registrada',
      emptySubtitle: 'Adicione despesas de viagens corporativas, quilometragem rodada ou alimentação a trabalho.',
      amountPrefix: 'R$ ',
      statusBadge: {
        pendente: 'Pendente de Aprovação',
        aprovado: 'Aprovado pelo Gestor',
        recusado: 'Recusado',
        pago: 'Pago pelo DP/Financeiro',
      },
      viewReceiptBtn: 'Visualizar Comprovante',
    },

    // Solicitacoes tab
    requestsTab: {
      emptyTitle: 'Nenhuma solicitação pendente',
      emptySubtitle: 'Seus pedidos de adesão a planos de saúde, academias e transporte serão listados aqui.',
      requestedAt: 'Solicitado em {date}',
      reviewerNotes: 'Parecer do RH:',
    },

    // Modal Request
    requestModal: {
      title: 'Solicitar Adesão ao Benefício',
      benefitSubtitle: '{title} • {provider}',
      prereqAlert: 'Atenção: Para solicitar este benefício, é obrigatório possuir {prereq} ativo!',
      notesLabel: 'Observações ou Preferências (Opcional)',
      notesPlaceholder: 'Ex: Preferência por plano enfermaria, dependentes ou proporção VA/VR...',
      btnCancel: 'Cancelar',
      btnSubmit: 'Confirmar Solicitação',
      submitting: 'Enviando ao Gestor e RH...',
      successAlert: 'Solicitação de adesão enviada com sucesso ao seu Gerente e ao RH!',
    },

    // Modal Details
    detailsModal: {
      title: 'Diretrizes & Regulamento do Benefício',
      legalBasis: 'Base Legal / Convenção Coletiva (CCT)',
      openConventionLink: 'Acessar Documento Oficial da Convenção / Tabela',
      payrollRule: 'Regra de Desconto em Folha (Holerite)',
      calculationExample: 'Exemplo Prático de Cálculo:',
      prerequisite: 'Pré-requisito Obrigatório:',
      btnClose: 'Fechar',
    },

    // Modal New Reimbursement
    reimbModal: {
      title: 'Solicitação de Reembolso de Despesas',
      titleLabel: 'Título / Descrição da Despesa *',
      titlePlaceholder: 'Ex: Almoço com cliente em visita técnica',
      categoryLabel: 'Categoria de Despesa *',
      amountLabel: 'Valor Total (R$) *',
      kmLabel: 'Km Rodado (Opcional para combustível)',
      originDestLabel: 'Origem e Destino',
      originDestPlaceholder: 'Ex: Loja 1 -> Matriz',
      dateLabel: 'Data do Gasto *',
      receiptLabel: 'Comprovante / Nota Fiscal (.pdf, .jpg, .png)',
      notesLabel: 'Justificativa Corporativa',
      notesPlaceholder: 'Informe o objetivo comercial ou operacional da despesa...',
      btnCancel: 'Cancelar',
      btnSubmit: 'Enviar para Aprovação',
      submitting: 'Enviando Comprovante...',
      successAlert: 'Pedido de reembolso registrado com sucesso! Gestor e DP foram notificados.',
    },
  },

  en: {
    title: 'Corporate Benefits & Expense Reimbursements',
    subtitle: 'Check your active benefits, enroll in union/company programs, and submit business expense receipts for reimbursement.',
    badge: 'Benefits & Well-Being',

    // Tabs
    tabs: {
      myBenefits: 'My Benefits',
      catalog: 'Catalog & Enrollment',
      reimbursements: 'Reimbursements',
      requests: 'Requests',
      rhManagement: 'HR Management',
    },

    // RH Sub-tabs
    rhSubTabs: {
      requests: 'Enrollment Requests',
      catalog: 'Benefits Catalog',
      assignments: 'Employee Assignments',
    },

    // Categories
    categories: {
      todas: 'All Categories',
      alimentacao: 'Meal & Food Voucher',
      transporte: 'Transportation & Mobility',
      saude: 'Health & Medical',
      odonto: 'Dental Plan',
      bem_estar: 'Fitness & Wellness',
      educacao: 'Education & Training',
      seguro: 'Life Insurance',
      outro: 'Other Benefits',
    },

    // Reimbursement Categories
    reimbCategories: {
      combustivel_km: 'Fuel / Mileage Allowance',
      alimentacao: 'Travel Meals',
      estacionamento_pedagio: 'Parking & Tolls',
      hospedagem: 'Lodging & Hotel',
      cursos: 'Courses & Certifications',
      outros: 'Other Expenses',
    },

    // Status
    status: {
      ativo: 'Active',
      inativo: 'Inactive',
      pendente: 'Under Review',
      aprovado: 'Approved',
      recusado: 'Declined',
      pago: 'Reimbursed / Paid',
    },

    // My Benefits tab
    myTab: {
      activeCount: '{count} active benefit{plural}',
      emptyTitle: 'No active benefits found',
      emptySubtitle: 'Visit the Catalog tab to see available company perks and request enrollment.',
      exploreCatalog: 'Explore Benefits Catalog',
      viewDetailsBtn: 'View Rules & Details',
      optInDate: 'Enrolled on {date}',
      providerPrefix: 'Provider: {provider}',
      valueSubsidized: 'Value / Subsidy:',
      payrollDeduction: 'Payroll Deduction:',
    },

    // Catalog tab
    catalogTab: {
      searchPlaceholder: 'Search benefits by name, provider, category...',
      availableCount: '{count} available benefit{plural}',
      enrolledBadge: 'Already Active on Profile ✅',
      prereqRequired: 'Requires {prereq}',
      requestEnrollmentBtn: 'Request Enrollment',
      detailsBtn: 'View Guidelines & Rules',
      mandatoryCorp: 'General Company Benefit',
      freePayroll: '100% Company Paid (No deduction)',
    },

    // Reimbursements tab
    reimbTab: {
      newRequestBtn: 'New Reimbursement Request',
      emptyTitle: 'No reimbursement requests recorded',
      emptySubtitle: 'Add business travel expenses, mileage, or work-related meal receipts.',
      amountPrefix: '$ ',
      statusBadge: {
        pendente: 'Pending Approval',
        aprovado: 'Approved by Manager',
        recusado: 'Declined',
        pago: 'Paid by Payroll/Finance',
      },
      viewReceiptBtn: 'View Receipt',
    },

    // Requests tab
    requestsTab: {
      emptyTitle: 'No pending requests',
      emptySubtitle: 'Your enrollment requests for health insurance, gym, or transit will appear here.',
      requestedAt: 'Requested on {date}',
      reviewerNotes: 'HR Review:',
    },

    // Modal Request
    requestModal: {
      title: 'Request Benefit Enrollment',
      benefitSubtitle: '{title} • {provider}',
      prereqAlert: 'Notice: To apply for this benefit, you must have an active {prereq}!',
      notesLabel: 'Notes or Preferences (Optional)',
      notesPlaceholder: 'E.g., Preference for ward plan, dependents, or meal allowance breakdown...',
      btnCancel: 'Cancel',
      btnSubmit: 'Confirm Request',
      submitting: 'Submitting to Manager and HR...',
      successAlert: 'Enrollment request successfully submitted to your Manager and HR!',
    },

    // Modal Details
    detailsModal: {
      title: 'Benefit Guidelines & Policy',
      legalBasis: 'Legal Basis / Collective Bargaining Agreement',
      openConventionLink: 'Open Official Policy / Table Document',
      payrollRule: 'Payroll Deduction Rule (Paystub)',
      calculationExample: 'Practical Calculation Example:',
      prerequisite: 'Mandatory Prerequisite:',
      btnClose: 'Close',
    },

    // Modal New Reimbursement
    reimbModal: {
      title: 'Expense Reimbursement Request',
      titleLabel: 'Expense Title / Description *',
      titlePlaceholder: 'E.g., Client lunch during on-site visit',
      categoryLabel: 'Expense Category *',
      amountLabel: 'Total Amount *',
      kmLabel: 'Mileage / Km (Optional for fuel)',
      originDestLabel: 'Origin & Destination',
      originDestPlaceholder: 'E.g., Store 1 -> Headquarters',
      dateLabel: 'Expense Date *',
      receiptLabel: 'Receipt / Tax Invoice (.pdf, .jpg, .png)',
      notesLabel: 'Business Justification',
      notesPlaceholder: 'Specify the business or operational purpose of the expense...',
      btnCancel: 'Cancel',
      btnSubmit: 'Submit for Approval',
      submitting: 'Uploading Receipt...',
      successAlert: 'Reimbursement request successfully created! Manager and Payroll notified.',
    },
  },

  zh: {
    title: '企业员工福利体系与费用报销平台',
    subtitle: '查阅个人生效的法定与企业福利权益，在线申办各类企业津贴，提交公务差旅及业务垫付费用报销。',
    badge: '员工关怀与福利生态',

    // Tabs
    tabs: {
      myBenefits: '我的生效福利',
      catalog: '福利专区与申请',
      reimbursements: '公务报销与补贴',
      requests: '申请进度跟踪',
      rhManagement: '人事福利审批',
    },

    // RH Sub-tabs
    rhSubTabs: {
      requests: '福利申请审批',
      catalog: '企业福利库管理',
      assignments: '员工名册与分配',
    },

    // Categories
    categories: {
      todas: '全部福利分类',
      alimentacao: '餐补与膳食津贴',
      transporte: '通勤交通与差旅出行',
      saude: '商业补充医疗保险',
      odonto: '综合齿科口腔健康',
      bem_estar: '健身健体与生活关爱',
      educacao: '学历进修与技能培训',
      seguro: '人身意外与团体寿险',
      outro: '其他企业关怀特惠',
    },

    // Reimbursement Categories
    reimbCategories: {
      combustivel_km: '私车公用燃油/里程补贴',
      alimentacao: '公务外勤餐饮补贴',
      estacionamento_pedagio: '停车费与高速路桥通行费',
      hospedagem: '商务差旅住宿酒店',
      cursos: '培训进修与认证考证',
      outros: '其他因公杂项开支',
    },

    // Status
    status: {
      ativo: '保障生效中',
      inativo: '已终止/未开通',
      pendente: '审批审核中',
      aprovado: '已通过审核',
      recusado: '已驳回退回',
      pago: '财务已打款发放',
    },

    // My Benefits tab
    myTab: {
      activeCount: '当前享有 {count} 项企业福利',
      emptyTitle: '暂无已生效的企业福利',
      emptySubtitle: '请前往“福利专区与申请”浏览全公司提供的优质福利保障并提交开通申请。',
      exploreCatalog: '前往浏览福利库',
      viewDetailsBtn: '查阅发放标准与扣减细则',
      optInDate: '开通时间：{date}',
      providerPrefix: '承保服务商：{provider}',
      valueSubsidized: '津贴额度 / 企业补贴：',
      payrollDeduction: '个人工资代扣规则：',
    },

    // Catalog tab
    catalogTab: {
      searchPlaceholder: '通过福利名称、承保机构、分类板块搜索...',
      availableCount: '共有 {count} 项可选企业福利',
      enrolledBadge: '本人已享有 ✅',
      prereqRequired: '需先开通 {prereq}',
      requestEnrollmentBtn: '申请开通权益',
      detailsBtn: '查看章程与扣减示例',
      mandatoryCorp: '全员标配普惠福利',
      freePayroll: '企业全额资助（无个人工资代扣）',
    },

    // Reimbursements tab
    reimbTab: {
      newRequestBtn: '发起因公报销申请',
      emptyTitle: '暂无报销申请单据',
      emptySubtitle: '您可在此申报因公出差、业务拜访油费或团队加班用餐等费用票据。',
      amountPrefix: '¥ ',
      statusBadge: {
        pendente: '部门主管审核中',
        aprovado: '主管已审批通过',
        recusado: '单据已驳回',
        pago: '财务薪酬已核拨结算',
      },
      viewReceiptBtn: '查看发票凭证',
    },

    // Requests tab
    requestsTab: {
      emptyTitle: '暂无福利申请流水',
      emptySubtitle: '您申请的补充医疗、健身体育或交通补贴将在此全程透明追踪。',
      requestedAt: '申请提交于：{date}',
      reviewerNotes: 'HR 审核意见：',
    },

    // Modal Request
    requestModal: {
      title: '提交福利项目开通申请',
      benefitSubtitle: '{title} • {provider}',
      prereqAlert: '系统提示：申请本项福利前，您必须已开通【{prereq}】！',
      notesLabel: '申请补充说明或自选偏好（可选）',
      notesPlaceholder: '例如：医疗套餐意向档位、受保家属名单或餐补比例分配...',
      btnCancel: '取消',
      btnSubmit: '确认提交申请',
      submitting: '正在报送直属主管与HR...',
      successAlert: '福利开通申请已成功送达直属主管及HR审核！',
    },

    // Modal Details
    detailsModal: {
      title: '企业福利规章细则与测算说明',
      legalBasis: '法定依据 / 劳动集体协商协议 (CCT)',
      openConventionLink: '点击查阅官方制度协议全文',
      payrollRule: '工资条扣缴政策 (Payroll Rule)',
      calculationExample: '个案测算示例：',
      prerequisite: '前置准入必备福利：',
      btnClose: '关闭',
    },

    // Modal New Reimbursement
    reimbModal: {
      title: '提交因公费用报销审批单',
      titleLabel: '报销事由 / 费用名称 *',
      titlePlaceholder: '例如：赴外地合作方洽谈差旅午餐',
      categoryLabel: '费用核算科目 *',
      amountLabel: '报销总金额 *',
      kmLabel: '实际行驶里程数 (Km)（仅限燃油补贴）',
      originDestLabel: '出发地点及行程目的地',
      originDestPlaceholder: '例如：1号店 -> 集团总部',
      dateLabel: '费用发生日期 *',
      receiptLabel: '发票 / 收据扫描件 (.pdf, .jpg, .png)',
      notesLabel: '因公公务事由详细说明',
      notesPlaceholder: '简要陈述公务背景、走访对象或业务必要性...',
      btnCancel: '取消',
      btnSubmit: '提交报销审批',
      submitting: '正在上传发票单据...',
      successAlert: '因公报销单据已成功提报！部门主管及人事财务已收到通知。',
    },
  },
};

export function getBenefitDisplay(
  benefit: { title: string; provider?: string; description?: string; company_value?: string; legal_basis?: string | null; payroll_deduction_rule?: string; deduction_calculation_example?: string | null },
  t: (key: string) => string,
  lang: string
) {
  if (lang === 'zh') {
    const titleNorm = (benefit.title || '').toLowerCase();
    if (titleNorm.includes('refei') || titleNorm.includes('alimenta') || titleNorm.includes('vr')) {
      return {
        title: '员工餐补 / 膳食电子卡津贴 (VR/VA)',
        description: '由专业预付卡服务商提供，可在签约超市、商超、餐厅及便利店使用。严禁用于购买烟酒等非食品类商品！',
        company_value: '每个出勤工作日补贴 R$ 14.10',
        legal_basis: '依据零售商业行业集体协商协议 (CCT) 标准拟定。',
        payroll_deduction_rule: '根据法规，按月度发放福利总额的 6% 从个人薪资中法定代扣。',
        deduction_calculation_example: '测算示例：按每月出勤24天计算，月度打款总计 R$ 338.40。个人代扣 6% 即 R$ 20.30。',
      };
    }
    if (titleNorm.includes('saude') || titleNorm.includes('saúde') || titleNorm.includes('hapvida')) {
      return {
        title: '商业综合补充医疗保险（门诊住院双重保障）',
        description: '提供门急诊、住院及综合医疗保障，覆盖自有直营医院及大型合作三甲医疗网络。',
        company_value: '企业全额补贴主保人基准月保费的 70%。',
        legal_basis: '根据公司核心人才健康关爱及员工留任福利政策设立。',
        payroll_deduction_rule: '员工个人承担 30% 基准保费 + 就医时发生的小额门诊挂号自付金。',
        deduction_calculation_example: '测算示例：基准保费 R$ 180.00/月 -> 个人月度工资仅代扣 R$ 54.00。',
      };
    }
    if (titleNorm.includes('totalpass') || titleNorm.includes('academia') || titleNorm.includes('fitness')) {
      return {
        title: 'TotalPass 全国连锁健身与身心健康计划',
        description: '畅享全国万家优质健身场馆，包含器械健美、游泳、瑜伽与团课，更支持专属 App 在线居家健身课程。',
        company_value: '专属企业尊享方案低至 R$ 69.90/月（享受最高 70% 团购折扣）。',
        legal_basis: '企业员工身心健康关怀专项计划。',
        payroll_deduction_rule: '所选会籍级别全额由每月工资中代扣代缴。',
        deduction_calculation_example: '测算示例：选择 TP1 基础档次，每月工资结算时代扣 R$ 69.90。',
      };
    }
    if (titleNorm.includes('transporte') || titleNorm.includes('vt')) {
      return {
        title: '法定公共交通通勤补贴 (VT)',
        description: '按照巴西联邦劳动法规，为员工提供工作日往返居住地与工作地点的法定通勤车资充值。',
        company_value: '全额按排班出勤工作日足额充值通勤车票。',
        legal_basis: '巴西联邦第 7.418/1985 号法律及第 95.247/1987 号法令。',
        payroll_deduction_rule: '法定代扣员工基本薪资的 6%，且代扣上限不得超过实际充值的车资总额。',
        deduction_calculation_example: '示例：薪资 R$ 1,600.00 -> 6% 为 R$ 96.00。若当月实际车资为 R$ 220.00，则仅代扣 R$ 96.00。',
      };
    }
    if (titleNorm.includes('odonto') || titleNorm.includes('dente')) {
      return {
        title: '全额资助全覆盖齿科口腔关爱计划',
        description: '含洗牙补牙、根管治疗、拔牙、口腔X光及全天候24小时急诊救治等两百余项专业口腔诊疗。',
        company_value: '企业为员工本人提供 100% 全额免费资助。',
        legal_basis: '企业集体劳动协议口腔健康专项条款。',
        payroll_deduction_rule: '主保人零扣费；可自愿为直系亲属附加投保（每个家属仅需低额月付）。',
        deduction_calculation_example: '示例：员工本人 = R$ 0.00。附加 1 名子女 = 工资代扣仅 R$ 24.90/月。',
      };
    }
    if (titleNorm.includes('seguro') || titleNorm.includes('vida')) {
      return {
        title: '团体人身意外与全面人寿保障险',
        description: '包含身故意外赔付、全残或部分伤残保障，并提供涵盖直系家属的紧急丧葬援助。',
        company_value: '由企业为全体正式员工 100% 承担保费。',
        legal_basis: '企业团体保险合同及劳动工会标准。',
        payroll_deduction_rule: '员工全程免费享有，工资条无任何扣减。',
        deduction_calculation_example: '示例：工资条扣缴 R$ 0.00。',
      };
    }
  }

  if (lang === 'en') {
    const titleNorm = (benefit.title || '').toLowerCase();
    if (titleNorm.includes('refei') || titleNorm.includes('alimenta') || titleNorm.includes('vr')) {
      return {
        title: 'Meal & Food Voucher Allowance (VR/VA)',
        description: 'Provided by Libercard. Accepted at supermarkets, restaurants, bakeries, and cafeterias. Alcohol and cigarettes are strictly prohibited!',
        company_value: 'R$ 14.10 per working day',
        legal_basis: 'Established under the Retail Commercial Collective Bargaining Agreement (CCT).',
        payroll_deduction_rule: '6% payroll deduction on total credit provided for the month.',
        deduction_calculation_example: 'Example: 24 working days = R$ 338.40 credit. 6% payroll deduction = R$ 20.30.',
      };
    }
    if (titleNorm.includes('saude') || titleNorm.includes('saúde') || titleNorm.includes('hapvida')) {
      return {
        title: 'Copay Health Insurance Plan',
        description: 'Comprehensive outpatient, inpatient, and obstetric medical coverage across wide accredited network.',
        company_value: 'Company subsidizes 70% of the employee monthly premium.',
        legal_basis: 'Internal corporate talent retention and occupational health policy.',
        payroll_deduction_rule: '30% monthly premium deduction + standard copays on visits.',
        deduction_calculation_example: 'Example: Base premium R$ 180.00 -> Employee payroll deduction: R$ 54.00/month.',
      };
    }
    if (titleNorm.includes('totalpass') || titleNorm.includes('academia') || titleNorm.includes('fitness')) {
      return {
        title: 'TotalPass - Gyms & Fitness Network',
        description: 'Access over 10,000 gyms and studios for weight training, swimming, yoga, and app-based workouts across Brazil.',
        company_value: 'Plans starting at R$ 69.90/month (corporate discounts up to 70%).',
        legal_basis: 'Corporate employee quality of life initiative.',
        payroll_deduction_rule: 'Chosen tier is deducted directly from payroll.',
        deduction_calculation_example: 'Example: Enrolling in TP1 (R$ 69.90/month) deducts R$ 69.90 on paystub.',
      };
    }
    if (titleNorm.includes('transporte') || titleNorm.includes('vt')) {
      return {
        title: 'Public Transit Voucher (VT)',
        description: 'Provision of transit fares for home-to-work travel according to federal laws (Law 7.418/85).',
        company_value: 'Full credit for required round-trip fares on working days.',
        legal_basis: 'Federal Law 7.418/1985 and Decree 95.247/1987.',
        payroll_deduction_rule: 'Legal 6% deduction on base salary, capped at the total fare value.',
        deduction_calculation_example: 'Example: Salary R$ 1,600.00 -> 6% = R$ 96.00. If transit cost is R$ 220.00, deduction is R$ 96.00.',
      };
    }
    if (titleNorm.includes('odonto') || titleNorm.includes('dente')) {
      return {
        title: 'Comprehensive Dental Plan',
        description: 'Complete coverage for over 200 ANS procedures: cleanings, root canals, extractions, x-rays, and 24h emergency care.',
        company_value: '100% subsidized by the company for the employee.',
        legal_basis: 'Collective Bargaining Agreement.',
        payroll_deduction_rule: 'No deduction for employee. Optional dependent enrollment at low monthly rates.',
        deduction_calculation_example: 'Example: Employee = R$ 0.00. Adding 1 dependent child = R$ 24.90/month deduction.',
      };
    }
    if (titleNorm.includes('seguro') || titleNorm.includes('vida')) {
      return {
        title: 'Group Life & Disability Insurance',
        description: 'Coverage for accidental/natural death, disability, and extended family funeral assistance.',
        company_value: '100% company-paid for all employees.',
        legal_basis: 'Corporate policy and collective bargaining agreement.',
        payroll_deduction_rule: 'Completely free for employee (No deduction).',
        deduction_calculation_example: 'Example: Deduction R$ 0.00 on paystub.',
      };
    }
  }

  return {
    title: benefit.title,
    description: benefit.description,
    company_value: benefit.company_value,
    legal_basis: benefit.legal_basis,
    payroll_deduction_rule: benefit.payroll_deduction_rule,
    deduction_calculation_example: benefit.deduction_calculation_example,
  };
}
