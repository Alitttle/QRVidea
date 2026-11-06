export enum SubtitleLanguage {
  CHINESE = 'chinese',
  CHINESE_ENGLISH_CANTONESE = 'chinese_english_cantonese',
  CHINESE_MEDICAL = 'chinese_medical',
  CANTONESE = 'cantonese',
  ENGLISH = 'english',
  JAPANESE = 'japanese',
  KOREAN = 'korean',
  VIETNAMESE = 'vietnamese',
  MALAY = 'malay',
  INDONESIAN = 'indonesian',
  FILIPINO = 'filipino',
  THAI = 'thai',
  PORTUGUESE = 'portuguese',
  TURKISH = 'turkish',
  ARABIC = 'arabic',
  SPANISH = 'spanish',
  TRADITIONAL_CHINESE = 'traditional_chinese',
  FRENCH = 'french',
  GERMAN = 'german',
  RUSSIAN = 'russian',
  TAGALOG = 'tagalog',
  LAO = 'lao',
  MYANMAR = 'myanmar',
  KHMER = 'Khmer',
  TAMIL = 'Tamil',
  OTHER = 'other',
}

export interface SubtitleLanguageInfo {
  code: string;
  text: string;
  supportSmart: boolean;
  txSpEngineModel?: string;
  abSpEngineModel?: string;
}

export const SUBTITLE_LANGUAGE_MAP: Record<
  SubtitleLanguage,
  SubtitleLanguageInfo
> = {
  [SubtitleLanguage.CHINESE]: {
    code: 'chinese',
    text: '中文',
    supportSmart: true,
    txSpEngineModel: '16k_zh',
    abSpEngineModel: 'cn',
  },
  [SubtitleLanguage.CHINESE_ENGLISH_CANTONESE]: {
    code: 'chinese_english_cantonese',
    text: '中英粤',
    supportSmart: true,
    txSpEngineModel: '16k_zh',
  },
  [SubtitleLanguage.CHINESE_MEDICAL]: {
    code: 'chinese_medical',
    text: '中文医疗',
    supportSmart: true,
    txSpEngineModel: '16k_zh_medical',
  },
  [SubtitleLanguage.CANTONESE]: {
    code: 'cantonese',
    text: '粤语',
    supportSmart: true,
    txSpEngineModel: '16k_yue',
    abSpEngineModel: 'yue',
  },
  [SubtitleLanguage.ENGLISH]: {
    code: 'english',
    text: '英语',
    supportSmart: true,
    txSpEngineModel: '16k_en',
    abSpEngineModel: 'en',
  },
  [SubtitleLanguage.JAPANESE]: {
    code: 'japanese',
    text: '日语',
    supportSmart: true,
    txSpEngineModel: '16k_ja',
    abSpEngineModel: 'ja',
  },
  [SubtitleLanguage.KOREAN]: {
    code: 'korean',
    text: '韩语',
    supportSmart: true,
    txSpEngineModel: '16k_ko',
  },
  [SubtitleLanguage.VIETNAMESE]: {
    code: 'vietnamese',
    text: '越南',
    supportSmart: true,
    txSpEngineModel: '16k_vi',
  },
  [SubtitleLanguage.MALAY]: {
    code: 'malay',
    text: '马来语',
    supportSmart: true,
    txSpEngineModel: '16k_ms',
  },
  [SubtitleLanguage.INDONESIAN]: {
    code: 'indonesian',
    text: '印尼',
    supportSmart: true,
    txSpEngineModel: '16k_id',
  },
  [SubtitleLanguage.FILIPINO]: {
    code: 'filipino',
    text: '菲律宾语',
    supportSmart: true,
    txSpEngineModel: '16k_fil',
  },
  [SubtitleLanguage.THAI]: {
    code: 'thai',
    text: '泰文',
    supportSmart: true,
    txSpEngineModel: '16k_th',
  },
  [SubtitleLanguage.PORTUGUESE]: {
    code: 'portuguese',
    text: '葡萄牙语',
    supportSmart: true,
    txSpEngineModel: '16k_pt',
  },
  [SubtitleLanguage.TURKISH]: {
    code: 'turkish',
    text: '土耳其',
    supportSmart: true,
    txSpEngineModel: '16k_tr',
  },
  [SubtitleLanguage.ARABIC]: {
    code: 'arabic',
    text: '阿拉伯语',
    supportSmart: true,
    txSpEngineModel: '16k_ar',
  },
  [SubtitleLanguage.SPANISH]: {
    code: 'spanish',
    text: '西班牙语',
    supportSmart: true,
    txSpEngineModel: '16k_es',
  },
  [SubtitleLanguage.TRADITIONAL_CHINESE]: {
    code: 'traditional_chinese',
    text: '繁体中文',
    supportSmart: false,
  },
  [SubtitleLanguage.FRENCH]: {
    code: 'french',
    text: '法语',
    supportSmart: false,
  },
  [SubtitleLanguage.GERMAN]: {
    code: 'german',
    text: '德语',
    supportSmart: false,
  },
  [SubtitleLanguage.RUSSIAN]: {
    code: 'russian',
    text: '俄语',
    supportSmart: false,
  },
  [SubtitleLanguage.TAGALOG]: {
    code: 'tagalog',
    text: '他加禄语',
    supportSmart: false,
  },
  [SubtitleLanguage.LAO]: {
    code: 'lao',
    text: '老挝',
    supportSmart: false,
  },
  [SubtitleLanguage.MYANMAR]: {
    code: 'myanmar',
    text: '缅甸',
    supportSmart: false,
  },
  [SubtitleLanguage.KHMER]: {
    code: 'Khmer',
    text: '高棉语（柬埔寨）',
    supportSmart: false,
  },
  [SubtitleLanguage.TAMIL]: {
    code: 'Tamil',
    text: '泰米尔(新加坡)',
    supportSmart: false,
  },
  [SubtitleLanguage.OTHER]: {
    code: 'other',
    text: '其他',
    supportSmart: false,
  },
};

/**
 * 获取字幕语言信息
 */
export function getSubtitleLanguageInfo(
  code: string,
): SubtitleLanguageInfo | null {
  const language = Object.values(SubtitleLanguage).find(
    (lang) => SUBTITLE_LANGUAGE_MAP[lang].code === code,
  );
  return language ? SUBTITLE_LANGUAGE_MAP[language] : null;
}

/**
 * 获取支持智能字幕的语言列表
 */
export function getSmartSupportedLanguages(): SubtitleLanguageInfo[] {
  return Object.values(SUBTITLE_LANGUAGE_MAP).filter(
    (lang) => lang.supportSmart,
  );
}

/**
 * 获取不支持智能字幕的语言列表
 */
export function getNonSmartSupportedLanguages(): SubtitleLanguageInfo[] {
  return Object.values(SUBTITLE_LANGUAGE_MAP).filter(
    (lang) => !lang.supportSmart,
  );
}

/**
 * 检查是否支持智能字幕
 */
export function supportSmart(code: string): boolean {
  if (!code) {
    return false;
  }
  const languageInfo = getSubtitleLanguageInfo(code);
  return languageInfo ? languageInfo.supportSmart : false;
}
