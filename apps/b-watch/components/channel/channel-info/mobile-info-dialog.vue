<template>
  <mobile-popup
    v-if="brandChannel"
    v-model:visible="visible"
  >
    <div class="c-mobile-info-dialog">
      <info-dialog />
    </div>
  </mobile-popup>
</template>

<script setup lang="ts">
import InfoDialog from './info-dialog.vue';
import MobilePopup from '~/components/common/mobile-popup/mobile-popup.vue';
import { EmitterEvents, useEmitterListener } from '~/hooks/use-event-emitter';
import { useSimpleVisible } from '~/hooks/use-simple-visible';

const { visible, open } = useSimpleVisible();

const channelStore = useChannelStore();
const { brandChannel } = storeToRefs(channelStore);

useEmitterListener(EmitterEvents.ShowSiteInfoDialog, open);
</script>

<style lang="scss">
.c-mobile-info-dialog {
  padding: 0 16px 16px;
}
</style>
