import { buildAllPresetArrays } from "./reference/pages/custom-page/content-presets";
import {
  THEMES,
  createThemeCssRule,
} from "./reference/pages/custom-page/editor-presets";
import {
  PAGE_TEMPLATES,
  TEMPLATE_CATEGORIES,
} from "./reference/pages/custom-page/page-templates";
import zh from "./reference/intl/locales/custom_page_presets/packs/zh_CN.json";
import en from "./reference/intl/locales/custom_page_presets/packs/en_US.json";
import es from "./reference/intl/locales/custom_page_presets/packs/es_ES.json";
import templateZh from "./reference/intl/locales/custom_page_templates/packs/zh_CN.json";
import templateEn from "./reference/intl/locales/custom_page_templates/packs/en_US.json";
import templateEs from "./reference/intl/locales/custom_page_templates/packs/es_ES.json";
const locales = {
  "zh-CN": [zh, templateZh],
  en: [en, templateEn],
  "es-MX": [es, templateEs],
};
const get = (pack: any, key: string) =>
  key.split(".").reduce((v, k) => v?.[k], pack);
export const catalogue = Object.fromEntries(
  Object.entries(locales).map(([locale, [pack, templates]]) => [
    locale,
    {
      presets: buildAllPresetArrays((key) => get(pack, key) || key, {
        locale: { "zh-CN": "zh_CN", en: "en_US", "es-MX": "es_ES" }[locale],
      }),
      templates: PAGE_TEMPLATES.map((template) => {
        // IDs in the source language packs contain hyphens, just like PAGE_TEMPLATES.
        const item = (templates as any).custom_page_templates?.items?.[
          template.id
        ];
        return { ...template, ...item };
      }),
      themes: THEMES.map((theme) => {
        const variables = createThemeCssRule(theme);
        return {
          ...theme,
          variables,
          css:
            "body{" +
            Object.entries(variables)
              .map(([key, value]) => key + ":" + value + ";")
              .join("") +
            "}",
        };
      }),
      categories: TEMPLATE_CATEGORIES,
    },
  ])
);
