import { defineStore } from "pinia";
import { computed, ref } from "vue";

export interface LanguageItem {
  /** 语言名称，全拼 */
  name: string;
  /** 缩写 */
  abbreviation: string;
  /** 显示文案 */
  label: string;
}

export const useLanguageStore = defineStore('language', () => {
  /** 语言配置 */
  const languageConfg: LanguageItem[] = [
    { name: "Arabic", abbreviation: "ar", label: "العربية" },
    { name: "Korean", abbreviation: "ko", label: "한국어" },
    { name: "Japanese", abbreviation: "ja", label: "日本語" },
    { name: "Thai", abbreviation: "th", label: "ไทย" },
    { name: "Turkish", abbreviation: "tr", label: "Türkçe" },
    { name: "Chinese", abbreviation: "zh", label: "简体中文" },
    { name: "German", abbreviation: "de", label: "Deutsch" },
    { name: "Russian", abbreviation: "ru", label: "Русский" },
    { name: "French", abbreviation: "fr", label: "Français" },
    { name: "Portuguese", abbreviation: "pt", label: "Português" },
    { name: "Dutch", abbreviation: "nl", label: "Nederlands" },
    { name: "Italian", abbreviation: "it", label: "Italiano" },
    { name: "Spanish", abbreviation: "es", label: "Español" },
    { name: "English", abbreviation: "en", label: "English" },
  ];

  /** 当前语言，全拼 */
  const currentLanguage = ref<string>('Spanish');

  /** 当前语言配置 */
  const currentLanguageConfig = computed(() => {
    if (currentLanguage.value) {
      return getLanguageConfig(currentLanguage.value);
    }
    return undefined;
  });

  /** 可选的语言列表 */
  const languageList = ref<string[]>([]);

  /** 获取语言配置 */
  function getLanguageConfig(target: string): LanguageItem | undefined {
    return languageConfg.find(item => item.name === target || item.abbreviation === target);
  }

  /** 检查语言是否正确 */
  function checkLanguage(target: string) {
    const config = getLanguageConfig(target);
    if (!config) {
      return false;
    }
    return true;
  }

  function initLanguage() {
    languageList.value = languageConfg.map(item => item.name);
  }
  initLanguage();

  function switchLanguage(target: string) {
    const config = getLanguageConfig(target);
    if (!config || config.name === currentLanguage.value) {
      return;
    }
    currentLanguage.value = config?.name;
  }

  return {
    currentLanguage,
    currentLanguageConfig,
    languageList,
    getLanguageConfig,
    checkLanguage,
    switchLanguage,
  };
});
