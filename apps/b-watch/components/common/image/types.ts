/**
 * 原生 img 元素的 loading 属性可选值。
 */
export enum LoadingAction {
  /** 立即加载，适合首屏关键图片。 */
  eager = "eager",
  /** 延迟加载，适合非首屏图片。 */
  lazy = "lazy",
}

/**
 * 原生 img 元素的 decoding 属性可选值。
 */
export enum DecodingAction {
  /** 异步解码，避免阻塞渲染。 */
  async = "async",
  /** 由浏览器自动决定解码时机。 */
  auto = "auto",
  /** 同步解码，优先保证立刻可见。 */
  sync = "sync",
}

/**
 * 原生 img 元素的 fetchpriority 属性可选值。
 */
export enum FetchPriority {
  /** 高优先级，适合首屏关键图片。 */
  high = "high",
  /** 默认优先级，适合普通可见图片。 */
  auto = "auto",
  /** 低优先级，适合非关键图片。 */
  low = "low",
}

/**
 * 业务层对图片优先级的抽象。
 */
export enum ImagePriority {
  /** 真正的首屏关键图，通常只应有极少数。 */
  critical = "critical",
  /** 首屏可见图，但不需要抢占最高优先级。 */
  visible = "visible",
  /** 首屏外或非关键图片。 */
  deferred = "deferred",
}

/**
 * 按业务优先级映射到浏览器 loading 策略。
 */
export const getLoadingActionByPriority = (
  priority: ImagePriority,
): LoadingAction =>
  priority === ImagePriority.deferred
    ? LoadingAction.lazy
    : LoadingAction.eager;

/**
 * 按业务优先级映射到浏览器 fetchpriority 策略。
 */
export const getFetchPriorityByPriority = (
  priority: ImagePriority,
): FetchPriority => {
  if (priority === ImagePriority.critical) {
    return FetchPriority.high;
  }

  if (priority === ImagePriority.visible) {
    return FetchPriority.auto;
  }

  return FetchPriority.low;
};
