<template>
  <hero-box
    :channel-box="channelBox"
    :prioritize-background-image="prioritizeBackgroundImage"
  />
</template>

<script setup lang="ts">
import HeroBox from "./hero-box.vue";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import type { ChannelBoxInfo } from "~/interface/brand-channel";

defineProps({
  channelBox: PropUtils.object<ChannelBoxInfo>().isRequired,
  prioritizeBackgroundImage: PropUtils.bool.def(false),
});
</script>
