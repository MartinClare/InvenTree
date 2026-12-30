/**
 * Programme / Milestone dashboard plugin for InvenTree.
 *
 * Rendered as a plugin route at /web/plugin/milestones/programme
 * Uses the shared React / Mantine globals provided by the InvenTree frontend.
 *
 * Features:
 * - Project programme tracking with milestones (target vs. actual dates, ETA)
 * - Visual bill-of-components (BOM) list per programme: add / remove / adjust
 *   quantities from a built-in component catalogue or as custom components
 * - English / Simplified Chinese interface strings
 */

const React = window.React;
const M = window.MantineCore;
const h = React.createElement;
const { useState, useEffect, useCallback, useMemo } = React;

const API_BASE = '/api/milestones/';

// ---------------------------------------------------------------------------
// Translations (English / Simplified Chinese)
// ---------------------------------------------------------------------------

const STRINGS = {
  en: {
    title: 'Programme Milestones',
    subtitle:
      'Visual project programme tracking: milestones, target vs. actual dates, estimated completion (ETA) and the bill of components for your robot products.',
    newProgramme: 'New Programme',
    editProgramme: 'Edit Programme',
    deleteProgramme: 'Delete Programme',
    addMilestone: 'Add Milestone',
    editMilestone: 'Edit Milestone',
    addComponent: 'Add Component',
    editComponent: 'Edit Component',
    refresh: 'Refresh',
    loading: 'Loading...',
    loadError: 'Failed to load programme data',
    saveError: 'Failed to save changes',
    noProgrammes: 'No programmes yet',
    noProgrammesHint:
      'Create the first programme (for example a robot model) to start tracking milestones, components and progress.',
    noMilestones: 'No milestones have been defined for this programme yet.',
    noComponents: 'No components yet — add components from the catalogue below.',
    name: 'Name',
    description: 'Description',
    startDate: 'Start Date',
    targetDate: 'Target Date',
    actualDate: 'Actual Date',
    notes: 'Notes',
    progress: 'Progress',
    weight: 'Weight',
    status: 'Status',
    milestone: 'Milestone',
    milestones: 'Milestones',
    components: 'Components (BOM)',
    componentCount: '{count} component types · {qty} pcs total',
    variance: 'Variance',
    actions: 'Actions',
    edit: 'Edit',
    delete: 'Delete',
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving...',
    confirmDelete: 'Confirm Delete',
    confirmDeleteProgramme:
      'Delete this programme and all of its milestones and components? This cannot be undone.',
    confirmDeleteMilestone: 'Delete this milestone? This cannot be undone.',
    confirmDeleteComponent: 'Remove this component from the programme?',
    programmes: 'Programmes',
    overallProgress: 'Overall Progress',
    completed: 'Completed',
    overdue: 'Overdue',
    inProgress: 'In Progress',
    onTrack: 'On Track',
    dueSoon: 'Due Soon',
    noTarget: 'No Target Date',
    empty: 'Not Started',
    completedCount: 'completed',
    eta: 'Estimated Completion (ETA)',
    etaUnknown: 'Not enough data to estimate completion',
    actualCompletion: 'Completed On',
    daysRemaining: 'days remaining',
    aheadBy: 'ahead of target by',
    behindBy: 'behind target by',
    onTarget: 'on target',
    days: 'days',
    lateBy: 'late by',
    earlyBy: 'early by',
    onTime: 'on time',
    targetLabel: 'Target',
    startLabel: 'Start',
    etaLabel: 'ETA',
    milestonesDone: 'milestones completed',
    daysOverdue: 'days overdue',
    daysLeft: 'days left',
    noTargetSet: 'No target date set',
    notesPlaceholder: 'Optional notes...',
    namePlaceholder: 'Programme or milestone name',
    descriptionPlaceholder: 'Optional description...',
    weightedProgressHint:
      'Weighted average of milestone progress (completed = 100%).',
    overviewTitle: 'InvenTree Data Overview',
    overviewHint:
      'Live summary from the InvenTree tables — click a card to open that module.',
    initRobotParts: 'Initialize robot part categories',
    initRobotPartsHint:
      'Create the 7 default OEM top-level part categories: 头雕, 假发, 身体, 服装, 手脚配件, 包装盒, 其他 (no parts are created — users add parts themselves).',
    initRobotPartsDone: 'Default robot part sub-categories are ready.',
    defaultBomNote:
      'New programmes start with an empty BOM — add components from the Parts table or the preset catalogue; use + / − to adjust quantities or remove items as needed.',
    productPartLabel: 'Finished robot (assembly part)',
    noProductPart: 'No product part linked',
    openProductPart: 'Open product part',
    nativeBomLabel: '{count} native BOM lines',
    buildOrdersLabel: '{count} build orders',
    productBomSyncHint:
      'Components linked to parts are synced to the native InvenTree BOM of this product — Sales Orders sell this assembly part, and Build Orders (生产订单) consume components from this BOM.',
    unlinkedPartWarn: 'No linked part — not in native BOM',
    guideButton: 'User Guide',
    guideTitle: 'User Guide — Robot Product & BOM Workflow',
    dashboardToolsTitle: 'Useful Tools',
    dashboardToolsHint: 'Quick access to robot products, parts, stock, production, purchasing and sales',
    openModule: 'Open',
    moduleParts: 'Parts',
    moduleStock: 'Stock',
    moduleManufacturing: 'Production',
    modulePurchasing: 'Purchasing',
    moduleSales: 'Sales',
    moduleCompanies: 'Companies',
    partsHint: '{total} parts ({active} active) · {categories} categories',
    stockHint: '{items} stock items · qty {qty} · {locations} locations',
    manufacturingHint: '{count} build orders',
    purchasingHint: '{count} purchase orders · {suppliers} suppliers',
    salesHint: '{count} sales orders · {customers} customers',
    companiesHint: '{count} companies · {manufacturers} manufacturers',
    selectFromParts: 'Select from Parts Table',
    selectFromPartsHint:
      'Choose an existing part from the 零件 (Parts) table — its stock level is linked automatically.',
    addSelectedPart: 'Add Selected Part',
    orChoosePreset: 'Or quick-add from the preset catalogue',
    selectPart: 'Link to InvenTree Part (optional)',
    noPart: 'Not linked to a part',
    partInStock: 'In stock',
    partShortage: 'short by',
    partSearchPlaceholder: 'Search parts...',
    partsLoading: 'Loading parts...',
    viewPart: 'View part',
    quantity: 'Qty',
    category: 'Category',
    customComponent: 'Custom Component',
    chooseCatalogue: 'Add from Component Catalogue',
    catalogueHint: 'Click a component to add it to the programme:',
    customHint: 'Or add a custom component:',
    categoryLabel: 'Category',
    preset_programmeTemplate: 'Robot Production Programme',
    robotAvatar: 'Robot programme',
    cat_head: 'Head Sculpt',
    cat_wig: 'Wig',
    cat_body: 'Body',
    cat_clothing: 'Clothing',
    cat_accessories: 'Hands / Feet & Accessories',
    cat_packaging: 'Packaging',
    cat_custom: 'Other',
    p_head_3d_model: 'Head sculpt — 3D modelling',
    p_head_white_model: 'Head sculpt — white prototype',
    p_head_production: 'Head sculpt — production',
    p_head_motor_installed: 'Head sculpt — motor installed',
    p_wig: 'Wig',
    p_body: 'Body (base figure)',
    p_body_skin: 'Body skin / exterior',
    p_clothing_set: 'Clothing set',
    p_clothing_accessories: 'Clothing accessories',
    p_hands_feet: 'Hands / feet parts',
    p_eyes: 'Eyes',
    p_base_stand: 'Base / stand',
    p_power_adapter: 'Power adapter / cable',
    p_care_kit: 'Care / cleaning kit',
    p_packaging_box: 'Packaging box',
    p_manual: 'Manual / warranty card',
    p_foam_insert: 'Foam insert',
    p_outer_carton: 'Outer carton'
  },
  zh: {
    title: '项目里程碑 · 部件看板',
    subtitle:
      '可视化的项目进度看板：里程碑、目标与实际日期对比、预计完成时间（ETA），以及机器人产品的部件清单（BOM）。',
    newProgramme: '新建项目',
    editProgramme: '编辑项目',
    deleteProgramme: '删除项目',
    addMilestone: '添加里程碑',
    editMilestone: '编辑里程碑',
    addComponent: '添加部件',
    editComponent: '编辑部件',
    refresh: '刷新',
    loading: '加载中...',
    loadError: '加载项目数据失败',
    saveError: '保存更改失败',
    noProgrammes: '暂无项目',
    noProgrammesHint:
      '新建第一个项目（例如一款机器人型号），开始跟踪里程碑、部件与进度。',
    noMilestones: '该项目尚未设置里程碑。',
    noComponents: '暂无部件 —— 可从下方部件库中点击添加。',
    name: '名称',
    description: '描述',
    startDate: '开始日期',
    targetDate: '目标日期',
    actualDate: '实际日期',
    notes: '备注',
    progress: '进度',
    weight: '权重',
    status: '状态',
    milestone: '里程碑',
    milestones: '里程碑',
    components: '部件清单',
    componentCount: '{count} 种部件 · 共 {qty} 件',
    variance: '偏差',
    actions: '操作',
    edit: '编辑',
    delete: '删除',
    cancel: '取消',
    save: '保存',
    saving: '保存中...',
    confirmDelete: '确认删除',
    confirmDeleteProgramme: '确定删除此项目及其所有里程碑和部件吗？此操作无法撤销。',
    confirmDeleteMilestone: '确定删除此里程碑吗？此操作无法撤销。',
    confirmDeleteComponent: '确定从项目中移除此部件吗？',
    programmes: '项目数',
    overallProgress: '总体进度',
    completed: '已完成',
    overdue: '已逾期',
    inProgress: '进行中',
    onTrack: '正常推进',
    dueSoon: '即将到期',
    noTarget: '未设目标日期',
    empty: '未开始',
    completedCount: '个已完成',
    eta: '预计完成时间（ETA）',
    etaUnknown: '数据不足，暂无法估算完成时间',
    actualCompletion: '实际完成日期',
    daysRemaining: '天后完成',
    aheadBy: '比目标提前',
    behindBy: '比目标延后',
    onTarget: '与目标一致',
    days: '天',
    lateBy: '延期',
    earlyBy: '提前',
    onTime: '按时',
    targetLabel: '目标',
    startLabel: '开始',
    etaLabel: '预计完成',
    milestonesDone: '个里程碑已完成',
    daysOverdue: '天逾期',
    daysLeft: '天剩余',
    noTargetSet: '未设置目标日期',
    notesPlaceholder: '可选备注...',
    namePlaceholder: '项目或里程碑名称',
    descriptionPlaceholder: '可选描述...',
    weightedProgressHint: '按里程碑权重加权计算进度（已完成 = 100%）。',
    overviewTitle: 'InvenTree 数据总览',
    overviewHint:
      '来自 InvenTree 各数据表的实时统计 —— 点击卡片可跳转到对应模块（零件、库存、生产、采购、销售等）。',
    initRobotParts: '初始化机器人默认零件类别',
    initRobotPartsHint:
      '创建 7 个默认 OEM 顶级零件类别（头雕、假发、身体、服装、手脚配件、包装盒、其他；不自动创建零件，零件由用户自行添加）。',
    initRobotPartsDone: '默认机器人零件子类别已就绪。',
    defaultBomNote:
      '新建项目默认从空白的部件清单开始 —— 请从「零件」表选择零件或使用预置部件库添加，可用 + / − 调整数量或删除部件。',
    productPartLabel: '整机零件（机器人型号 / Assembly）',
    noProductPart: '未关联整机零件',
    openProductPart: '查看整机零件',
    nativeBomLabel: '原生 BOM {count} 行',
    buildOrdersLabel: '生产订单 {count} 个',
    productBomSyncHint:
      '已关联零件的部件会同步写入该整机零件的 InvenTree 原生 BOM —— 销售订单卖的是这个整机零件，生产订单（Build Order）会按此 BOM 扣减子零件库存并产出整机库存。',
    unlinkedPartWarn: '未关联零件（不会写入原生 BOM）',
    guideButton: '使用指南',
    guideTitle: '使用指南 — 机器人产品与 BOM 流程',
    dashboardToolsTitle: '常用工具',
    dashboardToolsHint: '快速进入项目里程碑、零件、库存、生产、采购与销售',
    openModule: '打开',
    moduleParts: '零件',
    moduleStock: '库存',
    moduleManufacturing: '生产',
    modulePurchasing: '采购',
    moduleSales: '销售',
    moduleCompanies: '公司',
    partsHint: '{total} 个零件（{active} 个启用）· {categories} 个分类',
    stockHint: '{items} 个库存项 · 数量 {qty} · {locations} 个库位',
    manufacturingHint: '{count} 个生产订单',
    purchasingHint: '{count} 个采购订单 · {suppliers} 家供应商',
    salesHint: '{count} 个销售订单 · {customers} 家客户',
    companiesHint: '{count} 家公司 · {manufacturers} 家制造商',
    selectFromParts: '从零件表选择现有零件',
    selectFromPartsHint:
      '从「零件」表中选择已有零件作为部件，系统会自动关联并显示库存数量。',
    addSelectedPart: '添加所选零件',
    orChoosePreset: '或从预置部件库快速添加',
    selectPart: '关联 InvenTree 零件（可选）',
    noPart: '未关联零件',
    partInStock: '库存',
    partShortage: '缺',
    partSearchPlaceholder: '搜索零件...',
    partsLoading: '正在加载零件...',
    viewPart: '查看零件',
    quantity: '数量',
    category: '类别',
    customComponent: '自定义部件',
    chooseCatalogue: '从部件库添加',
    catalogueHint: '点击下方部件即可添加到项目中：',
    customHint: '或者添加自定义部件：',
    categoryLabel: '类别',
    preset_programmeTemplate: '机器人生产项目',
    robotAvatar: '机器人项目',
    cat_head: '头雕',
    cat_wig: '假发',
    cat_body: '身体',
    cat_clothing: '服装',
    cat_accessories: '手脚配件',
    cat_packaging: '包装盒',
    cat_custom: '其他',
    p_head_3d_model: '头雕 — 3D 建模',
    p_head_white_model: '头雕 — 白模',
    p_head_production: '头雕 — 成品（生产）',
    p_head_motor_installed: '头雕 — 已安装电机',
    p_wig: '假发',
    p_body: '身体（素体）',
    p_body_skin: '身体外皮 / 硅胶表皮',
    p_clothing_set: '服装（套装）',
    p_clothing_accessories: '服饰配件',
    p_hands_feet: '手部 / 脚部',
    p_eyes: '眼球 / 眼珠',
    p_base_stand: '底座 / 支架',
    p_power_adapter: '充电器 / 电源线',
    p_care_kit: '保养 / 清洁配件',
    p_packaging_box: '包装盒',
    p_manual: '说明书 / 保修卡',
    p_foam_insert: '内衬 / 保丽龙',
    p_outer_carton: '外箱'
  }
};

