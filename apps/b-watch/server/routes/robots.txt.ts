import { buildRobotsTxt } from "../utils/build-robots-txt";
import { resolveHostname } from "../utils/resolve-hostname";

export default defineEventHandler(async (event) => {
  // 必须返回纯文本（带正确 Content-Type），不能包裹 <pre> 等 HTML，否则会被判定为无效 robots.txt
  setResponseHeader(event, "Content-Type", "text/plain; charset=utf-8");

  const hostname = resolveHostname(event);
  const apiDomain = process.env.NUXT_CLIENT_API_DOMAIN;

  if (apiDomain && hostname) {
    try {
      const response = (await $fetch(`${apiDomain}/vod/${hostname}/robots.txt`, {
        responseType: "text",
      })) as string;
      if (response?.trim() && response.includes("Allow: /")) {
        return response;
      }
    } catch {
      // API 无 CNAME 配置或不可用时回退到默认 robots.txt
    }
  }

  return buildRobotsTxt(hostname);
});
