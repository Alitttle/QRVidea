export function useLocale() {
  const { locale, setLocale } = useI18n();
  const currentLocale = computed(() => locale.value);

  /** 切换语言 */
  function toggleLocale() {
    const newLocale = locale.value === 'en' ? 'zh_CN' : 'en';
    setLocale(newLocale);
  }

  return {
    currentLocale,
    toggleLocale
  };
} 