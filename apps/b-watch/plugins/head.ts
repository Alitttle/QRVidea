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
    link: playerScriptOrigin
      ? [
          {
            rel: "dns-prefetch",
            href: playerScriptOrigin,
          },
          {
            rel: "preconnect",
            href: playerScriptOrigin,
            crossorigin: "",
          },
        ]
      : [],
    // script: [
    //   {
    //     src: playerScriptUrl as string,
    //     // @ts-ignore
    //     body: true,
    //   },
    // ],
  });
});
