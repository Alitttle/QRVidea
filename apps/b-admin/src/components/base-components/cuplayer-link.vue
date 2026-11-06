<template>
  <div class="cuplayer-link" :style="widthStyle">
    <a
      :href="link"
      :target="needBlank ? '_blank' : '_self'"
      :rel="needBlank ? 'noopener' : undefined"
      class="link-text"
      :title="link"
    >
      {{ link }}
    </a>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  width: string;
  link: string;
  needBlank?: boolean;
}>();

const widthStyle = computed(() => {
  return {
    width: props.width || '100%'
  };
});
</script>

<style scoped lang="scss">
.cuplayer-link {
  height: 32px;
  border: 1px solid #F1F5F9;
  border-radius: 2px;
  padding: 6px 12px;
  display: inline-block;
  max-width: 100%;
  background: #FFF7ED;
}

.link-text {
  color: #0F766E;
  text-decoration: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: block;
  max-width: 100%;
  font-size: 14px;
}
</style>
