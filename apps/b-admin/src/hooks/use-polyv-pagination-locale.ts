import { computed } from 'vue';
import polyvZhCNLang from '@polyv/polyv-ui/resources/zh_CN.json';
import polyvZhTWLang from '@polyv/polyv-ui/resources/zh_TW.json';
import polyvEnLang from '@polyv/polyv-ui/resources/en.json';
import polyvKoLang from '@polyv/polyv-ui/resources/ko.json';
import polyvJaLang from '@polyv/polyv-ui/resources/ja.json';
import {
  useSystemSettingStore,
  Language,
  DEFAULT_LANGUAGE
} from '@/store/system-setting';
import zhCN from '@/intl/locales/zh_CN.json';
import zhTW from '@/intl/locales/zh_TW.json';
import enUS from '@/intl/locales/en_US.json';
import esES from '@/intl/locales/es_ES.json';
import koKR from '@/intl/locales/ko_KR.json';
import jaJP from '@/intl/locales/ja_JP.json';

type CuplayerMessages = typeof zhCN;

const cuplayerMessages: Record<Language, CuplayerMessages> = {
  [Language.ZH_CN]: zhCN,
  [Language.ZH_TW]: zhTW,
  [Language.EN_US]: enUS,
  [Language.ES_ES]: esES,
  [Language.KO_KR]: koKR,
  [Language.JA_JP]: jaJP
};

/**
 * Merged polyv-ui locale for `plv-pagination`, with `video_select_dialog`
 * strings overriding pagination labels (polyv uses flat `pagination.*` keys).
 * Used by VideoSelectDialog and pages with nested tables (e.g. column edit).
 */
export function usePolyvPaginationLocaleFromVideoSelectKeys() {
  const systemSettingStore = useSystemSettingStore();

  function pickVideoSelectPagination(key: string): string {
    const lang = systemSettingStore.language || DEFAULT_LANGUAGE;
    const pack = cuplayerMessages[lang] ?? cuplayerMessages[DEFAULT_LANGUAGE];
    const path = `video_select_dialog.${key}`;
    const keys = path.split('.');
    let result: unknown = pack;
    for (const k of keys) {
      if (
        result &&
        typeof result === 'object' &&
        result !== null &&
        k in result
      ) {
        result = (result as Record<string, unknown>)[k];
      } else {
        return path;
      }
    }
    return typeof result === 'string' ? result : path;
  }

  const polyvBaseByAppLang = computed(() => {
    switch (systemSettingStore.language) {
      case Language.ZH_CN:
        return polyvZhCNLang;
      case Language.ZH_TW:
        return polyvZhTWLang;
      case Language.EN_US:
        return polyvEnLang;
      case Language.ES_ES:
        return polyvEnLang;
      case Language.KO_KR:
        return polyvKoLang;
      case Language.JA_JP:
        return polyvJaLang;
      default:
        return polyvEnLang;
    }
  });

  const polyvPaginationLocale = computed(() => {
    const base = polyvBaseByAppLang.value as Record<string, string>;
    return {
      ...base,
      'pagination.totalPage': pickVideoSelectPagination(
        'pagination_total_page'
      ),
      'pagination.sizeItem': pickVideoSelectPagination('pagination_size_item'),
      'pagination.jump': pickVideoSelectPagination('pagination_jump'),
      'pagination.page': pickVideoSelectPagination('pagination_page')
    };
  });

  return { polyvPaginationLocale };
}
