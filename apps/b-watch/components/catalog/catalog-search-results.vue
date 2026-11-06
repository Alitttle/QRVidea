<template>
  <div class="c-catalog-public-shell__search-panel c-catalog-search">
    <div
      v-if="loading && !pages.length && !videos.length"
      class="c-catalog-search__hint"
    >
      {{ $t("catalog.searchLoading") }}
    </div>
    <template v-else>
      <div
        v-if="!pages.length && !videos.length"
        class="c-catalog-search__hint"
      >
        {{ $t("catalog.searchEmpty") }}
      </div>

      <section v-if="videos.length" class="c-catalog-search__section">
        <h3 class="c-catalog-search__heading">{{ $t("catalog.searchVideos") }}</h3>
        <ul class="c-catalog-search__list">
          <li v-for="video in videos" :key="video.videoId">
            <url-nuxt-link
              class="c-catalog-search__link"
              :to="videoTo(video)"
              target="_blank"
              rel="noopener noreferrer"
              @click="emit('close')"
            >
              <div class="c-catalog-search__row">
                <div class="c-catalog-search__thumb" :style="thumbStyle(video)">
                  <img
                    v-if="coverOf(video) && !failedCovers.has(video.videoId)"
                    class="c-catalog-search__thumb-img"
                    :src="coverOf(video)"
                    :alt="titleOf(video)"
                    loading="lazy"
                    decoding="async"
                    @error="() => onCoverError(video.videoId)"
                  />
                </div>
                <div class="c-catalog-search__title">
                  {{ titleOf(video) }}
                </div>
              </div>
            </url-nuxt-link>
          </li>
        </ul>
      </section>

      <section v-if="pages.length" class="c-catalog-search__section">
        <h3 class="c-catalog-search__heading">{{ $t("catalog.searchPages") }}</h3>
        <ul class="c-catalog-search__list">
          <li v-for="page in pages" :key="page.pageId">
            <url-nuxt-link
              v-if="pageRoute(page)"
              class="c-catalog-search__link"
              :to="pageRoute(page)!"
              target="_blank"
              rel="noopener noreferrer"
              @click="emit('close')"
            >
              <div class="c-catalog-search__row">
                <div
                  class="c-catalog-search__thumb"
                  :class="`is-${pageTypeClass(page.type)}`"
                  :style="pageThumbStyle(page)"
                >
                  <img
                    v-if="pageCover(page) && !failedCovers.has(page.pageId)"
                    class="c-catalog-search__thumb-img"
                    :src="pageCover(page)"
                    :alt="page.name || page.slug"
                    loading="lazy"
                    decoding="async"
                    @error="() => onCoverError(page.pageId)"
                  >
                </div>
                <div class="c-catalog-search__meta">
                  <span
                    class="c-catalog-search__badge"
                    :class="`is-${pageTypeClass(page.type)}`"
                  >
                    {{ pageTypeLabel(page.type) }}
                  </span>
                  <div class="c-catalog-search__title">
                    {{ page.name || page.slug || "首页" }}
                  </div>
                </div>
              </div>
            </url-nuxt-link>
            <div
              v-else
              class="c-catalog-search__row is-disabled"
            >
              <div
                class="c-catalog-search__thumb"
                :class="`is-${pageTypeClass(page.type)}`"
              />
              <div class="c-catalog-search__meta">
                <span
                  class="c-catalog-search__badge"
                  :class="`is-${pageTypeClass(page.type)}`"
                >
                  {{ pageTypeLabel(page.type) }}
                </span>
                <div class="c-catalog-search__title">
                  {{ page.name || page.pageId }}
                </div>
              </div>
            </div>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { catalogCssImageUrl, catalogDisplayImageUrl } from "@kingsway/video-catalog";
import { reactive } from "vue";
import { useI18n } from "vue-i18n";
import type { RouteLocationNamedRaw } from "vue-router";
import type {
  CatalogSearchPageHit,
  CatalogSearchVideoHit,
} from "~/hooks/business/use-video-catalog-public";
import { RouterName } from "~/router/router-name";

const props = defineProps<{
  loading: boolean;
  pages: CatalogSearchPageHit[];
  videos: CatalogSearchVideoHit[];
  videoTo: (video: CatalogSearchVideoHit) => RouteLocationNamedRaw;
  siteCoverUrl?: string;
}>();

