import {
  AdditionalContentType,
  BackgroundType,
  ThumbnailRatio,
  TitlePosition,
  type CategoryBoxSetting,
  type HeroBoxSetting,
  type MagicBoxSetting,
} from "~/interface/box-type";

// 创建Hero Box的默认setting
export const createHeroBoxDefaultSetting = (): HeroBoxSetting => {
  return {
    boxColumns: 1,
    /** 标题 */
    boxTitle: "",
    /** 标题位置 */
    boxTitlePosition: TitlePosition.Left,
    /** 描述 */
    boxDescription: "",
    /** 背景类型 */
    boxBackgroundType: BackgroundType.Color,
    /** 背景颜色 */
    boxBackgroundColor: ["#ffffff", ""],
    /** 背景渐变 */
    boxBackgroundGradient: "linear-gradient(to right, [])",
    /** 背景图片 */
    boxBackgroundImage: "",
    /** 是否开启CTA */
    isOpenCTA: false,
    /** CTA文本 */
    ctaText: "",
    /** CTA链接 */
    ctaLink: "",
    /** CTA按钮颜色 */
    ctaButtonColor: "#5c00cb",
    /** CTA按钮文本颜色 */
    ctaButtonTextColor: "#ffffff",
    /** 是否开启额外内容(视频/图片) */
    isOpenBoxAdditionalContent: true,
    /** 额外内容类型 */
    boxAdditionalContentType: AdditionalContentType.Video,
    /** 封面图比例 */
    thumbnailRatio: ThumbnailRatio.Ratio169,
    /** 额外内容是 image */
    boxAdditionalContentImages: [],
  };
};

// 创建Magic Box的默认setting
export const createMagicBoxDefaultSetting = (): MagicBoxSetting => {
  return {
    boxColumns: 1,
    /** 标题 */
    boxTitle: "",
    /** 标题位置 */
    boxTitlePosition: TitlePosition.Left,
    /** 描述 */
    boxDescription: "",
    /** 背景类型 */
    boxBackgroundType: BackgroundType.Color,
    /** 背景渐变 */
    boxBackgroundGradient: "linear-gradient(to right, [])",
    /** 背景颜色 */
    boxBackgroundColor: ["#ffffff", ""],
    /** 背景图片 */
    boxBackgroundImage: "",
    /** 是否开启CTA */
    isOpenCTA: false,
    /** CTA文本 */
    ctaText: "",
    /** CTA链接 */
    ctaLink: "",
    /** CTA按钮颜色 */
    ctaButtonColor: "#5c00cb",
    /** CTA按钮文本颜色 */
    ctaButtonTextColor: "#ffffff",
    /** 是否开启额外内容(视频/图片) */
    isOpenBoxAdditionalContent: true,
    /** 额外内容类型 */
    boxAdditionalContentType: AdditionalContentType.Video,
    /** 封面图比例 */
    thumbnailRatio: ThumbnailRatio.Ratio169,
    /** 额外内容是 image */
    boxAdditionalContentImages: [],
  };
};

// 创建Category Box的默认setting
export const createCategoryBoxDefaultSetting = (): CategoryBoxSetting => {
  return {
    /** 标题 */
    boxTitle: "",
    /** 标题字体 */
    boxTitleFont: "",
    /** 标题颜色 */
    boxTitleColor: "",
    /** 标题字号 */
    boxTitleFontSize: "",
    /** 描述 */
    boxDescription: "",
    /** 封面图比例 */
    thumbnailRatio: ThumbnailRatio.Ratio169,
  };
};
