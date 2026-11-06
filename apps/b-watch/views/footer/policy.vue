<template>
  <tinymce-content v-if="isPrivacyPolicy">
    <div v-html="channelFooter?.privacyPolicy"></div>
  </tinymce-content>
  <tinymce-content v-else>
    <div v-html="channelFooter?.useTerms"></div>
  </tinymce-content>
</template>

<script setup lang="ts">
import { useRoute } from "vue-router";
import { useChannelSetting } from "~/components/channel/channel-setting/use-channel-setting";
import TinymceContent from "~/components/tinymce-content/index.vue";

// 获取数据
const { initChannelSetting } = useChannelSetting();
const channelSetting = await initChannelSetting();
console.log('channelSetting====>', channelSetting)
const channelFooter = computed(() => channelSetting.value?.channelFooter);

const route = useRoute();

const isPrivacyPolicy = computed(() =>
  route.path.includes("privacy-policy.html"),
);

// 统一的跳转处理函数
function handleRedirect(url: string) {
  if (import.meta.client) {
    // 使用 window.location 确保跳转生效
    window.location.href = url;
  } else {
    // 服务端使用 navigateTo
    navigateTo(url, { redirectCode: 301, external: true });
  }
}

// 在数据获取后处理跳转逻辑
if (channelFooter.value) {
  if (isPrivacyPolicy.value) {
    if (
      channelFooter.value.privacyPolicyOpenType === "url" &&
      !channelFooter.value.privacyPolicy.endsWith("/videos/privacy-policy.html")
    ) {
      handleRedirect(channelFooter.value.privacyPolicy);
      // 阻止后续渲染
      throw createError({
        statusCode: 301,
        statusMessage: "Redirecting...",
      });
    }
  } else if (
    channelFooter.value.useTermsOpenType === "url" &&
    !channelFooter.value.useTerms.endsWith("/videos/use-terms.html")
  ) {
    handleRedirect(channelFooter.value.useTerms);
    // 阻止后续渲染
    throw createError({
      statusCode: 301,
      statusMessage: "Redirecting...",
    });
  }
}
</script>
