import { PAGE_TEMPLATES, type PageTemplate } from '../page-templates.ts';

/** 游客模式顶栏品牌图：使用自有品牌资源，不再引用第三方厂商静态图 */
import { BRAND_LOGO_URL } from '../../../constants/brand.ts';

/** 免登录超级二维码新建页路由路径（hash 模式下的 path）。 */
export const GUEST_CUSTOM_PAGE_CREATE_PATH = '/custom-page-public/create';

export const GUEST_BRAND_LOGO_URL = BRAND_LOGO_URL;

export function getPageTemplateById(id: string): PageTemplate | undefined {
  const normalized = id.trim();
  if (!normalized) return undefined;
  return PAGE_TEMPLATES.find((item) => item.id === normalized);
}

/** 从路由 query 解析 templateid（兼容 templateId）。 */
export function parseTemplateIdFromRouteQuery(
  query: Record<string, unknown>
): string {
  const raw = query.templateid ?? query.templateId;
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0].trim();
  return '';
}

/** 生成带 templateid 的免登录新建页 hash 链接（供二维码 / 投放使用）。 */
export function buildGuestCustomPageCreateHref(templateId: string): string {
  const id = templateId.trim();
  if (!id) return `#${GUEST_CUSTOM_PAGE_CREATE_PATH}`;
  const qs = new URLSearchParams({ templateid: id });
  return `#${GUEST_CUSTOM_PAGE_CREATE_PATH}?${qs.toString()}`;
}
