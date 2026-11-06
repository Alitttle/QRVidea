<template>
  <kd-dialog
    v-if="brandChannel"
    v-model="visible"
    :title="brandChannel.classify.classifyName"
    :width="528"
  >
    <info-dialog />
  </kd-dialog>
</template>

<script setup lang="ts">
import InfoDialog from './info-dialog.vue';
import KdDialog from '@/components/common/dialog/index.vue';
import { EmitterEvents, useEmitterListener } from '~/hooks/use-event-emitter';
import { useSimpleVisible } from '~/hooks/use-simple-visible';

const { visible, open } = useSimpleVisible();

const channelStore = useChannelStore();
const { brandChannel } = storeToRefs(channelStore);

useEmitterListener(EmitterEvents.ShowSiteInfoDialog, open);
</script>
