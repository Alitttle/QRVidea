<template>
  <button
    v-if="seoPage && seoPage.isOpenCTA"
    class="c-cta-button"
    :style="{
      background: seoPage.ctaButtonColor,
      color: seoPage.ctaButtonTextColor,
    }"
    @click="onClick"
  >
    <span>
      {{ seoPage.ctaButtonText }}
    </span>
  </button>
</template>

<script setup lang="ts">
const videoStore = useVideoStore();
const { seoPage } = storeToRefs(videoStore);

function onClick() {
  window.open(seoPage.value?.ctaButtonLink, "_blank");
}
</script>

<style lang="scss">
.c-cta-button {
  box-sizing: border-box;
  min-width: 124px;
  height: 40px;
  padding: 0 16px;
  font-size: 14px;
  line-height: 40px;
  text-align: center;
  cursor: pointer;
  border-radius: 20px;
  border: none;
  outline: none;

  span {
    // 溢出隐藏显示省略号
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
