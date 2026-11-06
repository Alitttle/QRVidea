<template>
  <mobile-popup
    v-if="brandChannel"
    v-model:visible="visible"
  >
    <wechat-qr-content />
  </mobile-popup>
</template>

<script setup lang="ts">
import WechatQrContent from './wechat-qr-content.vue';
import MobilePopup from '~/components/common/mobile-popup/mobile-popup.vue';
import { EmitterEvents, useEmitterListener } from '~/hooks/use-event-emitter';
import { useSimpleVisible } from '~/hooks/use-simple-visible';

const { visible, open } = useSimpleVisible();

const channelStore = useChannelStore();
const { brandChannel } = storeToRefs(channelStore);

useEmitterListener(EmitterEvents.ShowWeChatQRDialog, open);
</script>
