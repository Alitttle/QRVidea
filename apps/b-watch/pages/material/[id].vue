<template>
  <div class="material-preview-page">
    <div v-if="viewState === 'loading'" class="mp-state">
      <span class="mp-spinner" />
      <p>{{ t("materialPreview.loading") }}</p>
    </div>

    <div v-else-if="viewState === 'error'" class="mp-state mp-state--error">
      <p>{{ t("materialPreview.error") }}</p>
      <button type="button" class="mp-retry" @click="refresh()">
        {{ t("materialPreview.retry") }}
      </button>
    </div>

    <div v-else-if="viewState === 'missing'" class="mp-state">
      <p>{{ t("materialPreview.missing") }}</p>
    </div>

    <div v-else-if="viewState === 'unsupported'" class="mp-state">
      <p>{{ t("materialPreview.unsupported") }}</p>
    </div>

    <template v-else-if="info">
      <header class="mp-header">
        <h1 class="mp-title">{{ info.title || info.originalFilename }}</h1>
        <a
          class="mp-download"
          :href="info.fileUrl"
          download
          target="_blank"
          rel="noopener"
        >
          {{ t("materialPreview.download") }}
        </a>
      </header>

      <p class="mp-meta">{{ fileSizeText }}</p>

      <section class="mp-body">
        <iframe
          v-if="previewType === 'pdf'"
          class="mp-pdf"
          :src="info.fileUrl"
          :title="info.title || info.originalFilename"
        />

        <div v-else-if="previewType === 'audio'" class="mp-audio">
          <audio :src="info.fileUrl" controls preload="metadata" />
        </div>

        <div
          v-else-if="previewType === 'image'"
          class="mp-image"
          role="button"
          tabindex="0"
          :aria-label="t('materialPreview.zoom')"
          @click="imageZoomVisible = true"
          @keydown.enter="imageZoomVisible = true"
        >
          <img
            :src="info.fileUrl"
            :alt="info.title || info.originalFilename"
            class="mp-image-img"
          />
        </div>
      </section>

      <div
        v-if="imageZoomVisible && info"
        class="mp-image-zoom"
        @click="imageZoomVisible = false"
      >
        <img
          :src="info.fileUrl"
          :alt="info.title || info.originalFilename"
          class="mp-image-zoom-img"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  formatMaterialFileSize,
  resolveMaterialPreviewType,
  resolveMaterialPreviewViewState,
  type MaterialPreviewInfo,
} from "~/utils/materialPreview";

const route = useRoute();
const runtimeConfig = useRuntimeConfig();
const { t } = useI18n();

const imageZoomVisible = ref(false);

const materialId = computed(() => String(route.params.id || "").trim());
const apiBaseUrl = computed(() =>
  String(
    (runtimeConfig.public as { apiBaseUrl?: string }).apiBaseUrl || "",
  ).replace(/\/$/, ""),
);

async function fetchPreview(
  materialIdValue: string,
): Promise<MaterialPreviewInfo | null> {
  if (!apiBaseUrl.value || !materialIdValue) {
    return null;
  }
  try {
    const response = (await $fetch(
      `${apiBaseUrl.value}/material/preview/${encodeURIComponent(materialIdValue)}`,
    )) as { data?: MaterialPreviewInfo };
    return response?.data ?? null;
  } catch (error: unknown) {
    const statusCode =
      (error as { statusCode?: number; status?: number })?.statusCode ??
      (error as { status?: number })?.status ??
      (error as { response?: { status?: number } })?.response?.status;
    if (statusCode === 404) {
      return null;
    }
    throw error;
  }
}

const { data, pending, error, refresh } = await useAsyncData(
  `material-preview-${materialId.value}`,
  () => fetchPreview(materialId.value),
  { watch: [materialId] },
);

const info = computed(() => data.value ?? null);
const previewType = computed(() => resolveMaterialPreviewType(info.value?.type));
const viewState = computed(() =>
  resolveMaterialPreviewViewState({
    loading: pending.value,
    error: error.value,
    info: info.value,
  }),
);
const fileSizeText = computed(() =>
  formatMaterialFileSize(Number(info.value?.fileSize) || 0),
);

useHead({
  title: computed(() =>
    info.value
      ? info.value.title || info.value.originalFilename
      : t("materialPreview.titleFallback"),
  ),
});
</script>

<style lang="scss" scoped>
.material-preview-page {
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
  padding: 16px;
  box-sizing: border-box;
  color: rgba(0, 0, 0, 0.8);
  font-size: 14px;
  line-height: 22px;
}

.mp-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.mp-title {
  margin: 0;
  font-size: 16px;
  font-weight: 500;
  line-height: 24px;
  word-break: break-word;
}

.mp-download {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 0 16px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 4px;
  color: #3f76fc;
  text-decoration: none;
  font-size: 14px;
}

.mp-download:focus-visible,
.mp-retry:focus-visible {
  outline: 2px solid #3f76fc;
  outline-offset: 2px;
}

.mp-meta {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: rgba(0, 0, 0, 0.4);
}

.mp-body {
  margin-top: 16px;
}

.mp-pdf {
  width: 100%;
  height: 80vh;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 4px;
  background: #fff;
}

.mp-audio {
  padding: 24px 16px;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 4px;

  audio {
    width: 100%;
  }
}

.mp-image {
  display: flex;
  justify-content: center;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 4px;
  padding: 16px;
  cursor: zoom-in;
}

.mp-image-img {
  max-width: 100%;
  height: auto;
}

.mp-image-zoom {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  cursor: zoom-out;
}

.mp-image-zoom-img {
  max-width: 100%;
  max-height: 100%;
}

.mp-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 64px 16px;
  color: rgba(0, 0, 0, 0.6);
}

.mp-state--error {
  color: #ff6264;
}

.mp-spinner {
  width: 24px;
  height: 24px;
  border: 2px solid rgba(0, 0, 0, 0.1);
  border-top-color: #3f76fc;
  border-radius: 50%;
  animation: mp-spin 0.9s linear infinite;
}

@keyframes mp-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .mp-spinner {
    animation: none;
  }
}

.mp-retry {
  min-height: 36px;
  padding: 0 16px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 4px;
  background: #fff;
  color: #3f76fc;
  font-size: 14px;
  cursor: pointer;
}
</style>
