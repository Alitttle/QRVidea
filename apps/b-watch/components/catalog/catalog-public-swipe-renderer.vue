<template>
  <div
    class="c-catalog-public-renderer is-swipe"
    :class="`is-${device}`"
    @wheel="onHotzoneWheel"
  >
    <div
      v-if="swipeScreens.length"
      class="c-catalog-public-renderer__swipe-frame kvc-swipe-desktop-frame"
    >
      <SwipeStageView
        ref="stageRef"
        class="c-catalog-public-renderer__swipe-stage"
        :screens="swipeScreens"
        :device="device"
        :theme="slideTheme"
        :accent-color="slideAccentColor || undefined"
        :button-color="brandStore.brandColor"
        :sidebar-inquiry="sidebarInquiry"
        :sidebar-whatsapp="sidebarWhatsapp"
        :sidebar-share="sidebarShare"
        :contacts="contacts"
        :inquiry-submit="onSwipeInquirySubmit"
      >
        <template #video-player="{ block, active }">
          <catalog-swipe-player
            :video-id="block.videos?.[0]?.id || ''"
            :play-url="block.videos?.[0]?.playUrl || ''"
            :cover="block.videos?.[0]?.url || ''"
            :video-name="block.videos?.[0]?.name || ''"
            :title="block.title || ''"
            :description="block.description || ''"
            :video-width="block.videos?.[0]?.width"
            :video-height="block.videos?.[0]?.height"
            :video-ratio="block.videoRatio === '9:16' ? '9:16' : '16:9'"
            :force-mobile="device === 'mobile'"
            :active="active !== false"
            :contacts="contacts"
          />
        </template>
      </SwipeStageView>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  type CatalogDevice,
  type ContactSettings,
  type PageContentDocument,
} from "@kingsway/video-catalog";
import { SwipeStageView } from "@kingsway/video-catalog/render/swipe";
import "@kingsway/video-catalog/render/style.css";
import CatalogSwipePlayer from "~/components/catalog/catalog-swipe-player.vue";
import { toast } from "~/components/common/toast";
import { CATALOG_PLAYER_CONTACTS_KEY } from "~/hooks/business/use-catalog-player-contacts";
import { usePlayerLoader } from "~/hooks/business/use-player-loader";
import { useVideoCatalogPublic } from "~/hooks/business/use-video-catalog-public";
import { useBrandStore } from "~/stores/use-brand-store";
import { LayoutResponse } from "~/stores/use-layout-store";
import { PropUtils } from "~/utils/vue-utils/props-utils";

const props = defineProps({
  content: PropUtils.object<PageContentDocument>().isRequired,
  pageId: PropUtils.oneOfType<string | number>([String, Number]),
  slideTheme: PropUtils.string.def("dark"),
  slideAccentColor: PropUtils.string.def(""),
  sidebarInquiry: PropUtils.bool.def(false),
  sidebarWhatsapp: PropUtils.bool.def(false),
  sidebarShare: PropUtils.bool.def(false),
  contacts: PropUtils.object<ContactSettings>(),
});

const catalogPlayerContacts = computed(() => props.contacts ?? null);
provide(CATALOG_PLAYER_CONTACTS_KEY, catalogPlayerContacts);

const slideTheme = computed<"dark" | "light">(() =>
  props.slideTheme === "light" ? "light" : "dark",
);

const layoutStore = useLayoutStore();
const { layoutResponse } = storeToRefs(layoutStore);
const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);
const brandStore = useBrandStore();

const device = computed<CatalogDevice>(() => {
  if (isMobile.value || layoutResponse.value === LayoutResponse.Mini) {
    return "mobile";
  }
  return "desktop";
});

if (import.meta.client) {
  usePlayerLoader()
    .loadPlayer()
    .catch(() => undefined);
}

const swipeScreens = computed(() =>
  (props.content.blocks ?? []).filter((block) => block.visible !== false),
);

const stageRef = ref<{
  onWheel?: (e: WheelEvent) => void;
} | null>(null);

const { submitCatalogInquiry } = useVideoCatalogPublic();

async function onSwipeInquirySubmit(fields: Record<string, string>) {
  try {
    await submitCatalogInquiry({
      fields,
      pageId: props.pageId,
      source: "catalog_shell",
    });
    toast.success("Submitted");
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Submit failed";
    toast.error(message);
    throw error instanceof Error ? error : new Error(message);
  }
}

function isDesktopSwipeHotzone() {
  return device.value === "desktop";
}

function isFormTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    !!target.closest("input, textarea, select, [contenteditable='true']")
  );
}

function onHotzoneWheel(e: WheelEvent) {
  if (!isDesktopSwipeHotzone() || isFormTarget(e.target)) return;
  stageRef.value?.onWheel?.(e);
  e.stopPropagation();
}

const SWIPE_LOCK_CLASS = "is-catalog-swipe-lock";

function syncSwipePageLock() {
  if (!import.meta.client) return;
  document.documentElement.classList.toggle(
    SWIPE_LOCK_CLASS,
    device.value === "mobile",
  );
}

onMounted(() => {
  if (!import.meta.client) return;
  syncSwipePageLock();
  window.addEventListener("wheel", onHotzoneWheel, { passive: false });
});

watch(device, syncSwipePageLock);

onBeforeUnmount(() => {
  if (!import.meta.client) return;
  document.documentElement.classList.remove(SWIPE_LOCK_CLASS);
  window.removeEventListener("wheel", onHotzoneWheel);
});
</script>

<style lang="scss">
.c-catalog-public-renderer.is-swipe {
  display: flex;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}

.c-catalog-public-renderer.is-swipe.is-desktop {
  justify-content: center;
  align-items: center;
  min-height: 100dvh;
  padding: 64px 32px;
  overflow: hidden;
  overscroll-behavior: none;
  touch-action: pan-y;
}

.c-catalog-public-renderer.is-swipe.is-mobile {
  justify-content: stretch;
  align-items: stretch;
  padding: 0;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  overscroll-behavior: none;
  touch-action: none;
}

.c-catalog-public-renderer__swipe-frame {
  position: relative;
  flex: 0 0 auto;
}

.c-catalog-public-renderer.is-desktop .c-catalog-public-renderer__swipe-frame {
  width: min(100%, calc((100dvh - 128px) * 16 / 9), 1440px);
  aspect-ratio: 16 / 9;
  max-width: 100%;
  overflow-anchor: none;
}

.c-catalog-public-renderer.is-mobile .c-catalog-public-renderer__swipe-frame {
  width: 100%;
  height: 100%;
  min-height: 100%;
  flex: 1 1 auto;
  aspect-ratio: auto;
  border-radius: 0;
  overflow: hidden;
}

.c-catalog-public-renderer__swipe-stage {
  width: 100%;
  height: 100%;
  border-radius: inherit;
}
</style>
