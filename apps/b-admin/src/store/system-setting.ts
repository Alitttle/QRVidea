import { defineStore } from 'pinia';
import { ref } from 'vue';

/** 语言代码（用 const 对象代替 enum，便于 Node strip 模式跑单测） */
export const Language = {
  ZH_CN: 'zh_CN',
  ZH_TW: 'zh_TW',
  EN_US: 'en_US',
  ES_ES: 'es_ES',
  KO_KR: 'ko_KR',
  JA_JP: 'ja_JP'
} as const;

/** 无系统设置时的默认语种 */
export const DEFAULT_LANGUAGE = Language.ES_ES;

/** 与独立官网一致的界面语言和显示顺序。 */
export const ADMIN_LANGUAGES: readonly Language[] = [
  Language.ES_ES,
  Language.EN_US,
  Language.ZH_CN
];

export const I18N_FALLBACK_LANGUAGES = ADMIN_LANGUAGES;

export type Language = (typeof Language)[keyof typeof Language];

const LANGUAGE_STORAGE_KEY = 'cuplayer-admin-language';

export function normalizeAdminLanguage(value: unknown): Language | null {
  if (value === Language.ZH_TW) return Language.ZH_CN;
  return ADMIN_LANGUAGES.includes(value as Language) ? value as Language : null;
}

function readStoredLanguage(): Language | null {
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  return normalizeAdminLanguage(raw);
}

export const useSystemSettingStore = defineStore('system-setting', () => {
  // 语言状态：优先系统设置（本地存储），否则默认西班牙语
  const language = ref<Language>(readStoredLanguage() ?? DEFAULT_LANGUAGE);
  function changeLanguage(lang: Language) {
    language.value = normalizeAdminLanguage(lang) ?? DEFAULT_LANGUAGE;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language.value);
    }
  }
  // 主侧栏状态
  const mainSidebar = ref(false);
  function toggleMainSidebar() {
    mainSidebar.value = !mainSidebar.value;
  }
  // 辅侧栏状态
  const secondarySidebar = ref(true);
  function toggleSecondarySidebar() {
    secondarySidebar.value = !secondarySidebar.value;
  }

  return {
    language,
    changeLanguage,

    mainSidebar,
    toggleMainSidebar,

    secondarySidebar,
    toggleSecondarySidebar
  };
});
