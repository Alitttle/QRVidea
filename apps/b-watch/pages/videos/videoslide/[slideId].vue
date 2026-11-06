<template>
  <slide-page />
</template>

<script setup lang="ts">
import type { AnalysisSlugFunc } from '~/hooks/use-router-params/types';
import { RouterName } from '~/router/router-name';

const SlidePage = defineAsyncComponent(() => import('~/views/slide-page/index.vue'));

const analysisSlug: AnalysisSlugFunc = (realPath: string, realSlugs: string[]) => {
  if (realPath.startsWith('/videoslide') && realSlugs.length === 2) {
    return {
      result: true,
      component: SlidePage,
      routerParams: {
        slideId: realSlugs[1],
      },
    };
  }

  return {
    result: false,
  };
};

definePageMeta({
  name: RouterName.VideoSlide,
  analysisSlug,
});
</script>