function getTranslator(context) {
  const locale = String(context?.locale || '').toLowerCase();
  const lang = locale.startsWith('zh') ? 'zh' : 'en';
  return (key) => STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
}

// ---------------------------------------------------------------------------
// Built-in user guide (shown in the dashboard "使用指南" modal)
// ---------------------------------------------------------------------------

const GUIDE_SECTIONS = {
  zh: [
    {
      title: '🔑 登录与账号',
      items: [
        '使用管理员账号登录后，可在「设置 → 管理控制台 → 用户/权限」中添加用户并分配角色权限。',
        '修改密码：点击右上角用户名 → 修改密码。'
      ]
    },
    {
      title: '📦 零件（OEM 部件）',
      items: [
        '默认零件类别（顶级）：头雕、假发、身体、服装、手脚配件、包装盒、其他；另有「整机」类别用于机器人成品。',
        '新增零件：进入「零件」→ 添加零件；或打开任一零件详情页 → 左侧「从部件库添加」→ 点击 OEM 预设（头雕 3D 建模/白模/成品/已安装电机、假发、身体、服装、包装盒等）自动创建真实零件。',
        '管理员（admin / 职员）可直接删除任何零件，包括启用中或被 BOM 引用的零件；删除会级联清理相关 BOM/库存记录且不可恢复。'
      ]
    },
    {
      title: '🤖 新建机器人型号（项目里程碑）',
      items: [
        '进入顶部「项目里程碑」→「+ 新建项目」，填写机器人型号名称、开始/目标日期。',
        '保存后系统会自动在「零件 → 整机」下创建一个 Assembly 整机零件并关联到项目，用于销售和生产。',
        '在项目里添加里程碑（目标日期、实际日期、进度%、权重），系统自动计算加权进度、目标偏差和预计完成时间（ETA）。'
      ]
    },
    {
      title: '🧩 部件清单（BOM）',
      items: [
        '在项目卡片「部件清单」点击「+ 添加部件」：',
        '① 从「零件」表选择现有零件（推荐）→ 自动关联并显示实时库存与缺料；',
        '② 点击 OEM 预置部件 → 自动创建/复用真实零件并加入清单；',
        '③ 自定义部件（名称/类别/数量/备注，可选关联已有零件）。',
        '用 − / + 调整数量，或编辑/删除部件；已关联零件的部件会自动同步到整机零件的原生 BOM（同一零件多行会自动合并数量）。',
        '⚠️ 未关联零件的部件会提示「不会写入原生 BOM」，请点编辑选择对应零件。'
      ]
    },
    {
      title: '🚚 销售订单（卖整机）',
      items: [
        '进入「销售」→ 销售订单 → 新建订单。',
        '订单行选择「整机」类别下对应的机器人型号 Part（整机）并填写数量。'
      ]
    },
    {
      title: '🏭 生产订单（生产组装）',
      items: [
        '进入「生产」→ 生产订单 → 新建，选择机器人型号整机 Part 和数量。',
        '生产订单会按该整机的原生 BOM 自动计算所需的头雕、假发、身体、服装、包装盒等子零件。',
        '分配子零件库存 → 消耗 → 完成生产后，整机库存自动增加。'
      ]
    },
    {
      title: '🛒 采购与库存',
      items: [
        '向 OEM 采购头雕/假发/身体等：使用「采购」→ 采购订单，采购对象是子零件。',
        '「库存」分别统计子零件库存和整机库存；项目里程碑上方的「InvenTree 数据总览」显示各模块实时数量并可点击跳转。'
      ]
    },
    {
      title: '❓ 常见问题',
      items: [
        '删除零件按钮灰色：请确认使用管理员账号（admin / staff）登录；管理员可直接删除启用中的零件。',
        '修改数量后原生 BOM 未变化：确认部件已关联零件（卡片显示 🔗 零件名及库存）；未关联的请先编辑并选择零件。',
        '请优先在「项目里程碑」里维护部件清单；直接改整机原生 BOM 后，下次修改项目清单时会被项目清单同步覆盖。',
        '页面提示「加载模块失败」：先刷新页面；如仍失败请通知管理员检查服务状态。'
      ]
    }
  ],
  en: [
    {
      title: '🔑 Login & Accounts',
      items: [
        'Login as an administrator, then add users under Settings → Admin Center → Users / Access.',
        'Change password from the user menu (top right) → Change Password.'
      ]
    },
    {
      title: '📦 Parts (OEM components)',
      items: [
        'Default top-level categories: Head Sculpt, Wig, Body, Clothing, Hands/Feet & Accessories, Packaging, Other. A separate 「整机」 category holds finished robot products.',
        'Add parts via Parts → Add Part, or open any Part page → 「从部件库添加」 panel → click an OEM preset (Head sculpt 3D modelling / white prototype / production / motor installed, wig, body, clothing, packaging...) to create a real part.',
        'Administrators (admin / staff) can force-delete any part, including active or BOM-referenced parts. Deletion cascades related BOM/stock records and cannot be undone.'
      ]
    },
    {
      title: '🤖 New robot model (Programme Milestones)',
      items: [
        'Open 项目里程碑 → New Programme, enter the robot model name and start/target dates.',
        'The system automatically creates a finished-robot Assembly Part under Parts → 整机 and links it to the programme.',
        'Add milestones (target date, actual date, progress %, weight) — weighted progress, variance and ETA are calculated automatically.'
      ]
    },
    {
      title: '🧩 Bill of Materials (BOM)',
      items: [
        'In the programme card BOM section click Add Component:',
        '① Select from Parts Table (recommended) — linked part with live stock & shortage warning;',
        '② Click an OEM preset — creates/reuses a real part in its category and adds it to the BOM;',
        '③ Custom component (name / category / qty / notes, optional linked part).',
        'Use − / + to change quantity, edit or remove items. Components linked to parts are automatically synced into the product part\'s native InvenTree BOM (duplicate parts are combined).',
        '⚠️ Components without a linked part show "not in native BOM" — edit them to pick a part.'
      ]
    },
    {
      title: '🚚 Sales Orders (sell the complete robot)',
      items: [
        'Go to Sales → Sales Orders → create a new order.',
        'Choose the finished robot Assembly Part (under 「整机」) on the order line and set the quantity.'
      ]
    },
    {
      title: '🏭 Production (Build Orders)',
      items: [
        'Go to Production → Build Orders → new build order, select the robot Assembly Part and quantity.',
        'The build order calculates required sub-parts from the native BOM (head sculpt, wig, body, clothing, packaging...).',
        'Allocate component stock → consume → complete build — finished robot stock increases automatically.'
      ]
    },
    {
      title: '🛒 Purchasing & Stock',
      items: [
        'Purchase OEM components with Purchasing → Purchase Orders.',
        'Stock tracks components and finished robots separately. The InvenTree Data Overview on 项目里程碑 shows live module counts and links to each module.'
      ]
    },
    {
      title: '❓ FAQ',
      items: [
        'Delete button greyed out: make sure you are logged in as admin / staff — admins can delete active parts directly.',
        'Native BOM not updated after changing quantity: make sure the component is linked to a Part (shows 🔗 part name & stock).',
        'Maintain the BOM via 项目里程碑; editing the native BOM directly on the Part page will be overwritten the next time the programme BOM changes.',
        'If a module fails to load, refresh the page first; contact the administrator if it persists.'
      ]
    }
  ]
};

