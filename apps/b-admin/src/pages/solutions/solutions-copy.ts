import { computed } from 'vue';
import { Language } from '@/store/system-setting';
import { useI18n } from '@/intl/i18n';

export interface SolutionsCopy {
  common: {
    viewDetails: string;
    startTrial: string;
    viewPlans: string;
    pay: string;
    copied: string;
    copyFailed: string;
    download: string;
  };
  plans: {
    lead: string;
    selectTitle: string;
    selectLead: string;
    detailTitle: string;
    detailLead: string;
    selected: string;
    accountNote: string;
    paymentNote: string;
    trialNote: string;
  };
  cases: {
    lead: string;
    challenge: string;
    solution: string;
    results: string;
    timeline: string;
    sectorsTitle: string;
    sectorsLead: string;
    cta: string;
  };
  guide: {
    lead: string;
    qrTitle: string;
    qrLead: string;
    localNote: string;
    stepsTitle: string;
    deviceTitle: string;
    deviceLead: string;
    devicePass: string;
    devicePending: string;
    checkAgain: string;
    faqTitle: string;
    faqs: Array<{ question: string; answer: string }>;
  };
  acceptance: {
    lead: string;
    progressTitle: string;
    complete: string;
    pending: string;
    autoTitle: string;
    autoLead: string;
    export: string;
    print: string;
    reset: string;
    resetConfirm: string;
    exported: string;
    stages: Array<{ title: string; checks: string[] }>;
  };
  resources: {
    lead: string;
    entriesTitle: string;
    entriesLead: string;
    deploymentTitle: string;
    deploymentLead: string;
    manifest: string;
    manifestSuccess: string;
    licenseTitle: string;
    licenseLead: string;
  };
  trial: {
    lead: string;
    includedTitle: string;
    includedItems: string[];
    formTitle: string;
    company: string;
    contact: string;
    email: string;
    phone: string;
    plan: string;
    videos: string;
    use: string;
    useOptions: string[];
    agree: string;
    submit: string;
    submitting: string;
    required: string;
    emailError: string;
    videosError: string;
    agreeError: string;
    duplicate: string;
    successTitle: string;
    successText: string;
    requestCode: string;
    createAccount: string;
    another: string;
    demo: string;
    dataNote: string;
    clear: string;
    cleared: string;
  };
  demo: {
    badge: string;
    lead: string;
    safety: string;
    reset: string;
    resetConfirm: string;
    resetDone: string;
    overviewLead: string;
    videoLead: string;
    pageLead: string;
    audienceLead: string;
    materialLead: string;
    upload: string;
    uploadTitle: string;
    contentTitle: string;
    fileName: string;
    submit: string;
    required: string;
    processing: string;
    published: string;
    viewQr: string;
    qrTitle: string;
    qrLead: string;
    search: string;
    allStatus: string;
    addLead: string;
    leadName: string;
    leadEmail: string;
    add: string;
    added: string;
    noLeads: string;
    pageTitle: string;
    pageSubtitle: string;
    pageCta: string;
    save: string;
    saved: string;
    pagePublished: string;
    pageDraft: string;
    uploadMaterial: string;
    materialAdded: string;
    settingsLead: string;
    workspaceName: string;
    playbackDomain: string;
    footerText: string;
    saveSettings: string;
    settingsSaved: string;
    lastUpdated: string;
    refreshed: string;
  };
}

