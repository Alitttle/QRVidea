type VerifyPasswordBody = {
  videoId?: string;
  password?: string;
  userId?: string;
  lang?: string;
};

type VerifyPasswordResponse = {
  statusCode?: number;
  data?: {
    passwordRequired?: boolean;
    player?: {
      passwordRequired?: boolean;
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };
  [key: string]: unknown;
};

export default defineEventHandler(async (event) => {
  const body = await readBody<VerifyPasswordBody>(event);
  const { serviceApiDomain, serviceApiReferer } = useRuntimeConfig(event);

  if (!serviceApiDomain) {
    throw createError({
      statusCode: 500,
      statusMessage: "NUXT_SERVICE_API_DOMAIN is not configured",
    });
  }

  const response = (await $fetch(
    `${serviceApiDomain}/vod/video/verify-password`,
    {
      method: "POST",
      body,
      headers: serviceApiReferer ? { Referer: serviceApiReferer } : undefined,
    },
  )) as VerifyPasswordResponse;

  if (response?.statusCode === 200 && response.data) {
    return {
      ...response,
      data: {
        ...response.data,
        passwordRequired: false,
        player: response.data.player
          ? {
              ...response.data.player,
              passwordRequired: false,
            }
          : response.data.player,
      },
    };
  }

  return response;
});