function fmt(template, vars) {
  return String(template).replace(/\{(\w+)\}/g, (match, key) =>
    vars && key in vars ? String(vars[key]) : match
  );
}

// ---------------------------------------------------------------------------
// Component catalogue (visual cards)
// ---------------------------------------------------------------------------

const CATEGORY_META = {
  head: { icon: '🗿', color: 'orange' },
  wig: { icon: '💇', color: 'pink' },
  body: { icon: '🧍', color: 'teal' },
  clothing: { icon: '👗', color: 'violet' },
  accessories: { icon: '✋', color: 'cyan' },
  packaging: { icon: '📦', color: 'grape' },
  custom: { icon: '🔧', color: 'gray' }
};

const CATEGORY_KEYS = Object.keys(CATEGORY_META);

// OEM component catalogue (individual parts sourced from suppliers / OEM):
// Keys are translation keys (p_*), categories map to CATEGORY_META.
const COMPONENT_CATALOGUE = [
  { key: 'p_head_3d_model', category: 'head', icon: '🖥️' },
  { key: 'p_head_white_model', category: 'head', icon: '🗿' },
  { key: 'p_head_production', category: 'head', icon: '🏭' },
  { key: 'p_head_motor_installed', category: 'head', icon: '⚙️' },
  { key: 'p_wig', category: 'wig', icon: '💇' },
  { key: 'p_body', category: 'body', icon: '🧍' },
  { key: 'p_body_skin', category: 'body', icon: '🧴' },
  { key: 'p_clothing_set', category: 'clothing', icon: '👗' },
  { key: 'p_clothing_accessories', category: 'clothing', icon: '🎀' },
  { key: 'p_hands_feet', category: 'accessories', icon: '✋' },
  { key: 'p_eyes', category: 'accessories', icon: '👁️' },
  { key: 'p_base_stand', category: 'accessories', icon: '🧱' },
  { key: 'p_power_adapter', category: 'accessories', icon: '🔌' },
  { key: 'p_care_kit', category: 'accessories', icon: '🧼' },
  { key: 'p_packaging_box', category: 'packaging', icon: '📦' },
  { key: 'p_manual', category: 'packaging', icon: '📄' },
  { key: 'p_foam_insert', category: 'packaging', icon: '🧊' },
  { key: 'p_outer_carton', category: 'packaging', icon: '📦' }
];

function categoryLabel(category, t) {
  return t(`cat_${category}`) || category;
}

function categoryIcon(category) {
  return CATEGORY_META[category]?.icon || '🔧';
}

function categoryColor(category) {
  return CATEGORY_META[category]?.color || 'gray';
}

function partSelectData(partsList, t) {
  const options = (partsList || []).map((p) => ({
    value: String(p.pk),
    label: `${p.full_name || p.name}${p.IPN ? ` [${p.IPN}]` : ''}`
  }));
  return [{ value: '', label: `— ${t('noPart')} —` }, ...options];
}

// ---------------------------------------------------------------------------
// Status helpers / formatting
// ---------------------------------------------------------------------------

const STATUS_COLORS = {
  completed: 'green',
  in_progress: 'blue',
  on_track: 'teal',
  due_soon: 'yellow',
  overdue: 'red',
  no_target: 'gray',
  empty: 'gray'
};

const STATUS_ICONS = {
  completed: '✓',
  in_progress: '▶',
  on_track: '●',
  due_soon: '◔',
  overdue: '!',
  no_target: '○',
  empty: '○'
};

const STATUS_HEX = {
  completed: '#2f9e44',
  in_progress: '#1971c2',
  on_track: '#0ca678',
  due_soon: '#f08c00',
  overdue: '#e03131',
  no_target: '#868e96',
  empty: '#868e96'
};

function statusLabel(status, t) {
  return (
    {
      completed: t('completed'),
      in_progress: t('inProgress'),
      on_track: t('onTrack'),
      due_soon: t('dueSoon'),
      overdue: t('overdue'),
      no_target: t('noTarget'),
      empty: t('empty')
    }[status] || status
  );
}

function varianceText(days, t) {
  if (days === null || days === undefined) return '—';
  if (days === 0) return t('onTime');
  if (days > 0) return `${t('lateBy')} ${days} ${t('days')}`;
  return `${t('earlyBy')} ${-days} ${t('days')}`;
}

function etaInfo(summary, t) {
  const eta = summary?.eta || {};
  if (!eta.date) {
    return { text: t('etaUnknown'), color: 'gray' };
  }

  if (eta.basis === 'completed') {
    let text = `${t('actualCompletion')}: ${eta.date}`;
    if (eta.vs_target_days !== null && eta.vs_target_days !== undefined) {
      text += ` (${varianceText(eta.vs_target_days, t)})`;
    }
    return { text, color: 'green' };
  }

  const details = [];
  if (eta.days_remaining !== null && eta.days_remaining !== undefined) {
    details.push(`${eta.days_remaining} ${t('daysRemaining')}`);
  }
  if (eta.vs_target_days !== null && eta.vs_target_days !== undefined) {
    if (eta.vs_target_days < 0) {
      details.push(`${t('aheadBy')} ${-eta.vs_target_days} ${t('days')}`);
    } else if (eta.vs_target_days > 0) {
      details.push(`${t('behindBy')} ${eta.vs_target_days} ${t('days')}`);
    } else {
      details.push(t('onTarget'));
    }
  }

  let text = `${t('eta')}: ${eta.date}`;
  if (details.length) text += ` (${details.join(', ')})`;

  const color =
    eta.status === 'behind' ? 'orange' : eta.status === 'ahead' ? 'teal' : 'blue';
  return { text, color };
}

function extractError(error, fallback) {
  const data = error?.response?.data;
  if (data?.errors && Array.isArray(data.errors)) return data.errors.join('; ');
  if (typeof data?.detail === 'string') return data.detail;
  if (typeof data === 'string' && data) return data;
  return fallback;
}

function isStaffUser(context) {
  const user = context?.user;
  if (!user) return false;
  try {
    if (typeof user.isStaff === 'function' && user.isStaff()) return true;
    if (typeof user.isSuperuser === 'function' && user.isSuperuser()) return true;
    // Non-admin users with edit permissions on parts/BOM may also edit
    if (typeof user.hasChangeRole === 'function') {
      return !!(
        user.hasChangeRole('part') ||
        user.hasChangeRole('bom') ||
        user.hasChangeRole('part_category')
      );
    }
    const roles = user.roles || {};
    return ['part', 'bom', 'part_category'].some(
      (role) => Array.isArray(roles[role]) && roles[role].includes('change')
    );
  } catch {
    // ignore
  }
  return !!(user.is_staff || user.is_superuser);
}

// ---------------------------------------------------------------------------
// Small display components
// ---------------------------------------------------------------------------

function StatusBadge({ status, t }) {
  return h(
    M.Badge,
    {
      color: STATUS_COLORS[status] || 'gray',
      variant: 'light',
      size: 'sm',
      radius: 'sm'
    },
    `${STATUS_ICONS[status] || '•'} ${statusLabel(status, t)}`
  );
}

function StatCard({ icon, label, value, color, hint }) {
  return h(
    M.Paper,
    { withBorder: true, radius: 'md', p: 'md', shadow: 'xs' },
    h(
      M.Group,
      { gap: 'sm', align: 'center', wrap: 'nowrap' },
      h(
        'div',
        {
          style: {
            width: 44,
            height: 44,
            borderRadius: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 22,
            background: '#f1f3f5',
            flexShrink: 0
          }
        },
        icon
      ),
      h(
        M.Stack,
        { gap: 0, style: { minWidth: 0 } },
        h(M.Text, { size: 'xs', c: 'dimmed', tt: 'uppercase', fw: 600 }, label),
        h(
          M.Text,
          { size: '24px', fw: 700, c: color || undefined, lh: 1.2 },
          value
        ),
        hint ? h(M.Text, { size: 'xs', c: 'dimmed' }, hint) : null
      )
    )
  );
}

// ---------------------------------------------------------------------------
// Programme modal
// ---------------------------------------------------------------------------

function ProgrammeModal({ opened, initial, onClose, onSave, t }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!opened) return;
    setName(initial?.name || '');
    setDescription(initial?.description || '');
    setStartDate(initial?.start_date || '');
    setTargetDate(initial?.target_date || '');
    setError(null);
    setSaving(false);
  }, [opened, initial]);

  const submit = async (event) => {
    event.preventDefault();
    if (!name.trim()) {
      setError(`${t('name')}: required`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        description: description.trim(),
        start_date: startDate || null,
        target_date: targetDate || null
      });
      onClose();
    } catch (err) {
      setError(extractError(err, t('saveError')));
    } finally {
      setSaving(false);
    }
  };

  return h(
    M.Modal,
    {
      opened,
      onClose,
      title: initial ? t('editProgramme') : t('newProgramme'),
      centered: true,
      size: 'lg'
    },
    h(
      'form',
      { onSubmit: submit },
      h(
        M.Stack,
        { gap: 'sm' },
        error
          ? h(M.Alert, { color: 'red', variant: 'light' }, String(error))
          : null,
        h(M.TextInput, {
          label: t('name'),
          placeholder: t('namePlaceholder'),
          required: true,
          value: name,
          onChange: (e) => setName(e.currentTarget.value)
        }),
        h(M.Textarea, {
          label: t('description'),
          placeholder: t('descriptionPlaceholder'),
          autosize: true,
          minRows: 2,
          value: description,
          onChange: (e) => setDescription(e.currentTarget.value)
        }),
        h(
          M.Group,
          { grow: true, align: 'flex-start' },
          h(M.TextInput, {
            label: t('startDate'),
            type: 'date',
            value: startDate,
            onChange: (e) => setStartDate(e.currentTarget.value)
          }),
          h(M.TextInput, {
            label: t('targetDate'),
            type: 'date',
            value: targetDate,
            onChange: (e) => setTargetDate(e.currentTarget.value)
          })
        ),
        h(
          M.Group,
          { justify: 'flex-end', mt: 'sm' },
          h(M.Button, { variant: 'default', onClick: onClose }, t('cancel')),
          h(
            M.Button,
            { type: 'submit', loading: saving },
            saving ? t('saving') : t('save')
          )
        )
      )
    )
  );
}

