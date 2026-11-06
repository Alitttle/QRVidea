<template>
  <!-- 专栏观看页：独立布局，不加载品牌频道逻辑 -->
  <div v-if="isColumnWatchRoute" id="app" class="column-watch-app min-h-screen bg-gray-50 flex flex-col">
    <main class="flex-grow page-content">
      <NuxtPage />
    </main>
    <footer
      v-if="columnFooterVisible"
      class="c-mobile-page-footer pws-light-black-color-40 pws-dark-white-color-80 bg-gray-50"
    >
      <a
        :key="`${columnFooter.url}|${columnFooter.content}`"
        :href="columnFooter.url"
        target="_blank"
        rel="noopener"
      >{{ columnFooter.content }}</a>
    </footer>
    <Toast />
  </div>
  <main v-else>
    <NuxtPage />
  </main>
</template>

<script setup lang="ts">
import { useProjectEnv } from "./hooks/use-project-env";
import Toast from "~/components/Toast.vue";

const route = useRoute();

const isColumnWatchRoute = computed(() =>
  route.path.startsWith("/column") || route.path === "/forbidden",
);

// 专栏页：页脚与 i18n
const { lang } = useAppI18n();
const { footer: columnFooter, footerVisible: columnFooterVisible } = useSharePageFooter();

if (isColumnWatchRoute.value) {
  await syncSharePageFooterFromRoute();
  useHead({
    htmlAttrs: {
      lang,
    },
  });
}

const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);

const layoutStore = useLayoutStore();
const { layoutResponse } = storeToRefs(layoutStore);

const brandStore = useBrandStore();
const brandColor = computed(() => brandStore.brandColor);
const brandTextColor = computed(() => brandStore.brandTextColor);
const brandPageColor = computed(() => brandStore.brandPageColor);

const { getProjectEnv, getBuildTime } = useProjectEnv();

const htmlClass = computed(() => {
  return [isMobile.value ? "g-mobile" : "", `g-layout--${layoutResponse.value}`]
    .filter(Boolean)
    .join(" ");
});

const htmlStyle = computed(() => {
  return [
    `--brand-color: ${brandColor.value}`,
    `--brand-text-color: ${brandTextColor.value}`,
    `background: ${brandPageColor.value}`,
  ].join("; ");
});

const bodyStyle = computed(() => {
  return `background: ${brandPageColor.value};`;
});

if (!isColumnWatchRoute.value) {
  useHead(() => ({
    htmlAttrs: {
      class: htmlClass.value,
      style: htmlStyle.value,
    },
    bodyAttrs: {
      style: bodyStyle.value,
    },
  }));
}

console.info(
  "%ckingsway front",
  "background:#2196f3 ; padding: 1px 6px; border-radius: 3px;  color: #fff",
  `[${getProjectEnv("NUXT_ENV_NAME")}][${getBuildTime()}]`,
);

const nuxtApp = useNuxtApp();

onMounted(() => {
  if (isColumnWatchRoute.value) {
    return;
  }
  browserStore.initStore();
  layoutStore.getLayoutResponse();
  window.addEventListener("resize", layoutStore.getLayoutResponse);

  if (nuxtApp.payload.data.serviceHost) {
    console.info("服务端记录的 host", nuxtApp.payload.data.serviceHost);
  }
  if (nuxtApp.payload.data.projectEnv) {
    console.info("服务端记录的 projectEnv", nuxtApp.payload.data.projectEnv);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener("resize", layoutStore.getLayoutResponse);
});
</script>

<style lang="scss">
@use "@/assets/styles/variables.scss" as *;

/* 专栏观看页全局样式（来自 cuplayer-watch） */
.column-watch-app {
  * {
    box-sizing: border-box;
  }

  .c-mobile-page-footer a {
    color: inherit;
    text-decoration: none;
  }

  .c-mobile-page-footer {
    font-size: 12px;
    line-height: 1;
    text-align: center;
    padding: 16px 0;
    padding-bottom: calc(constant(safe-area-inset-bottom) + 16px);
    padding-bottom: calc(env(safe-area-inset-bottom) + 16px);
    background: #f5f5f5;
  }
}
</style>
