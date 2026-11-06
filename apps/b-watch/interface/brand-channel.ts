import type {
  AllChannelBoxSetting,
  CategoryBoxSetting,
  ChannelBoxType,
} from "./box-type";
import type { BrandInfo } from "./brand";
import type { VideoBasicInfo } from "./video";

export type ChannelRatioType = "16:9" | "9:16";

export interface ChannelBoxBasic {
  /** 盒子 id */
  channelBoxId: number;
  /** 排序 */
  order: number;
  /** 分类信息 */
  classify: {
    /** 分类 id */
    classifyId: number;
    /** 分类类型 */
    classifyType: string;
    /** 分类名称 */
    classifyName: string;
  };
}

export interface ClassifyBasic {
  classifyId: number;
  classifyType: string;
  classifyName: string;
  updateTime: string;
  createTime: string;
}

export interface ChannelBoxVideoInfo {
  /** 视频总数 */
  total: number;
  /** 视频列表 */
  list: VideoBasicInfo[];
}

export interface ChannelBoxInfo {
  /** 盒子 id */
  channelBoxId: number;
  /** 盒子类型 */
  type: ChannelBoxType;
  /** 是否活跃 */
  active: boolean;
  /** url */
  url: string;
  /** 是否是默认子盒子 */
  isDefault: boolean;
  /** 排序 */
  order: number;
  /** 视频信息 */
  videos?: ChannelBoxVideoInfo;
  /** 盒子配置 */
  setting: AllChannelBoxSetting;
}

/**
 * 分类信息
 */
export interface ChannelCategoryInfo extends ChannelBoxBasic, ChannelBoxInfo {
  /** 是否需要重定向 */
  needRedirect?: boolean;
  /** 重定向地址 */
  categoryUrl?: string;
  /** 分类级别的设置（如标题、描述、缩略图比例等） */
  setting: CategoryBoxSetting;
  /** 品牌频道信息（分类详情场景下返回） */
  brandChannel?: {
    brandChannelId: number;
    banner: string;
    picture: string;
    description: string;
    brand: BrandInfo;
  };
  /** 子盒子列表（用于排序与组合渲染） */
  children: ChannelBoxInfo[];
}

/**
 * 联系方式信息
 */
export interface ChannelContactInfo {
  /** 联系方式 id */
  channelContactId: number;
  /** 邮箱链接 */
  emailUrl: string;
  /** 是否开启邮箱 */
  isOpenEmail: boolean;
  /** 脸书链接 */
  facebookUrl: string;
  /** 是否开启脸书 */
  isOpenFacebook: boolean;
  /** Instagram 链接 */
  instagramUrl: string;
  /** 是否开启 Instagram */
  isOpenInstagram: boolean;
  /** 领英链接 */
  linkedInUrl: string;
  /** 是否开启领英 */
  isOpenLinkedIn: boolean;
  /** YouTube 链接 */
  youTubeUrl: string;
  /** 是否开启 YouTube */
  isOpenYouTube: boolean;
  /** 官方网站链接 */
  officialWebsiteUrl: string;
  /** 是否开启官方网站 */
  isOpenOfficialWebsite: boolean;
  /** 电报链接 */
  telegramUrl: string;
  /** 是否开启电报 */
  isOpenTelegram: boolean;
  /** tikTok 链接 */
  tikTokUrl: string;
  /** 是否开启 tikTok */
  isOpenTikTok: boolean;
  /** 推特链接 */
  twitterUrl: string;
  /** 是否开启推特 */
  isOpenTwitter: boolean;
  /** pinterest 链接 */
  pinterestUrl: string;
  /** 是否开启 pinterest */
  isOpenPinterest: boolean;
  /** 是否开启 WhatsApp */
  isOpenWhatsApp: boolean;
  /** WhatsApp 国家代码 */
  whatsAppCountryCode: string;
  /** WhatsApp 手机号 */
  whatsAppPhoneNumber: string;
  /** WhatsApp 名称 */
  whatsAppName: string;
  /** 是否开启微信 */
  isOpenWeChat: boolean;
  /** 微信标题 */
  weChatTitle: string;
  /** 微信链接 */
  weChatLink: string;
  /** 微信二维码链接 */
  weChatQRUrl: string;
}

export interface ChannelHomeTabInfo {
  /** 首页标签 id */
  channelHomeTabId: number;
  /** 是否启用 */
  isOpen: boolean;
  /** 是否开启为你推荐 */
  isOpenForYou: boolean;
  /** 视频总数 */
  total: number;
  /** 首屏视频列表 */
  list: VideoBasicInfo[];
  /** 比例 */
  ratio: ChannelRatioType;
}

/**
 * 页脚
 */
export interface ChannelFooter {
  id: number;
  notice: string;
  isOpenPrivacyPolicy: boolean;
  privacyPolicyOpenType: "url" | "content";
  privacyPolicy: string;
  isOpenTermsOfUse: boolean;
  useTermsOpenType: "url" | "content";
  useTerms: string;
}

/**
 * 品牌频道
 */
export interface BrandChannel {
  /** 频道 id */
  brandChannelId: number;
  googleAnalyticsId?: string;
  /**
   * 0=legacy channel_box，1=video catalog。
   * 旧接口可能不返回该字段，前端按 0 处理。
   */
  catalogSchemaVersion?: number;
  classify: {
    classifyId?: number;
    /** 网站名称 */
    classifyName: string;
  };
  /** 网站描述 */
  description: string;
  /** 网站背景图 */
  banner: string;
  /** 网站图片 */
  picture: string;
  /** 品牌信息 */
  brand: BrandInfo;
  /** 联系方式信息 */
  channelContact: ChannelContactInfo;
  /** boxTotal */
  boxTotal: number;
  /** 盒子信息 */
  channelBox: ChannelBoxInfo[];
  /** 页脚 */
  channelFooter: ChannelFooter;
}

export interface ChannelSetting {
  /** 页脚 */
  brandChannelId: number;
  /** 网站横幅 */
  banner: string;
  /** 网站图片 */
  picture: string;
  /** 网站描述 */
  description: string;
  /** 谷歌分析id */
  googleAnalyticsId: string;
  /** 网站页脚 */
  channelFooter: ChannelFooter;
  /** 品牌 */
  brand: BrandInfo;
  /** 联系 */
  channelContact: ChannelContactInfo;
  /** classify */
  classify: {
    classifyId: number;
    classifyName: string;
  };
}