const zhCN: SolutionsCopy = {
  common: {
    viewDetails: '查看详情',
    startTrial: '开始 14 天试用',
    viewPlans: '查看套餐与额度',
    pay: '前往支付',
    copied: '已复制',
    copyFailed: '复制失败，请手动复制',
    download: '下载'
  },
  plans: {
    lead: '先核对存储、流量、观看量与服务期限，再选择适合当前业务的套餐。价格按账号计费，不按席位计费。',
    selectTitle: '选择套餐',
    selectLead: '点击套餐查看完整权益和支付入口。',
    detailTitle: '套餐详情',
    detailLead: '确认额度、能力和服务边界后再进入支付。',
    selected: '当前查看',
    accountNote: '按账号计费 · 年付有效 · 不限制成员席位',
    paymentNote: '支付将进入现有安全支付流程，不会改变当前登录状态。',
    trialNote: '还不确定套餐？先体验 14 天试用，再决定采购方案。'
  },
  cases: {
    lead: '从真实业务问题出发，查看内容、二维码与数据如何形成一条可验收的增长链路。',
    challenge: '业务挑战',
    solution: '实施方式',
    results: '可量化结果',
    timeline: '典型上线节奏',
    sectorsTitle: '五个常见行业，一条扫码路径',
    sectorsLead:
      '每个行业都按同一套结构拆开：码贴在哪、扫了看到什么、数据最后怎么看。可以直接照着搭自己的版本。',
    cta: '免费试用 14 天'
  },
  guide: {
    lead: '这个页面会实时生成真实二维码。用手机扫码后可回到同一教程，并查看当前设备的播放兼容性。',
    qrTitle: '本教程二维码',
    qrLead: '二维码指向当前站点地址，不使用截图或静态占位图。',
    localNote:
      '当前为本地地址，手机需与电脑处于同一网络并替换为局域网 IP 或正式域名后才能扫码访问。',
    stepsTitle: '四步完成内容分发',
    deviceTitle: '当前设备自检',
    deviceLead: '检测浏览器对视频、全屏、触控与网络信息的支持情况。',
    devicePass: '支持',
    devicePending: '不可确认',
    checkAgain: '重新检测',
    faqTitle: '常见问题',
    faqs: [
      {
        question: '二维码为什么在手机上打不开？',
        answer:
          '本地 127.0.0.1 只能在本机访问；请使用局域网 IP 或正式域名，并确认手机与电脑处于同一网络。'
      },
      {
        question: '换视频后需要重印二维码吗？',
        answer:
          '不需要。二维码指向稳定的内容地址，可在后台更新目标视频，已投放物料保持有效。'
      },
      {
        question: '视频加载慢时怎么办？',
        answer:
          '系统会优先使用适配当前网络的清晰度；播放器也会显示加载状态和可点击的播放入口。'
      }
    ]
  },
  acceptance: {
    lead: '按上传、发布、播放和故障定位四组条件逐项确认。勾选状态自动保存在当前浏览器，并可导出 JSON 交付证据。',
    progressTitle: '验收进度',
    complete: '检查完成',
    pending: '仍有待确认项',
    autoTitle: '当前环境',
    autoLead: '以下信息由浏览器实时检测，用于交付记录。',
    export: '导出验收 JSON',
    print: '打印 / PDF',
    reset: '清空勾选',
    resetConfirm: '确认清空当前浏览器中的验收勾选记录？',
    exported: '验收记录已导出',
    stages: [
      {
        title: '01 上传与处理',
        checks: [
          '已使用真实视频完成上传',
          '能看到处理中、成功或明确错误状态',
          '上传失败时能够重新尝试或续传'
        ]
      },
      {
        title: '02 发布与二维码',
        checks: [
          '视频、聚合页或表单已成功发布',
          '二维码或分享链接指向正确内容',
          '权限、密码或有效期设置符合预期'
        ]
      },
      {
        title: '03 手机端播放',
        checks: [
          '主流手机浏览器可正常打开页面',
          '视频首帧、清晰度和全屏操作正常',
          '横竖屏切换和弱网场景无明显异常'
        ]
      },
      {
        title: '04 故障定位',
        checks: [
          '已记录复现步骤、时间和设备信息',
          '能区分页面、接口、转码与播放问题',
          '修复后完成回归并留存结果'
        ]
      }
    ]
  },
  resources: {
    lead: '集中查看站点编辑入口、部署命令、检查工具与交付清单，便于实施、验收和后续维护。',
    entriesTitle: '交付入口',
    entriesLead: '常用后台与自助工具统一从这里进入。',
    deploymentTitle: '部署与验证命令',
    deploymentLead:
      '以下命令来自当前项目脚本，可直接用于本地预览和生产前检查。',
    manifest: '下载交付清单',
    manifestSuccess: '交付清单已下载',
    licenseTitle: '素材与依赖说明',
    licenseLead: '站点主要使用系统字体、项目自有图标和开源二维码渲染库。'
  },
  trial: {
    lead: "从创建首个二维码开始试用 14 天。到期暂停公开访问，保留文件，升级后恢复。",
    includedTitle: '试用包含',
    includedItems: [
      "3 个二维码 · 共 1,000 次扫描",
      "500 MB 总空间 · 单文件最大 100 MB",
      "视频最长 3 分钟 · 共 6 次转码",
      "注册账户不会重置试用期"
    ],
    formTitle: '申请试用',
    company: '公司 / 组织名称',
    contact: '联系人',
    email: '工作邮箱',
    phone: '联系电话（选填）',
    plan: '意向套餐',
    videos: '预计视频数量',
    use: '主要使用场景',
    useOptions: ['门店与产品说明', '培训与课程', '售后与安装指导', '营销活动'],
    agree: '我同意仅将以上信息用于试用申请与联系。',
    submit: '提交试用申请',
    submitting: '正在提交…',
    required: '请填写此项',
    emailError: '请输入有效的邮箱地址',
    videosError: '请输入 1–2000 之间的视频数量',
    agreeError: '请先同意信息使用说明',
    duplicate: '该邮箱已提交过试用申请',
    successTitle: '试用申请已记录',
    successText:
      '申请编号已生成。当前本地环境会将申请保存在本浏览器；接入正式服务后可同步给交付团队。',
    requestCode: '申请编号',
    createAccount: '现在创建账号',
    another: '再提交一份',
    demo: '先查看二维码教程',
    dataNote: '试用申请保存在当前浏览器，可在本页清除。',
    clear: '清除本地申请记录',
    cleared: '本地申请记录已清除'
  },
  demo: {
    badge: '免登录演示',
    lead: '直接体验概览、内容、二维码、聚合页、用户和素材管理。所有操作只保存在本浏览器，不会读写真实账号数据。',
    safety: '本页操作仅保存在当前浏览器，不会影响正式工作区数据。',
    reset: '重置本页内容',
    resetConfirm: '确认将本页内容恢复为初始状态？',
    resetDone: '本页内容已重置',
    overviewLead: '查看模拟业务指标、趋势和待办入口。',
    videoLead: '筛选内容、模拟上传并查看二维码。',
    pageLead: '编辑标题与按钮，并实时预览聚合页。',
    audienceLead: '搜索、筛选并添加演示用户。',
    materialLead: '查看不同类型素材并模拟上传。',
    upload: '模拟上传',
    uploadTitle: '创建一个演示内容',
    contentTitle: '内容标题',
    fileName: '本地文件（不会上传）',
    submit: '开始处理',
    required: '请选择文件并填写标题',
    processing: '处理中',
    published: '已发布',
    viewQr: '查看二维码',
    qrTitle: '内容二维码',
    qrLead: '二维码指向当前演示地址，可用于验证扫码流程。',
    search: '搜索内容或用户',
    allStatus: '全部状态',
    addLead: '添加演示用户',
    leadName: '用户名称',
    leadEmail: '用户邮箱',
    add: '添加',
    added: '演示用户已添加',
    noLeads: '没有匹配的演示用户',
    pageTitle: '页面主标题',
    pageSubtitle: '页面副标题',
    pageCta: '按钮文案',
    save: '保存并发布',
    saved: '聚合页演示已更新',
    pagePublished: '已发布',
    pageDraft: '草稿',
    uploadMaterial: '上传演示素材',
    materialAdded: '演示素材已添加',
    settingsLead: '体验账号信息、播放域名、页脚内容与通知设置。',
    workspaceName: '工作区名称',
    playbackDomain: '播放域名',
    footerText: '页脚文案',
    saveSettings: '保存演示设置',
    settingsSaved: '演示设置已保存',
    lastUpdated: '最近更新',
    refreshed: '演示数据已刷新'
  }
};