// ---------------------------------------------------------------------------
// Milestone modal
// ---------------------------------------------------------------------------

function MilestoneModal({ opened, initial, onClose, onSave, t }) {
  const [name, setName] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [actualDate, setActualDate] = useState('');
  const [progress, setProgress] = useState(0);
  const [weight, setWeight] = useState(1);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!opened) return;
    setName(initial?.name || '');
    setTargetDate(initial?.target_date || '');
    setActualDate(initial?.actual_date || '');
    setProgress(initial?.progress ?? 0);
    setWeight(initial?.weight ?? 1);
    setNotes(initial?.notes || '');
    setError(null);
    setSaving(false);
  }, [opened, initial]);

  const submit = async (event) => {
    event.preventDefault();
    if (!name.trim()) {
      setError(`${t('name')}: required`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        target_date: targetDate || null,
        actual_date: actualDate || null,
        progress: Number(progress) || 0,
        weight: Number(weight) || 0,
        notes: notes.trim()
      });
      onClose();
    } catch (err) {
      setError(extractError(err, t('saveError')));
    } finally {
      setSaving(false);
    }
  };

  return h(
    M.Modal,
    {
      opened,
      onClose,
      title: initial ? t('editMilestone') : t('addMilestone'),
      centered: true,
      size: 'lg'
    },
    h(
      'form',
      { onSubmit: submit },
      h(
        M.Stack,
        { gap: 'sm' },
        error
          ? h(M.Alert, { color: 'red', variant: 'light' }, String(error))
          : null,
        h(M.TextInput, {
          label: t('name'),
          placeholder: t('namePlaceholder'),
          required: true,
          value: name,
          onChange: (e) => setName(e.currentTarget.value)
        }),
        h(
          M.Group,
          { grow: true, align: 'flex-start' },
          h(M.TextInput, {
            label: t('targetDate'),
            type: 'date',
            value: targetDate,
            onChange: (e) => setTargetDate(e.currentTarget.value)
          }),
          h(M.TextInput, {
            label: t('actualDate'),
            type: 'date',
            value: actualDate,
            onChange: (e) => setActualDate(e.currentTarget.value)
          })
        ),
        h(
          M.Group,
          { grow: true, align: 'flex-start' },
          h(M.NumberInput, {
            label: `${t('progress')} (%)`,
            min: 0,
            max: 100,
            step: 5,
            value: actualDate ? 100 : progress,
            disabled: !!actualDate,
            onChange: (value) =>
              setProgress(value === '' ? 0 : Number(value) || 0)
          }),
          h(M.NumberInput, {
            label: t('weight'),
            min: 0,
            step: 0.5,
            value: weight,
            onChange: (value) =>
              setWeight(value === '' ? 0 : Number(value) || 0)
          })
        ),
        h(M.Textarea, {
          label: t('notes'),
          placeholder: t('notesPlaceholder'),
          autosize: true,
          minRows: 2,
          value: notes,
          onChange: (e) => setNotes(e.currentTarget.value)
        }),
        h(
          M.Group,
          { justify: 'flex-end', mt: 'sm' },
          h(M.Button, { variant: 'default', onClick: onClose }, t('cancel')),
          h(
            M.Button,
            { type: 'submit', loading: saving },
            saving ? t('saving') : t('save')
          )
        )
      )
    )
  );
}

// ---------------------------------------------------------------------------
// Add component modal (catalogue + custom form)
// ---------------------------------------------------------------------------

function ComponentAddModal({ opened, onClose, onAdd, onAddPreset, t, partsList }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('custom');
  const [partId, setPartId] = useState('');
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!opened) return;
    setName('');
    setCategory('custom');
    setPartId('');
    setQty(1);
    setNotes('');
    setSaving(false);
    setError(null);
  }, [opened]);

  const addPreset = async (preset) => {
    setSaving(true);
    setError(null);
    try {
      if (typeof onAddPreset === 'function') {
        await onAddPreset(preset, t(preset.key));
      } else {
        await onAdd({
          name: t(preset.key),
          category: preset.category,
          qty: 1,
          notes: '',
          part_id: null
        });
      }
      onClose();
    } catch (err) {
      setError(extractError(err, t('saveError')));
    } finally {
      setSaving(false);
    }
  };

  const addSelectedPart = async () => {
    const selected = (partsList || []).find(
      (p) => String(p.pk) === String(partId)
    );
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await onAdd({
        name: selected.name,
        category: 'custom',
        qty: 1,
        notes: '',
        part_id: selected.pk
      });
      onClose();
    } catch (err) {
      setError(extractError(err, t('saveError')));
    } finally {
      setSaving(false);
    }
  };

  const submitCustom = async (event) => {
    event.preventDefault();
    if (!name.trim()) {
      setError(`${t('name')}: required`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onAdd({
        name: name.trim(),
        category,
        qty: Number(qty) || 1,
        notes: notes.trim(),
        part_id: partId ? Number(partId) : null
      });
      onClose();
    } catch (err) {
      setError(extractError(err, t('saveError')));
    } finally {
      setSaving(false);
    }
  };

  return h(
    M.Modal,
    {
      opened,
      onClose,
      title: t('addComponent'),
      centered: true,
      size: 'xl'
    },
    h(
      M.Stack,
      { gap: 'md' },
      error
        ? h(M.Alert, { color: 'red', variant: 'light' }, String(error))
        : null,
      // Select an existing part from the InvenTree Parts table
      h(
        M.Box,
        null,
        h(M.Text, { size: 'sm', fw: 600 }, `📦 ${t('selectFromParts')}`),
        h(M.Text, { size: 'xs', c: 'dimmed', mb: 6 }, t('selectFromPartsHint')),
        h(
          M.Group,
          { align: 'flex-end', wrap: 'nowrap' },
          h(M.Select, {
            placeholder: t('partSearchPlaceholder'),
            searchable: true,
            clearable: true,
            value: partId,
            onChange: (value) => setPartId(value || ''),
            data: partSelectData(partsList, t),
            nothingFoundMessage: t('partsLoading'),
            style: { flex: 1 }
          }),
          h(
            M.Button,
            {
              disabled: !partId || saving,
              loading: saving && !!partId,
              onClick: addSelectedPart
            },
            `+ ${t('addSelectedPart')}`
          )
        )
      ),
      h(M.Divider, { label: t('orChoosePreset'), labelPosition: 'left' }),
      h(M.Text, { size: 'sm', fw: 600 }, t('chooseCatalogue')),
      h(M.Text, { size: 'xs', c: 'dimmed' }, t('catalogueHint')),
      h(
        'div',
        {
          style: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
            gap: 8
          }
        },
        COMPONENT_CATALOGUE.map((preset) =>
          h(
            M.Button,
            {
              key: preset.key,
              variant: 'light',
              color: categoryColor(preset.category),
              disabled: saving,
              onClick: () => addPreset(preset),
              styles: {
                root: {
                  height: 'auto',
                  padding: '8px 10px',
                  justifyContent: 'flex-start'
                },
                label: { whiteSpace: 'normal', textAlign: 'left' }
              }
            },
            h(
              'span',
              { style: { marginRight: 6, fontSize: 18 } },
              preset.icon
            ),
            h('span', { style: { fontSize: 13 } }, t(preset.key))
          )
        )
      ),
      h(M.Divider, { label: t('customComponent'), labelPosition: 'left' }),
      h(M.Text, { size: 'xs', c: 'dimmed' }, t('customHint')),
      h(
        'form',
        { onSubmit: submitCustom },
        h(
          M.Stack,
          { gap: 'sm' },
          h(
            M.Group,
            { grow: true, align: 'flex-start' },
            h(M.TextInput, {
              label: t('name'),
              placeholder: t('namePlaceholder'),
              value: name,
              onChange: (e) => setName(e.currentTarget.value),
              style: { flex: 2 }
            }),
            h(M.Select, {
              label: t('categoryLabel'),
              value: category,
              allowDeselect: false,
              onChange: (value) => setCategory(value || 'custom'),
              data: CATEGORY_KEYS.map((key) => ({
                value: key,
                label: `${categoryIcon(key)} ${categoryLabel(key, t)}`
              })),
              style: { flex: 1, minWidth: 150 }
            }),
            h(M.NumberInput, {
              label: t('quantity'),
              min: 1,
              max: 9999,
              value: qty,
              onChange: (value) =>
                setQty(value === '' ? 1 : Number(value) || 1),
              style: { width: 100 }
            })
          ),
          h(M.Select, {
            label: `🔗 ${t('selectPart')}`,
            placeholder: t('partSearchPlaceholder'),
            searchable: true,
            clearable: true,
            value: partId,
            onChange: (value) => setPartId(value || ''),
            data: partSelectData(partsList, t),
            nothingFoundMessage: t('partsLoading')
          }),
          h(M.TextInput, {
            label: t('notes'),
            placeholder: t('notesPlaceholder'),
            value: notes,
            onChange: (e) => setNotes(e.currentTarget.value)
          }),
          h(
            M.Group,
            { justify: 'flex-end' },
            h(M.Button, { variant: 'default', onClick: onClose }, t('cancel')),
            h(
              M.Button,
              { type: 'submit', loading: saving },
              saving ? t('saving') : t('save')
            )
          )
        )
      )
    )
  );
}

// ---------------------------------------------------------------------------
// Edit component modal
// ---------------------------------------------------------------------------

function ComponentEditModal({ opened, initial, onClose, onSave, t, partsList }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('custom');
  const [partId, setPartId] = useState('');
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!opened) return;
    setName(initial?.name || '');
    setCategory(initial?.category || 'custom');
    setPartId(initial?.part_id ? String(initial.part_id) : '');
    setQty(initial?.qty ?? 1);
    setNotes(initial?.notes || '');
    setSaving(false);
    setError(null);
  }, [opened, initial]);

  const submit = async (event) => {
    event.preventDefault();
    if (!name.trim()) {
      setError(`${t('name')}: required`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        category,
        qty: Number(qty) || 1,
        notes: notes.trim(),
        part_id: partId ? Number(partId) : null
      });
      onClose();
    } catch (err) {
      setError(extractError(err, t('saveError')));
    } finally {
      setSaving(false);
    }
  };

  return h(
    M.Modal,
    {
      opened,
      onClose,
      title: t('editComponent'),
      centered: true,
      size: 'md'
    },
    h(
      'form',
      { onSubmit: submit },
      h(
        M.Stack,
        { gap: 'sm' },
        error
          ? h(M.Alert, { color: 'red', variant: 'light' }, String(error))
          : null,
        h(M.TextInput, {
          label: t('name'),
          required: true,
          value: name,
          onChange: (e) => setName(e.currentTarget.value)
        }),
        h(
          M.Group,
          { grow: true, align: 'flex-start' },
          h(M.Select, {
            label: t('categoryLabel'),
            value: category,
            allowDeselect: false,
            onChange: (value) => setCategory(value || 'custom'),
            data: CATEGORY_KEYS.map((key) => ({
              value: key,
              label: `${categoryIcon(key)} ${categoryLabel(key, t)}`
            })),
            style: { flex: 1 }
          }),
          h(M.NumberInput, {
            label: t('quantity'),
            min: 1,
            max: 9999,
            value: qty,
            onChange: (value) =>
              setQty(value === '' ? 1 : Number(value) || 1),
            style: { width: 100 }
          })
        ),
        h(M.Select, {
          label: `🔗 ${t('selectPart')}`,
          placeholder: t('partSearchPlaceholder'),
          searchable: true,
          clearable: true,
          value: partId,
          onChange: (value) => setPartId(value || ''),
          data: partSelectData(partsList, t),
          nothingFoundMessage: t('partsLoading')
        }),
        h(M.TextInput, {
          label: t('notes'),
          placeholder: t('notesPlaceholder'),
          value: notes,
          onChange: (e) => setNotes(e.currentTarget.value)
        }),
        h(
          M.Group,
          { justify: 'flex-end', mt: 'sm' },
          h(M.Button, { variant: 'default', onClick: onClose }, t('cancel')),
          h(
            M.Button,
            { type: 'submit', loading: saving },
            saving ? t('saving') : t('save')
          )
        )
      )
    )
  );
}

