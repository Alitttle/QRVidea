<template>
  <div
    v-if="!isKingswayDomain"
    class="c-channel-header"
    :style="{ background }"
  >
    <div class="c-channel-header__content">
      <url-nuxt-link
        v-if="brandLogo"
        class="c-channel-header__logo"
        aria-label="Home"
        :to="{
          name: RouterName.HomePage,
        }"
        target="_blank"
      >
        <image-render
          :src="brandLogo"
          :height="38"
          alt="logo"
          :loading="LoadingAction.eager"
          :fetch-priority="FetchPriority.high"
        />
      </url-nuxt-link>

      <pc-navigation v-if="!isMobile" />

      <!-- 右侧内容 -->
      <div style="margin-left: auto"></div>

      <pc-lang-select v-if="showLangSwitch" />

      <mobile-navigation v-if="isMobile" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { FetchPriority, LoadingAction } from "~/components/common/image/types";
import ImageRender from "~/components/common/image/image-render.vue";
import PcLangSelect from "~/components/common/lang-switch/pc-lang-select.vue";
import PcNavigation from "~/components/navigation/pc-navigation.vue";
import MobileNavigation from "~/components/navigation/mobile-navigation.vue";
import { RouterName } from "~/router/router-name";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import { useLocation } from "~/hooks/use-location";

defineProps({
  /** 背景色 */
  background: PropUtils.string.def("#fff"),
  /** 是否显示语言切换 */
  showLangSwitch: PropUtils.bool.def(false),
});

const brandStore = useBrandStore();
const { brandLogo } = storeToRefs(brandStore);

const browserStore = useBrowserStore();
const { isMobile } = storeToRefs(browserStore);

const { isCname } = useLocation();

const isKingswayDomain = computed(() => !isCname());
</script>

<style lang="scss">
.c-channel-header {
  width: 100%;
  position: fixed;
  top: 0;
  left: 0;
  z-index: 300;
  box-shadow: 0 4px 5px 0 rgb(0 0 0 / 10%);
}

.c-channel-header__content {
  height: 70px;
  padding: 0 40px;
  display: flex;
  align-items: center;
  max-width: 1440px;
  margin: 0 auto;
}

.c-channel-header__logo {
  margin-right: 24px;

  img {
    vertical-align: middle;
    height: 38px;
  }
}

.c-channel-header__home {
  padding: 10px 16px;
  line-height: 19px;
  font-size: 16px;
  text-decoration: none;
  font-weight: 500;
  color: var(--primary-text-color);

  &:hover {
    color: var(--brand-color);
  }
}

.g-layout--mini {
  .c-channel-header {
    background: none;
  }

  .c-channel-header__content {
    height: 60px;
    padding: 0 16px;
  }

  .c-channel-header__logo {
    margin-right: 2px;
  }

  .c-channel-header__logo img {
    height: 22px;
  }
}
</style>
