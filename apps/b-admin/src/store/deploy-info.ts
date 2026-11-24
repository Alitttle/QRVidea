import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import {
  getDeployInfoApi,
  type AuthProvider,
  type DeployInfo,
  type DeployMode
} from '@/apis/deploy-info';

const isPrivateEnvHint = () =>
  String(import.meta.env.VITE_DEPLOY_MODE || '').toLowerCase() === 'private';

/** 云端默认：计费开启、需邮箱验证；私有化 env 提示时用更保守的本地回退 */
function createDefaultDeployInfo(): DeployInfo {
  if (isPrivateEnvHint()) {
    return {
      deployMode: 'private',
      cdnEnabled: false,
      billingEnabled: false,
      authProviders: ['password'],
      emailVerificationRequired: false,
      llmEnabled: false
    };
  }
  return {
    deployMode: 'cloud',
    cdnEnabled: true,
    billingEnabled: true,
    authProviders: ['password', 'wechat', 'sms'],
    emailVerificationRequired: true,
    llmEnabled: true
  };
}

function normalizeDeployInfo(raw: Partial<DeployInfo> | null | undefined): DeployInfo {
  const fallback = createDefaultDeployInfo();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }
  const providers = Array.isArray(raw.authProviders)
    ? (raw.authProviders.filter(Boolean) as AuthProvider[])
    : fallback.authProviders;
  return {
    deployMode: (raw.deployMode === 'private' ? 'private' : 'cloud') as DeployMode,
    cdnEnabled:
      typeof raw.cdnEnabled === 'boolean' ? raw.cdnEnabled : fallback.cdnEnabled,
    billingEnabled:
      typeof raw.billingEnabled === 'boolean'
        ? raw.billingEnabled
        : fallback.billingEnabled,
    authProviders: providers.length > 0 ? providers : fallback.authProviders,
    emailVerificationRequired:
      typeof raw.emailVerificationRequired === 'boolean'
        ? raw.emailVerificationRequired
        : fallback.emailVerificationRequired,
    llmEnabled:
      typeof raw.llmEnabled === 'boolean' ? raw.llmEnabled : fallback.llmEnabled
  };
}

export const useDeployInfoStore = defineStore('deploy-info', () => {
  const info = ref<DeployInfo>(createDefaultDeployInfo());
  const loaded = ref(false);
  const loadError = ref<string | null>(null);

  const deployMode = computed(() => info.value.deployMode);
  const billingEnabled = computed(() => info.value.billingEnabled);
  const emailVerificationRequired = computed(
    () => info.value.emailVerificationRequired
  );
  const authProviders = computed(() => info.value.authProviders);
  const googleLoginEnabled = computed(
    () => loaded.value && !loadError.value && authProviders.value.includes('google')
  );
  const llmEnabled = computed(() => info.value.llmEnabled !== false);
  const isPrivate = computed(() => info.value.deployMode === 'private');

  async function fetchDeployInfo() {
    try {
      const res = await getDeployInfoApi();
      const payload =
        res &&
        typeof res === 'object' &&
        'data' in (res as object) &&
        (res as { data?: unknown }).data &&
        typeof (res as { data: unknown }).data === 'object'
          ? ((res as { data: Partial<DeployInfo> }).data)
          : (res as Partial<DeployInfo>);
      info.value = normalizeDeployInfo(payload);
      loadError.value = null;
    } catch (e) {
      loadError.value = (e as Error)?.message || 'deploy-info fetch failed';
      info.value = createDefaultDeployInfo();
    } finally {
      loaded.value = true;
    }
    return info.value;
  }

  return {
    info,
    loaded,
    loadError,
    deployMode,
    billingEnabled,
    emailVerificationRequired,
    authProviders,
    googleLoginEnabled,
    llmEnabled,
    isPrivate,
    fetchDeployInfo
  };
});
