import type { ServerProjectEnv } from "~/hooks/use-project-env";

export default defineNuxtPlugin((nuxtApp) => {
  try {
    const host = useRequestHeaders(['host'])?.host;
    if (host) {
      nuxtApp.payload.data.serviceHost = host;
    }
  } catch (e) { }

  // 服务端注入环境变量到客户端
  if (import.meta.server) {
    const projectEnv: ServerProjectEnv = {
      NUXT_ENV_NAME: process.env.NUXT_ENV_NAME || '',
      NUXT_PUBLIC_PLAYER_SCRIPT_URL: process.env.NUXT_PUBLIC_PLAYER_SCRIPT_URL || '',
      NUXT_CLIENT_API_DOMAIN: process.env.NUXT_CLIENT_API_DOMAIN || '',
      NUXT_SERVICE_API_REFEER: process.env.NUXT_SERVICE_API_REFEER || '',
    };
    nuxtApp.payload.data.projectEnv = projectEnv;
  }
});
