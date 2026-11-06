<template>
  <component
    :is="renderData.pageComponent"
    v-if="renderData"
    v-bind="renderData.pageParams"
  />
</template>

<script setup lang="ts">
import { useRoute } from "vue-router";
import ErrorPage from "~/components/common/page-container/error-page.vue";
import { SLUG_ROUTER_INJECT_KEY } from "~/hooks/use-router-params";
import type { AnalysisSlugFunc } from "~/hooks/use-router-params/types";
import { useDispenseStore } from "~/stores/use-dispense.store";
import FooterPolicy from "~/views/footer/policy.vue";

const route = useRoute();

const router = useRouter();

const routers = router.getRoutes();

const dispenseStore = useDispenseStore();

/** 渲染数据 */
const renderData = computed(() => {
  const basePath = dispenseStore.basePath;

  // 获取当前完整路径, 例如 /user/list/videos/category/category-url
  const routerPath = route.path;

  const notFound = {
    pageComponent: ErrorPage,
    pageParams: {
      errorCode: 404,
    },
  };

  const policy = {
    pageComponent: FooterPolicy,
    pageParams: {},
  };

  // CNAME 类型, basePath是: /videos, 自定义路径，可能是: /user/videos(不确定)
  if (basePath === "/videos" && !routerPath.startsWith("/videos")) {
    return notFound;
  }

  // 自定义路径类型, 但是路径前缀不匹配
  if (!routerPath.startsWith(basePath)) {
    return notFound;
  }

  // 是否是隐私协议html
  if (
    routerPath.endsWith(`${basePath}/privacy-policy.html`) ||
    routerPath.endsWith(`${basePath}/terms-of-use.html`)
  ) {
    return policy;
  }

  // 获取真实路径
  const realPath = routerPath.slice(basePath.length);
  const realSlugs = realPath.split("/").filter((item) => item !== "");

  // 用于渲染的组件及页面 params
  let pageComponent: Component | undefined;
  let pageParams: Record<string, any> | undefined;

  // 过滤可以匹配的 router 配置
  const analysisSlugList = routers.filter((routerConfig) => {
    return routerConfig.meta && routerConfig.meta.analysisSlug;
  });

  // 处理匹配优先级
  analysisSlugList.sort((a, b) => {
    return (
      (a.meta?.analysisSlugPriority ?? 0) - (b.meta?.analysisSlugPriority ?? 0)
    );
  });

  // 遍历列表，获取匹配成功的配置
  for (let i = 0; i < analysisSlugList.length; i++) {
    const routerConfig = analysisSlugList[i];
    if (routerConfig.meta && routerConfig.meta.analysisSlug) {
      const analysisSlug = routerConfig.meta.analysisSlug as AnalysisSlugFunc;
      const checkResult = analysisSlug(realPath, realSlugs);
      if (checkResult.result) {
        pageComponent = checkResult.component;
        pageParams = checkResult.routerParams;
        break;
      }
    }
  }

  // 没有匹配到任何路由配置，返回 404 页面
  if (!pageComponent) {
    return notFound;
  }

  return {
    pageComponent,
    pageParams,
  };
});

/** 注入 slug 路由参数 */
provide(SLUG_ROUTER_INJECT_KEY, {
  getSlugParams: () => {
    return renderData.value.pageParams;
  },
});
</script>
