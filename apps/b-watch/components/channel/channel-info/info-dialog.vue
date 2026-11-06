<template>
  <div v-if="channelSetting" class="c-channel-info-dialog">
    <div
      v-if="channelSetting.description || isMobile"
      class="c-channel-info-dialog__title"
    >
      {{ !isMobile ? "Description" : channelSetting.classify.classifyName }}
    </div>

    <div
      v-if="channelSetting.description"
      class="c-channel-info-dialog__description"
    >
      {{ channelSetting.description }}
    </div>

    <div class="c-channel-info-dialog__title">More info</div>

    <div class="c-channel-info-dialog__contact-list">
      <div
        v-for="(item, index) in contactList"
        :key="index"
        class="c-channel-info-dialog__contact-list-item"
      >
        <img :src="item.image" :alt="item.alt" />
        <div>
          <div
            v-if="!item.onClick"
            class="c-channel-info-dialog__contact-list-item-text"
          >
            {{ item.alt }}
          </div>
          <div
            v-else
            class="c-channel-info-dialog__contact-list-item-text c-channel-info-dialog__contact-list-item-text--clickable"
            @click="item.onClick"
          >
            {{ item.alt }}
          </div>
          <a
            v-if="item.href"
            class="c-channel-info-dialog__contact-list-item-link"
            :href="item.href"
            target="_blank"
            >{{ item.hrefText || item.href }}</a
          >
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useChannelSetting } from "../channel-setting/use-channel-setting";
import { useContactList } from "../contact-list/use-contact-list";

const { initChannelSetting } = useChannelSetting();
const channelSetting = await initChannelSetting();

const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);

const { contactList } = useContactList(channelSetting.value?.channelContact);
</script>

<style lang="scss">
.c-channel-info-dialog__title {
  font-size: 18px;
  line-height: 26px;
  margin-bottom: 8px;
  font-weight: bold;
  color: #100146;
}

.c-channel-info-dialog__description {
  color: #3d3d3d;
  font-size: 14px;
  line-height: 22px;
  margin-bottom: 20px;
  opacity: 0.6;
}

.c-channel-info-dialog__contact-list-item {
  position: relative;
  padding-left: 44px;
  font-size: 14px;
  color: #100146;
  min-height: 44px;
  display: flex;
  align-items: center;
  box-sizing: border-box;

  img {
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    width: 36px;
    height: 36px;
  }

  & + & {
    margin-top: 12px;
  }
}

.c-channel-info-dialog__contact-list-item-link {
  color: #5c00cb;
  text-decoration: none;
  cursor: pointer;
}

.c-channel-info-dialog__contact-list-item-text--clickable {
  cursor: pointer;
}
</style>