const zhTW: SolutionsCopy = {
  ...zhCN,
  common: {
    viewDetails: '查看詳情',
    startTrial: '開始 14 天試用',
    viewPlans: '查看方案與額度',
    pay: '前往付款',
    copied: '已複製',
    copyFailed: '複製失敗，請手動複製',
    download: '下載'
  },
  plans: {
    ...zhCN.plans,
    lead: '先核對儲存、流量、觀看量與服務期限，再選擇適合目前業務的方案。價格按帳號計費，不按席次計費。',
    detailTitle: '方案詳情'
  },
  cases: {
    ...zhCN.cases,
    lead: '從真實業務問題出發，查看內容、二維碼與資料如何形成一條可驗收的成長鏈路。',
    challenge: '業務挑戰',
    solution: '實施方式',
    results: '可量化結果',
    timeline: '典型上線節奏',
    sectorsTitle: '五個常見行業，一條掃碼路徑',
    sectorsLead:
      '每個行業都按同一套結構拆開：碼貼在哪、掃了看到什麼、資料最後怎麼看。可直接照著搭自己的版本。',
    cta: '免費試用 14 天'
  },
  guide: {
    ...zhCN.guide,
    lead: '此頁面會即時產生真實二維碼。用手機掃碼後可回到同一教學，並查看目前裝置的播放相容性。',
    qrTitle: '本教學二維碼',
    qrLead: '二維碼指向目前站點位址，不使用截圖或靜態占位圖。',
    stepsTitle: '四步完成內容分發',
    deviceTitle: '目前裝置自檢',
    deviceLead: '檢測瀏覽器對影片、全螢幕、觸控與網路資訊的支援情況。',
    devicePass: '支援',
    devicePending: '無法確認',
    checkAgain: '重新檢測',
    faqTitle: '常見問題'
  },
  acceptance: {
    ...zhCN.acceptance,
    lead: '依上傳、發佈、播放與故障定位四組條件逐項確認。勾選狀態會自動保存在目前瀏覽器，並可匯出 JSON 交付證據。',
    progressTitle: '驗收進度',
    complete: '檢查完成',
    pending: '仍有待確認項',
    autoTitle: '目前環境',
    export: '匯出驗收 JSON',
    print: '列印 / PDF',
    reset: '清空勾選',
    resetConfirm: '確認清空目前瀏覽器中的驗收勾選紀錄？',
    exported: '驗收紀錄已匯出'
  },
  resources: {
    ...zhCN.resources,
    lead: '集中查看站點編輯入口、部署指令、檢查工具與交付清單，便於實施、驗收和後續維護。',
    entriesTitle: '交付入口',
    deploymentTitle: '部署與驗證指令',
    manifest: '下載交付清單',
    manifestSuccess: '交付清單已下載'
  },
  trial: {
    ...zhCN.trial,
    lead: "從建立首個二維碼開始試用 14 天。到期暫停公開存取，保留檔案，升級後恢復。",
    includedTitle: '試用包含',
    includedItems: [
      "3 個二維碼 · 共 1,000 次掃描",
      "500 MB 總空間 · 單檔最大 100 MB",
      "影片最長 3 分鐘 · 共 6 次轉碼",
      "註冊帳號不會重設試用期"
    ],
    formTitle: '申請試用',
    company: '公司 / 組織名稱',
    contact: '聯絡人',
    email: '工作信箱',
    phone: '聯絡電話（選填）',
    plan: '意向方案',
    videos: '預計影片數量',
    use: '主要使用場景',
    agree: '我同意僅將以上資訊用於試用申請與聯絡。',
    submit: '提交試用申請',
    submitting: '正在提交…',
    required: '請填寫此項',
    emailError: '請輸入有效的信箱地址',
    videosError: '請輸入 1–2000 之間的影片數量',
    agreeError: '請先同意資訊使用說明',
    duplicate: '該信箱已提交過試用申請',
    successTitle: '試用申請已記錄',
    successText:
      '申請編號已產生。目前本地環境會將申請保存在本瀏覽器；接入正式服務後可同步給交付團隊。',
    requestCode: '申請編號',
    createAccount: '現在建立帳號',
    another: '再提交一份',
    demo: '先查看二維碼教學',
    dataNote: '試用申請保存在目前瀏覽器，可在此頁清除。',
    clear: '清除本地申請紀錄',
    cleared: '本地申請紀錄已清除'
  }
};

