import { computed } from 'vue';
import {
  useSystemSettingStore,
  Language,
  DEFAULT_LANGUAGE,
  I18N_FALLBACK_LANGUAGES,
  normalizeAdminLanguage
} from '@/store/system-setting';

/** 语言包结构（运行时按需加载，勿静态 import 全部 JSON） */
export type LocaleMessages = Record<string, unknown>;

const SHARED_LANGUAGE_COOKIE = 'qrveo-language-bridge';
const SHARED_LANGUAGE_MAX_AGE = 60 * 60 * 24 * 365;

function normalizeLanguageValue(value: unknown): Language {
  const raw =
    value && typeof value === 'object' && 'value' in value
      ? (value as { value?: unknown }).value
      : value;
  return Object.values(Language).includes(raw as Language)
    ? (raw as Language)
    : DEFAULT_LANGUAGE;
}

function normalizeRequestedLanguage(value: unknown): Language | null {
  const raw = String(value || '')
    .trim()
    .toLowerCase();
  if (!raw) return null;
  if (raw === 'zh' || raw === 'zh-cn' || raw === 'zh_cn') {
    return Language.ZH_CN;
  }
  if (raw === 'zh-tw' || raw === 'zh_tw') return Language.ZH_CN;
  if (raw === 'es' || raw === 'es-mx' || raw === 'es_es') {
    return Language.ES_ES;
  }
  if (raw === 'en' || raw === 'en-us' || raw === 'en_us') {
    return Language.EN_US;
  }
  return null;
}

