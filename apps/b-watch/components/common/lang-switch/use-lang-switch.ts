import type { InjectionKey } from "vue";

export interface LangSwitchProvide {
  /** 当前语言 */
  currentLanguage?: Ref<string>;
  /** 语言列表 */
  languageList?: Ref<string[]>;
  /** 切换语言回调 */
  switchCallback?: (langConfig: LanguageItem) => void;
}

const LANG_SWITCH_PROVIDE: InjectionKey<LangSwitchProvide> = Symbol('lang-switch');

/**
 * 提供语言切换注入
 * @param provideInfo 提供信息
 */
export const useLangSwitchProvide = (provideInfo: LangSwitchProvide) => {
  provide<LangSwitchProvide>(LANG_SWITCH_PROVIDE, provideInfo);
}

export const useLangSwitchInject = () => {
  return inject<LangSwitchProvide>(LANG_SWITCH_PROVIDE, {});
};

export const useLangSwitch = () => {
  const languageStore = useLanguageStore();
  const languageStoreRefs = storeToRefs(languageStore);

  const langSwitchInject = useLangSwitchInject();

  const currentLanguage = langSwitchInject.currentLanguage || languageStoreRefs.currentLanguage;

  const languageList = langSwitchInject.languageList || languageStoreRefs.languageList;

  /** 当前语言配置 */
  const currentLanguageConfig = computed(() => {
    if (currentLanguage.value) {
      return languageStore.getLanguageConfig(currentLanguage.value);
    }
    return undefined;
  });

  const languageRenders = computed(() => {
    return languageList.value.map(item => {
      const config = languageStore.getLanguageConfig(item) as LanguageItem;
      return {
        name: config.name,
        label: config.label,
        isActive: config.name === currentLanguageConfig.value?.name,
        config,
      }
    });
  });

  function onClickLang(config: LanguageItem) {
    currentLanguage.value = config.name;
    langSwitchInject.switchCallback?.(config);
  }

  return {
    languageList,
    languageRenders,
    currentLanguage,
    currentLanguageConfig,
    onClickLang,
  };
};
