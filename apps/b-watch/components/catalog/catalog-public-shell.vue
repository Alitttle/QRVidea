<template>
  <div
    class="c-catalog-public-shell"
    :class="{
      'is-full-bleed': fullBleed,
      'has-chrome-nav': hasShellNav,
      [`is-${device}`]: true,
    }"
    :style="fullBleed ? undefined : { background: resolvedPageBg }"
  >
    <CatalogPageChrome
      :device="device"
      :show-navigation="hasShellNav"
      :show-footer="hasShellFooter"
      :navigation="shell?.navigation || []"
      :nav-style="shell?.navStyle"
      :search-settings="shell?.searchSettings"
      :footer="shell?.footer"
      :page-bg-color="resolvedPageBg"
    >
      <template #nav-item="{ item }">
        <a
          v-if="resolveNavLink(item.id).linkHref"
          class="kvc-navbar__link"
          :href="resolveNavLink(item.id).linkHref"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ item.label }}
        </a>
        <url-nuxt-link
          v-else-if="resolveNavLink(item.id).pageTo"
          class="kvc-navbar__link"
          :to="resolveNavLink(item.id).pageTo!"
        >
          {{ item.label }}
        </url-nuxt-link>
        <span v-else>{{ item.label }}</span>
      </template>

      <template #nav-child="{ child }">
        <a
          v-if="resolveNavLink(child.id).linkHref"
          class="kvc-navbar__link"
          :href="resolveNavLink(child.id).linkHref"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ child.label }}
        </a>
        <url-nuxt-link
          v-else-if="resolveNavLink(child.id).pageTo"
          class="kvc-navbar__link"
          :to="resolveNavLink(child.id).pageTo!"
        >
          {{ child.label }}
        </url-nuxt-link>
        <span v-else>{{ child.label }}</span>
      </template>

      <template
        v-if="hasShellNav && searchEnabled"
        #search="{ placeholder, open, toggle }"
      >
        <div
          :ref="(el) => bindSearchHost(el, open, toggle)"
          class="c-catalog-public-shell__chrome-search"
        >
          <button
            v-if="device === 'desktop' && !open"
            type="button"
            class="kvc-navbar__search-btn"
            :title="placeholder"
            @click.stop="toggle()"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="11"
                cy="11"
                r="8"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <path
                d="m21 21-4.35-4.35"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
          <form
            v-else
            class="c-catalog-public-shell__search"
            :class="{ 'is-mobile-full': device === 'mobile' }"
            @submit.prevent="onSearchNow"
          >
            <input
              v-model="searchQuery"
              type="search"
              class="c-catalog-public-shell__search-input"
              :placeholder="placeholder"
              @keydown.escape.prevent="collapseSearchUi"
            />
          </form>
          <catalog-search-results
            v-if="searchOpen"
            :loading="searchLoading"
            :pages="searchPages"
            :videos="searchVideos"
            :video-to="videoSearchRoute"
            :site-cover-url="sitePageCover"
            @close="searchOpen = false"
          />
        </div>
      </template>

      <template #social-link="{ link }">
        <a
          v-if="link.url"
          class="kvc-footer__social-item"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer"
          :title="link.platform"
        >
          <catalog-social-icon
            boxed
            :platform="link.platform"
            :size="24"
          />
        </a>
        <span
          v-else
          class="kvc-footer__social-item"
          :title="link.platform"
        >
          <catalog-social-icon
            boxed
            :platform="link.platform"
            :size="24"
          />
        </span>
      </template>

      <template v-if="privacyHref || privacyText" #legal-privacy>
        <a
          v-if="privacyHref"
          :href="privacyHref"
          target="_blank"
          rel="noopener noreferrer"
          >Privacy Policy</a
        >
        <span v-else>{{ privacyText }}</span>
      </template>

      <template v-if="termsHref || termsText" #legal-terms>
        <a
          v-if="termsHref"
          :href="termsHref"
          target="_blank"
          rel="noopener noreferrer"
          >Terms of Use</a
        >
        <span v-else>{{ termsText }}</span>
      </template>

      <div class="c-catalog-public-shell__body">
        <div class="c-catalog-public-shell__main">
          <slot />
        </div>
      </div>
    </CatalogPageChrome>
  </div>
</template>