// ---------------------------------------------------------------------------
// Confirm delete modal
// ---------------------------------------------------------------------------

function ConfirmModal({ opened, message, onClose, onConfirm, t }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (opened) {
      setBusy(false);
      setError(null);
    }
  }, [opened]);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(extractError(err, t('saveError')));
      setBusy(false);
    }
  };

  return h(
    M.Modal,
    {
      opened,
      onClose,
      title: t('confirmDelete'),
      centered: true,
      size: 'md'
    },
    h(
      M.Stack,
      { gap: 'sm' },
      error
        ? h(M.Alert, { color: 'red', variant: 'light' }, String(error))
        : null,
      h(M.Text, null, message),
      h(
        M.Group,
        { justify: 'flex-end' },
        h(M.Button, { variant: 'default', onClick: onClose }, t('cancel')),
        h(
          M.Button,
          { color: 'red', loading: busy, onClick: confirm },
          t('delete')
        )
      )
    )
  );
}

// ---------------------------------------------------------------------------
// Component card (visual BOM tile)
// ---------------------------------------------------------------------------

function ComponentTile({
  component,
  t,
  staff,
  onQtyChange,
  onEdit,
  onDelete,
  onOpenPart
}) {
  const color = categoryColor(component.category);
  const icon = categoryIcon(component.category);
  const qty = Number(component.qty) || 1;
  const part = component.part_detail;
  const shortage = part
    ? Math.max(0, qty - (Number(part.in_stock) || 0))
    : 0;

  return h(
    M.Paper,
    {
      withBorder: true,
      radius: 'md',
      p: 'xs',
      shadow: 'xs',
      style: { position: 'relative' }
    },
    h(
      M.Stack,
      { gap: 6 },
      h(
        M.Group,
        { gap: 8, wrap: 'nowrap', align: 'flex-start' },
        h(
          'div',
          {
            style: {
              width: 36,
              height: 36,
              borderRadius: 10,
              background: '#f8f9fa',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 20,
              flexShrink: 0
            }
          },
          icon
        ),
        h(
          M.Box,
          { style: { flex: 1, minWidth: 0 } },
          h(
            M.Text,
            { size: 'sm', fw: 600, lh: 1.25, title: component.name },
            component.name
          ),
          h(
            M.Badge,
            {
              color,
              variant: 'light',
              size: 'xs',
              radius: 'sm',
              mt: 4
            },
            categoryLabel(component.category, t)
          )
        )
      ),
      part
        ? h(
            M.Box,
            null,
            h(
              M.Button,
              {
                size: 'compact-xs',
                variant: 'light',
                color: 'cyan',
                title: t('viewPart'),
                onClick: () => onOpenPart(part.pk),
                styles: {
                  root: { height: 'auto', padding: '2px 6px' },
                  label: { whiteSpace: 'normal', textAlign: 'left' }
                }
              },
              `🔗 ${part.full_name}${part.IPN ? ` [${part.IPN}]` : ''}`
            ),
            h(
              M.Text,
              {
                size: 'xs',
                mt: 3,
                fw: 500,
                c: shortage > 0 ? 'orange' : 'green'
              },
              `🏬 ${t('partInStock')}: ${part.in_stock}${part.units ? ` ${part.units}` : ''}`,
              shortage > 0 ? `（${t('partShortage')} ${shortage}）` : ''
            )
          )
        : component.part_id
          ? h(
              M.Text,
              { size: 'xs', c: 'dimmed' },
              `🔗 ${t('noPart')}`
            )
          : h(
              M.Text,
              { size: 'xs', c: 'orange' },
              `⚠️ ${t('unlinkedPartWarn')}`
            ),
      component.notes
        ? h(M.Text, { size: 'xs', c: 'dimmed' }, component.notes)
        : null,
      h(
        M.Group,
        { justify: 'space-between', gap: 4, wrap: 'nowrap' },
        staff
          ? h(
              M.Group,
              { gap: 2, wrap: 'nowrap', align: 'center' },
              h(
                M.Button,
                {
                  size: 'compact-xs',
                  variant: 'default',
                  disabled: qty <= 1,
                  onClick: () => onQtyChange(component, qty - 1),
                  'aria-label': 'decrease'
                },
                '−'
              ),
              h(
                M.Text,
                { size: 'sm', fw: 700, ta: 'center', style: { minWidth: 28 } },
                `${qty}`
              ),
              h(
                M.Button,
                {
                  size: 'compact-xs',
                  variant: 'default',
                  onClick: () => onQtyChange(component, Math.min(9999, qty + 1)),
                  'aria-label': 'increase'
                },
                '+'
              )
            )
          : h(
              M.Text,
              { size: 'sm', fw: 700 },
              `× ${qty}`
            ),
        staff
          ? h(
              M.Group,
              { gap: 2, wrap: 'nowrap' },
              h(
                M.Button,
                { size: 'compact-xs', variant: 'subtle', onClick: () => onEdit(component) },
                t('edit')
              ),
              h(
                M.Button,
                {
                  size: 'compact-xs',
                  variant: 'subtle',
                  color: 'red',
                  onClick: () => onDelete(component)
                },
                '✕'
              )
            )
          : null
      )
    )
  );
}

// ---------------------------------------------------------------------------
// Milestone timeline item
// ---------------------------------------------------------------------------

function MilestoneTimelineItem({
  milestone,
  isLast,
  t,
  staff,
  onEdit,
  onDelete
}) {
  const color = STATUS_HEX[milestone.status] || '#868e96';
  const progress = Math.max(0, Math.min(100, Number(milestone.progress) || 0));
  const statusIcon = STATUS_ICONS[milestone.status] || '•';

  return h(
    'div',
    { style: { display: 'flex', gap: 12, alignItems: 'stretch' } },
    // Timeline marker
    h(
      'div',
      {
        style: {
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          width: 30,
          flexShrink: 0
        }
      },
      h(
        'div',
        {
          style: {
            width: 28,
            height: 28,
            borderRadius: '50%',
            background: color,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
            fontSize: 14,
            boxShadow: `0 0 0 3px ${color}22`
          }
        },
        statusIcon
      ),
      !isLast
        ? h('div', {
            style: {
              width: 2,
              flex: 1,
              minHeight: 16,
              background: '#dee2e6',
              marginTop: 4
            }
          })
        : null
    ),
    // Card
    h(
      M.Paper,
      {
        withBorder: true,
        radius: 'md',
        p: 'sm',
        shadow: 'xs',
        style: {
          flex: 1,
          marginBottom: isLast ? 0 : 10,
          borderLeft: `3px solid ${color}`
        }
      },
      h(
        M.Stack,
        { gap: 6 },
        h(
          M.Group,
          { justify: 'space-between', align: 'flex-start', wrap: 'wrap' },
          h(
            M.Group,
            { gap: 8, wrap: 'wrap' },
            h(M.Text, { size: 'sm', fw: 700 }, milestone.name),
            h(StatusBadge, { status: milestone.status, t })
          ),
          staff
            ? h(
                M.Group,
                { gap: 2, wrap: 'nowrap' },
                h(
                  M.Button,
                  { size: 'compact-xs', variant: 'subtle', onClick: () => onEdit(milestone) },
                  t('edit')
                ),
                h(
                  M.Button,
                  {
                    size: 'compact-xs',
                    variant: 'subtle',
                    color: 'red',
                    onClick: () => onDelete(milestone)
                  },
                  t('delete')
                )
              )
            : null
        ),
        h(
          M.Group,
          { gap: 'md', wrap: 'wrap' },
          h(
            M.Text,
            { size: 'xs', c: 'dimmed' },
            `🎯 ${t('targetDate')}: `,
            h('b', null, milestone.target_date || '—')
          ),
          milestone.actual_date
            ? h(
                M.Text,
                { size: 'xs', c: 'dimmed' },
                `✅ ${t('actualDate')}: `,
                h('b', null, milestone.actual_date)
              )
            : null,
          milestone.variance_days !== null &&
          milestone.variance_days !== undefined
            ? h(
                M.Badge,
                {
                  size: 'xs',
                  color:
                    milestone.variance_days > 0
                      ? 'red'
                      : milestone.variance_days < 0
                        ? 'green'
                        : 'gray',
                  variant: 'light'
                },
                varianceText(milestone.variance_days, t)
              )
            : null
        ),
        milestone.notes
          ? h(M.Text, { size: 'xs', c: 'dimmed' }, milestone.notes)
          : null,
        h(
          M.Group,
          { gap: 8, wrap: 'nowrap' },
          h(M.Progress, {
            value: progress,
            color:
              milestone.status === 'completed'
                ? 'green'
                : milestone.status === 'overdue'
                  ? 'red'
                  : 'blue',
            size: 'md',
            radius: 'sm',
            style: { flex: 1 }
          }),
          h(M.Text, { size: 'xs', fw: 600, w: 38 }, `${progress}%`)
        )
      )
    )
  );
}

// ---------------------------------------------------------------------------
// Programme card
// ---------------------------------------------------------------------------

