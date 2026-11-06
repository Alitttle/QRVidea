<template>
  <section
    ref="wrapRef"
    class="c-section-list"
    :class="{
      'c-section-list--mini-concise': miniConcise,
    }"
  >
    <header
      class="c-section-list__header"
      :class="{
        'c-section-list__header--hide-border': hideBorder,
      }"
    >
      <h2
        class="g-multi-truncate"
        :title="title"
        :style="titleStyle"
      >
        {{ title }}
      </h2>

      <url-nuxt-link
        v-if="moreTo"
        class="c-section-list__more"
        :to="moreTo"
        target="_blank"
      >
        {{ moreText || $t("common.more") }}

        <kv-icon-arrow-right />
      </url-nuxt-link>
    </header>

    <tinymce-content>
      <div
        class="c-section-list__header__description"
        v-html="description"
      ></div>
    </tinymce-content>

    <slot :width="width"></slot>
  </section>
</template>

<script setup lang="ts">
import type {
  RouteLocationAsRelativeGeneric,
  RouteLocationAsPathGeneric,
} from "vue-router";
import { KvIconArrowRight } from "~/components/component-icons/map";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import TinymceContent from "~/components/tinymce-content/index.vue";

const props = defineProps({
  title: PropUtils.string,
  description: PropUtils.string.def(""),
  moreTo: PropUtils.object<
    RouteLocationAsRelativeGeneric | RouteLocationAsPathGeneric
  >(),
  moreText: PropUtils.string,
  /** 是否隐藏边框 */
  hideBorder: PropUtils.bool.def(false),
  /** 是否为迷你简洁模式 */
  miniConcise: PropUtils.bool.def(false),
  /** 标题字体 */
  titleFont: PropUtils.string,
  /** 标题颜色 */
  titleColor: PropUtils.string,
  /** 标题字号 */
  titleFontSize: PropUtils.string,
});

const wrapRef = ref<HTMLDivElement>();

const width = ref(0);

function getWidth() {
  width.value = wrapRef.value?.clientWidth || 0;
}

// 标题样式
const titleStyle = computed(() => {
  const styles: Record<string, string> = {};
  if (props.titleFont) {
    styles.fontFamily = props.titleFont;
  }
  if (props.titleColor) {
    styles.color = props.titleColor;
  }
  if (props.titleFontSize) {
    styles.fontSize = props.titleFontSize;
    styles.lineHeight = parseInt(props.titleFontSize) + 12 + 'px';
  }
  return styles;
});

onMounted(() => {
  getWidth();
});
</script>

<style lang="scss">
.c-section-list__header {
  padding-bottom: 4px;
  display: flex;
  align-items: center;
  margin-bottom: 20px;
  font-family: var(--app-font-family);

  &.c-section-list__header--hide-border {
    border-bottom: none;
  }

  h2 {
    --line-clamp: 1;

    margin: 0;
    line-height: 42px;
    font-size: 30px;
    position: relative;
  }
}

.c-section-list__more {
  display: flex;
  text-decoration: none;
  font-family: var(--app-font-family);
  color: var(--brand-color);
  align-items: center;
  margin-left: 24px;
  font-size: 16px;
  white-space: nowrap;

  span {
    display: flex;
    margin-left: 4px;
    font-size: 16px;
  }
}

.g-layout--mini {
  h2 {
    font-size: 24px;
    line-height: 32px;
  }

  .c-section-list__header {
    margin-bottom: 12px;
  }

  .c-section-list__more {
    font-size: 12px;
    margin-left: auto;
  }

  .c-section-list--mini-concise {
    .c-section-list__header {
      border: none;

      h2 {
        &::after {
          display: none;
        }
      }
    }
  }

  .c-section-list__header__description {
    font-size: 12px;
    font-weight: normal;
    line-height: 18px;
    padding: 0;
    margin-bottom: 20px;
  }
}

.c-section-list__header__description {
  margin-top: 12px;
  font-size: 14px;
  font-weight: normal;
  line-height: 22px;
  margin-bottom: 20px;
  font-family: var(--app-font-family);
}
</style>