<script setup lang="ts">
import {
  CatalogPageChrome,
  CatalogSocialIcon,
} from "@kingsway/video-catalog/render/chrome";
import {
  resolveNavLogoUrl,
  type CatalogDevice,
  type CatalogShellDocument,
  type NavigationItem,
  type SocialLink,
} from "@kingsway/video-catalog";
import "@kingsway/video-catalog/render/style.css";
import CatalogSearchResults from "~/components/catalog/catalog-search-results.vue";
import { useCatalogPublicSearch } from "~/hooks/business/use-catalog-public-search";
import { useHeadTag } from "~/hooks/use-head-tag";
import {
  type PublicCatalogPageSummary,
} from "~/hooks/business/use-video-catalog-public";
import { RouterName } from "~/router/router-name";
import { LayoutResponse } from "~/stores/use-layout-store";
import { PropUtils } from "~/utils/vue-utils/props-utils";

const props = defineProps({
  shell: PropUtils.object<CatalogShellDocument>(),
  pages: PropUtils.array<PublicCatalogPageSummary>().def([]),
  /** 本页是否显示导航（页面设置）；刷屏页为 false */
  showNavigation: PropUtils.bool.def(true),
  /** 本页是否显示页脚（页面设置）；无页脚内容时仍不渲染 */
  showFooter: PropUtils.bool.def(true),
  /** 刷屏页通屏，不限制 1440 */
  fullBleed: PropUtils.bool.def(false),
  /** 品牌页面背景色；优先于 store 默认白底 */
  pageBgColor: PropUtils.string.def(""),
});

const layoutStore = useLayoutStore();
const { layoutResponse } = storeToRefs(layoutStore);
const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);
const { getLinks } = useHeadTag();

const catalogFaviconUrl = computed(
  () => String(props.shell?.settings?.faviconUrl || "").trim(),
);

function applyCatalogFavicon(url: string) {
  if (!url) return;
  useBrandStore().setBrandFavicon(url);
  if (!import.meta.client) return;
  const rels = ["icon", "shortcut icon", "apple-touch-icon"];
  for (const rel of rels) {
    let el = document.head.querySelector(
      `link[data-catalog-favicon="1"][rel="${rel}"]`,
    ) as HTMLLinkElement | null;
    if (!el) {
      el = document.createElement("link");
      el.setAttribute("data-catalog-favicon", "1");
      el.rel = rel;
      document.head.appendChild(el);
    }
    el.href = url;
  }
}

watch(
  catalogFaviconUrl,
  (url) => {
    applyCatalogFavicon(url);
  },
  { immediate: true },
);

useHead(() => ({
  link: catalogFaviconUrl.value
    ? getLinks({ icoUrl: catalogFaviconUrl.value, canonical: false })
    : [],
}));
const device = computed<CatalogDevice>(() => {
  if (isMobile.value || layoutResponse.value === LayoutResponse.Mini) {
    return "mobile";
  }
  return "desktop";
});

const {
  searchQuery,
  searchOpen,
  searchLoading,
  searchPages,
  searchVideos,
  onSearchNow,
  bindSearchHost,
  collapseSearchUi,
  videoSearchRoute,
} = useCatalogPublicSearch(device);

const brandStore = useBrandStore();

const resolvedPageBg = computed(() => {
  const fromProp = props.pageBgColor?.trim();
  if (fromProp) {
    return fromProp;
  }
  if (brandStore.brandInfo?.id) {
    return brandStore.brandPageColor;
  }
  const fromShell = props.shell?.settings?.pageBgColor?.trim();
  if (fromShell) {
    return fromShell;
  }
  return "#ffffff";
});

const searchEnabled = computed(() => !!props.shell?.searchSettings?.enabled);

const channelStore = useChannelStore();
const sitePageCover = computed(() => {
  const logo = resolveNavLogoUrl(props.shell?.navStyle, props.shell?.footer);
  if (logo) return logo;
  return String(channelStore.brandChannel?.picture || "").trim();
});

const hasShellNavItems = computed(
  () =>
    Array.isArray(props.shell?.navigation) &&
    props.shell!.navigation.length > 0,
);
const hasShellNav = computed(
  () => props.showNavigation && hasShellNavItems.value,
);

type NavRoute =
  | { name: RouterName.HomePage }
  | { name: RouterName.CategoryPage; params: { categoryId: string } };

type ResolvedNavItem = {
  id: string;
  label: string;
  linkHref: string;
  pageTo: NavRoute | null;
  children: ResolvedNavItem[];
};

