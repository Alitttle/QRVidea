/**
 * 分享配置
 */
export interface SocialShareConfig {
  /** 分享开关 */
  shareEnabled: boolean;
  /** 分享平台 */
  sharePlatform: string[];
  /** 获取分享地址 */
  getShareUrl: () => string;
}
