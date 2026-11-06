<template>
  <videos-page />
</template>

<script setup lang="ts">
import type { AnalysisSlugFunc } from '~/hooks/use-router-params/types';
import { RouterName } from '~/router/router-name';

const VideosPage = defineAsyncComponent(() => import('~/views/videos-page/index.vue'));

const analysisSlug: AnalysisSlugFunc = (realPath: string, realSlugs: string[]) => {
  if (realPath === '/all' && realSlugs.length === 1) {
    return {
      result: true,
      component: VideosPage,
      routerParams: {},
    };
  }

  return {
    result: false,
  };
};

definePageMeta({
  name: RouterName.VideoAll,
  analysisSlug,
});
</script>