const pageById = computed(() => {
  const map = new Map<string, PublicCatalogPageSummary>();
  for (const page of props.pages || []) {
    if (page?.pageId != null) {
      map.set(String(page.pageId), page);
    }
  }
  return map;
});

function resolvePageRoute(item: NavigationItem): NavRoute | null {
  if (item.targetType !== "page" || !item.target) {
    return null;
  }
  const page = pageById.value.get(String(item.target));
  if (!page) {
    return null;
  }
  if (page.type === "home" || !page.slug || page.slug === "home") {
    return { name: RouterName.HomePage };
  }
  return {
    name: RouterName.CategoryPage,
    params: { categoryId: page.slug },
  };
}

function resolveNavItem(item: NavigationItem): ResolvedNavItem {
  return {
    id: item.id,
    label: item.label,
    linkHref: item.targetType === "link" && item.target ? item.target : "",
    pageTo: resolvePageRoute(item),
    children: (item.children || []).map(resolveNavItem),
  };
}

const resolvedNavigation = computed(() =>
  (props.shell?.navigation || []).map(resolveNavItem),
);

const resolvedNavById = computed(() => {
  const map = new Map<string, ResolvedNavItem>();
  function walk(items: ResolvedNavItem[]) {
    for (const item of items) {
      map.set(item.id, item);
      if (item.children?.length) walk(item.children);
    }
  }
  walk(resolvedNavigation.value);
  return map;
});

function resolveNavLink(
  id: string,
): Pick<ResolvedNavItem, "linkHref" | "pageTo"> {
  const hit = resolvedNavById.value.get(id);
  return {
    linkHref: hit?.linkHref || "",
    pageTo: hit?.pageTo || null,
  };
}

/** 与 CatalogPageChrome.hasFooterContent 对齐：已启用的社媒即算内容，不要求已填 url */
const enabledSocialLinks = computed(() => {
  const links = props.shell?.footer?.socialLinks || [];
  return links.filter((link: SocialLink) => link.enabled);
});

const hasShellFooter = computed(() => {
  if (!props.showFooter) {
    return false;
  }
  const footer = props.shell?.footer;
  if (!footer) {
    return false;
  }
  return !!(
    footer.name ||
    footer.description ||
    footer.logoUrl ||
    footer.copyright?.enabled ||
    footer.privacyPolicy?.enabled ||
    footer.terms?.enabled ||
    enabledSocialLinks.value.length
  );
});

function legalHref(item?: { enabled?: boolean; mode?: string; url?: string }) {
  if (!item?.enabled) return "";
  if (item.mode === "url" && item.url) return item.url;
  return "";
}

function legalText(item?: {
  enabled?: boolean;
  mode?: string;
  content?: string;
}) {
  if (!item?.enabled) return "";
  if (item.mode === "modal" && item.content) return item.content;
  return "";
}

const privacyHref = computed(() =>
  legalHref(props.shell?.footer?.privacyPolicy),
);
const privacyText = computed(() =>
  legalText(props.shell?.footer?.privacyPolicy),
);
const termsHref = computed(() => legalHref(props.shell?.footer?.terms));
const termsText = computed(() => legalText(props.shell?.footer?.terms));
</script>

<style lang="scss">
/* 对齐 kingsway-front 导航链接：无下划线、不走浏览器默认蓝 */
.c-catalog-public-shell .kvc-footer__social-item,
.c-catalog-public-shell .kvc-footer__social-item:link,
.c-catalog-public-shell .kvc-footer__social-item:visited,
.c-catalog-public-shell .kvc-footer__social-item:hover,
.c-catalog-public-shell .kvc-footer__social-item:active {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: auto;
  height: auto;
  padding: 0;
  background: transparent;
  color: inherit;
  text-decoration: none;
}

.c-catalog-public-shell .kvc-navbar__link {
  color: inherit;
  text-decoration: none;
  font-weight: inherit;

  &:visited,
  &:hover,
  &:active,
  &:focus {
    color: inherit;
    text-decoration: none;
  }
}

.c-catalog-public-shell__chrome-search {
  position: relative;
  z-index: 20;
  flex-shrink: 0;
  overflow: visible;
}

.c-catalog-public-shell.is-mobile .c-catalog-public-shell__chrome-search {
  display: block;
  width: 100%;
}

