/** 盒子类型 */
export enum ChannelBoxType {
  HeroBox = "hero-box",
  MagicBox = "magic-box",
  CategoryBox = "category-box",
  OriginBox = "origin-box",
}

/** 标题位置 */
export enum TitlePosition {
  Left = "left",
  Right = "right",
  Top = "top",
}

/** 背景类型 */
export enum BackgroundType {
  Color = "color",
  Image = "image",
}

/** 额外内容类型 */
export enum AdditionalContentType {
  Image = "image",
  Video = "video",
}

/** 封面图比例 */
export enum ThumbnailRatio {
  Ratio169 = "16:9",
  Ratio916 = "9:16",
}

/** Hero Box的设置类型 */
export interface HeroBoxSetting {
  boxColumns: number;
  boxTitle: string;
  boxTitlePosition: TitlePosition;
  boxTitleFont?: string;
  boxTitleColor?: string;
  boxTitleFontSize?: string;
  boxDescription: string;
  boxBackgroundType: BackgroundType;
  boxBackgroundColor: string[];
  boxBackgroundGradient: string;
  boxBackgroundImage: string;
  isOpenCTA: boolean;
  ctaText: string;
  ctaLink: string;
  ctaButtonColor: string;
  ctaButtonTextColor: string;
  isOpenBoxAdditionalContent: boolean;
  boxAdditionalContentType: AdditionalContentType;
  thumbnailRatio: ThumbnailRatio;
  boxAdditionalContentImages: string[];
}

/** Magic Box的设置类型 */
export interface MagicBoxSetting extends HeroBoxSetting {}

/** Category Box的设置类型 */
export interface CategoryBoxSetting {
  boxTitle: string;
  boxTitleFont?: string;
  boxTitleColor?: string;
  boxTitleFontSize?: string;
  boxDescription: string;
  thumbnailRatio: ThumbnailRatio;
}

/** 所有盒子的联合类型 */
export type AllChannelBoxSetting =
  | HeroBoxSetting
  | MagicBoxSetting
  | CategoryBoxSetting
  | null;
