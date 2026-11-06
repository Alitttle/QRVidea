export interface AnalysisSlugResultSuccess {
  result: true;
  component: Component;
  routerParams: Record<string, any>;
}

export interface AnalysisSlugResultFail {
  result: false;
}

/**
 * 路由匹配结果
 */
export type AnalysisSlugResult = AnalysisSlugResultSuccess | AnalysisSlugResultFail;

/**
 * 路由匹配方法
 */
export type AnalysisSlugFunc = (realPath: string, realSlugs: string[]) => AnalysisSlugResult;

/**
 * slug 路由注入信息
 */
export interface SlugRouterInject<P extends Record<string, any>> {
  /**
   * 获取 slug 路由参数
   */
  getSlugParams?: () => P;
}

declare module 'vue-router' {
  interface RouteMeta {
    /**
     * slug 匹配方法
     */
    analysisSlug?: AnalysisSlugFunc;
    /**
     * slug 匹配优先级，数字越大，优先级越低
     */
    analysisSlugPriority?: number;
  }
}