function ProgrammeCard({
  programme,
  t,
  staff,
  onEditProgramme,
  onDeleteProgramme,
  onAddMilestone,
  onEditMilestone,
  onDeleteMilestone,
  onAddComponent,
  onEditComponent,
  onDeleteComponent,
  onComponentQtyChange,
  onOpenPart,
  onOpenManufacturing
}) {
  const summary = programme.summary || {};
  const eta = etaInfo(summary, t);
  const milestones = programme.milestones || [];
  const components = programme.components || [];
  const progress = Math.max(0, Math.min(100, Number(summary.progress) || 0));
  const progressColor =
    summary.status === 'completed'
      ? 'green'
      : summary.status === 'overdue'
        ? 'red'
        : 'blue';

  const targetLine = (() => {
    if (summary.target_date) {
      let text = `${t('targetLabel')}: ${summary.target_date}`;
      if (
        summary.status !== 'completed' &&
        summary.days_to_target !== null &&
        summary.days_to_target !== undefined
      ) {
        text +=
          summary.days_to_target < 0
            ? ` (${-summary.days_to_target} ${t('daysOverdue')})`
            : ` (${summary.days_to_target} ${t('daysLeft')})`;
      }
      return text;
    }
    return t('noTargetSet');
  })();

  return h(
    M.Paper,
    { withBorder: true, radius: 'lg', p: 'lg', shadow: 'sm' },
    h(
      M.Stack,
      { gap: 'md' },

      // Header
      h(
        M.Group,
        { justify: 'space-between', align: 'flex-start', wrap: 'wrap' },
        h(
          M.Group,
          { gap: 'sm', align: 'flex-start', wrap: 'nowrap', style: { flex: '1 1 360px' } },
          // Robot avatar
          h(
            'div',
            {
              style: {
                width: 54,
                height: 54,
                borderRadius: 16,
                background:
                  'linear-gradient(135deg, #e7f5ff 0%, #f3d9fa 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 30,
                flexShrink: 0
              },
              title: t('robotAvatar')
            },
            '🤖'
          ),
          h(
            M.Box,
            { style: { flex: 1, minWidth: 0 } },
            h(
              M.Group,
              { gap: 'sm', wrap: 'wrap' },
              h(M.Title, { order: 3, m: 0 }, programme.name),
              h(StatusBadge, { status: summary.status, t })
            ),
            programme.description
              ? h(M.Text, { size: 'sm', c: 'dimmed', mt: 2 }, programme.description)
              : null
          )
        ),
        staff
          ? h(
              M.Group,
              { gap: 'xs', wrap: 'wrap' },
              h(
                M.Button,
                {
                  size: 'xs',
                  variant: 'light',
                  onClick: () => onAddComponent(programme)
                },
                `+ 🧩 ${t('addComponent')}`
              ),
              h(
                M.Button,
                {
                  size: 'xs',
                  variant: 'light',
                  onClick: () => onAddMilestone(programme)
                },
                `+ 🚩 ${t('addMilestone')}`
              ),
              h(
                M.Button,
                {
                  size: 'xs',
                  variant: 'subtle',
                  onClick: () => onEditProgramme(programme)
                },
                t('edit')
              ),
              h(
                M.Button,
                {
                  size: 'xs',
                  variant: 'subtle',
                  color: 'red',
                  onClick: () => onDeleteProgramme(programme)
                },
                t('delete')
              )
            )
          : null
      ),

      // Progress
      h(
        M.Box,
        null,
        h(
          M.Group,
          { justify: 'space-between', mb: 4, wrap: 'wrap' },
          h(M.Text, { size: 'sm', fw: 700 }, `📊 ${t('progress')}: ${progress}%`),
          h(
            M.Text,
            { size: 'sm', c: 'dimmed' },
            `${summary.completed_count || 0} / ${summary.milestone_count || 0} ${t('milestonesDone')}`
          )
        ),
        h(M.Progress, {
          value: progress,
          color: progressColor,
          size: 'xl',
          radius: 'xl',
          striped: progress > 0 && progress < 100,
          animated: progress > 0 && progress < 100
        })
      ),

      // Dates / ETA
      h(
        M.Group,
        { gap: 'sm', wrap: 'wrap' },
        summary.start_date
          ? h(
              M.Badge,
              { variant: 'light', color: 'gray', size: 'md', radius: 'sm' },
              `🚀 ${t('startLabel')}: ${summary.start_date}`
            )
          : null,
        h(
          M.Badge,
          {
            variant: 'light',
            color: summary.status === 'overdue' ? 'red' : 'blue',
            size: 'md',
            radius: 'sm'
          },
          `🎯 ${targetLine}`
        ),
        h(
          M.Badge,
          { color: eta.color, variant: 'light', size: 'md', radius: 'sm' },
          `⏱️ ${eta.text}`
        )
      ),

      // Finished robot product (assembly part) + native BOM sync info
      ((product) =>
        h(
          M.Paper,
          {
            withBorder: true,
            radius: 'md',
            p: 'sm',
            style: { background: '#f8f9fa' }
          },
          h(
            M.Stack,
            { gap: 4 },
            h(
              M.Group,
              { justify: 'space-between', align: 'center', wrap: 'wrap' },
              h(
                M.Group,
                { gap: 8, wrap: 'wrap' },
                h('span', { style: { fontSize: 20 } }, '🤖'),
                h(M.Text, { size: 'sm', fw: 700 }, `${t('productPartLabel')}:`),
                product
                  ? h(
                      M.Button,
                      {
                        size: 'compact-sm',
                        variant: 'light',
                        color: 'blue',
                        onClick: () => onOpenPart(product.pk)
                      },
                      `🔗 ${product.full_name}${product.IPN ? ` [${product.IPN}]` : ''}`
                    )
                  : h(M.Text, { size: 'sm', c: 'dimmed' }, t('noProductPart'))
              ),
              product
                ? h(
                    M.Group,
                    { gap: 'xs', wrap: 'wrap' },
                    h(
                      M.Badge,
                      { variant: 'light', color: 'green', radius: 'sm' },
                      `🏬 ${t('partInStock')}: ${product.in_stock}`
                    ),
                    h(
                      M.Badge,
                      { variant: 'light', color: 'grape', radius: 'sm' },
                      `📋 ${fmt(t('nativeBomLabel'), {
                        count: product.bom_item_count ?? 0
                      })}`
                    ),
                    h(
                      M.Badge,
                      {
                        variant: 'light',
                        color: 'orange',
                        radius: 'sm',
                        style: { cursor: 'pointer' },
                        onClick: () => onOpenManufacturing()
                      },
                      `🏭 ${fmt(t('buildOrdersLabel'), {
                        count: product.build_order_count ?? 0
                      })}`
                    )
                  )
                : null
            ),
            h(M.Text, { size: 'xs', c: 'dimmed' }, t('productBomSyncHint'))
          )
        ))(programme.product_part),

      h(M.Divider, { my: 2 }),

      // ------------------------------------------------------------------
      // Components / BOM section
      // ------------------------------------------------------------------
      h(
        M.Box,
        null,
        h(
          M.Group,
          { justify: 'space-between', align: 'center', wrap: 'wrap', mb: 8 },
          h(
            M.Group,
            { gap: 'xs', wrap: 'wrap' },
            h(M.Text, { size: 'md', fw: 700 }, `🧩 ${t('components')}`),
            h(
              M.Badge,
              { variant: 'light', color: 'grape', radius: 'sm' },
              fmt(t('componentCount'), {
                count: summary.component_count ?? components.length,
                qty: summary.component_qty ?? 0
              })
            )
          ),
          staff
            ? h(
                M.Button,
                {
                  size: 'xs',
                  variant: 'light',
                  color: 'grape',
                  onClick: () => onAddComponent(programme)
                },
                `+ ${t('addComponent')}`
              )
            : null
        ),
        components.length === 0
          ? h(
              M.Paper,
              {
                withBorder: true,
                radius: 'md',
                p: 'md',
                ta: 'center',
                style: { borderStyle: 'dashed', background: '#fafafa' }
              },
              h(M.Text, { size: 'sm', c: 'dimmed' }, t('noComponents'))
            )
          : h(
              'div',
              {
                style: {
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                  gap: 10
                }
              },
              components.map((component) =>
                h(ComponentTile, {
                  key: component.id,
                  component,
                  t,
                  staff,
                  onQtyChange: (c, qty) =>
                    onComponentQtyChange(programme, c, qty),
                  onEdit: (c) => onEditComponent(programme, c),
                  onDelete: (c) => onDeleteComponent(programme, c),
                  onOpenPart: (pk) => onOpenPart(pk)
                })
              )
            )
      ),

      h(M.Divider, { my: 2 }),

      // ------------------------------------------------------------------
      // Milestones timeline
      // ------------------------------------------------------------------
      h(
        M.Box,
        null,
        h(
          M.Group,
          { justify: 'space-between', align: 'center', wrap: 'wrap', mb: 8 },
          h(M.Text, { size: 'md', fw: 700 }, `🚩 ${t('milestones')}`),
          staff
            ? h(
                M.Button,
                {
                  size: 'xs',
                  variant: 'light',
                  onClick: () => onAddMilestone(programme)
                },
                `+ ${t('addMilestone')}`
              )
            : null
        ),
        milestones.length === 0
          ? h(
              M.Paper,
              {
                withBorder: true,
                radius: 'md',
                p: 'md',
                ta: 'center',
                style: { borderStyle: 'dashed', background: '#fafafa' }
              },
              h(M.Text, { size: 'sm', c: 'dimmed' }, t('noMilestones'))
            )
          : h(
              M.Box,
              null,
              milestones.map((milestone, index) =>
                h(MilestoneTimelineItem, {
                  key: milestone.id,
                  milestone,
                  isLast: index === milestones.length - 1,
                  t,
                  staff,
                  onEdit: (m) => onEditMilestone(programme, m),
                  onDelete: (m) => onDeleteMilestone(programme, m)
                })
              )
            )
      )
    )
  );
}

// ---------------------------------------------------------------------------
// User guide modal
// ---------------------------------------------------------------------------

function GuideSections({ context }) {
  const locale = String(context?.locale || '').toLowerCase();
  const lang = locale.startsWith('zh') ? 'zh' : 'en';
  const sections = GUIDE_SECTIONS[lang] || GUIDE_SECTIONS.en;

  return h(
    M.Stack,
    { gap: 'sm' },
    sections.map((section) =>
      h(
        M.Paper,
        {
          key: section.title,
          withBorder: true,
          radius: 'md',
          p: 'sm',
          shadow: 'xs'
        },
        h(
          M.Stack,
          { gap: 4 },
          h(M.Text, { size: 'sm', fw: 700 }, section.title),
          section.items.map((item, index) =>
            h(
              M.Text,
              { key: index, size: 'sm', c: 'dimmed', lh: 1.5 },
              item
            )
          )
        )
      )
    )
  );
}

function GuideModal({ opened, onClose, t, context }) {
  return h(
    M.Modal,
    {
      opened,
      onClose,
      title: `📘 ${t('guideTitle')}`,
      size: 'xl',
      centered: true,
      styles: { body: { maxHeight: '75vh', overflowY: 'auto' } }
    },
    h(GuideSections, { context })
  );
}

