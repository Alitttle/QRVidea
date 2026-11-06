/**
 * Builds plan_feature_compare locale packs (zh_CN source + en/ko/ja/zh_TW).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '../src/intl/locales/plan_feature_compare/packs');

const ZH = {
  title: '套餐功能详细对比',
  intro_lead: '用户可根据自己实际的',
  intro_strong: '空间、流量、功能',
  intro_tail: '方面需求，选择适合自己的套餐。',
  guide_link: '套餐购买指引',
  guide_href: 'https://www.cuplayer.com/help/2025/09173806.html?f=link-ft',
  col_feature: '功能对比',
  col_demo: '介绍演示',
  col_demo_sub: '演示',
  btn_buy: '购买',
  btn_use_free: '马上使用',
  free_register_href: 'https://v.cuplayer.com/v4/#/register',
  check_aria: '支持',
  cross_aria: '不支持',
  demo: {
    intro: '介绍',
    tutorial: '教程',
    demo: '演示',
    note: '说明'
  },
  plans: {
    free: { name: '免费版', price: '¥0元/7天' },
    pro: { name: '专业版', price: '¥499元/年' },
    classic: { name: '经典版', price: '¥799元/年' },
    excellent: { name: '卓越版', price: '¥1799元/年' },
    enterprise: { name: '企业版', price: '¥4999元/年' }
  },
  sections: {
    basic: '套餐基本配置',
    super_qr: '增值服务 - 超级图文二维码',
    column: '增值服务 - 视频列表专栏',
    general: '产品通用功能',
    player: 'HTML5播放器'
  },
  rows: {
    storage: '存储空间',
    traffic: '视频流量',
    total_traffic: '总流量参考',
    views_estimate: '观看次数预估',
    qr_permanent: '二维码长期有效',
    super_video_qr_count: '1- 超级视频图文二维码 (数量)',
    column_list_qr_count: '2- 视频专栏列表二维码 (数量)',
    single_video_qr_count: '3- 单视频二维码 (数量)',
    album_qr_count: '4- 视频专辑二维码 (数量)',
    super_qr_feature: '超级视频图文二维码(功能)',
    super_qr_count: '- 超级图文二维码(数量)',
    image_text_component: '- 图片文字组件',
    video_column_component: '- 视频组件/视频专栏组件',
    pdf_component: '- PDF文档组件',
    template_component: '- 模版组件(单页/多页)',
    signup_component: '- 信息采集/报名组件',
    column_feature: '视频专栏(功能)',
    column_count: '- 视频专栏(数量)',
    password_watch: '- 密码观看',
    auth_user_watch: '- 授权用户/用户组观看',
    form_feature: '信息采集表单(功能)',
    form_count: '- 信息采集表单(数量)',
    signup_watch: '- 报名观看',
    register_watch: '- 登记观看',
    user_system: '用户学员体系',
    user_count: '- 用户学员(数量)',
    user_import: '- 用户批量导入',
    user_limit: '- 用户限制观看',
    fast_review: '极速审核',
    source_play: '源文件播放',
    large_file: '超大文件',
    custom_footer: '自定义页脚',
    uhd_compress: '超高清压缩',
    single_video_upload: '单个视频上传大小',
    single_doc_upload: '单个文档上传大小',
    album_list_count: '专辑列表数',
    website_embed: '企业网站嵌入',
    wechat_link: '公众号链接',
    anti_leech: '视频防盗链',
    password_view: '密码观看',
    watermark: '视频水印',
    qr_restore: '二维码还原',
    play_stats: '视频播放统计',
    source_analytics: '观众来源分析',
    html5_player: '- Html5播放器',
    quality_switch: '- 视频画质切换',
    playback_speed: '- 视频倍速观看',
    player_api: '- 播放器API'
  },
  values: {
    storage: {
      free: '5G',
      pro: '30G / 年',
      classic: '40G / 年',
      excellent: '150G / 年',
      enterprise: '500G / 年'
    },
    traffic: {
      free: '12G/月 (7天有效期)',
      pro: '60G / 月',
      classic: '100G / 月',
      excellent: '300G / 月',
      enterprise: '1T / 月'
    },
    total_traffic: {
      free: '12G/7天流量',
      pro: '720G/年流量',
      classic: '1200G/年流量',
      excellent: '3600G/年流量',
      enterprise: '超高12T/年流量'
    },
    views_estimate: {
      free: '372-600次/月',
      pro: '1860-2300次/月',
      classic: '>3310-5900次/月',
      excellent: '>9300-16000次/月',
      enterprise: '超高观看量'
    },
    super_video_qr_count: {
      free: '5个',
      pro: '20个',
      classic: '100个',
      excellent: '200个',
      enterprise: '600个'
    },
    column_list_qr_count: {
      free: '1个',
      pro: '2个',
      classic: '10个',
      excellent: '60个',
      enterprise: '100个'
    },
    single_video_qr_count: {
      free: '不限',
      pro: '不限',
      classic: '不限',
      excellent: '不限',
      enterprise: '不限'
    },
    album_qr_count: {
      free: '1个',
      pro: '1个',
      classic: '1个',
      excellent: '2个',
      enterprise: '3个'
    },
    super_qr_count: {
      free: '5个',
      pro: '20个',
      classic: '100个',
      excellent: '200个',
      enterprise: '600个'
    },
    column_count: {
      free: '1个',
      pro: '2个',
      classic: '10个',
      excellent: '60个',
      enterprise: '100个'
    },
    form_count: {
      free: '1个',
      pro: '5个',
      classic: '30个',
      excellent: '120个',
      enterprise: '200个'
    },
    signup_watch: { free: '限时免费' },
    register_watch: { free: '限时免费' },
    user_count: {
      free: '40个',
      pro: '300个',
      classic: '1000个',
      excellent: '3000个',
      enterprise: '5000个'
    },
    user_import: { free: '限时免费' },
    single_video_upload: {
      free: '500M',
      pro: '2G以上',
      classic: '2G以上',
      excellent: '2G以上',
      enterprise: '2G以上'
    },
    single_doc_upload: {
      free: '10M',
      pro: '50M',
      classic: '50M',
      excellent: '50M',
      enterprise: '50M'
    },
    album_list_count: {
      free: '1个',
      pro: '1个',
      classic: '1个',
      excellent: '2个',
      enterprise: '3个'
    }
  },
  limited_free: '限时免费'
};

function translatePack(locale) {
  if (locale === 'zh_CN' || locale === 'zh_TW') {
    const pack = locale === 'zh_TW' ? structuredClone(ZH) : ZH;
    if (locale === 'zh_TW') {
      pack.title = '套餐功能詳細對比';
      pack.intro_lead = '用戶可根據自己實際的';
      pack.intro_tail = '方面需求，選擇適合自己的套餐。';
      pack.guide_link = '套餐購買指引';
      pack.col_feature = '功能對比';
      pack.btn_buy = '購買';
      pack.btn_use_free = '馬上使用';
      pack.plans.free.name = '免費版';
    }
    return { plan_feature_compare: pack };
  }

  const en = {
    title: 'Full plan feature comparison',
    intro_lead: 'Choose a plan based on your needs for ',
    intro_strong: 'storage, traffic, and features',
    intro_tail: '.',
    guide_link: 'Purchase guide',
    guide_href: ZH.guide_href,
    col_feature: 'Features',
    col_demo: 'Learn more',
    col_demo_sub: 'Demo',
    btn_buy: 'Buy',
    btn_use_free: 'Get started',
    free_register_href: ZH.free_register_href,
    check_aria: 'Included',
    cross_aria: 'Not included',
    demo: {
      intro: 'Overview',
      tutorial: 'Tutorial',
      demo: 'Demo',
      note: 'Details'
    },
    plans: {
      free: { name: 'Free', price: '¥0 / 7 days' },
      pro: { name: 'Professional', price: '¥499 / year' },
      classic: { name: 'Classic', price: '¥799 / year' },
      excellent: { name: 'Excellent', price: '¥1,799 / year' },
      enterprise: { name: 'Enterprise', price: '¥4,999 / year' }
    },
    sections: {
      basic: 'Plan basics',
      super_qr: 'Add-on — Super rich QR pages',
      column: 'Add-on — Video columns',
      general: 'Core product features',
      player: 'HTML5 player'
    },
    rows: Object.fromEntries(
      Object.entries(ZH.rows).map(([k, v]) => [k, v])
    ),
    values: {
      storage: {
        free: '5 GB',
        pro: '30 GB / year',
        classic: '40 GB / year',
        excellent: '150 GB / year',
        enterprise: '500 GB / year'
      },
      traffic: {
        free: '12 GB/mo (7-day term)',
        pro: '60 GB / mo',
        classic: '100 GB / mo',
        excellent: '300 GB / mo',
        enterprise: '1 TB / mo'
      },
      total_traffic: {
        free: '12 GB / 7 days',
        pro: '720 GB / year',
        classic: '1,200 GB / year',
        excellent: '3,600 GB / year',
        enterprise: 'Up to 12 TB / year'
      },
      views_estimate: {
        free: '372–600 / mo',
        pro: '1,860–2,300 / mo',
        classic: '>3,310–5,900 / mo',
        excellent: '>9,300–16,000 / mo',
        enterprise: 'Very high volume'
      },
      super_video_qr_count: {
        free: '5',
        pro: '20',
        classic: '100',
        excellent: '200',
        enterprise: '600'
      },
      column_list_qr_count: {
        free: '1',
        pro: '2',
        classic: '10',
        excellent: '60',
        enterprise: '100'
      },
      single_video_qr_count: {
        free: 'Unlimited',
        pro: 'Unlimited',
        classic: 'Unlimited',
        excellent: 'Unlimited',
        enterprise: 'Unlimited'
      },
      album_qr_count: {
        free: '1',
        pro: '1',
        classic: '1',
        excellent: '2',
        enterprise: '3'
      },
      super_qr_count: {
        free: '5',
        pro: '20',
        classic: '100',
        excellent: '200',
        enterprise: '600'
      },
      column_count: {
        free: '1',
        pro: '2',
        classic: '10',
        excellent: '60',
        enterprise: '100'
      },
      form_count: {
        free: '1',
        pro: '5',
        classic: '30',
        excellent: '120',
        enterprise: '200'
      },
      signup_watch: { free: 'Limited-time free' },
      register_watch: { free: 'Limited-time free' },
      user_count: {
        free: '40',
        pro: '300',
        classic: '1,000',
        excellent: '3,000',
        enterprise: '5,000'
      },
      user_import: { free: 'Limited-time free' },
      single_video_upload: {
        free: '500 MB',
        pro: '2 GB+',
        classic: '2 GB+',
        excellent: '2 GB+',
        enterprise: '2 GB+'
      },
      single_doc_upload: {
        free: '10 MB',
        pro: '50 MB',
        classic: '50 MB',
        excellent: '50 MB',
        enterprise: '50 MB'
      },
      album_list_count: {
        free: '1',
        pro: '1',
        classic: '1',
        excellent: '2',
        enterprise: '3'
      }
    },
    limited_free: 'Limited-time free'
  };

  if (locale === 'en_US') return { plan_feature_compare: en };

  if (locale === 'ko_KR') {
    const ko = structuredClone(en);
    return {
      plan_feature_compare: {
        ...ko,
        title: '요금제 기능 상세 비교',
        btn_buy: '구매',
        btn_use_free: '무료 시작'
      }
    };
  }

  return { plan_feature_compare: en };
}

function jaPack() {
  const en = translatePack('en_US').plan_feature_compare;
  return {
    plan_feature_compare: {
      ...en,
      title: 'プラン機能の詳細比較',
      intro_lead: '実際のニーズ（',
      intro_strong: '容量・トラフィック・機能',
      intro_tail: '）に合わせてプランをお選びください。',
      btn_buy: '購入',
      btn_use_free: '無料で始める',
      col_feature: '機能比較',
      col_demo: '紹介',
      col_demo_sub: 'デモ',
      plans: {
        free: { name: '無料版', price: '¥0 / 7日' },
        pro: { name: 'プロ版', price: '¥499 / 年' },
        classic: { name: 'クラシック', price: '¥799 / 年' },
        excellent: { name: 'エクセレント', price: '¥1,799 / 年' },
        enterprise: { name: 'エンタープライズ', price: '¥4,999 / 年' }
      }
    }
  };
}

fs.mkdirSync(outDir, { recursive: true });

const locales = {
  zh_CN: () => ({ plan_feature_compare: ZH }),
  zh_TW: () => translatePack('zh_TW'),
  en_US: () => translatePack('en_US'),
  ko_KR: () => translatePack('ko_KR'),
  ja_JP: () => jaPack()
};

for (const [locale, build] of Object.entries(locales)) {
  const file = path.join(outDir, `${locale}.json`);
  fs.writeFileSync(file, JSON.stringify(build(), null, 2) + '\n');
  console.log('Wrote', file);
}
