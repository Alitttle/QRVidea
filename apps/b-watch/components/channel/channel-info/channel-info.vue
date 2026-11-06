<template>
  <max-div :outer-style="{ padding: 0 }" :class="$attrs.class">
    <header v-if="channelSetting" class="c-channel-info">
      <div
        class="c-channel-info__content"
        :class="{
          'c-channel-info__content__pc': !isMobile,
          'c-channel-info__content__mobile': isMobile,
        }"
      >
        <div class="c-channel-info__content__left">
          <div v-if="channelSetting.picture" class="c-channel-info__picture">
            <image-render
              :src="channelSetting.picture"
              :alt="channelSetting.classify.classifyName"
            />
          </div>
          <div class="c-channel-info__content__left__text">
            <h3 class="c-channel-info__name">
              {{ channelSetting.classify.classifyName }}
            </h3>
            <description-text
              class="c-channel-info__description"
              :content="channelSetting.description"
              :clamp-lines="100"
              :more-background="channelSetting.brand.pageBackgroundColor"
              prevent-expand-click
              @expand-click="onDescriptionExpandClick"
            />
          </div>
        </div>
        <div class="c-channel-info__content__right">
          <h3>Follow Us</h3>
          <contact-list />
        </div>
      </div>
    </header>
  </max-div>

  <template v-if="canRender">
    <pc-info-dialog v-if="!isMobile" />
    <mobile-info-dialog v-else />
    <pc-wechat-qr-dialog v-if="!isMobile" />
    <mobile-wechat-qr-dialog v-else />
  </template>
</template>

<script setup lang="ts">
import { useChannelSetting } from "../channel-setting/use-channel-setting";
import DescriptionText from "~/components/common/description/index.vue";
import ContactList from "~/components/channel/contact-list/contact-list.vue";
import ImageRender from "~/components/common/image/image-render.vue";
import { emitter, EmitterEvents } from "~/hooks/use-event-emitter";
import { useClientRender } from "~/hooks/use-service";
import MaxDiv from "~/components/max-div/index.vue";
import { PropUtils } from "~/utils/vue-utils/props-utils";

const PcInfoDialog = defineAsyncComponent(
  () => import("./pc-info-dialog.vue"),
);
const MobileInfoDialog = defineAsyncComponent(
  () => import("./mobile-info-dialog.vue"),
);
const PcWechatQrDialog = defineAsyncComponent(
  () => import("~/components/channel/contact-list/pc-wechat-qr-dialog.vue"),
);
const MobileWechatQrDialog = defineAsyncComponent(
  () => import("~/components/channel/contact-list/mobile-wechat-qr-dialog.vue"),
);

const props = defineProps({
  color: PropUtils.string.def("#333"),
});

const { initChannelSetting } = useChannelSetting();
const channelSetting = await initChannelSetting();

const layoutStore = useLayoutStore();
const { layoutResponse } = storeToRefs(layoutStore);

const isMobile = computed(() => layoutResponse.value === LayoutResponse.Mini);

const { canRender } = useClientRender();

function onDescriptionExpandClick() {
  emitter.emit(EmitterEvents.ShowSiteInfoDialog);
}
</script>

<style lang="scss" scoped>
* {
  color: #{v-bind("props.color")};
}

.c-channel-info {
  display: flex;
  font-family: var(--app-font-family);
}

.c-channel-info__description {
  max-width: 546px;
}

.c-channel-info__picture {
  width: 108px;
  height: 108px;
  border-radius: 50%;
  overflow: hidden;
  margin-right: 16px;
  flex-shrink: 0;
  align-self: center;

  img {
    width: 100%;
    height: 100%;
  }
}

.c-channel-info__content {
  flex: 1;
  overflow: hidden;
  padding-top: 6px;
}

.c-channel-info__content__pc {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.c-channel-info__content__left {
  display: flex;
}

.c-channel-info__content__right {
  align-self: self-start;

  h3 {
    margin: 0;
    text-align: end;
  }
}

.c-channel-info__name {
  margin: 0;
  font-size: 20px;
  font-weight: bold;
  line-height: 28px;
  margin-bottom: 4px;
}

.g-layout--large,
.g-layout--middle {
  .c-channel-info {
    display: flex;
    align-items: center;
    border-radius: 32px;
  }
}

.g-layout--mini {
  .c-channel-info {
    align-items: center;
    display: flex;
    flex-direction: column;

    .c-channel-info__content__right {
      justify-self: center;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
  }

  .c-channel-info__picture {
    width: 60px;
    height: 60px;
    margin-right: 12px;
  }

  .c-channel-info__content {
    padding-top: 0;
  }

  .c-channel-info__name {
    font-size: 20px;
    line-height: 28px;
    margin-bottom: 0;
  }
}
</style>