const enUS: SolutionsCopy = {
  common: {
    viewDetails: 'View details',
    startTrial: 'Start 14-day trial',
    viewPlans: 'View plans and quotas',
    pay: 'Continue to payment',
    copied: 'Copied',
    copyFailed: 'Copy failed. Please copy manually.',
    download: 'Download'
  },
  plans: {
    lead: 'Compare storage, traffic, viewing capacity and service terms before choosing the plan that fits your business. Pricing is per account, not per seat.',
    selectTitle: 'Choose a plan',
    selectLead: 'Open a plan to review its full benefits and payment entry.',
    detailTitle: 'Plan details',
    detailLead:
      'Confirm quotas, capabilities and service boundaries before payment.',
    selected: 'Viewing',
    accountNote: 'Per-account pricing · annual term · unlimited member seats',
    paymentNote:
      'Payment continues through the existing secure flow without changing your current login state.',
    trialNote:
      'Not sure yet? Try the 14-day trial before choosing a purchasing plan.'
  },
  cases: {
    lead: 'Start with a real business problem and see how content, QR codes and analytics form an acceptance-ready growth loop.',
    challenge: 'Business challenge',
    solution: 'Implementation',
    results: 'Measured results',
    timeline: 'Typical rollout',
    sectorsTitle: 'Five everyday industries, one scan path',
    sectorsLead:
      'Each industry is broken down the same way: where the code sits, what the scan opens and what the data shows afterwards. Reuse the shape for your own setup.',
    cta: 'Start a 14-day trial'
  },
  guide: {
    lead: 'This page generates a real QR code. Scan it with a phone to reopen the same tutorial and inspect playback compatibility on that device.',
    qrTitle: 'Tutorial QR code',
    qrLead:
      'The code points to the current site address, not a screenshot or placeholder.',
    localNote:
      'This is a local address. For phone access, use a LAN IP or public domain and keep both devices on the same network.',
    stepsTitle: 'Distribute content in four steps',
    deviceTitle: 'Device self-check',
    deviceLead:
      'Checks browser support for video, fullscreen, touch and network information.',
    devicePass: 'Supported',
    devicePending: 'Not confirmed',
    checkAgain: 'Check again',
    faqTitle: 'Frequently asked questions',
    faqs: [
      {
        question: 'Why does the QR code not open on my phone?',
        answer:
          'A local 127.0.0.1 address only works on this computer. Use a LAN IP or public domain and put both devices on the same network.'
      },
      {
        question: 'Must I reprint QR codes after replacing a video?',
        answer:
          'No. The QR code uses a stable content address, so the target video can change without invalidating printed material.'
      },
      {
        question: 'What happens on a slow connection?',
        answer:
          'The player selects a suitable quality for the current network and shows clear loading and playback controls.'
      }
    ]
  },
  acceptance: {
    lead: 'Confirm upload, publishing, playback and troubleshooting conditions. Checked items are stored in this browser and can be exported as JSON evidence.',
    progressTitle: 'Acceptance progress',
    complete: 'Checks complete',
    pending: 'Items still pending',
    autoTitle: 'Current environment',
    autoLead:
      'The browser detects the following information for the delivery record.',
    export: 'Export acceptance JSON',
    print: 'Print / PDF',
    reset: 'Clear checks',
    resetConfirm: 'Clear the acceptance checks stored in this browser?',
    exported: 'Acceptance record downloaded',
    stages: [
      {
        title: '01 Upload and processing',
        checks: [
          'A real video upload has completed',
          'Processing, success or explicit error states are visible',
          'A failed upload can be retried or resumed'
        ]
      },
      {
        title: '02 Publishing and QR',
        checks: [
          'A video, landing page or form was published',
          'The QR code or share link opens the intended content',
          'Permission, password or expiry settings behave as expected'
        ]
      },
      {
        title: '03 Mobile playback',
        checks: [
          'A mainstream mobile browser opens the page',
          'First frame, quality and fullscreen controls work',
          'Orientation changes and weak networks show no obvious failure'
        ]
      },
      {
        title: '04 Troubleshooting',
        checks: [
          'Reproduction steps, time and device details were recorded',
          'Page, API, transcoding and playback issues can be separated',
          'A regression check was completed after the fix'
        ]
      }
    ]
  },
  resources: {
    lead: 'Find editing entries, deployment commands, validation tools and the delivery manifest for implementation and support.',
    entriesTitle: 'Delivery entries',
    entriesLead:
      'Open the most-used admin and self-service tools from one place.',
    deploymentTitle: 'Deployment and validation commands',
    deploymentLead:
      'These commands come from the current project scripts and can be used for local preview and pre-release checks.',
    manifest: 'Download delivery manifest',
    manifestSuccess: 'Delivery manifest downloaded',
    licenseTitle: 'Assets and dependencies',
    licenseLead:
      'The site mainly uses system fonts, project-owned icons and an open-source QR rendering library.'
  },
  trial: {
    lead: "Your 14-day trial starts with your first QR code. At expiry, public access pauses; files remain and access resumes with a plan upgrade.",
    includedTitle: 'Included in the trial',
    includedItems: [
      "3 QR codes · 1,000 scans total",
      "500 MB total storage · 100 MB per file",
      "Videos up to 3 minutes · 6 transcodes total",
      "Account registration does not reset the trial"
    ],
    formTitle: 'Request a trial',
    company: 'Company / organization',
    contact: 'Contact name',
    email: 'Work email',
    phone: 'Phone (optional)',
    plan: 'Plan of interest',
    videos: 'Expected number of videos',
    use: 'Primary use case',
    useOptions: [
      'Retail product guidance',
      'Training and courses',
      'After-sales support',
      'Marketing campaigns'
    ],
    agree:
      'I agree that this information may be used only for the trial request and follow-up.',
    submit: 'Submit trial request',
    submitting: 'Submitting…',
    required: 'This field is required',
    emailError: 'Enter a valid email address',
    videosError: 'Enter a video count from 1 to 2000',
    agreeError: 'Please accept the data-use notice',
    duplicate: 'This email has already requested a trial',
    successTitle: 'Trial request recorded',
    successText:
      'A request number was generated. This local environment keeps the request in this browser; a production API can forward it to the delivery team.',
    requestCode: 'Request number',
    createAccount: 'Create an account now',
    another: 'Submit another request',
    demo: 'Open the QR tutorial',
    dataNote:
      'The trial request is stored in this browser and can be cleared on this page.',
    clear: 'Clear local trial requests',
    cleared: 'Local trial requests cleared'
  },
  demo: {
    badge: 'Guest demo',
    lead: 'Explore dashboards, content, QR codes, landing pages, audiences and materials without signing in. Every action stays in this browser and never touches real account data.',
    safety:
      'Changes on this page stay in this browser and do not affect production workspace data.',
    reset: 'Reset page content',
    resetConfirm: 'Restore this page to its initial content?',
    resetDone: 'Page content reset',
    overviewLead:
      'Explore simulated business metrics, trends and next-step actions.',
    videoLead: 'Filter content, simulate uploads and open QR codes.',
    pageLead: 'Edit a headline and CTA with a live landing-page preview.',
    audienceLead: 'Search, filter and add demo users.',
    materialLead: 'Review asset types and simulate an upload.',
    upload: 'Simulate upload',
    uploadTitle: 'Create demo content',
    contentTitle: 'Content title',
    fileName: 'Local file (not uploaded)',
    submit: 'Start processing',
    required: 'Choose a file and enter a title',
    processing: 'Processing',
    published: 'Published',
    viewQr: 'View QR code',
    qrTitle: 'Content QR code',
    qrLead:
      'The QR code points to the current demo URL so the scan flow can be verified.',
    search: 'Search content or users',
    allStatus: 'All statuses',
    addLead: 'Add demo user',
    leadName: 'User name',
    leadEmail: 'User email',
    add: 'Add',
    added: 'Demo user added',
    noLeads: 'No matching demo users',
    pageTitle: 'Page headline',
    pageSubtitle: 'Page subheading',
    pageCta: 'Button label',
    save: 'Save and publish',
    saved: 'Landing-page demo updated',
    pagePublished: 'Published',
    pageDraft: 'Draft',
    uploadMaterial: 'Upload demo asset',
    materialAdded: 'Demo asset added',
    settingsLead:
      'Try account details, playback domain, footer copy and notification settings.',
    workspaceName: 'Workspace name',
    playbackDomain: 'Playback domain',
    footerText: 'Footer text',
    saveSettings: 'Save demo settings',
    settingsSaved: 'Demo settings saved',
    lastUpdated: 'Last updated',
    refreshed: 'Demo data refreshed'
  }
};

