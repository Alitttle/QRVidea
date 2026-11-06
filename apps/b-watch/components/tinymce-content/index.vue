<template>
  <div class="mce-content-body">
    <slot></slot>
  </div>
</template>

<script setup lang="ts">
// import "tinymce/skins/ui/oxide/content.css";
</script>

<style lang="scss" scoped>
.mce-content-body {
  font-family: var(--app-font-family);

  :deep(*) {
    font-family: inherit;
  }

  :deep(figcaption) {
    text-align: center;
  }

  :deep(img) {
    max-width: 100%;
  }
}
</style>
