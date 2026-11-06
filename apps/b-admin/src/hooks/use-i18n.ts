import { getCurrentInstance } from 'vue';

/** 与 `@/intl/i18n` 一致，便于从 hooks 统一导入 */
export { useI18n } from '@/intl/i18n';

/**
 * 在 Composition API 中访问 $t 方法
 */
export function useT() {
  const instance = getCurrentInstance();
  if (!instance) {
    throw new Error('useT must be called within a setup function');
  }
  const $t = instance.proxy.$t;
  if (!$t) {
    throw new Error('$t method not found');
  }
  return $t;
}
