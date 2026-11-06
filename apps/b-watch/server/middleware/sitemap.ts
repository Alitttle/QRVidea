import { getRequestURL } from "h3";
import { X_KINGSWAY_PROXY_ORIGINAL_HOST } from "~/hooks/use-request-api/custom-host";

// https://tuopubuilding.com/vod/111061966427852527187/sitemap.xml
// https://tuopubuilding.com/vod/111061966427852527187/video-sitemap-1.xml.gz

// 在此进行判断进行一次截断代理, 避免用户反向代理配置太麻烦
export default defineEventHandler(async (event) => {
  const { pathname, hostname } = getRequestURL(event);
  const originalHostname =
    getRequestHeader(event, X_KINGSWAY_PROXY_ORIGINAL_HOST) ||
    getRequestHeader(event, ":authority") ||
    getRequestHeader(event, "host");
  // 判断是否是 sitemap 请求路径
  // 提取最后一个/vod/开头的参数路径部分
  const vodIndex = pathname.lastIndexOf("/vod/");
  const realPath =
    vodIndex !== -1 ? pathname.substring(vodIndex + "/vod/".length) : undefined;

  if (!realPath) {
    return;
  }
  const [userId, path, ...others] = realPath.split("/");
  if (!userId || !path || others.length > 0) {
    return;
  }

  // 仅处理 sitemap 类路径，避免误拦截 /vod/video/verify-password 等 API
  if (!path.includes("sitemap")) {
    return;
  }

  try {
    const targetUrl = `${process.env.NUXT_CLIENT_API_DOMAIN}/vod/${userId}/${originalHostname || hostname}/${path}`;
    console.info({
      msg: "环境类型：",
      server: import.meta.server,
      client: import.meta.client,
      apiDomain: process.env.NUXT_CLIENT_API_DOMAIN,
      originalHostname,
      userId,
      path,
      targetUrl,
    });
    return await sendProxy(event, targetUrl);
  } catch (error) {
    console.error("Error fetching sitemap:", error);
  }
});
