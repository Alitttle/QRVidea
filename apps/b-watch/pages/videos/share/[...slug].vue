<template>
  <share-page />
</template>

<script setup lang="ts">
const SharePage = defineAsyncComponent(() => import("~/views/share-page/index.vue"));
</script>
