const MATERIAL_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 浏览器直接打开 API 上的 `/material/:id` 时，转到观看应用预览页。
 * 带管理端 token，或不是页面导航（Accept 不含 text/html）的请求留给素材详情接口。
 */
export function resolveMaterialPreviewPageRedirect(input: {
  method: string;
  path: string;
  accept?: string;
  hasAuthToken: boolean;
  watchOrigin: string;
}): string | null {
  if (input.method.toUpperCase() !== 'GET' || input.hasAuthToken) {
    return null;
  }
  const match = input.path.match(/^\/material\/([^/]+)$/);
  if (!match || !MATERIAL_ID.test(match[1])) {
    return null;
  }
  const accept = String(input.accept || '');
  if (!accept.includes('text/html')) {
    return null;
  }
  const origin = String(input.watchOrigin || '')
    .trim()
    .replace(/\/+$/, '');
  if (!origin) {
    return null;
  }
  return `${origin}/material/${encodeURIComponent(match[1])}`;
}
