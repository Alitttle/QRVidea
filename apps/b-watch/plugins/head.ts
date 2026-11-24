import { withWatchBase } from "~/utils/watch-base";

export default defineNuxtPlugin(() => {
  const runtimeConfig = useRuntimeConfig();
  const playerScriptUrl = runtimeConfig.public.playerScriptUrl;

  const playerScriptOrigin = (() => {
    if (!playerScriptUrl) {
      return "";
    }

    try {
      return new URL(playerScriptUrl as string).origin;
    } catch {
      return "";
    }
  })();

  // 使用 useHead 设置 head
  useHead({
    link: [{
      key: "site-favicon",
      rel: "icon",
      type: "image/svg+xml",
      href: withWatchBase("/qrvidea.svg#mark", runtimeConfig.app.baseURL),
    }, ...(playerScriptOrigin
      ? [
          {
            rel: "dns-prefetch",
            href: playerScriptOrigin,
          },
          {
            rel: "preconnect",
            href: playerScriptOrigin,
            crossorigin: "" as const,
          },
        ]
      : [])],
    // script: [
    //   {
    //     src: playerScriptUrl as string,
    //     // @ts-ignore
    //     body: true,
    //   },
    // ],
  });
});
