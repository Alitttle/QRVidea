<template>
  <div class="c-contact-list">
    <template v-for="item in contactList" :key="item.href || item.alt">
      <a
        v-if="!item.onClick"
        :href="item.href"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="item.alt"
        :title="item.alt"
        class="c-contact-list__item"
      >
        <social-media :type="item.type" />
      </a>
      <button
        v-else
        type="button"
        class="c-contact-list__item c-contact-list__item--clickable"
        :aria-label="item.alt"
        :title="item.alt"
        @click="item.onClick"
      >
        <social-media :type="item.type" />
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { useChannelSetting } from "../channel-setting/use-channel-setting";
import { useContactList } from "./use-contact-list";
import SocialMedia from "./social-media.vue";

const { initChannelSetting } = useChannelSetting();
const channelSetting = await initChannelSetting();

const { contactList } = useContactList(channelSetting.value?.channelContact);
</script>

<style lang="scss" scoped>
.c-contact-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.c-contact-list__item {
  border: 0;
  background: transparent;
  padding: 0;

  img {
    width: 100%;
    height: 100%;
  }
}

.c-contact-list__item--clickable {
  cursor: pointer;
}

.g-layout--mini {
  .c-contact-list {
    gap: 8px;
    margin-top: 8px;
    display: flex;
    justify-content: center;
  }
}
</style>
