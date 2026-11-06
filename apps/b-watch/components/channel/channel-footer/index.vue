<template>
  <max-div :outer-style="{ background: '#111827' }">
    <div class="c-channel-footer__container">
      <!-- 频道信息 -->
      <channel-info class="c-channel-info__footer" color="white" />

      <div class="c-channel-footer-divider"></div>

      <!-- 页脚 -->
      <channel-footer color="#9FA3AF" />
    </div>
  </max-div>
</template>

<script setup lang="ts">
import MaxDiv from "~/components/max-div/index.vue";
import ChannelInfo from "~/components/channel/channel-info/channel-info.vue";
import ChannelFooter from "~/components/channel/channel-footer/footer.vue";
</script>

<style scoped lang="scss">
.c-channel-footer__container {
  padding: 64px 0;
}

.g-layout--mini {
  .c-channel-footer__container {
    padding: 48px 0;
  }
}

.c-channel-footer-divider {
  width: 100%;
  height: 1px;
  background-color: #333;
  margin-top: 30px;
}
</style>
