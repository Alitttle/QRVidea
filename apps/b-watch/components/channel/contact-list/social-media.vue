<template>
  <div class="kv-media-container">
    <kv-media-email v-if="type === 'email'" />
    <kv-media-instagram v-if="type === 'instagram'" />
    <kv-media-linkedin v-if="type === 'linked-in'" />
    <kv-media-meta v-if="type === 'facebook'" />
    <kv-media-website v-if="type === 'official-website'" />
    <kv-media-pinterest v-if="type === 'pinterest'" />
    <kv-media-tik-tok v-if="type === 'tiktok'" />
    <kv-media-wechat v-if="type === 'wechat'" />
    <kv-media-whatsapp v-if="type === 'whatsapp'" />
    <kv-media-x v-if="type === 'x'" />
    <kv-media-youtube v-if="type === 'youtube'" />
    <kv-media-telegram v-if="type === 'telegram'" />
  </div>
</template>

<script setup lang="ts">
import type { SocialMediaType } from "./type";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import {
  KvMediaEmail,
  KvMediaInstagram,
  KvMediaLinkedin,
  KvMediaMeta,
  KvMediaWebsite,
  KvMediaPinterest,
  KvMediaTikTok,
  KvMediaWechat,
  KvMediaWhatsapp,
  KvMediaX,
  KvMediaYoutube,
  KvMediaTelegram,
} from "~/components/component-icons/map";

defineProps({
  type: PropUtils.enum<SocialMediaType>().def(),
});
</script>

<style scoped lang="scss">
.kv-media-container {
  display: flex;
  justify-content: center;
  align-items: center;
  background: #3b4151;
  width: 28px;
  height: 28px;
  border-radius: 5px;
  color: #fff;
  font-size: 24px;
  padding-top: 2px;
  cursor: pointer;

  &:hover {
    background: #4f5563;
  }
}
</style>