function readSharedLanguageCookie(): Language | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${encodeURIComponent(SHARED_LANGUAGE_COOKIE)}=`;
  for (const part of document.cookie.split(';')) {
    const value = part.trim();
    if (!value.startsWith(prefix)) continue;
    try {
      return normalizeRequestedLanguage(
        decodeURIComponent(value.slice(prefix.length))
      );
    } catch {
      return null;
    }
  }
  return null;
}

function writeSharedLanguageCookie(lang: Language) {
  if (typeof document === 'undefined') return;
  const secure =
    typeof location !== 'undefined' && location.protocol === 'https:'
      ? '; Secure'
      : '';
  document.cookie =
    `${encodeURIComponent(SHARED_LANGUAGE_COOKIE)}=` +
    `${encodeURIComponent(lang)}; Path=/; SameSite=Lax; ` +
    `Max-Age=${SHARED_LANGUAGE_MAX_AGE}${secure}`;
}

function clearRequestedLanguageFromUrl() {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  let changed = false;
  if (url.searchParams.has('lang')) {
    url.searchParams.delete('lang');
    changed = true;
  }
  const hashQueryIndex = url.hash.indexOf('?');
  if (hashQueryIndex >= 0) {
    const route = url.hash.slice(0, hashQueryIndex);
    const hashQuery = new URLSearchParams(url.hash.slice(hashQueryIndex + 1));
    if (hashQuery.has('lang')) {
      hashQuery.delete('lang');
      const remainingQuery = hashQuery.toString();
      url.hash = remainingQuery ? `${route}?${remainingQuery}` : route;
      changed = true;
    }
  }
  if (changed) {
    window.history.replaceState(
      window.history.state,
      '',
      url.toString()
    );
  }
}

function unwrapJsonModule<T>(mod: { default?: T } | T): T {
  if (mod && typeof mod === 'object' && 'default' in (mod as object)) {
    return ((mod as { default: T }).default ?? mod) as T;
  }
  return mod as T;
}

function mergeCustomPageTemplatesPack<T extends Record<string, unknown>>(
  base: T,
  pack: { custom_page_templates?: Record<string, unknown> }
): T {
  const p = pack.custom_page_templates;
  if (!p) return base;
  const b = base as Record<string, unknown>;
  const prev = (b.custom_page_templates || {}) as Record<string, unknown>;
  return {
    ...base,
    custom_page_templates: {
      ...prev,
      ...p,
      items: {
        ...(prev.items as Record<string, unknown> | undefined),
        ...(p.items as Record<string, unknown>)
      }
    }
  } as T;
}

function mergePlanFeatureComparePack<T extends Record<string, unknown>>(
  base: T,
  pack: { plan_feature_compare?: Record<string, unknown> }
): T {
  const p = pack.plan_feature_compare;
  if (!p) return base;
  return {
    ...base,
    plan_feature_compare: p
  } as T;
}

function mergeCustomPagePresetPack<T extends Record<string, unknown>>(
  base: T,
  pack: { custom_page_presets?: Record<string, unknown> }
): T {
  const p = pack.custom_page_presets;
  if (!p) return base;
  const b = base as Record<string, unknown>;
  const prev = (b.custom_page_presets || {}) as Record<string, unknown>;
  return {
    ...base,
    custom_page_presets: {
      ...prev,
      ...p,
      items: {
        ...(prev.items as Record<string, unknown> | undefined),
        ...(p.items as Record<string, unknown>)
      }
    }
  } as T;
}

/**
 * 显式 loader：rspack/webpack 才能拆成独立 locale chunk。
 * 勿改成 `import(\`./locales/${lang}.json\`)` 动态拼接（易打成一个大上下文模块）。
 */
type PresetPack = { custom_page_presets?: Record<string, unknown> };
type TemplatePack = { custom_page_templates?: Record<string, unknown> };
type PlanPack = { plan_feature_compare?: Record<string, unknown> };

async function loadMergedLocale(
  baseImport: Promise<unknown>,
  presetImport: Promise<unknown>,
  templateImport: Promise<unknown>,
  planImport?: Promise<unknown>
): Promise<LocaleMessages> {
  const pending: Promise<unknown>[] = [
    baseImport,
    presetImport,
    templateImport
  ];
  if (planImport) {
    pending.push(planImport);
  }
  const [base, presets, templates, plan] = await Promise.all(pending);
  const merged = mergeCustomPageTemplatesPack(
    mergeCustomPagePresetPack(
      unwrapJsonModule(base) as LocaleMessages,
      unwrapJsonModule(presets) as PresetPack
    ),
    unwrapJsonModule(templates) as TemplatePack
  );
  if (!plan) {
    return merged;
  }
  return mergePlanFeatureComparePack(
    merged,
    unwrapJsonModule(plan) as PlanPack
  );
}

const localeLoaders: Record<Language, () => Promise<LocaleMessages>> = {
  [Language.ZH_CN]: () =>
    loadMergedLocale(
      import('@/intl/locales/zh_CN.json'),
      import('@/intl/locales/custom_page_presets/packs/zh_CN.json'),
      import('@/intl/locales/custom_page_templates/packs/zh_CN.json'),
      import('@/intl/locales/plan_feature_compare/packs/zh_CN.json')
    ),
  [Language.ZH_TW]: () =>
    loadMergedLocale(
      import('@/intl/locales/zh_TW.json'),
      import('@/intl/locales/custom_page_presets/packs/zh_TW.json'),
      import('@/intl/locales/custom_page_templates/packs/zh_TW.json'),
      import('@/intl/locales/plan_feature_compare/packs/zh_TW.json')
    ),
  [Language.EN_US]: () =>
    loadMergedLocale(
      import('@/intl/locales/en_US.json'),
      import('@/intl/locales/custom_page_presets/packs/en_US.json'),
      import('@/intl/locales/custom_page_templates/packs/en_US.json'),
      import('@/intl/locales/plan_feature_compare/packs/en_US.json')
    ),
  [Language.ES_ES]: () =>
    loadMergedLocale(
      import('@/intl/locales/es_ES.json'),
      import('@/intl/locales/custom_page_presets/packs/es_ES.json'),
      import('@/intl/locales/custom_page_templates/packs/es_ES.json')
    ),
  [Language.KO_KR]: () =>
    loadMergedLocale(
      import('@/intl/locales/ko_KR.json'),
      import('@/intl/locales/custom_page_presets/packs/ko_KR.json'),
      import('@/intl/locales/custom_page_templates/packs/ko_KR.json'),
      import('@/intl/locales/plan_feature_compare/packs/ko_KR.json')
    ),
  [Language.JA_JP]: () =>
    loadMergedLocale(
      import('@/intl/locales/ja_JP.json'),
      import('@/intl/locales/custom_page_presets/packs/ja_JP.json'),
      import('@/intl/locales/custom_page_templates/packs/ja_JP.json'),
      import('@/intl/locales/plan_feature_compare/packs/ja_JP.json')
    )
};

/** 已加载语言包缓存（供同步 t() 使用） */
export const localeMessages: Partial<Record<Language, LocaleMessages>> = {};

const loadingPromises: Partial<Record<Language, Promise<LocaleMessages>>> = {};

/** 加载并缓存某一语言（幂等） */
export async function loadLocaleMessages(
  lang: Language
): Promise<LocaleMessages> {
  lang = normalizeLanguageValue(lang);
  const cached = localeMessages[lang];
  if (cached) return cached;
  const inflight = loadingPromises[lang];
  if (inflight) return inflight;

  const loader = localeLoaders[lang];
  if (!loader) {
    throw new Error(`No locale loader for ${lang}`);
  }

  const promise = loader()
    .then((messages) => {
      localeMessages[lang] = messages;
      delete loadingPromises[lang];
      return messages;
    })
    .catch((err) => {
      delete loadingPromises[lang];
      throw err;
    });
  loadingPromises[lang] = promise;
  return promise;
}

/**
 * 当前语种 + 默认回退语种（DEFAULT_LANGUAGE）。
 * 不再预拉全量 6 语，避免主包膨胀。
 */
export function resolveLocaleLoadChain(currentLang: Language): Language[] {
  const chain: Language[] = [currentLang];
  if (currentLang !== DEFAULT_LANGUAGE) {
    chain.push(DEFAULT_LANGUAGE);
  }
  return chain;
}

export async function ensureLocalesLoaded(
  currentLang: Language
): Promise<void> {
  currentLang = normalizeLanguageValue(currentLang);
  await Promise.all(
    resolveLocaleLoadChain(currentLang).map((lang) => loadLocaleMessages(lang))
  );
}

/**
 * 新设备（例如扫码打开分享页的手机）既没有本地选择也没有共享 cookie，
 * 按浏览器语言兜底，避免中文手机看到一串西语报错。
 */
function detectBrowserLanguage(): Language | null {
  if (typeof navigator === 'undefined') return null;
  const candidates = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];
  for (const candidate of candidates) {
    const exact = normalizeRequestedLanguage(candidate);
    if (exact) return exact;
    const prefix = String(candidate || '').toLowerCase();
    if (prefix.startsWith('zh')) return Language.ZH_CN;
    if (prefix.startsWith('es')) return Language.ES_ES;
    if (prefix.startsWith('en')) return Language.EN_US;
  }
  return null;
}

