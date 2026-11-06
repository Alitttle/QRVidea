import type { BrandInfo } from "./brand";

export interface VideoBasicInfo {
  /** 视频 id */
  videoId: string;
  /** 视频标题 */
  title: string;
  /** 视频时长 */
  duration: string;
  /** 缩略图 */
  thumbnailUrl: string;
  /** 链接名 */
  linkName?: string;
}

export interface VideoSeoPageInfo {
  id: number;
  /** 是否编辑过，如果后台 Indexable 关掉，这里也会返回 false */
  isEdit: boolean;
  /** 语言 */
  language: string;
  /** 是否默认 */
  isDefault: boolean;
  /** 是否开启字幕预览 */
  isOpenTranscription: boolean;
  /** 是否开启视频总结 */
  isOpenSummary: boolean;
  /** 视频总结 */
  summary: string;
  /** 缩略图 */
  thumbnailUrl: string;
  /** 带有播放按钮的缩略图 */
  thumbnailUrlWithPlayIcon?: string;
  /** 是否开启 cta */
  isOpenCTA: boolean;
  /** cta 按钮颜色 */
  ctaButtonColor: string;
  /** cta 按钮链接 */
  ctaButtonLink: string;
  /** cta 按钮文本 */
  ctaButtonText: string;
  /** cta 按钮文本颜色 */
  ctaButtonTextColor: string;
}

/** 视频分辨率 */
export interface VideoResolution {
  /** 宽度 */
  width: number;
  /** 高度 */
  height: number;
  /** m3u8 地址 */
  m3u8Url: string;
}

export interface GoogleSEOVideoObject {
  contentUrl?: string;
}

/**
 * 视频详情
 */
export interface VideoDetail {
  /** 是否需要重定向 */
  needRedirect?: true;
  /** 重定向后的链接名称 */
  currentLinkName?: string;
  favicon?: string;
  /** 视频 id */
  sourceVideoId: string;
  /** 密码门闩等精简 payload 可能只带 videoId */
  videoId?: string;
  /** 视频标题 */
  sourceVideoName: string;
  /** 视频描述 */
  description: string;
  /** 视频总结 */
  summary: string;
  /** 品牌信息 */
  brand?: BrandInfo;
  /** cname 列表 */
  cnameList?: string[];
  /** 缩略图 */
  thumbnailUrl?: string;
  /** 播放器信息 */
  player?: {
    /** 视频类型 */
    type: 'sourceVideo' | 'defaultVideo';
    /** 缩略图 */
    thumbnailUrl: string;
    /** seo 页面信息 */
    seoPage?: VideoSeoPageInfo;
    /** 语言列表，全大写 */
    languageList?: string[];
    /** 是否需要密码观看 */
    passwordRequired?: boolean;
    /** 账号级画面水印，关闭时不下发 */
    watermark?: {
      url: string;
      /** 1 左上 2 右上 3 左下 4 右下 */
      location: string;
    };
  };
  /** 关联文档 */
  pdfMaterialId?: string;
  pdfUrl?: string;
  pdfTitle?: string;
  duration: number;
  /** 源 mp4 地址 */
  sourceVideoUrl?: string;
  /** 主播放 m3u8 地址 */
  m3u8Url?: string;
  /** 视频分辨率列表 */
  resolutions?: VideoResolution[];
  /** 谷歌 seo 对象 */
  googleSEOVideoObject?: GoogleSEOVideoObject;
  /** 是否需要密码观看 */
  passwordRequired?: boolean;
  /** 是否展示点赞数（后台「初始点赞」开关） */
  showLikesEnabled?: boolean;
  /** 是否展示播放数（后台「初始播放数」开关） */
  showViewersEnabled?: boolean;
  /** 展示点赞数 = 初始点赞 + 真实点赞 */
  likeCount?: number;
  /** 展示播放数 = 初始播放 + 真实播放 */
  playCount?: number;
}