.c-catalog-public-shell__chrome-search .kvc-navbar__search-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.06);
  color: inherit;
  cursor: pointer;
  opacity: 0.8;

  &:hover {
    opacity: 1;
    background: rgba(0, 0, 0, 0.1);
  }
}

.c-catalog-public-shell__search {
  display: flex;
  gap: 8px;
  max-width: 520px;
}

.c-catalog-public-shell__chrome-search .c-catalog-public-shell__search {
  width: 260px;
  max-width: none;
  flex-shrink: 0;
}

.c-catalog-public-shell__chrome-search .c-catalog-public-shell__search-input {
  width: 100%;
  box-sizing: border-box;
}

.c-catalog-public-shell.is-mobile
  .c-catalog-public-shell__chrome-search
  .c-catalog-public-shell__search,
.c-catalog-public-shell__search.is-mobile-full {
  display: flex;
  width: 100%;
  max-width: none;
}

.c-catalog-public-shell.is-mobile
  .c-catalog-public-shell__chrome-search
  .c-catalog-public-shell__search-panel {
  position: static;
  width: 100%;
  margin-top: 8px;
  box-shadow: none;
}

.c-catalog-public-shell__search-input {
  flex: 1;
  min-width: 0;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 4px;
  padding: 8px 10px;
  font-size: 13px;
}

.c-catalog-public-shell__search-panel {
  margin-top: 10px;
  max-width: 520px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 10px;
  background: #fff;
  padding: 0;
  overflow: hidden;
}

.c-catalog-public-shell:not(.is-full-bleed) {
  width: 100%;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.c-catalog-public-shell:not(.is-full-bleed) :deep(.kvc-page-chrome),
.c-catalog-public-shell:not(.is-full-bleed) :deep(.kvc-page-cq) {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-height: 100%;
}

.c-catalog-public-shell:not(.is-full-bleed) :deep(.kvc-page-chrome__body) {
  flex: 1 1 auto;
}

.c-catalog-public-shell:not(.is-full-bleed) :deep(.kvc-footer) {
  flex-shrink: 0;
}

.c-catalog-public-shell__body {
  width: 100%;
  min-width: 0;
  min-height: 40vh;
  padding-top: 0;
  padding-bottom: 0;
  display: flex;
  gap: 24px;
  align-items: stretch;
}

.c-catalog-public-shell.is-full-bleed {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
}

.c-catalog-public-shell.is-full-bleed.is-desktop {
  background: #181818;
}

.c-catalog-public-shell.is-full-bleed.is-mobile {
  position: fixed;
  inset: 0;
  width: 100%;
  background: #0d0f17;
  height: 100%;
  height: 100dvh;
  min-height: 0;
  overflow: hidden;
  overscroll-behavior: none;
}

.c-catalog-public-shell.is-full-bleed .kvc-page-chrome {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.c-catalog-public-shell.is-full-bleed.is-desktop .kvc-page-chrome {
  background: #181818 !important;
}

.c-catalog-public-shell.is-full-bleed.is-mobile .kvc-page-chrome {
  background: #0d0f17 !important;
}

.c-catalog-public-shell.is-full-bleed .kvc-page-chrome__body,
.c-catalog-public-shell.is-full-bleed .c-catalog-public-shell__body,
.c-catalog-public-shell.is-full-bleed .c-catalog-public-shell__main {
  width: 100%;
  min-height: 0;
  flex: 1;
  display: flex;
}

.c-catalog-public-shell.is-full-bleed.is-desktop .c-catalog-public-shell__body {
  justify-content: center;
  align-items: center;
  padding: 0;
}

.c-catalog-public-shell.is-full-bleed.is-mobile .kvc-page-chrome,
.c-catalog-public-shell.is-full-bleed.is-mobile .kvc-page-chrome__body,
.c-catalog-public-shell.is-full-bleed.is-mobile .c-catalog-public-shell__body,
.c-catalog-public-shell.is-full-bleed.is-mobile .c-catalog-public-shell__main,
.c-catalog-public-shell.is-full-bleed.is-mobile .c-catalog-public-renderer {
  justify-content: stretch;
  align-items: stretch;
  padding: 0;
  height: 100%;
  min-height: 0;
}

.c-catalog-public-shell.is-full-bleed .c-catalog-public-renderer {
  width: 100%;
  flex: 1;
}

.c-catalog-public-shell__main {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
}
</style>
