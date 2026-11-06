<template>
  <div class="outer-horizontal-padding" :style="props.outerStyle">
    <div class="c-max-div" :style="maxDivStyle">
      <slot></slot>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { PropUtils } from "~/utils/vue-utils/props-utils";

const props = defineProps({
  /** 最大宽度 */
  maxWidth: PropUtils.string.def("1440px"),
  /** 外层盒子样式 */
  outerStyle: PropUtils.object().def({}),
});

const maxDivStyle = computed(() => ({
  maxWidth: props.maxWidth,
}));
</script>

<style lang="scss">
.outer-horizontal-padding {
  padding: 0 72px;
}

.g-layout--middle {
  .outer-horizontal-padding {
    padding: 0 72px;
  }
}

.g-layout--mini {
  .outer-horizontal-padding {
    padding: 0 16px;
  }
}

.c-max-div {
  margin: 0 auto;
}
</style>
