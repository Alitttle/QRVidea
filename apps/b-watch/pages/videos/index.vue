<template>
  <home-page />
</template>

<script setup lang="ts">
import { RouterName } from '~/router/router-name';
import type { AnalysisSlugFunc } from '~/hooks/use-router-params/types';

const HomePage = defineAsyncComponent(() => import('~/views/home-page/index.vue'));

const analysisSlug: AnalysisSlugFunc = (realPath: string, realSlugs: string[]) => {
  if ((realPath === '' || realPath === '/') && realSlugs.length === 0) {
    return {
      result: true,
      component: HomePage,
      routerParams: {},
    };
  }

  return {
    result: false,
  };
};

definePageMeta({
  name: RouterName.HomePage,
  analysisSlug,
});
</script>
