<template>
  <div
    class="c-hero-box__text"
    :style="textPadding"
    :class="{
      'c-hero-box__text--100':
        (channelBox.setting as any)?.boxTitlePosition === TitlePosition.Top,
    }"
  >
    <!-- hero-box才是h1标签 -->
    <h1
      v-if="channelBox.type === ChannelBoxType.HeroBox"
      class="c-hero-box__title"
      :style="titleStyle"
    >
      {{ setting.boxTitle }}
    </h1>
    <h2 v-else class="c-hero-box__title" :style="titleStyle">
      {{ setting.boxTitle }}
    </h2>
    <!-- 描述 -->
    <tinymce-content>
      <div
        class="c-hero-box__description"
        v-html="setting.boxDescription"
      ></div>
    </tinymce-content>
    <!-- cta按钮 -->
    <div v-if="setting.isOpenCTA && setting.ctaText" class="c-hero-box__cta">
      <button
        class="c-hero-box__cta-botton"
        :style="ctaStyle"
        @click="emit('cta-click')"
      >
        {{ setting.ctaText }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import TinymceContent from "~/components/tinymce-content/index.vue";
import type { ChannelBoxInfo } from "~/interface/brand-channel";
import {
  type HeroBoxSetting,
  ChannelBoxType,
  TitlePosition,
} from "~/interface/box-type";
import { PropUtils } from "~/utils/vue-utils/props-utils";

const props = defineProps({
  channelBox: PropUtils.object<ChannelBoxInfo>().isRequired,
  textPadding: PropUtils.object<Record<string, string | number>>().isRequired,
  ctaStyle: PropUtils.object<Record<string, string | number>>().isRequired,
});

const emit = defineEmits(["cta-click"]);

const setting = computed(() => props.channelBox.setting as HeroBoxSetting);

// 标题样式
const titleStyle = computed(() => {
  const styles: Record<string, string> = {};
  if (setting.value.boxTitleFont) {
    styles.fontFamily = setting.value.boxTitleFont;
  }
  if (setting.value.boxTitleColor) {
    styles.color = setting.value.boxTitleColor;
  }
  if (setting.value.boxTitleFontSize) {
    styles.fontSize = setting.value.boxTitleFontSize;
    // 行高比字体大小多12px
    styles.lineHeight = parseInt(setting.value.boxTitleFontSize) + 12 + 'px';
  }
  return styles;
});
</script>

<style lang="scss" scoped>
.c-hero-box__text {
  flex: 1;
  font-family: var(--app-font-family);

  :deep(img) {
    max-width: 100% !important;
    height: auto;
  }

  .c-hero-box__content--center & {
    max-width: 100%;
  }
}

// 标题
.c-hero-box__title {
  color: #100146;
  font-weight: 700;
}

h1 {
  margin: 0;
  font-size: 36px;
  line-height: 48px;
}

h2 {
  margin: 0;
  font-size: 30px;
  line-height: 42px;
}

// CTA 按钮
.c-hero-box__cta {
  width: 100%;
  margin-top: 48px;

  .c-hero-box__cta-botton {
    border: none;
    cursor: pointer;
    padding: 0 25px;

    // 溢出部分省略号， 一行
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.g-layout--large,
.g-layout--middle {
  .c-hero-box__text {
    max-width: 50%;
  }

  // 描述
  .c-hero-box__description {
    :deep(p) {
      font-size: 18px;
      font-weight: 500;
      line-height: 26px;
    }
  }

  // CTA按钮
  .c-hero-box__cta-botton {
    max-width: 358px;
    height: 36px;
    border-radius: 24px;
    font-size: 16px;
    font-weight: 700;
    line-height: 24px;
  }
}

.g-layout--mini {
  .c-hero-box__description {
    :deep(p) {
      font-size: 14px;
      font-weight: 500;
      line-height: 22px;
    }
  }

  // CTA按钮
  .c-hero-box__cta-botton {
    width: 196px;
    height: 36px;
    border-radius: 24px;
    font-size: 16px;
    font-weight: 700;
    line-height: 24px;
  }
}

.c-hero-box__text--100 {
  max-width: 100% !important;
}
</style>
