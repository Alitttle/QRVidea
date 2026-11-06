import type {
  CatalogShellDocument,
  PageBlock,
  PageContentDocument,
  PageType,
} from "@kingsway/video-catalog";
import { useLocation } from "~/hooks/use-location";
import { useProjectEnv } from "~/hooks/use-project-env";
import { useAxios, useAxiosArgs } from "~/hooks/use-request-api/use-axios";
import type { BrandChannel } from "~/interface/brand-channel";
import { debugLogger } from "~/utils/logger";

export {
  CATALOG_SHARE_PLATFORM_LABELS,
  CATALOG_SHARE_PLATFORM_ORDER,
  getEnabledSharePlatforms,
  getSharePageUrl,
  getSharePlatformHref,
  type CatalogSharePlatform,
} from "./catalog-share";

/** Published page summary on public home (nav pageId → slug). */
export interface PublicCatalogPageSummary {
  pageId: string;
  slug: string;
  type: PageType | string;
  name: string;
}

/** GET /video-catalog/public/by-cname/:cname/home */
export interface PublicCatalogHomeData {
  catalogSchemaVersion?: number;
  published_content: string | PageContentDocument | null;
  published_shell: string | CatalogShellDocument | null;
  pageId: string | number | null;
  brandChannelId?: number;
  catalogId?: number;
  showNavigation?: number;
  showFooter?: number;
  /** Published pages only; used by shell nav for targetType=page. */
  pages?: PublicCatalogPageSummary[];
  /** 品牌「页面背景色」；区块背景为无时透出 */
  pageBackgroundColor?: string;
  /** 首页 series_entry 目标页的 series_video，避免再按落地页拉 page */
  series_entry_blocks?: Record<string, PageBlock>;
  /** 品牌 / GA / 标题；v1 首页用这个，不再打 channel-home-page */
  site?: PublicCatalogSite;
}

export interface PublicCatalogSite {
  googleAnalyticsId?: string;
  picture?: string;
  description?: string;
  banner?: string;
  classifyName?: string;
  brand?: BrandChannel["brand"];
}

/** GET /video-catalog/public/by-cname/:cname/pages/:slug */
export interface PublicCatalogPageData {
  catalogSchemaVersion?: number;
  pageId: string | number;
  type: PageType | string;
  slug: string;
  name?: string;
  indexable?: number;
  metaDescription?: string | null;
  sidebarInquiry?: number | null;
  sidebarWhatsapp?: number | null;
  sidebarShare?: number | null;
  slideTheme?: string | null;
  slideAccentColor?: string | null;
  showNavigation?: number;
  showFooter?: number;
  published_content: string | PageContentDocument;
  published_version?: number;
  brandChannelId?: number;
  catalogId?: number;
  needRedirect?: boolean;
  redirectSlug?: string;
  redirectedFrom?: string;
  pageBackgroundColor?: string;
}

