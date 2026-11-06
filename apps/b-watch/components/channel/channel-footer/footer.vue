<template>
  <footer
    :class="{ 'c-channel-mini-footer': layoutResponse === LayoutResponse.Mini }"
  >
    <div
      class="c-hero-box__footer__item"
      :class="{
        'c-hero-box__pc__footer__item': layoutResponse !== LayoutResponse.Mini,
      }"
    >
      @{{ new Date().getFullYear() }} {{ channelFooter?.notice }} All Rights
      Reserved.
      <br v-if="layoutResponse === LayoutResponse.Mini" />
      <div>
        <a
          v-if="channelFooter?.isOpenTermsOfUse && termOfUseUrl"
          :href="termOfUseUrl"
          target="_blank"
          >Terms of Use</a
        >
        <span
          v-if="
            channelFooter?.isOpenPrivacyPolicy &&
            channelFooter?.isOpenTermsOfUse &&
            termOfUseUrl &&
            privacyPolicyUrl
          "
          class="c-hero-box__footer__item__divider"
          >|</span
        >
        <a
          v-if="channelFooter?.isOpenPrivacyPolicy && privacyPolicyUrl"
          :href="privacyPolicyUrl"
          target="_blank"
          >Privacy Policy</a
        >
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { useChannelSetting } from "../channel-setting/use-channel-setting";
import { PropUtils } from "~/utils/vue-utils/props-utils";

const props = defineProps({
  color: PropUtils.string.def("#333"),
});

const layoutStore = useLayoutStore();
const { layoutResponse } = storeToRefs(layoutStore);

const { initChannelSetting } = useChannelSetting();

const channelSetting = await initChannelSetting();
const channelFooter = computed(() => channelSetting.value?.channelFooter);

const dispenseStore = useDispenseStore();
// 路由配置自带 /videos 后缀，需要去掉
const basePathPrefix = dispenseStore.basePath.replace("/videos", "");

const termOfUseUrl = computed(() => {
  if (channelFooter.value?.useTermsOpenType === "url") {
    return channelFooter.value?.useTerms;
  }
  return basePathPrefix + "/videos/terms-of-use.html";
});

const privacyPolicyUrl = computed(() => {
  if (channelFooter.value?.privacyPolicyOpenType === "url") {
    return channelFooter.value?.privacyPolicy;
  }
  return basePathPrefix + "/videos/privacy-policy.html";
});
</script>

<style lang="scss" scoped>
* {
  color: #{v-bind("props.color")};
}

.c-hero-box__pc__footer__item {
  display: flex;
  justify-content: space-between;
}

.c-hero-box__footer__item {
  font-family: var(--app-font-family);
}

.c-channel-mini-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
}

.g-layout--large,
.g-layout--middle {
  .c-hero-box__footer__item {
    font-size: 14px;
    font-weight: 400;
    line-height: 22px;
    margin-top: 30px;
  }
}

.g-layout--mini {
  .c-hero-box__footer__item {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    margin-top: 16px;
    font-size: 12px;
    font-weight: 400;
    line-height: 18px;
  }
}

a {
  text-decoration: none;
  cursor: pointer;
  font-family: var(--app-font-family);
}

.c-hero-box__footer__item__divider {
  margin: 0 5px;
}
</style>