const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const failedCovers = reactive(new Set<string>());

function titleOf(video: CatalogSearchVideoHit) {
  return video.searchTitle || video.search_title || video.videoId;
}

function coverOf(video: CatalogSearchVideoHit) {
  return catalogDisplayImageUrl(
    video.coverUrl || video.cover_url || "",
    "card",
  );
}

function thumbStyle(video: CatalogSearchVideoHit) {
  const src = coverOf(video);
  if (!src || failedCovers.has(video.videoId)) return undefined;
  const backgroundImage = catalogCssImageUrl(src, "card");
  return backgroundImage ? { backgroundImage } : undefined;
}

function pageCover(page: CatalogSearchPageHit) {
  return catalogDisplayImageUrl(
    props.siteCoverUrl || page.coverUrl || page.cover_url || "",
    "card",
  );
}

function pageThumbStyle(page: CatalogSearchPageHit) {
  const src = pageCover(page);
  if (!src || failedCovers.has(page.pageId)) return undefined;
  const backgroundImage = catalogCssImageUrl(src, "card");
  return backgroundImage ? { backgroundImage } : undefined;
}

function pageRoute(page: CatalogSearchPageHit) {
  if (page.type === "home") {
    return { name: RouterName.HomePage };
  }
  if (page.slug) {
    return {
      name: RouterName.CategoryPage,
      params: { categoryId: page.slug },
    };
  }
  return null;
}

function pageTypeLabel(type: string) {
  if (type === "home") return t("catalog.pageHome");
  if (type === "swipe_showcase") return t("catalog.pageSwipe");
  return t("catalog.pageLanding");
}

function pageTypeClass(type: string) {
  if (
    type === "home" ||
    type === "swipe_showcase" ||
    type === "content_showcase"
  ) {
    return type;
  }
  return "content_showcase";
}

function onCoverError(videoId: string) {
  failedCovers.add(videoId);
}
</script>

<style lang="scss">
.c-catalog-search {
  box-sizing: border-box;
  background: #fff;
  padding: 6px 0 8px;
}

.c-catalog-public-shell__chrome-search .c-catalog-search {
  position: absolute;
  top: 100%;
  right: 0;
  z-index: 400;
  margin-top: 8px;
  width: min(440px, calc(100vw - 32px));
  max-height: min(72vh, 520px);
  overflow: auto;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 12px;
  box-shadow: 0 16px 40px rgb(0 0 0 / 18%);
}

.c-catalog-search__hint {
  padding: 16px 16px;
  font-size: 13px;
  color: rgba(0, 0, 0, 0.45);
}

.c-catalog-search__section + .c-catalog-search__section {
  margin-top: 4px;
  padding-top: 6px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
}

.c-catalog-search__heading {
  margin: 0;
  padding: 6px 16px 4px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: rgba(0, 0, 0, 0.38);
}

.c-catalog-search__list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.c-catalog-search__link {
  display: block;
  color: inherit;
  text-decoration: none;
}

.c-catalog-search :deep(.c-catalog-search__link) {
  display: block;
  color: inherit;
  text-decoration: none;
}

.c-catalog-search__row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 8px 16px;
  box-sizing: border-box;

  .c-catalog-search__link:hover & {
    background: #f6f2ff;
  }

  &.is-disabled {
    opacity: 0.55;
  }
}

.c-catalog-search__thumb {
  flex: 0 0 72px;
  width: 72px;
  height: 40px;
  border-radius: 4px;
  overflow: hidden;
  background-color: #efe8fb;
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;

  &.is-home {
    background-color: #e8f5e9;
  }

  &.is-swipe_showcase {
    background-color: #e3f2fd;
  }

  &.is-content_showcase {
    background-color: #fff3e0;
  }
}

.c-catalog-search__meta {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.c-catalog-search__thumb-img {
  display: block;
  width: 72px;
  height: 40px;
  object-fit: cover;
  border: 0;
}

.c-catalog-search__title {
  min-width: 0;
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: #1a1a1a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.c-catalog-search__badge {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;

  &.is-home {
    background: #e8f5e9;
    color: #2e7d32;
  }

  &.is-swipe_showcase {
    background: #e3f2fd;
    color: #1565c0;
  }

  &.is-content_showcase {
    background: #fff3e0;
    color: #e65100;
  }
}
</style>
