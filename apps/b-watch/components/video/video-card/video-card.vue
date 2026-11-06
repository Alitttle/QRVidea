<template>
  <list-video-card
    v-if="cardType === 'list'"
    v-bind="$props"
    @loaded="emit('loaded', $event)"
  />
  <grid-video-card v-else v-bind="$props" @loaded="emit('loaded', $event)" />
</template>

<script setup lang="ts">
import ListVideoCard from "./list-video-card.vue";
import GridVideoCard from "./grid-video-card.vue";
import { videoCardProps, videoCardEmits } from "./use-video-card";
import { PropUtils } from "~/utils/vue-utils/props-utils";

defineProps({
  ...videoCardProps(),
  /** 卡片类型 */
  cardType: PropUtils.oneOf(["list", "grid"] as const).def("grid"),
});

const emit = defineEmits(videoCardEmits());
</script>
