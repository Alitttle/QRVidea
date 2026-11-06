<template>
  <div class="c-error-panel">
    <img class="c-error-panel__img" src="../images/placeholder.png" alt="" />
    <div class="c-error-panel__text">{{ errorText }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ errorCode: number }>();

const errorText = computed(() => {
  let text = '';
  switch (props.errorCode) {
    case 400:
      // 专辑不存在
      text = 'The video slider does not exist';
      break;
    case 4001:
      // 流量带宽额度已用完
      text = 'Sorry, the video playback is temporarily unavailable.';
      break;
    case 4003:
      // 账号会员套餐过期
      text = 'This video slider is not available now.';
      break;
    case 301:
      // 专辑为空
      text = 'No videos available';
      break;
  }
  return text;
});
</script>

<style lang="scss">
.c-error-panel {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 200;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: #2b3045;
}

.c-error-panel__img {
  width: 42%;
}

.c-error-panel__text {
  padding: 0 8px;
  margin-top: -5%;
  font-size: 18px;
  color: #E4E4E4;
  text-align: center;
}
</style>