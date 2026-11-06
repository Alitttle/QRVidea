import { getRequestURL, sendRedirect } from "h3";

/**
 * 域名重定向中间件
 * 将 https://kingsway.video 的请求重定向到 https://cn.kingswayvideo.com
 * 
 * 注意：文件名使用 01- 前缀确保在其他中间件之前执行
 */
export default defineEventHandler(async (event) => {
  try {
    const url = getRequestURL(event);
    const hostname = url.hostname;

    // 调试日志：记录所有请求的 hostname
    console.log("[Redirect Middleware] Hostname:", hostname, "Path:", url.pathname);

    // 判断是否是 kingsway.video 域名
    if (hostname === "kingsway.video" || hostname === "www.kingsway.video") {
      // 构建目标 URL，保留路径和查询参数
      const targetUrl = `https://cn.kingswayvideo.com`;

      console.log("[Redirect Middleware] Redirecting:", url.href, "->", targetUrl);

      // 301 永久重定向（SEO 友好）
      return sendRedirect(event, targetUrl, 301);
    }

    // 如果不是目标域名，继续处理其他中间件
    return;
  } catch (error) {
    console.error("[Redirect Middleware] Error:", error);
    // 如果出错，继续处理其他中间件，不阻塞请求
    return;
  }
});