function GuidePage({ context }) {
  const t = useMemo(() => getTranslator(context), [context?.locale]);
  return h(
    M.Stack,
    { gap: 'md', p: 'md' },
    h(
      M.Group,
      { gap: 'sm', wrap: 'nowrap', align: 'center' },
      h('span', { style: { fontSize: 32 } }, '📘'),
      h(
        M.Box,
        null,
        h(M.Title, { order: 2, m: 0 }, t('guideTitle')),
        h(
          M.Text,
          { size: 'sm', c: 'dimmed', mt: 4 },
          'InvenTree 使用指南（简体中文）— 机器人产品 / OEM 零件 / BOM / 生产 / 销售'
        )
      )
    ),
    h(GuideSections, { context })
  );
}

// ---------------------------------------------------------------------------
// Main dashboard
// ---------------------------------------------------------------------------

function MilestoneDashboard({ context }) {
  const t = useMemo(() => getTranslator(context), [context?.locale]);
  const staff = isStaffUser(context);
  const api = context.api;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [programmes, setProgrammes] = useState([]);
  const [overview, setOverview] = useState(null);
  const [partsList, setPartsList] = useState([]);
  const [initializing, setInitializing] = useState(false);
  const [notice, setNotice] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const [programmeModal, setProgrammeModal] = useState({
    opened: false,
    editing: null
  });
  const [milestoneModal, setMilestoneModal] = useState({
    opened: false,
    programmeId: null,
    editing: null
  });
  const [componentAddModal, setComponentAddModal] = useState({
    opened: false,
    programmeId: null
  });
  const [componentEditModal, setComponentEditModal] = useState({
    opened: false,
    editing: null
  });
  const [deleteTarget, setDeleteTarget] = useState({
    opened: false,
    type: null,
    id: null,
    message: ''
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get(`${API_BASE}programmes/`);
      setProgrammes(response.data?.programmes || []);
    } catch (err) {
      setError(extractError(err, t('loadError')));
    } finally {
      setLoading(false);
    }
  }, [api, t]);

  useEffect(() => {
    load();
  }, [load]);

  // Load summary counts from the main InvenTree tables (parts, stock, orders, ...)
  const loadOverview = useCallback(async () => {
    try {
      const response = await api.get(`${API_BASE}overview/`);
      setOverview(response.data || null);
    } catch {
      setOverview(null);
    }
  }, [api]);

  // Load real InvenTree parts so components can be linked to the Parts table
  const loadParts = useCallback(async () => {
    try {
      const response = await api.get('/api/part/', {
        params: { limit: 500, active: true, ordering: 'name' }
      });
      setPartsList(response.data?.results || []);
    } catch {
      setPartsList([]);
    }
  }, [api]);

  useEffect(() => {
    loadOverview();
    loadParts();
  }, [loadOverview, loadParts]);

  const navigateTo = useCallback(
    (path) => {
      try {
        if (typeof context.navigate === 'function') {
          context.navigate(path);
          return;
        }
      } catch {
        // fall back to a full page navigation
      }
      window.location.href = `${context.host || ''}/web${path}`;
    },
    [context]
  );

  const openPart = useCallback(
    (pk) => {
      if (pk) navigateTo(`/part/${pk}/`);
    },
    [navigateTo]
  );

  const initRobotDefaults = useCallback(async () => {
    setInitializing(true);
    setNotice(null);
    try {
      await api.post(`${API_BASE}robot-defaults/`, {});
      setNotice(t('initRobotPartsDone'));
      await loadOverview();
      await loadParts();
    } catch (err) {
      setError(extractError(err, t('saveError')));
    } finally {
      setInitializing(false);
    }
  }, [api, loadOverview, loadParts, t]);

  const overviewCards = useMemo(() => {
    if (!overview) return [];
    return [
      {
        key: 'parts',
        icon: '📦',
        color: 'blue',
        label: t('moduleParts'),
        value: overview.parts?.total ?? 0,
        hint: fmt(t('partsHint'), {
          total: overview.parts?.total ?? 0,
          active: overview.parts?.active ?? 0,
          categories: overview.parts?.categories ?? 0
        }),
        path: '/part/'
      },
      {
        key: 'stock',
        icon: '🏬',
        color: 'teal',
        label: t('moduleStock'),
        value: overview.stock?.items ?? 0,
        hint: fmt(t('stockHint'), {
          items: overview.stock?.items ?? 0,
          qty: overview.stock?.quantity ?? 0,
          locations: overview.stock?.locations ?? 0
        }),
        path: '/stock/'
      },
      {
        key: 'manufacturing',
        icon: '🏭',
        color: 'orange',
        label: t('moduleManufacturing'),
        value: overview.manufacturing?.build_orders ?? 0,
        hint: fmt(t('manufacturingHint'), {
          count: overview.manufacturing?.build_orders ?? 0
        }),
        path: '/manufacturing/index/'
      },
      {
        key: 'purchasing',
        icon: '🛒',
        color: 'grape',
        label: t('modulePurchasing'),
        value: overview.purchasing?.purchase_orders ?? 0,
        hint: fmt(t('purchasingHint'), {
          count: overview.purchasing?.purchase_orders ?? 0,
          suppliers: overview.purchasing?.suppliers ?? 0
        }),
        path: '/purchasing/index/'
      },
      {
        key: 'sales',
        icon: '🚚',
        color: 'cyan',
        label: t('moduleSales'),
        value: overview.sales?.sales_orders ?? 0,
        hint: fmt(t('salesHint'), {
          count: overview.sales?.sales_orders ?? 0,
          customers: overview.sales?.customers ?? 0
        }),
        path: '/sales/index/'
      },
      {
        key: 'companies',
        icon: '🏢',
        color: 'pink',
        label: t('moduleCompanies'),
        value: overview.companies?.total ?? 0,
        hint: fmt(t('companiesHint'), {
          count: overview.companies?.total ?? 0,
          manufacturers: overview.companies?.manufacturers ?? 0
        }),
        path: '/purchasing/index/suppliers'
      }
    ];
  }, [overview, t]);

  const stats = useMemo(() => {
    const total = programmes.length;
    const completed = programmes.filter(
      (p) => p.summary?.status === 'completed'
    ).length;
    const overdue = programmes.filter(
      (p) => p.summary?.status === 'overdue'
    ).length;
    const overall = total
      ? Math.round(
          programmes.reduce(
            (sum, p) => sum + (Number(p.summary?.progress) || 0),
            0
          ) / total
        )
      : 0;
    const components = programmes.reduce(
      (sum, p) => sum + (Number(p.summary?.component_qty) || 0),
      0
    );
    return { total, completed, overdue, overall, components };
  }, [programmes]);

  const saveProgramme = async (payload) => {
    const editing = programmeModal.editing;
    if (editing) {
      await api.put(`${API_BASE}programmes/${editing.id}/`, payload);
    } else {
      await api.post(`${API_BASE}programmes/`, payload);
    }
    await load();
  };

  const saveMilestone = async (payload) => {
    const { programmeId, editing } = milestoneModal;
    if (editing) {
      await api.put(`${API_BASE}milestones/${editing.id}/`, payload);
    } else {
      await api.post(
        `${API_BASE}programmes/${programmeId}/milestones/`,
        payload
      );
    }
    await load();
  };

  const addComponent = async (payload) => {
    const { programmeId } = componentAddModal;
    if (!programmeId) return;
    await api.post(
      `${API_BASE}programmes/${programmeId}/components/`,
      payload
    );
    await load();
  };

  const saveComponent = async (payload) => {
    const editing = componentEditModal.editing;
    if (!editing) return;
    await api.put(`${API_BASE}components/${editing.id}/`, payload);
    await load();
  };

  const changeComponentQty = async (programme, component, qty) => {
    try {
      await api.patch(`${API_BASE}components/${component.id}/`, {
        qty: Math.max(1, Math.min(9999, Number(qty) || 1))
      });
      await load();
    } catch (err) {
      setError(extractError(err, t('saveError')));
    }
  };

  const addPresetComponent = async (preset, displayName) => {
    const { programmeId } = componentAddModal;
    if (!programmeId) return;

    let partId = null;
    let partName = displayName;

    try {
      // Create (or reuse) the real InvenTree Part in the matching OEM category
      const partResp = await api.post(`${API_BASE}parts/from-catalogue/`, {
        name: displayName,
        category: preset.category,
        description: displayName
      });
      if (partResp.data?.pk) {
        partId = partResp.data.pk;
        partName = partResp.data.name || displayName;
      }
    } catch {
      // Fall back to an unlinked component if part creation fails
    }

    await api.post(`${API_BASE}programmes/${programmeId}/components/`, {
      name: partName,
      category: preset.category,
      qty: 1,
      notes: '',
      part_id: partId
    });

    await load();
    if (partId) loadParts();
  };

  const confirmDelete = async () => {
    const { type, id } = deleteTarget;
    if (type === 'programme') {
      await api.delete(`${API_BASE}programmes/${id}/`);
    } else if (type === 'milestone') {
      await api.delete(`${API_BASE}milestones/${id}/`);
    } else if (type === 'component') {
      await api.delete(`${API_BASE}components/${id}/`);
    }
    await load();
  };

  return h(
    M.Stack,
    { gap: 'md', p: 'md' },
    // Heading
    h(
      M.Group,
      { justify: 'space-between', align: 'flex-start', wrap: 'wrap' },
      h(
        M.Box,
        null,
        h(
          M.Group,
          { gap: 'sm', wrap: 'nowrap' },
          h('div', { style: { fontSize: 34, lineHeight: 1 } }, '🤖'),
          h(
            M.Box,
            null,
            h(M.Title, { order: 2, m: 0 }, t('title')),
            h(
              M.Text,
              { size: 'sm', c: 'dimmed', maw: 820, mt: 4 },
              t('subtitle')
            )
          )
        )
      ),
      h(
        M.Group,
        { gap: 'xs' },
        h(
          M.Button,
          {
            variant: 'light',
            color: 'blue',
            onClick: () => setGuideOpen(true)
          },
          `📘 ${t('guideButton')}`
        ),
        h(
          M.Button,
          { variant: 'default', onClick: load, loading },
          `🔄 ${t('refresh')}`
        ),
        staff
          ? h(
              M.Button,
              {
                onClick: () =>
                  setProgrammeModal({ opened: true, editing: null })
              },
              `+ ${t('newProgramme')}`
            )
          : null
      )
    ),

    error
      ? h(
          M.Alert,
          {
            color: 'red',
            title: t('loadError'),
            withCloseButton: true,
            onClose: () => setError(null)
          },
          String(error)
        )
      : null,

    // Stats
    h(
      M.SimpleGrid,
      { cols: { base: 1, xs: 2, md: 4 }, spacing: 'md' },
      h(StatCard, { icon: '📁', label: t('programmes'), value: stats.total }),
      h(StatCard, {
        icon: '📊',
        label: t('overallProgress'),
        value: `${stats.overall}%`,
        color: stats.overall >= 100 ? 'green' : 'blue',
        hint: t('weightedProgressHint')
      }),
      h(StatCard, {
        icon: '✅',
        label: t('completed'),
        value: stats.completed,
        color: 'green'
      }),
      h(StatCard, {
        icon: '⚠️',
        label: t('overdue'),
        value: stats.overdue,
        color: stats.overdue > 0 ? 'red' : undefined
      })
    ),

    // InvenTree data overview (linked to the main navigation tables)
    overviewCards.length > 0
      ? h(
          M.Paper,
          { withBorder: true, radius: 'lg', p: 'md', shadow: 'xs' },
          h(
            M.Stack,
            { gap: 'sm' },
            h(
              M.Box,
              null,
              h(
                M.Group,
                { justify: 'space-between', align: 'center', wrap: 'wrap' },
                h(M.Text, { size: 'md', fw: 700 }, `🗂️ ${t('overviewTitle')}`),
                h(
                  M.Group,
                  { gap: 'xs' },
                  staff
                    ? h(
                        M.Button,
                        {
                          size: 'xs',
                          variant: 'light',
                          color: 'grape',
                          loading: initializing,
                          title: t('initRobotPartsHint'),
                          onClick: initRobotDefaults
                        },
                        `🤖 ${t('initRobotParts')}`
                      )
                    : null,
                  h(
                    M.Button,
                    { size: 'xs', variant: 'subtle', onClick: loadOverview },
                    `🔄 ${t('refresh')}`
                  )
                )
              ),
              h(M.Text, { size: 'xs', c: 'dimmed', mt: 2 }, t('overviewHint')),
              h(
                M.Text,
                { size: 'xs', c: 'dimmed', mt: 2 },
                `💡 ${t('defaultBomNote')}`
              ),
              notice
                ? h(
                    M.Alert,
                    {
                      color: 'green',
                      variant: 'light',
                      mt: 6,
                      withCloseButton: true,
                      onClose: () => setNotice(null)
                    },
                    String(notice)
                  )
                : null
            ),
            h(
              M.SimpleGrid,
              { cols: { base: 1, xs: 2, md: 3 }, spacing: 'sm' },
              overviewCards.map((card) =>
                h(
                  M.Paper,
                  {
                    key: card.key,
                    withBorder: true,
                    radius: 'md',
                    p: 'sm',
                    role: 'button',
                    onClick: () => navigateTo(card.path),
                    style: {
                      cursor: 'pointer',
                      transition: 'transform 120ms ease, box-shadow 120ms ease'
                    },
                    onMouseEnter: (e) => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                    },
                    onMouseLeave: (e) => {
                      e.currentTarget.style.transform = 'none';
                    }
                  },
                  h(
                    M.Stack,
                    { gap: 2 },
                    h(
                      M.Group,
                      { gap: 6, wrap: 'nowrap' },
                      h('span', { style: { fontSize: 20 } }, card.icon),
                      h(M.Text, { size: 'sm', fw: 700 }, card.label)
                    ),
                    h(
                      M.Text,
                      { size: '22px', fw: 700, c: card.color, lh: 1.15 },
                      `${card.value}`
                    ),
                    h(
                      M.Text,
                      { size: 'xs', c: 'dimmed', lh: 1.35 },
                      card.hint
                    ),
                    h(
                      M.Text,
                      { size: 'xs', fw: 600, c: card.color, mt: 2 },
                      `${t('openModule')} →`
                    )
                  )
                )
              )
            )
          )
        )
      : null,

    // Body
    loading && programmes.length === 0
      ? h(
          M.Center,
          { mih: 200 },
          h(
            M.Stack,
            { align: 'center', gap: 'xs' },
            h(M.Loader, null),
            h(M.Text, { size: 'sm', c: 'dimmed' }, t('loading'))
          )
        )
      : programmes.length === 0
        ? h(
            M.Paper,
            { withBorder: true, radius: 'lg', p: 'xl', ta: 'center' },
            h('div', { style: { fontSize: 44 } }, '🤖'),
            h(M.Title, { order: 4, mt: 'xs' }, t('noProgrammes')),
            h(
              M.Text,
              { size: 'sm', c: 'dimmed', mt: 'xs' },
              t('noProgrammesHint')
            )
          )
        : h(
            M.Stack,
            { gap: 'lg' },
            programmes.map((programme) =>
              h(ProgrammeCard, {
                key: programme.id,
                programme,
                t,
                staff,
                onEditProgramme: (p) =>
                  setProgrammeModal({ opened: true, editing: p }),
                onDeleteProgramme: (p) =>
                  setDeleteTarget({
                    opened: true,
                    type: 'programme',
                    id: p.id,
                    message: t('confirmDeleteProgramme')
                  }),
                onAddMilestone: (p) =>
                  setMilestoneModal({
                    opened: true,
                    programmeId: p.id,
                    editing: null
                  }),
                onEditMilestone: (p, m) =>
                  setMilestoneModal({
                    opened: true,
                    programmeId: p.id,
                    editing: m
                  }),
                onDeleteMilestone: (p, m) =>
                  setDeleteTarget({
                    opened: true,
                    type: 'milestone',
                    id: m.id,
                    message: t('confirmDeleteMilestone')
                  }),
                onAddComponent: (p) =>
                  setComponentAddModal({ opened: true, programmeId: p.id }),
                onEditComponent: (p, c) =>
                  setComponentEditModal({ opened: true, editing: c }),
                onDeleteComponent: (p, c) =>
                  setDeleteTarget({
                    opened: true,
                    type: 'component',
                    id: c.id,
                    message: t('confirmDeleteComponent')
                  }),
                onComponentQtyChange: changeComponentQty,
                onOpenPart: openPart,
                onOpenManufacturing: () =>
                  navigateTo('/manufacturing/index/')
              })
            )
          ),

    // Modals
    h(ProgrammeModal, {
      opened: programmeModal.opened,
      initial: programmeModal.editing,
      onClose: () => setProgrammeModal({ opened: false, editing: null }),
      onSave: saveProgramme,
      t
    }),
    h(MilestoneModal, {
      opened: milestoneModal.opened,
      initial: milestoneModal.editing,
      onClose: () =>
        setMilestoneModal({ opened: false, programmeId: null, editing: null }),
      onSave: saveMilestone,
      t
    }),
    h(ComponentAddModal, {
      opened: componentAddModal.opened,
      onClose: () =>
        setComponentAddModal({ opened: false, programmeId: null }),
      onAdd: addComponent,
      onAddPreset: addPresetComponent,
      t,
      partsList
    }),
    h(ComponentEditModal, {
      opened: componentEditModal.opened,
      initial: componentEditModal.editing,
      onClose: () =>
        setComponentEditModal({ opened: false, editing: null }),
      onSave: saveComponent,
      t,
      partsList
    }),
    h(ConfirmModal, {
      opened: deleteTarget.opened,
      message: deleteTarget.message,
      onClose: () =>
        setDeleteTarget({ opened: false, type: null, id: null, message: '' }),
      onConfirm: confirmDelete,
      t
    }),
    h(GuideModal, {
      opened: guideOpen,
      onClose: () => setGuideOpen(false),
      t,
      context
    })
  );
}

