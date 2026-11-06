<template>
  <div v-if="brandChannel" class="c-wechat-qr-content" :class="{ 'c-wechat-qr-content--mobile': isMobile }">
    <div class="c-wechat-qr-content__title">
      {{ brandChannel.channelContact.weChatTitle }}
    </div>
    <div v-if="brandChannel.channelContact.weChatQRUrl" class="c-wechat-qr-content__image-container">
      <img
        :src="brandChannel.channelContact.weChatQRUrl"
        :alt="brandChannel.channelContact.weChatTitle"
        class="c-wechat-qr-content__qr-image"
        :contextmenu="isMobile ? 'return false' : undefined"
        @contextmenu="isMobile ? $event.preventDefault() : undefined"
      />
    </div>
    <div v-if="brandChannel.channelContact.weChatLink" class="c-wechat-qr-content__link-container">
      <copy-link :link="brandChannel.channelContact.weChatLink" :use-link-tag="false" />
    </div>
  </div>
</template>

<script setup lang="ts">
import CopyLink from '~/components/common/copy-link/index.vue';

const channelStore = useChannelStore();
const { brandChannel } = storeToRefs(channelStore);

const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);

</script>

<style lang="scss">
.c-wechat-qr-content {
  text-align: center;
}

.c-wechat-qr-content__title {
  margin-top: 24px;
  margin-bottom: 16px;
  font-size: 16px;
  font-weight: 500;
  color: #100146;
  text-align: center;
}

.c-wechat-qr-content__image-container {
  display: flex;
  justify-content: center;

  // margin-top: -10px;
  margin-bottom: 12px;
}

.c-wechat-qr-content__qr-image {
  width: 140px;
  height: 140px;
}

.c-wechat-qr-content__link-container {
  margin: 0 auto;
}

.c-wechat-qr-content--mobile {
  .c-wechat-qr-content__title {
    margin-top: 8px;
    padding: 0 24px;
  }

  .c-wechat-qr-content__qr-image {
    user-select: none;
    -webkit-touch-callout: default;
  }

  .c-wechat-qr-content__link-container {
    margin-bottom: 8px;
    padding: 0 40px;
  }
}
</style>