function parseJsonDoc<T extends object>(raw: unknown): T | null {
  if (raw == null) {
    return null;
  }
  if (typeof raw === "object" && !Array.isArray(raw)) {
    return raw as T;
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw) as T;
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function parsePublishedContent(
  raw: unknown,
): PageContentDocument | null {
  const doc = parseJsonDoc<PageContentDocument>(raw);
  if (!doc || !Array.isArray(doc.blocks)) {
    return null;
  }
  return doc;
}

export function parsePublishedShell(raw: unknown): CatalogShellDocument | null {
  return parseJsonDoc<CatalogShellDocument>(raw);
}

export const EMPTY_CATALOG_CONTENT: PageContentDocument = {
  schemaVersion: 1,
  blocks: [],
};

export function isPublicCatalogHomePayload(
  data: unknown,
): data is PublicCatalogHomeData {
  if (!data || typeof data !== "object") return false;
  return (data as PublicCatalogHomeData).catalogSchemaVersion === 1;
}

export type CatalogSearchPageHit = {
  pageId: string;
  type: string;
  name: string;
  slug: string;
  coverUrl?: string | null;
  cover_url?: string | null;
};

export type CatalogSearchVideoHit = {
  videoId: string;
  pageId?: string;
  searchTitle?: string;
  search_title?: string;
  coverUrl?: string | null;
  cover_url?: string | null;
  linkName?: string;
};

function uniqueSearchHits<T>(items: T[], keyOf: (item: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const key = keyOf(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/**
 * 从 channel 详情或公开接口结果判断是否走 catalog v1。
 * - 明确 ===0 → 旧站
 * - 明确 ===1 → v1
 * - 缺失时以公开接口探测结果为准
 */
export function resolveCatalogSchemaVersion(options: {
  brandChannel?: Pick<BrandChannel, "catalogSchemaVersion"> | null;
  publicHome?: Pick<PublicCatalogHomeData, "catalogSchemaVersion"> | null;
  publicCatalogOk?: boolean;
}): 0 | 1 {
  const fromChannel = options.brandChannel?.catalogSchemaVersion;
  if (fromChannel === 0) {
    return 0;
  }
  if (fromChannel === 1) {
    return 1;
  }
  const fromPublic = options.publicHome?.catalogSchemaVersion;
  if (fromPublic === 0) {
    return 0;
  }
  if (fromPublic === 1) {
    return options.publicCatalogOk ? 1 : 0;
  }
  return options.publicCatalogOk ? 1 : 0;
}

export function buildCatalogVideoQuery(options: {
  catalogId?: string | number | null;
  pageId?: string | number | null;
  blockId?: string | number | null;
  videoId?: string | number | null;
}): Record<string, string | number> {
  const query: Record<string, string | number> = {};
  if (
    options.catalogId !== undefined &&
    options.catalogId !== null &&
    options.catalogId !== ""
  ) {
    query.catalogId = options.catalogId;
  }
  if (
    options.pageId !== undefined &&
    options.pageId !== null &&
    options.pageId !== ""
  ) {
    query.pageId = options.pageId;
  }
  if (
    options.blockId !== undefined &&
    options.blockId !== null &&
    options.blockId !== ""
  ) {
    query.blockId = options.blockId;
  }
  if (
    options.videoId !== undefined &&
    options.videoId !== null &&
    options.videoId !== ""
  ) {
    query.videoId = options.videoId;
  }
  return query;
}

export function resolveCatalogId(
  data?: {
    catalogId?: number;
    brandChannelId?: number;
  } | null,
  brandChannel?: Pick<BrandChannel, "brandChannelId"> | null,
): number | undefined {
  return (
    data?.catalogId ??
    data?.brandChannelId ??
    brandChannel?.brandChannelId ??
    undefined
  );
}

export const useVideoCatalogPublic = () => {
  const { getHostname } = useLocation();
  const { getProjectEnv } = useProjectEnv();
  const { getKingswayApi } = useAxios(useAxiosArgs(getProjectEnv));

  function getCname() {
    return getHostname();
  }

  /** 墨西哥 node 没有 video-catalog / brand-channel，探测只会 404。 */
  async function fetchPublicHome(
    _cname = getCname(),
  ): Promise<PublicCatalogHomeData | null> {
    return null;
  }

  /**
   * 拉取 published page（content / swipe）。
   * 不使用 catchError，失败时由调用方回退旧路径。
   */
  async function fetchPublicPage(
    slug: string,
    cname = getCname(),
  ): Promise<PublicCatalogPageData | null> {
    if (!slug) {
      return null;
    }
    const cnames = [cname];
    if (import.meta.client && window.location.hostname && window.location.hostname !== cname) {
      cnames.push(window.location.hostname);
    }
    for (const host of cnames) {
      try {
        const { data } = await getKingswayApi().get<PublicCatalogPageData>(
          `/video-catalog/public/by-cname/${encodeURIComponent(host)}/pages/${encodeURIComponent(slug)}`,
        );
        debugLogger("videoCatalogPublicPage", data);
        if (data?.published_content) {
          return data;
        }
      } catch (error) {
        debugLogger("videoCatalogPublicPage.fail", error);
      }
    }
    return null;
  }

  /**
   * 判断是否启用 catalog 首页旁路。
   * schemaVersion===0 或接口失败 → false（走 channel-box）。
   */
  async function shouldUseCatalogHome(
    brandChannel?: Pick<BrandChannel, "catalogSchemaVersion"> | null,
  ): Promise<{
    useCatalog: boolean;
    schemaVersion: 0 | 1;
    home: PublicCatalogHomeData | null;
    content: PageContentDocument | null;
    shell: CatalogShellDocument | null;
  }> {
    if (brandChannel?.catalogSchemaVersion === 0) {
      return {
        useCatalog: false,
        schemaVersion: 0,
        home: null,
        content: null,
        shell: null,
      };
    }

    const home = await fetchPublicHome();
    const content = parsePublishedContent(home?.published_content);
    const shell = parsePublishedShell(home?.published_shell);
    const schemaVersion = resolveCatalogSchemaVersion({
      brandChannel,
      publicHome: home,
      publicCatalogOk: !!home && home.catalogSchemaVersion === 1,
    });

    return {
      useCatalog: schemaVersion === 1,
      schemaVersion,
      home,
      content:
        schemaVersion === 1 ? content || EMPTY_CATALOG_CONTENT : null,
      shell: schemaVersion === 1 ? shell : null,
    };
  }

  /**
   * 判断是否启用 catalog 内容/刷屏页旁路（基于现有 category slug 路由）。
   */
  async function shouldUseCatalogPage(
    slug: string,
    brandChannel?: Pick<BrandChannel, "catalogSchemaVersion"> | null,
  ): Promise<{
    useCatalog: boolean;
    schemaVersion: 0 | 1;
    page: PublicCatalogPageData | null;
    content: PageContentDocument | null;
    home: PublicCatalogHomeData | null;
  }> {
    if (brandChannel?.catalogSchemaVersion === 0) {
      return {
        useCatalog: false,
        schemaVersion: 0,
        page: null,
        content: null,
        home: null,
      };
    }

    let home: PublicCatalogHomeData | null = null;
    let page: PublicCatalogPageData | null = null;

    // 未标明 version 时先探测 home，避免对旧站大量打 pages 接口误伤
    if (brandChannel?.catalogSchemaVersion !== 1) {
      home = await fetchPublicHome();
      if (!home || home.catalogSchemaVersion !== 1) {
        return {
          useCatalog: false,
          schemaVersion: 0,
          page: null,
          content: null,
          home,
        };
      }
      page = await fetchPublicPage(slug);
    } else {
      [home, page] = await Promise.all([
        fetchPublicHome(),
        fetchPublicPage(slug),
      ]);
      if (page && !home) {
        home = await fetchPublicHome();
      }
    }

    const content = parsePublishedContent(page?.published_content);
    const schemaVersion = resolveCatalogSchemaVersion({
      brandChannel:
        brandChannel?.catalogSchemaVersion === 1 ||
        home?.catalogSchemaVersion === 1
          ? { catalogSchemaVersion: 1 }
          : { catalogSchemaVersion: page && content ? 1 : 0 },
      publicCatalogOk: !!page && !!content,
    });

    return {
      useCatalog: schemaVersion === 1 && !!content,
      schemaVersion:
        home?.catalogSchemaVersion === 1 ||
        brandChannel?.catalogSchemaVersion === 1
          ? 1
          : schemaVersion,
      page,
      content,
      home,
    };
  }

  /**
   * 公开提交画册询盘（无 auth）。
   * 失败抛错，调用方勿伪造成功。
   */
  async function submitCatalogInquiry(options: {
    fields: Record<string, string>;
    pageId?: string | number | null;
    videoId?: string | number | null;
    source?: "catalog_shell" | "player";
    cname?: string;
  }): Promise<{ id?: string }> {
    const cname = options.cname || getCname();
    const body: {
      fields: Record<string, string>;
      pageId?: string;
      videoId?: string;
      source?: "catalog_shell" | "player";
    } = {
      fields: options.fields,
      source: options.source || "catalog_shell",
    };
    if (
      options.pageId !== undefined &&
      options.pageId !== null &&
      options.pageId !== ""
    ) {
      body.pageId = String(options.pageId);
    }
    if (
      options.videoId !== undefined &&
      options.videoId !== null &&
      options.videoId !== ""
    ) {
      body.videoId = String(options.videoId);
    }
    try {
      const { data } = await getKingswayApi().post<{ id?: string }>(
        `/video-catalog/public/by-cname/${encodeURIComponent(cname)}/inquiry`,
        body,
      );
      return data || {};
    } catch (error) {
      const raw = error instanceof Error && error.message ? error.message : "";
      if (raw === "too many requests" || /429/.test(raw)) {
        throw new Error("Too many requests. Please try again later.");
      }
      throw error instanceof Error ? error : new Error("Submit failed");
    }
  }

  async function searchPublicCatalog(q: string): Promise<{
    pages: CatalogSearchPageHit[];
    videos: CatalogSearchVideoHit[];
  }> {
    const cname = getCname();
    const keyword = (q || "").trim();
    if (!cname || !keyword) {
      return { pages: [], videos: [] };
    }
    const { data } = await getKingswayApi().get<{
      pages?: CatalogSearchPageHit[];
      videos?: CatalogSearchVideoHit[];
    }>(`/video-catalog/public/by-cname/${encodeURIComponent(cname)}/search`, {
      params: { q: keyword },
      catchError: true,
    });
    return {
      pages: uniqueSearchHits(data?.pages || [], (page) =>
        String(page.pageId || ""),
      ),
      videos: uniqueSearchHits(data?.videos || [], (video) =>
        String(video.videoId || ""),
      ),
    };
  }

  return {
    getCname,
    fetchPublicHome,
    fetchPublicPage,
    submitCatalogInquiry,
    searchPublicCatalog,
    shouldUseCatalogHome,
    shouldUseCatalogPage,
    parsePublishedContent,
    parsePublishedShell,
    isPublicCatalogHomePayload,
    EMPTY_CATALOG_CONTENT,
    buildCatalogVideoQuery,
    resolveCatalogId,
    resolveCatalogSchemaVersion,
  };
};
