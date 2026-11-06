/**
 * 品牌 logo 类型
 */
export enum BrandingLogoType {
  /** kingsway */
  Kingsway = 'kingsway',
  /** 无 logo */
  None = 'none',
  /** 自定义 */
  Custom = 'custom',
}

/**
 * 品牌 logo 配置
 */
export interface BrandingLogoConfig {
  /**
   * 品牌 logo 类型
   */
  logoType: BrandingLogoType;
  /**
   * 品牌 logo 图片地址
   */
  logoImageUrl: string;
  /**
   * 品牌 logo 跳转地址
   */
  logoJumpUrl: string;
}