/** 启动时：按系统设置/默认语言加载 */
export async function ensureAppLocalesReady(): Promise<void> {
  const systemSettingStore = useSystemSettingStore();
  const requestedLanguage = resolveRequestedLanguage();
  const initialLanguage =
    requestedLanguage || readSharedLanguageCookie() || detectBrowserLanguage();
  if (initialLanguage) {
    systemSettingStore.changeLanguage(initialLanguage);
    writeSharedLanguageCookie(initialLanguage);
  }
  if (requestedLanguage) {
    clearRequestedLanguageFromUrl();
  }
  const lang = normalizeLanguageValue(
    systemSettingStore.language || DEFAULT_LANGUAGE
  );
  if (typeof document !== 'undefined') {
    document.documentElement.lang = languageToHtmlTag(lang);
  }
  await ensureLocalesLoaded(lang);
  installSharedLanguageSync();
}

export function languageToHtmlTag(lang: Language): string {
  lang = normalizeLanguageValue(lang);
  return lang === Language.ZH_CN
    ? 'zh-CN'
    : lang === Language.ZH_TW
      ? 'zh-TW'
      : lang === Language.ES_ES
        ? 'es-MX'
        : lang === Language.JA_JP
          ? 'ja'
          : lang === Language.KO_KR
            ? 'ko'
            : 'en';
}

/** A 站嵌入式页面通过 `lang` 参数传入语言，需在主应用启动前生效。 */
export function resolveRequestedLanguage(
  href: string = typeof window === 'undefined' ? '' : window.location.href
): Language | null {
  if (!href) return null;
  try {
    const url = new URL(href);
    const hashQuery = url.hash.includes('?')
      ? new URLSearchParams(url.hash.slice(url.hash.indexOf('?') + 1))
      : null;
    const raw = (
      url.searchParams.get('lang') ||
      hashQuery?.get('lang') ||
      ''
    );
    return normalizeRequestedLanguage(raw);
  } catch {
    return null;
  }
}