const esES: SolutionsCopy = {
  ...enUS,
  common: {
    viewDetails: 'Ver detalles',
    startTrial: 'Iniciar prueba de 14 días',
    viewPlans: 'Ver planes y cuotas',
    pay: 'Continuar al pago',
    copied: 'Copiado',
    copyFailed: 'No se pudo copiar. Copie manualmente.',
    download: 'Descargar'
  },
  plans: {
    lead: 'Compare almacenamiento, tráfico, capacidad de visualización y plazo antes de elegir el plan. El precio es por cuenta, no por usuario.',
    selectTitle: 'Elegir plan',
    selectLead:
      'Abra un plan para consultar todos sus beneficios y la entrada de pago.',
    detailTitle: 'Detalle del plan',
    detailLead:
      'Confirme cuotas, capacidades y límites de servicio antes de pagar.',
    selected: 'Consultando',
    accountNote: 'Consulta el precio, plazo y cuotas del plan seleccionado.',
    paymentNote:
      'El pago continúa por el proceso seguro existente sin modificar la sesión actual.',
    trialNote:
      '¿Aún no lo tiene claro? Pruebe 14 días antes de decidir la compra.'
  },
  cases: {
    lead: 'Partimos de un problema real para mostrar cómo contenido, QR y datos forman un recorrido medible y verificable.',
    challenge: 'Reto de negocio',
    solution: 'Implementación',
    results: 'Resultados medidos',
    timeline: 'Despliegue habitual',
    sectorsTitle: 'Cinco sectores cotidianos, una ruta de escaneo',
    sectorsLead:
      'Cada sector se describe igual: donde va el código, qué ve el cliente al escanear y qué muestran los datos después. Lleva la misma estructura a tu local.',
    cta: 'Prueba 14 días gratis'
  },
  guide: {
    ...enUS.guide,
    lead: 'Esta página genera un QR real. Escanéelo con el móvil para volver al tutorial y comprobar la compatibilidad del dispositivo.',
    qrTitle: 'QR del tutorial',
    qrLead:
      'El código apunta a la dirección real del sitio, no a una captura ni a un recurso de relleno.',
    localNote:
      'Es una dirección local. Para abrirla desde el móvil use una IP de la red local o un dominio público.',
    stepsTitle: 'Distribuya contenido en cuatro pasos',
    deviceTitle: 'Autodiagnóstico del dispositivo',
    deviceLead:
      'Comprueba compatibilidad con vídeo, pantalla completa, táctil y datos de red.',
    devicePass: 'Compatible',
    devicePending: 'Sin confirmar',
    checkAgain: 'Comprobar de nuevo',
    faqTitle: 'Preguntas frecuentes',
    faqs: [
      { question: '¿Por qué el QR no se abre en mi celular?', answer: 'Una dirección 127.0.0.1 solo funciona en esa computadora. Usa una dirección de la red local o un dominio público y comprueba la conexión del celular.' },
      { question: '¿Debo volver a imprimir el QR al cambiar un video?', answer: 'El QR conserva el enlace del contenido. Reemplaza el video o publica los cambios en la misma página.' },
      { question: '¿Qué ocurre si la conexión es lenta?', answer: 'Prueba una calidad más baja o espera a que termine la carga. Comprueba la reproducción en el dispositivo de tus visitantes.' }
    ]
  },
  acceptance: {
    ...enUS.acceptance,
    lead: 'Confirme carga, publicación, reproducción y diagnóstico. Las marcas se guardan en este navegador y se exportan como evidencia JSON.',
    progressTitle: 'Progreso de aceptación',
    complete: 'Comprobaciones completas',
    pending: 'Quedan comprobaciones',
    autoTitle: 'Entorno actual',
    autoLead: 'El navegador detecta estos datos para el registro de entrega.',
    export: 'Exportar JSON de aceptación',
    print: 'Imprimir / PDF',
    reset: 'Borrar marcas',
    resetConfirm: '¿Borrar las comprobaciones guardadas en este navegador?',
    exported: 'Registro de comprobaciones descargado',
    stages: [
      { title: '01 Subida y procesamiento', checks: ['Se completó la subida de un video real', 'El estado indica procesamiento, éxito o un error claro', 'Una subida fallida se puede reintentar o reanudar'] },
      { title: '02 Publicación y QR', checks: ['Se publicó el contenido', 'El QR o enlace abre el contenido correcto', 'Los permisos, la contraseña y el vencimiento funcionan'] },
      { title: '03 Reproducción en celular', checks: ['La página se abre en un navegador móvil', 'Funcionan el video, la calidad y la pantalla completa', 'Se probaron el giro de pantalla y una conexión lenta'] },
      { title: '04 Resolución de problemas', checks: ['Se registraron los pasos, la fecha y el dispositivo', 'Se identificó dónde ocurre el error', 'Se volvió a probar el proceso después de corregirlo'] }
    ]
  },
  resources: {
    ...enUS.resources,
    lead: 'Consulte accesos de edición, comandos de despliegue, herramientas de validación y la lista de entrega.',
    entriesTitle: 'Accesos de entrega',
    entriesLead:
      'Acceda desde un solo lugar a las herramientas de administración y autoservicio.',
    deploymentTitle: 'Comandos de despliegue y validación',
    deploymentLead:
      'Estos comandos proceden de los scripts actuales del proyecto.',
    manifest: 'Descargar lista de entrega',
    manifestSuccess: 'Lista de entrega descargada',
    licenseTitle: 'Recursos y dependencias',
    licenseLead:
      'El sitio usa fuentes del sistema, iconos propios y una librería de QR de código abierto.'
  },
  trial: {
    ...enUS.trial,
    lead: "La prueba de 14 días empieza con tu primer QR. Al vencer, se pausa el acceso público; se conservan los archivos y se restablece el acceso al mejorar el plan.",
    includedTitle: 'Incluye la prueba',
    includedItems: [
      "3 códigos QR · 1,000 escaneos en total",
      "500 MB de espacio total · 100 MB por archivo",
      "Videos de hasta 3 minutos · 6 conversiones en total",
      "Crear una cuenta no reinicia la prueba"
    ],
    formTitle: 'Solicitar prueba',
    company: 'Empresa / organización',
    contact: 'Persona de contacto',
    email: 'Correo de trabajo',
    phone: 'Teléfono (opcional)',
    plan: 'Plan de interés',
    videos: 'Vídeos previstos',
    use: 'Uso principal',
    useOptions: [
      'Guía de productos en tienda',
      'Formación y cursos',
      'Soporte y posventa',
      'Campañas de marketing'
    ],
    agree:
      'Acepto que estos datos se usen solo para la solicitud y el seguimiento.',
    submit: 'Enviar solicitud',
    submitting: 'Enviando…',
    required: 'Este campo es obligatorio',
    emailError: 'Introduzca un correo válido',
    videosError: 'Introduzca entre 1 y 2000 vídeos',
    agreeError: 'Acepte el aviso de tratamiento de datos',
    duplicate: 'Este correo ya ha solicitado una prueba',
    successTitle: 'Solicitud registrada',
    successText:
      'Se generó un número de solicitud. En este entorno local queda guardada en el navegador; la API de producción puede enviarla al equipo.',
    requestCode: 'Número de solicitud',
    createAccount: 'Crear una cuenta',
    another: 'Enviar otra solicitud',
    demo: 'Ver el tutorial QR',
    dataNote:
      'La solicitud se guarda en este navegador y puede borrarla desde esta página.',
    clear: 'Borrar solicitudes locales',
    cleared: 'Solicitudes locales borradas'
  }
};

