import { useStyle } from "~/hooks/use-style";
import { CssVarKey } from "~/hooks/use-style/enum";
import type { BrandInfo } from "~/interface/brand";
import { isLightColor } from "~/utils/color";
import { withWatchBase } from "~/utils/watch-base";

export const useBrandStore = defineStore("brand", () => {
  const { setCssVar } = useStyle();

  const defaultBrand: BrandInfo = {
    id: 0,
    name: "QRVidea",
    pageBackgroundColor: "#ffffff",
    logo: "",
    favicon: withWatchBase("/qrvidea.svg#mark", useRuntimeConfig().app.baseURL),
    buttonColor: "#064E3B",
    buttonTextColor: "#ffffff",
  };

  /** 品牌信息 */
  const brandInfo = ref<BrandInfo>(defaultBrand);

  /** 品牌 logo */
  const brandLogo = computed(() => {
    return brandInfo.value?.logo || defaultBrand.logo;
  });

  /** 品牌图标 */
  const brandIco = computed(() => {
    return brandInfo.value?.favicon || defaultBrand.favicon;
  });

  /** 品牌色 */
  const brandColor = computed(() => {
    return brandInfo.value?.buttonColor || defaultBrand.buttonColor;
  });

  /** 品牌文字色 */
  const brandTextColor = computed(() => {
    return brandInfo.value.buttonTextColor || defaultBrand.buttonTextColor;
  });

  /** 品牌背景色 */
  const brandPageColor = computed(() => {
    return (
      brandInfo.value?.pageBackgroundColor || defaultBrand.pageBackgroundColor
    );
  });

  /** 是否为明亮色背景 */
  const isLightBg = computed(() => {
    const color = unref(brandPageColor);
    return isLightColor(color);
  });

  function applyBrandThemeToDom() {
    if (!import.meta.client) {
      return;
    }

    document.body.style.background = brandPageColor.value;
    setCssVar(CssVarKey.BrandColor, brandColor.value);
    setCssVar(CssVarKey.BrandTextColor, brandTextColor.value);
  }

  /**
   * 设置品牌信息
   * @param info 品牌信息
   */
  function setBrandInfo(info?: BrandInfo) {
    brandInfo.value = {
      ...defaultBrand,
      ...info,
    };

    applyBrandThemeToDom();
  }

  function setBrandBgColor(color: string) {
    brandInfo.value = {
      ...brandInfo.value,
      pageBackgroundColor: color,
    };

    applyBrandThemeToDom();
  }

  function setBrandFavicon(favicon: string) {
    const next = favicon.trim();
    if (!next) return;
    brandInfo.value = {
      ...brandInfo.value,
      favicon: next,
    };
  }

  return {
    brandInfo,
    brandLogo,
    brandIco,
    brandColor,
    brandTextColor,
    brandPageColor,
    isLightBg,
    setBrandInfo,
    setBrandBgColor,
    setBrandFavicon,
  };
});
