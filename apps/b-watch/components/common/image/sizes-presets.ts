/** 一个卡片(16:9) */
export const SINGLE_CARD_WIDTH_169 = 600;
/** 一个卡片(9:16) */
export const SINGLE_CARD_WIDTH_916 = 372;
/** 多个卡片(16:9) */
export const MUTI_CARD_WIDTH_169 = 346.5;
/** 多个卡片(9:16) */
export const MUTI_CARD_WIDTH_916 = 273.6;

export const IMAGE_SIZES_PRESETS = {
  single169: `(max-width: 768px) 72vw, ${SINGLE_CARD_WIDTH_169}px`,
  single916: `(max-width: 768px) 66vw, ${SINGLE_CARD_WIDTH_916}px`,
  muti169: `(max-width: 768px) 46vw, ${MUTI_CARD_WIDTH_169}px`,
  muti916: `(max-width: 768px) 46vw, ${MUTI_CARD_WIDTH_916}px`,
  list: "106px",
} as const;

export type ImageSizesScene = "single" | "muti" | "list";

export function getImageSizesPreset(scene: ImageSizesScene, ratio?: string) {
  const isVertical = ratio === "9:16";

  if (scene === "list") {
    return IMAGE_SIZES_PRESETS.list;
  }

  if (scene === "single") {
    return isVertical
      ? IMAGE_SIZES_PRESETS.single916
      : IMAGE_SIZES_PRESETS.single169;
  }

  return isVertical ? IMAGE_SIZES_PRESETS.muti916 : IMAGE_SIZES_PRESETS.muti169;
}
