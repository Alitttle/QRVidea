import { defineStore } from 'pinia';
import { ref } from 'vue';
import {
  getCustomDomainCurrentApi,
  type CustomDomainCurrent
} from '@/apis/custom-domain';
import { canFetchCustomDomainCurrent } from '@/utils/customDomainAuth';

/** 给 strip-types 测试无法静态 import 本 store 的模块读取已启用自定义域。 */
function publishEnabledCustomDomainAlias(value: CustomDomainCurrent | null) {
  if (typeof window === 'undefined') {
    return;
  }
  const alias =
    value?.status === 'enabled' && value.aliasName
      ? value.aliasName.replace(/\/$/, '')
      : '';
  (
    window as Window & { __CUPLAYER_ENABLED_CUSTOM_DOMAIN_ALIAS__?: string }
  ).__CUPLAYER_ENABLED_CUSTOM_DOMAIN_ALIAS__ = alias;
}

export const useCustomDomainStore = defineStore('customDomain', () => {
  const current = ref<CustomDomainCurrent | null>(null);
  const loaded = ref(false);
  let loadingPromise: Promise<CustomDomainCurrent | null> | null = null;

  const invalidate = () => {
    loaded.value = false;
    current.value = null;
    loadingPromise = null;
    publishEnabledCustomDomainAlias(null);
  };

  const setCurrent = (value: CustomDomainCurrent | null) => {
    current.value = value;
    loaded.value = true;
    loadingPromise = null;
    publishEnabledCustomDomainAlias(value);
  };

  const fetchCurrent = async (): Promise<CustomDomainCurrent | null> => {
    if (!canFetchCustomDomainCurrent()) {
      return null;
    }
    try {
      const data = await getCustomDomainCurrentApi();
      setCurrent(data);
      return data;
    } catch (error) {
      loadingPromise = null;
      throw error;
    }
  };

  const ensureLoaded = async (): Promise<CustomDomainCurrent | null> => {
    if (!canFetchCustomDomainCurrent()) {
      return null;
    }
    if (loaded.value) {
      return current.value;
    }
    if (!loadingPromise) {
      loadingPromise = fetchCurrent();
    }
    return loadingPromise;
  };

  return {
    current,
    loaded,
    invalidate,
    setCurrent,
    fetchCurrent,
    ensureLoaded
  };
});
