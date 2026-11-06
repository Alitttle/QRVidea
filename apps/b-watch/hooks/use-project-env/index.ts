import { isString } from "lodash-es";

export interface PublicEnv {
  /** 构建时间 */
  buildTime: string;
}

export interface ServerProjectEnv {
  /** 项目环境 */
  NUXT_ENV_NAME: string;
  /** 播放器地址 */
  NUXT_PUBLIC_PLAYER_SCRIPT_URL: string;
  /** 客户端请求地址 */
  NUXT_CLIENT_API_DOMAIN: string;
  /** 服务端请求 referer */
  NUXT_SERVICE_API_REFEER: string;
}

export const useProjectEnv = () => {
  const nuxtApp = useNuxtApp();
  const runtimeConfig = useRuntimeConfig();

  /** 获取项目环境变量 */
  function getProjectEnv(key: keyof ServerProjectEnv): string {
    const projectEnv = (nuxtApp.payload.data.projectEnv ||
      {}) as ServerProjectEnv;
    if (isString(projectEnv[key])) {
      return projectEnv[key];
    }

    const processEnv = process.env;
    if (isString(processEnv[key])) {
      return processEnv[key];
    }

    console.error(`[${key}] 项目环境变量不存在`);
    return "";
  }

  /** 获取构建时间 */
  function getBuildTime() {
    const publicEnv = runtimeConfig.public as PublicEnv;
    return publicEnv.buildTime;
  }

  return {
    getProjectEnv,
    getBuildTime,
  };
};
