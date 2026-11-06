import { computed } from "vue";
import type { CatalogShellDocument, ContactSettings } from "@kingsway/video-catalog";
import {
  parsePublishedShell,
  resolveCatalogSchemaVersion,
  useVideoCatalogPublic,
  type PublicCatalogPageSummary,
  type PublicCatalogSite,
} from "~/hooks/business/use-video-catalog-public";
import { useLocation } from "~/hooks/use-location";

export type CatalogPublicSiteState = {
  isCatalog: boolean;
  /** home 探测有明确结果时为 true；失败时不要露出旧导航 */
  resolved: boolean;
  shell: CatalogShellDocument | null;
  pages: PublicCatalogPageSummary[];
  contacts: ContactSettings | null;
  showNavigation: boolean;
  showFooter: boolean;
  brandChannelId?: number;
  site?: PublicCatalogSite;
};

export const EMPTY_CATALOG_PUBLIC_SITE: CatalogPublicSiteState = {
  isCatalog: false,
  resolved: false,
  shell: null,
  pages: [],
  contacts: null,
  showNavigation: true,
  showFooter: true,
};

function catalogPublicSiteKey(hostname: string) {
  return `catalog-public-site:${hostname}`;
}

/** 公开画册壳；同一 hostname 只打一次 home。catalog v1 才有壳，旧站返回空。 */
export async function useCatalogPublicSiteQuery() {
  const { getHostname } = useLocation();
  const { fetchPublicHome } = useVideoCatalogPublic();
  const { data } = await useAsyncData(
    catalogPublicSiteKey(getHostname()),
    async (): Promise<CatalogPublicSiteState> => {
      const home = await fetchPublicHome();
      if (!home) {
        return EMPTY_CATALOG_PUBLIC_SITE;
      }
      if (
        resolveCatalogSchemaVersion({
          publicHome: home,
          publicCatalogOk: home.catalogSchemaVersion === 1,
        }) !== 1
      ) {
        return { ...EMPTY_CATALOG_PUBLIC_SITE, resolved: true };
      }
      const shell = parsePublishedShell(home.published_shell);
      return {
        isCatalog: true,
        resolved: true,
        shell,
        pages: home.pages || [],
        contacts: (shell?.contacts || null) as ContactSettings | null,
        showNavigation: home.showNavigation !== 0,
        showFooter: home.showFooter !== 0,
        brandChannelId: home.brandChannelId || home.catalogId,
        site: home.site,
      };
    },
  );
  return computed(() => data.value || EMPTY_CATALOG_PUBLIC_SITE);
}
