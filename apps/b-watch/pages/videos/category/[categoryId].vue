<template>
  <category-page />
</template>

<script setup lang="ts">
import { RouterName } from '~/router/router-name';
import type { AnalysisSlugFunc } from '~/hooks/use-router-params/types';

const CategoryPage = defineAsyncComponent(() => import('~/views/category-page/index.vue'));

const analysisSlug: AnalysisSlugFunc = (realPath: string, realSlugs: string[]) => {
  if (realPath.startsWith('/category') && realSlugs.length === 2) {
    return {
      result: true,
      component: CategoryPage,
      routerParams: {
        categoryId: realSlugs[1],
      },
    };
  }

  return {
    result: false,
  };
};

definePageMeta({
  name: RouterName.CategoryPage,
  analysisSlug,
});
</script>
