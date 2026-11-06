<template>
  <kd-dialog
    v-if="brandChannel"
    v-model="visible"
    class="c-pc-wechat-qr-dialog"
    :width="332"
  >
    <wechat-qr-content />
  </kd-dialog>
</template>

<script setup lang="ts">
import WechatQrContent from './wechat-qr-content.vue';
import KdDialog from '~/components/common/dialog/index.vue';
import { EmitterEvents, useEmitterListener } from '~/hooks/use-event-emitter';
import { useSimpleVisible } from '~/hooks/use-simple-visible';

const { visible, open } = useSimpleVisible();

const channelStore = useChannelStore();
const { brandChannel } = storeToRefs(channelStore);

useEmitterListener(EmitterEvents.ShowWeChatQRDialog, open);
</script>

<style lang="scss">
.c-pc-wechat-qr-dialog {
  padding: 24px;

  .el-dialog__header {
    height: unset;
  }

  .kd-dialog__header__text {
    font-size: 16px;
  }

  .el-dialog__body {
    padding: 0;
  }

  .kd-dialog__header__close {
    font-size: 20px;
    top: -12px;
    right: -10px;
    transform: none;
  }
}
</style>
