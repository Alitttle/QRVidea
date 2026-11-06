<template>
  <div class="c-mobile-summary">
    <div v-if="videoSummary" class="c-mobile-summary__content">
      <tinymce-content>
        <div v-html="videoSummary"></div>
      </tinymce-content>
    </div>
    <div v-else class="c-mobile-summary__empty">
      <kv-icon-empty class="c-mobile-summary__empty-icon" />
      <span class="c-mobile-summary__empty-text">No data available</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { KvIconEmpty } from "~/components/component-icons/map";
import TinymceContent from "~/components/tinymce-content/index.vue";

const videoStore = useVideoStore();
const { videoSummary } = storeToRefs(videoStore);
</script>

<style lang="scss">
.c-mobile-summary {
  padding: 8px;
  background: #fff;
}

.c-mobile-summary__content {
  line-height: 22px;

  img {
    max-width: 100%;
  }
}

.c-mobile-summary__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 36px 0;
  color: #100146;
}

.c-mobile-summary__empty-icon {
  display: flex;
  margin-bottom: 8px;
  font-size: 42px;
}

.c-mobile-summary__empty-text {
  font-size: 14px;
  line-height: 28px;
}
</style>