let sharedLanguageSyncInstalled = false;

async function syncLanguageFromSharedCookie(): Promise<void> {
  const requestedLanguage = readSharedLanguageCookie();
  if (!requestedLanguage) return;
  const systemSettingStore = useSystemSettingStore();
  const currentLanguage = normalizeLanguageValue(
    systemSettingStore.language || DEFAULT_LANGUAGE
  );
  if (currentLanguage === requestedLanguage) return;
  try {
    await switchAppLanguage(requestedLanguage);
  } catch {
    // Keep the current language if the requested locale cannot be loaded.
  }
}

function installSharedLanguageSync() {
  if (sharedLanguageSyncInstalled || typeof window === 'undefined') return;
  sharedLanguageSyncInstalled = true;
  const sync = () => {
    void syncLanguageFromSharedCookie();
  };
  window.addEventListener('focus', sync);
  window.addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sync();
  });
}

/** 切换语言：先加载再写入 store */
export async function switchAppLanguage(lang: Language): Promise<void> {
  lang = normalizeAdminLanguage(lang) ?? DEFAULT_LANGUAGE;
  await ensureLocalesLoaded(lang);
  useSystemSettingStore().changeLanguage(lang);
  writeSharedLanguageCookie(lang);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = languageToHtmlTag(lang);
  }
}

function resolveLocaleChain(currentLang: Language): Language[] {
  const chain: Language[] = [currentLang];
  for (const lang of I18N_FALLBACK_LANGUAGES) {
    if (!chain.includes(lang)) chain.push(lang);
  }
  return chain;
}

function getNestedValue(obj: unknown, path: string): string {
  const keys = path.split('.');
  let result: unknown = obj;
  for (const key of keys) {
    if (
      result &&
      typeof result === 'object' &&
      result !== null &&
      key in result
    ) {
      result = (result as Record<string, unknown>)[key];
    } else {
      return path;
    }
  }
  return typeof result === 'string' ? result : path;
}

function getNestedValueWithFallback(
  currentLang: Language,
  path: string
): string {
  currentLang = normalizeLanguageValue(currentLang);
  for (const lang of resolveLocaleChain(currentLang)) {
    const pack = localeMessages[lang];
    if (!pack) continue;
    const value = getNestedValue(pack, path);
    if (value !== path) return value;
  }
  return path;
}

export function t(
  key: string,
  params?: Record<string, string | number>
): string {
  const systemSettingStore = useSystemSettingStore();
  const currentLang = normalizeLanguageValue(
    systemSettingStore.language || DEFAULT_LANGUAGE
  );
  let text = getNestedValueWithFallback(currentLang, key);

  if (params) {
    Object.keys(params).forEach((paramKey) => {
      text = text.replace(
        new RegExp(`\\{${paramKey}\\}`, 'g'),
        String(params[paramKey])
      );
    });
  }

  return text;
}

export function createTFunction() {
  return function (
    key: string,
    params?: Record<string, string | number>
  ): string {
    return t(key, params);
  };
}

export function useI18n() {
  const systemSettingStore = useSystemSettingStore();
  const currentLang = computed(
    () =>
      normalizeLanguageValue(
        systemSettingStore.language || DEFAULT_LANGUAGE
      )
  );
  const currentLocaleMessages = computed(() => {
    const lang = currentLang.value;
    return localeMessages[lang] || localeMessages[DEFAULT_LANGUAGE] || {};
  });

  const translate = (
    key: string,
    params?: Record<string, string | number>
  ): string => {
    let text = getNestedValueWithFallback(currentLang.value, key);

    if (params) {
      Object.keys(params).forEach((paramKey) => {
        text = text.replace(
          new RegExp(`\\{${paramKey}\\}`, 'g'),
          String(params[paramKey])
        );
      });
    }

    return text;
  };

  return {
    t: translate,
    currentLang,
    /** 当前已加载语言包（兼容旧名 localeMessages） */
    localeMessages: currentLocaleMessages,
    switchLanguage: switchAppLanguage,
    ensureLocalesLoaded
  };
}

export const i18n = {
  t
};
