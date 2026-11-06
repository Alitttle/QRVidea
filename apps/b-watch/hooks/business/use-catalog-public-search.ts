import type { CatalogDevice } from "@kingsway/video-catalog";
import { onBeforeUnmount, onMounted, ref, watch, type Ref } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "~/components/common/toast";
import {
  type CatalogSearchPageHit,
  type CatalogSearchVideoHit,
  useVideoCatalogPublic,
} from "~/hooks/business/use-video-catalog-public";
import { getRouterConfig } from "~/views/video-page/hooks/use-video-page-router";

export function useCatalogPublicSearch(device: Ref<CatalogDevice>) {
  const { t } = useI18n();
  const { searchPublicCatalog } = useVideoCatalogPublic();

  const searchQuery = ref("");
  const searchOpen = ref(false);
  const searchLoading = ref(false);
  const searchPages = ref<CatalogSearchPageHit[]>([]);
  const searchVideos = ref<CatalogSearchVideoHit[]>([]);
  const searchHostRef = ref<HTMLElement | null>(null);
  let searchSeq = 0;
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  let chromeSearchIsExpanded = false;
  let chromeSearchToggle: (() => void) | undefined;

  function resetSearchResults() {
    searchPages.value = [];
    searchVideos.value = [];
    searchOpen.value = false;
    searchLoading.value = false;
  }

  async function runSearch(q: string) {
    const seq = ++searchSeq;
    searchOpen.value = true;
    searchLoading.value = true;
    try {
      const result = await searchPublicCatalog(q);
      if (seq !== searchSeq) return;
      searchPages.value = result.pages;
      searchVideos.value = result.videos;
    } catch {
      if (seq !== searchSeq) return;
      searchPages.value = [];
      searchVideos.value = [];
      toast.error(t("catalog.searchFailed"));
    } finally {
      if (seq === searchSeq) {
        searchLoading.value = false;
      }
    }
  }

  function onSearchNow() {
    if (searchTimer !== undefined) {
      clearTimeout(searchTimer);
      searchTimer = undefined;
    }
    const q = searchQuery.value.trim();
    if (!q) {
      searchSeq += 1;
      resetSearchResults();
      return;
    }
    runSearch(q);
  }

  function onSearchQueryChange(value: string) {
    if (searchTimer !== undefined) {
      clearTimeout(searchTimer);
      searchTimer = undefined;
    }
    const q = value.trim();
    if (!q) {
      searchSeq += 1;
      resetSearchResults();
      return;
    }
    searchOpen.value = true;
    searchTimer = setTimeout(() => {
      searchTimer = undefined;
      runSearch(q);
    }, 280);
  }

  function bindSearchHost(
    el: unknown,
    chromeOpen?: boolean,
    toggle?: () => void,
  ) {
    searchHostRef.value = el instanceof HTMLElement ? el : null;
    chromeSearchIsExpanded = !!chromeOpen;
    chromeSearchToggle = toggle;
  }

  function collapseSearchUi() {
    searchOpen.value = false;
    if (searchTimer !== undefined) {
      clearTimeout(searchTimer);
      searchTimer = undefined;
    }
    if (
      device.value === "desktop" &&
      chromeSearchIsExpanded &&
      chromeSearchToggle
    ) {
      chromeSearchToggle();
    }
  }

  function onSearchPointerDown(event: PointerEvent) {
    if (!searchOpen.value && !chromeSearchIsExpanded) return;
    const root = searchHostRef.value;
    const target = event.target;
    if (target instanceof Node && root?.contains(target)) return;
    collapseSearchUi();
  }

  function onSearchKeydown(event: KeyboardEvent) {
    if (event.key !== "Escape") return;
    if (!searchOpen.value && !chromeSearchIsExpanded) return;
    collapseSearchUi();
  }

  function videoSearchRoute(video: CatalogSearchVideoHit) {
    const routerConfig = getRouterConfig({
      linkName: video.linkName || video.videoId,
    });
    return {
      name: routerConfig.name,
      params: routerConfig.params,
    };
  }

  watch(searchQuery, (value) => {
    onSearchQueryChange(value);
  });

  onMounted(() => {
    document.addEventListener("pointerdown", onSearchPointerDown, true);
    document.addEventListener("keydown", onSearchKeydown);
  });

  onBeforeUnmount(() => {
    document.removeEventListener("pointerdown", onSearchPointerDown, true);
    document.removeEventListener("keydown", onSearchKeydown);
    if (searchTimer !== undefined) {
      clearTimeout(searchTimer);
    }
    searchSeq += 1;
  });

  return {
    searchQuery,
    searchOpen,
    searchLoading,
    searchPages,
    searchVideos,
    onSearchNow,
    onSearchQueryChange,
    bindSearchHost,
    collapseSearchUi,
    videoSearchRoute,
  };
}
