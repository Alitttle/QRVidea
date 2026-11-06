<template>
  <div
    v-if="seoPage?.isOpenSummary"
    class="c-pc-summary p-pc-video-layout__container"
  >
    <div class="p-pc-video-layout__container-title">
      {{ $t("video.summary") }}
    </div>

    <div v-if="videoSummary" class="c-pc-summary__content">
      <tinymce-content>
        <div v-html="videoSummary"></div>
      </tinymce-content>
    </div>
    <div v-else class="c-pc-summary__empty">
      <kv-icon-empty class="c-pc-summary__empty-icon" />
      <span class="c-pc-summary__empty-text">{{ $t("common.noData") }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { KvIconEmpty } from "~/components/component-icons/map";
import TinymceContent from "~/components/tinymce-content/index.vue";

const videoStore = useVideoStore();
const { videoSummary, seoPage } = storeToRefs(videoStore);
</script>

<style lang="scss">
.c-pc-summary {
  margin-top: 16px;
}

.c-pc-summary__content {
  line-height: 22px;
  padding: 0 var(--horizontal-padding);

  img {
    max-width: 100%;
  }
}

.c-pc-summary__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 72px 0;
  color: #100146;
}

.c-pc-summary__empty-icon {
  display: flex;
  margin-bottom: 16px;
  font-size: 64px;
}

.c-pc-summary__empty-text {
  font-size: 16px;
  line-height: 28px;
}
</style>