const jaJP: SolutionsCopy = {
  ...enUS,
  common: {
    viewDetails: '詳細を見る',
    startTrial: '14日間トライアルを開始',
    viewPlans: 'プランと容量を見る',
    pay: '支払いへ進む',
    copied: 'コピーしました',
    copyFailed: 'コピーできません。手動でコピーしてください。',
    download: 'ダウンロード'
  },
  plans: {
    lead: 'ストレージ、通信量、再生数、契約期間を確認して最適なプランを選択します。料金はアカウント単位です。',
    selectTitle: 'プランを選択',
    selectLead: 'プランを開いて特典と支払い入口を確認します。',
    detailTitle: 'プラン詳細',
    detailLead: '容量、機能、サービス範囲を確認してから支払いへ進みます。',
    selected: '表示中',
    accountNote: 'アカウント単位 · 年間契約 · メンバー数無制限',
    paymentNote:
      '既存の安全な支払いフローへ進み、ログイン状態は変更されません。',
    trialNote: '購入前に14日間のトライアルで確認できます。'
  },
  cases: {
    lead: '実際の業務課題から、コンテンツ、QR、データが検証可能な成長導線を作る例を紹介します。',
    challenge: '業務課題',
    solution: '導入方法',
    results: '測定結果',
    timeline: '標準的な導入ステップ',
    sectorsTitle: 'よくある5業種、スキャンからの導線',
    sectorsLead:
      '業種ごとに同じ順で整理しました：コードを置く場所、読み込んだ先の内容、その後に見えるデータ。そのまま自店の構成に置き換えられます。',
    cta: '14日間無料で試す'
  },
  guide: {
    ...enUS.guide,
    lead: 'このページは実際のQRコードを生成します。スマートフォンで読み取り、端末の再生互換性を確認できます。',
    qrTitle: 'チュートリアルQRコード',
    qrLead: '現在のサイトURLを指す実コードで、画像や仮表示ではありません。',
    localNote:
      'ローカルアドレスのため、スマートフォンではLAN IPまたは公開ドメインを使用してください。',
    stepsTitle: '4ステップでコンテンツ配信',
    deviceTitle: '現在の端末チェック',
    deviceLead: '動画、全画面、タッチ、ネットワーク情報への対応を確認します。',
    devicePass: '対応',
    devicePending: '未確認',
    checkAgain: '再チェック',
    faqTitle: 'よくある質問'
  },
  acceptance: {
    ...enUS.acceptance,
    lead: 'アップロード、公開、再生、トラブル切り分けの条件を確認します。チェック状態は保存され、JSON証跡として出力できます。',
    progressTitle: '受け入れ進捗',
    complete: '確認完了',
    pending: '未確認項目あり',
    autoTitle: '現在の環境',
    autoLead: 'ブラウザが検出した情報を受け入れ記録に使用します。',
    export: '受け入れJSONを出力',
    print: '印刷 / PDF',
    reset: 'チェックを消去',
    resetConfirm: 'このブラウザに保存されたチェックを消去しますか？',
    exported: '受け入れ記録を出力しました'
  },
  resources: {
    ...enUS.resources,
    lead: '編集入口、デプロイコマンド、検証ツール、納品一覧をまとめて確認できます。',
    entriesTitle: '納品入口',
    entriesLead: '管理画面とセルフサービスツールを一か所から開けます。',
    deploymentTitle: 'デプロイと検証コマンド',
    deploymentLead: '現在のプロジェクトスクリプトに基づくコマンドです。',
    manifest: '納品一覧をダウンロード',
    manifestSuccess: '納品一覧をダウンロードしました',
    licenseTitle: '素材と依存関係',
    licenseLead:
      'システムフォント、独自アイコン、オープンソースのQRライブラリを使用しています。'
  },
  trial: {
    ...enUS.trial,
    lead: "最初のQRコード作成から14日間試用できます。期限後は公開を停止してファイルを保持し、プランのアップグレードで再開します。",
    includedTitle: '試用内容',
    includedItems: [
      "QRコード3個 · 合計1,000回のスキャン",
      "合計500 MB · 1ファイル100 MBまで",
      "動画は3分まで · 変換は合計6回",
      "登録で試用期間はリセットされません"
    ],
    formTitle: '試用を申請',
    company: '会社 / 組織名',
    contact: '担当者名',
    email: '業務メール',
    phone: '電話番号（任意）',
    plan: '希望プラン',
    videos: '予定動画数',
    use: '主な用途',
    useOptions: [
      '店舗の商品案内',
      '研修・講座',
      'アフターサービス',
      'マーケティング'
    ],
    agree: '入力情報を試用申請と連絡のみに使用することに同意します。',
    submit: '試用を申請する',
    submitting: '送信中…',
    required: '必須項目です',
    emailError: '有効なメールアドレスを入力してください',
    videosError: '動画数を1〜2000で入力してください',
    agreeError: 'データ利用の説明に同意してください',
    duplicate: 'このメールはすでに申請済みです',
    successTitle: '試用申請を記録しました',
    successText:
      '申請番号を生成しました。このローカル環境ではブラウザに保存され、本番API接続後に担当チームへ送信できます。',
    requestCode: '申請番号',
    createAccount: 'アカウントを作成',
    another: '別の申請を送信',
    demo: 'QRチュートリアルを見る',
    dataNote: '申請はこのブラウザに保存され、このページから消去できます。',
    clear: 'ローカル申請を消去',
    cleared: 'ローカル申請を消去しました'
  }
};