// ---------------------------------------------------------------------------
// Dashboard "Useful Tools" widget (rendered on the main Dashboard)
// ---------------------------------------------------------------------------

function DashboardTools({ context }) {
  const t = useMemo(() => getTranslator(context), [context?.locale]);
  const [overview, setOverview] = useState(null);
  const api = context.api;

  const navigateTo = useCallback(
    (path) => {
      try {
        if (typeof context.navigate === 'function') {
          context.navigate(path);
          return;
        }
      } catch {
        // fall back to a full page navigation
      }
      window.location.href = `${context.host || ''}/web${path}`;
    },
    [context]
  );

  useEffect(() => {
    let alive = true;
    api
      .get(`${API_BASE}overview/`)
      .then((res) => {
        if (alive) setOverview(res.data || null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [api]);

  const tools = [
    {
      key: 'milestones',
      icon: '🤖',
      label: t('title'),
      color: 'blue',
      path: '/plugin/milestones/programme'
    },
    {
      key: 'guide',
      icon: '📘',
      label: t('guideButton'),
      color: 'indigo',
      path: '/plugin/milestones/guide'
    },
    {
      key: 'parts',
      icon: '📦',
      label: t('moduleParts'),
      color: 'blue',
      path: '/part/',
      count: overview?.parts?.total
    },
    {
      key: 'stock',
      icon: '🏬',
      label: t('moduleStock'),
      color: 'teal',
      path: '/stock/',
      count: overview?.stock?.items
    },
    {
      key: 'manufacturing',
      icon: '🏭',
      label: t('moduleManufacturing'),
      color: 'orange',
      path: '/manufacturing/index/',
      count: overview?.manufacturing?.build_orders
    },
    {
      key: 'purchasing',
      icon: '🛒',
      label: t('modulePurchasing'),
      color: 'grape',
      path: '/purchasing/index/',
      count: overview?.purchasing?.purchase_orders
    },
    {
      key: 'sales',
      icon: '🚚',
      label: t('moduleSales'),
      color: 'cyan',
      path: '/sales/index/',
      count: overview?.sales?.sales_orders
    },
    {
      key: 'companies',
      icon: '🏢',
      label: t('moduleCompanies'),
      color: 'pink',
      path: '/purchasing/index/suppliers',
      count: overview?.companies?.total
    }
  ];

  return h(
    M.Stack,
    { gap: 8, p: 4 },
    h(
      M.Group,
      { justify: 'space-between', align: 'center', wrap: 'wrap' },
      h(
        M.Group,
        { gap: 8 },
        h('span', { style: { fontSize: 22 } }, '🧰'),
        h(M.Text, { size: 'lg', fw: 700 }, t('dashboardToolsTitle'))
      ),
      h(M.Text, { size: 'xs', c: 'dimmed' }, t('dashboardToolsHint'))
    ),
    h(
      'div',
      {
        style: {
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
          gap: 8
        }
      },
      tools.map((tool) =>
        h(
          M.Button,
          {
            key: tool.key,
            variant: 'light',
            color: tool.color,
            onClick: () => navigateTo(tool.path),
            styles: {
              root: { height: 'auto', padding: '8px 10px', justifyContent: 'flex-start' },
              label: { whiteSpace: 'normal', textAlign: 'left' }
            }
          },
          h('span', { style: { marginRight: 8, fontSize: 20 } }, tool.icon),
          h(
            'span',
            null,
            h(
              'span',
              { style: { display: 'block', fontSize: 13, fontWeight: 600 } },
              tool.label
            ),
            tool.count !== undefined && tool.count !== null
              ? h(
                  'span',
                  { style: { display: 'block', fontSize: 11, opacity: 0.75 } },
                  `${tool.count}`
                )
              : null
          )
        )
      )
    )
  );
}

export function getDashboardTools(context) {
  return h(DashboardTools, { context });
}

export function getGuidePage(context) {
  return h(GuidePage, { context });
}

export function getMilestoneDashboard(context) {
  return h(MilestoneDashboard, { context });
}
