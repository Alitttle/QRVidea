import { useRouterParams } from "~/hooks/use-router-params";
import type { VideoDetail } from "~/interface/video";
import { RouterName } from "~/router/router-name";

export interface VideoPageRouterParams {
  p1?: string;
  p2?: string;
  p3?: string;
}

export interface VideoPageRouterData {
  lang?: string;
  linkName?: string;
  userId?: string;
}

export interface VideoPageRouterMeta {
  videoDetail?: VideoDetail;
}

export function getRouterConfig(data: VideoPageRouterData = {}) {
  const arr = [data.userId, data.linkName, data.lang].filter((item) => !!item) as string[];

  const routerName = RouterName.VideoVod;

  const params: Record<string, string> = {};
  arr.forEach((item, index) => {
    params[`p${index + 1}`] = item;
  });

  return {
    name: routerName,
    params,
  };
}

/**
 * 解析路由参数
 * @param params 路由的 params
 */
export function analysisRouterParams(params: VideoPageRouterParams) {
  const languageStore = useLanguageStore();

  const paramArr = [
    params.p1,
    params.p2,
    params.p3,
  ].filter((item) => !!item);

  let lang: string | undefined;
  let linkName: string | undefined;
  let userId: string | undefined;

  // 第一次出栈
  const popItem = paramArr.pop();

  if (popItem) {
    // 如果第一次出栈的是语言，那下一个出栈的就是 linkName
    if (languageStore.checkLanguage(popItem)) {
      lang = popItem;
      linkName = paramArr.pop();
    } else {
      linkName = popItem;
    }
  }

  if (paramArr.length) {
    userId = paramArr.pop();
  }

  const paramsList = [
    userId,
    linkName,
    lang,
  ].filter((item) => !!item) as string[];

  return {
    lang,
    linkName,
    userId,
    paramsList,
  };
}

/**
 * /videos 路由解析
 */
export const useVideoPageRouter = () => {
  const { routerParams } = useRouterParams<VideoPageRouterParams>();

  const paramsData = computed(() => {
    const params = routerParams.value;
    return analysisRouterParams(params);
  });

  /**
   * 语言
   */
  const lang = computed(() => {
    return paramsData.value.lang;
  });

  /**
   * 链接名称
   */
  const linkName = computed(() => {
    return paramsData.value.linkName;
  });

  /**
   * 用户ID
   */
  const userId = computed(() => {
    return paramsData.value.userId;
  });

  /**
   * 路由参数列表
   */
  const paramsList = computed(() => {
    return paramsData.value.paramsList;
  });

  return {
    lang,
    linkName,
    userId,
    paramsList,
  };
};
