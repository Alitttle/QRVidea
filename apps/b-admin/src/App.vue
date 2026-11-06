<template>
  <plv-config-provider :locale="polyvUILocal">
    <div>
      <router-view v-slot="{ Component }">
        <component :is="Component" />
      </router-view>
    </div>
  </plv-config-provider>
</template>

<script lang="ts" setup>
import { ConfigProvider as PlvConfigProvider } from '@polyv/polyv-ui/lib-admin';
import polyvZhCNLang from '@polyv/polyv-ui/resources/zh_CN.json';
import polyvZhTWLang from '@polyv/polyv-ui/resources/zh_TW.json';
import polyvEnLang from '@polyv/polyv-ui/resources/en.json';
import polyvKoLang from '@polyv/polyv-ui/resources/ko.json';
import polyvJaLang from '@polyv/polyv-ui/resources/ja.json';
import { useSystemSettingStore, Language } from '@/store/system-setting';
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useConfigProvider, BusinessType } from '@polyv/vue-components';

const systemSettingStore = useSystemSettingStore();
const { language } = storeToRefs(systemSettingStore);

/** @polyv/vue-components 内置文案（分页等）；须与库内 locale 键一致：zh_CN / zh_TW / en / ja / ko */
const vueComponentsGlobalLang = computed(() => {
  switch (language.value) {
    case Language.ZH_CN:
      return 'zh_CN';
    case Language.ZH_TW:
      return 'zh_TW';
    case Language.EN_US:
      return 'en';
    case Language.ES_ES:
      return 'en';
    case Language.KO_KR:
      return 'ko';
    case Language.JA_JP:
      return 'ja';
    default:
      return 'en';
  }
});

useConfigProvider({
  business: BusinessType.Admin,
  globalLang: () => vueComponentsGlobalLang.value
});

const polyvUILocal = computed(() => {
  switch (language.value) {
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
</script>
