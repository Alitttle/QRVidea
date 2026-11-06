/**
 * Lead-capture canvas/runtime copy. Avoids Pinia so Node tests can import viewer-form.ts.
 */
import esES from '../../../intl/locales/es_ES.json' with { type: 'json' };
import enUS from '../../../intl/locales/en_US.json' with { type: 'json' };
import zhCN from '../../../intl/locales/zh_CN.json' with { type: 'json' };
import zhTW from '../../../intl/locales/zh_TW.json' with { type: 'json' };
import jaJP from '../../../intl/locales/ja_JP.json' with { type: 'json' };
import koKR from '../../../intl/locales/ko_KR.json' with { type: 'json' };

const PACKS: Record<string, { custom_page_editor?: Record<string, string> }> = {
  es_ES: esES,
  en_US: enUS,
  zh_CN: zhCN,
  zh_TW: zhTW,
  ja_JP: jaJP,
  ko_KR: koKR
};

const LANG_KEY = 'cuplayer-admin-language';
const FALLBACK_CHAIN = ['es_ES', 'en_US', 'zh_CN', 'zh_TW', 'ko_KR', 'ja_JP'];

export type ViewerFormCopy = {
  title: string;
  hint: string;
  sheetHint: string;
  fill: string;
  back: string;
  close: string;
  submit: string;
  subtitle: string;
  uploadImage: string;
  regionPh: string;
  field: string;
  registerTitle: string;
  emptyPublished: string;
  pleaseFill: string;
  submitting: string;
  submitOk: string;
  submitThanks: string;
  submitFail: string;
  uploading: string;
};

function currentLang(): string {
  try {
    if (typeof localStorage === 'undefined') return 'es_ES';
    const raw = localStorage.getItem(LANG_KEY);
    if (raw && PACKS[raw]) return raw;
  } catch {
    // ignore
  }
  return 'es_ES';
}

function pick(key: string): string {
  const chain = [currentLang(), ...FALLBACK_CHAIN];
  for (const lang of chain) {
    const val = PACKS[lang]?.custom_page_editor?.[key];
    if (typeof val === 'string' && val.length) return val;
  }
  return key;
}

export function getViewerFormCopy(): ViewerFormCopy {
  return {
    title: pick('vf_title'),
    hint: pick('vf_hint'),
    sheetHint: pick('vf_sheet_hint'),
    fill: pick('vf_fill'),
    back: pick('vf_back'),
    close: pick('vf_close'),
    submit: pick('vf_submit'),
    subtitle: pick('vf_subtitle'),
    uploadImage: pick('vf_upload_image'),
    regionPh: pick('vf_region_ph'),
    field: pick('vf_field'),
    registerTitle: pick('vf_register_title'),
    emptyPublished: pick('vf_empty_published'),
    pleaseFill: pick('vf_please_fill'),
    submitting: pick('vf_submitting'),
    submitOk: pick('vf_submit_ok'),
    submitThanks: pick('vf_submit_thanks'),
    submitFail: pick('vf_submit_fail'),
    uploading: pick('vf_uploading')
  };
}
