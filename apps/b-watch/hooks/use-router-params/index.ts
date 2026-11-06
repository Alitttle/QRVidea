import { inject, type InjectionKey } from "vue";
import {
  type RouteLocationAsPathGeneric,
  type RouteLocationAsRelativeGeneric
} from "vue-router";
import type { SlugRouterInject } from "./types";

/** slug 页面注入的 key */
export const SLUG_ROUTER_INJECT_KEY: InjectionKey<SlugRouterInject<any>> = Symbol('SLUG_ROUTER_INJECT_KEY');

export const useRouterParams = <P extends Record<string, any>>() => {
  const injectData = inject(SLUG_ROUTER_INJECT_KEY, {});

  const dispenseStore = useDispenseStore();

  const route = useRoute();
  const router = useRouter();

  /** 处理后的路由参数 */
  const routerParams = computed(() => {
    // 当前属于 slug 页面，需要从注入中获取路由参数
    if (injectData.getSlugParams) {
      const slugParams = injectData.getSlugParams();
      return slugParams as P;
    }

    return route.params as P;
  });

  /**
   * 格式化路由跳转参数
   * @param to 路由参数
   * @returns 格式化后的路由参数
   */
  function formatTo(to: RouteLocationAsRelativeGeneric | RouteLocationAsPathGeneric) {
    if (dispenseStore.isNormalPath) {
      return to;
    }

    // 非默认路由，需要将 basePath 前缀添加到路径中
    const result = router.resolve(to);

    // 路由配置自带 /videos 后缀，需要去掉
    const basePathPrefix = dispenseStore.basePath.replace('/videos', '');

    return {
      // 不要依赖 fullPath 拼接（某些场景会丢 query），显式透传 query/hash
      path: basePathPrefix + result.path,
      query: result.query,
      hash: result.hash,
    };
  }

  return {
    routerParams,
    formatTo,
  };
};