const koKR: SolutionsCopy = {
  ...enUS,
  common: {
    viewDetails: '상세 보기',
    startTrial: '14일 체험 시작',
    viewPlans: '요금제와 할당량 보기',
    pay: '결제로 이동',
    copied: '복사됨',
    copyFailed: '복사하지 못했습니다. 직접 복사해 주세요.',
    download: '다운로드'
  },
  plans: {
    lead: '저장 공간, 트래픽, 조회 용량과 서비스 기간을 비교한 뒤 업무에 맞는 요금제를 선택하세요. 요금은 사용자 수가 아닌 계정 기준입니다.',
    selectTitle: '요금제 선택',
    selectLead: '요금제를 열어 전체 혜택과 결제 진입점을 확인하세요.',
    detailTitle: '요금제 상세',
    detailLead: '할당량, 기능과 서비스 범위를 확인한 뒤 결제하세요.',
    selected: '확인 중',
    accountNote: '계정 기준 요금 · 연간 이용 · 사용자 수 제한 없음',
    paymentNote:
      '기존 보안 결제 흐름으로 이동하며 현재 로그인 상태는 유지됩니다.',
    trialNote: '아직 결정하지 못했다면 14일 체험 후 구매하세요.'
  },
  cases: {
    lead: '실제 업무 문제에서 시작해 콘텐츠, QR과 데이터가 검증 가능한 성장 흐름을 만드는 사례를 확인하세요.',
    challenge: '업무 과제',
    solution: '적용 방식',
    results: '측정 결과',
    timeline: '일반적인 도입 일정',
    sectorsTitle: '흔한 5개 업종, 하나의 스캔 동선',
    sectorsLead:
      '업종마다 같은 순서로 정리했습니다. 코드를 두는 자리, 스캔 후 보이는 내용, 그다음 데이터가 보여 주는 변화. 그대로 옮겨 짜실 수 있습니다.',
    cta: '14일 무료 체험'
  },
  guide: {
    ...enUS.guide,
    lead: '이 페이지는 실제 QR 코드를 생성합니다. 휴대폰으로 스캔해 동일한 튜토리얼을 열고 재생 호환성을 확인하세요.',
    qrTitle: '튜토리얼 QR 코드',
    qrLead: '현재 사이트 주소를 가리키는 실제 QR 코드입니다.',
    localNote:
      '로컬 주소는 휴대폰에서 열 수 없습니다. LAN IP 또는 공개 도메인을 사용하세요.',
    stepsTitle: '4단계 콘텐츠 배포',
    deviceTitle: '현재 기기 자체 점검',
    deviceLead:
      '브라우저의 동영상, 전체 화면, 터치, 네트워크 정보 지원을 확인합니다.',
    devicePass: '지원',
    devicePending: '확인 불가',
    checkAgain: '다시 확인',
    faqTitle: '자주 묻는 질문'
  },
  acceptance: {
    ...enUS.acceptance,
    lead: '업로드, 게시, 재생, 장애 진단 조건을 확인합니다. 선택 상태는 브라우저에 저장되며 JSON 증빙으로 내보낼 수 있습니다.',
    progressTitle: '검수 진행률',
    complete: '검사 완료',
    pending: '확인할 항목이 남아 있음',
    autoTitle: '현재 환경',
    autoLead: '브라우저가 감지한 정보를 납품 기록에 사용합니다.',
    export: '검수 JSON 내보내기',
    print: '인쇄 / PDF',
    reset: '선택 초기화',
    resetConfirm: '이 브라우저에 저장된 검수 선택을 초기화할까요?',
    exported: '검수 기록을 내보냈습니다'
  },
  resources: {
    ...enUS.resources,
    lead: '편집 진입점, 배포 명령, 검증 도구와 납품 목록을 한곳에서 확인하세요.',
    entriesTitle: '납품 진입점',
    entriesLead: '관리 및 셀프서비스 도구를 한곳에서 열 수 있습니다.',
    deploymentTitle: '배포 및 검증 명령',
    deploymentLead: '현재 프로젝트 스크립트에서 제공하는 명령입니다.',
    manifest: '납품 목록 다운로드',
    manifestSuccess: '납품 목록을 다운로드했습니다',
    licenseTitle: '자산 및 종속성',
    licenseLead:
      '시스템 글꼴, 프로젝트 아이콘과 오픈소스 QR 라이브러리를 사용합니다.'
  },
  trial: {
    ...enUS.trial,
    lead: "첫 QR 코드 생성부터 14일 동안 체험할 수 있습니다. 만료 후 공개 접근이 중지되며 파일은 보관됩니다. 요금제 업그레이드로 복원됩니다.",
    includedTitle: '체험 포함 내용',
    includedItems: [
      "QR 코드 3개 · 총 스캔 1,000회",
      "총 500 MB · 파일당 100 MB",
      "영상 최대 3분 · 총 변환 6회",
      "계정 등록으로 체험 기간이 초기화되지 않습니다"
    ],
    formTitle: '체험 신청',
    company: '회사 / 조직명',
    contact: '담당자',
    email: '업무 이메일',
    phone: '전화번호 (선택)',
    plan: '관심 요금제',
    videos: '예상 동영상 수',
    use: '주요 사용 사례',
    useOptions: [
      '매장 상품 안내',
      '교육 및 강좌',
      '애프터서비스',
      '마케팅 캠페인'
    ],
    agree: '입력 정보를 체험 신청과 연락 목적으로만 사용하는 데 동의합니다.',
    submit: '체험 신청 제출',
    submitting: '제출 중…',
    required: '필수 입력 항목입니다',
    emailError: '유효한 이메일을 입력하세요',
    videosError: '동영상 수를 1–2000 사이로 입력하세요',
    agreeError: '정보 사용 안내에 동의하세요',
    duplicate: '이 이메일은 이미 체험을 신청했습니다',
    successTitle: '체험 신청이 기록되었습니다',
    successText:
      '신청 번호가 생성되었습니다. 로컬 환경에서는 브라우저에 저장되며 운영 API 연결 후 담당 팀에 전달할 수 있습니다.',
    requestCode: '신청 번호',
    createAccount: '계정 만들기',
    another: '다른 신청 제출',
    demo: 'QR 튜토리얼 보기',
    dataNote: '신청은 이 브라우저에 저장되며 이 페이지에서 삭제할 수 있습니다.',
    clear: '로컬 신청 삭제',
    cleared: '로컬 신청을 삭제했습니다'
  }
};

export const SOLUTION_COPY: Record<Language, SolutionsCopy> = {
  [Language.ZH_CN]: zhCN,
  [Language.ZH_TW]: zhTW,
  [Language.EN_US]: enUS,
  [Language.ES_ES]: esES,
  [Language.JA_JP]: jaJP,
  [Language.KO_KR]: koKR
};

export function useSolutionsCopy() {
  const { currentLang } = useI18n();
  return computed(
    () => SOLUTION_COPY[currentLang.value] ?? SOLUTION_COPY[Language.ES_ES]
  );
}
