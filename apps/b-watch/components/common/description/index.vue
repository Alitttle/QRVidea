<template>
  <div
    v-if="content"
    ref="descriptionRef"
    class="c-description"
    :class="{
      'c-description--expand': isExpand,
    }"
    :style="rootStyle"
  >
    <div ref="contentRef" class="c-description__content" :style="contentStyle">
      <!-- 用 div 承接 v-html：简介为富文本 HTML（含块级标签），
           若改用 p 标签承接会在 SSR 产出非法嵌套，浏览器解析后简介丢失 -->
      <div ref="htmlRef" class="c-description__html" v-html="formattedContent"></div>
      <span
        v-if="isMultiLineClamp"
        class="c-description__btn"
        :style="moreStyle"
        @click="toggerExpand"
      >
        {{ t(`common.${isExpand ? "hide" : "more"}`) }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { PropUtils } from "~/utils/vue-utils/props-utils";
import { convertNewlinesToBr } from "~/utils";
import { useWindowResize } from "~/hooks/use-window/use-window-resize";
import { emitFunc } from "~/utils/vue-utils/emit-utils";

const props = defineProps({
  /** html 内容 */
  content: PropUtils.string.isRequired,
  /** 截断行数 */
  clampLines: PropUtils.number.def(2),
  /** 展开按钮样式 */
  moreBackground: PropUtils.string.def("#fff"),
  /** 拦截展开点击 */
  preventExpandClick: PropUtils.bool.def(false),
});

const emit = defineEmits({
  /** 展开按钮点击 */
  "expand-click": emitFunc<void>(),
});

const { t } = useI18n();

const descriptionRef = ref<HTMLDivElement>();
const contentRef = ref<HTMLDivElement>();
const htmlRef = ref<HTMLDivElement>();

/** 当前是否多行截断 */
const isMultiLineClamp = ref(false);

/** 是否展开 */
const isExpand = ref(false);

/** 格式化后的内容 */
const formattedContent = computed(() => {
  return isExpand.value ? convertNewlinesToBr(props.content) : props.content;
});

/** 根元素样式 */
const rootStyle = computed(() => ({
  "--clamp-lines": props.clampLines,
}));

/** 内容样式 */
const contentStyle = computed(() => {
  let styles: Record<string, string> = {};
  if (!isExpand.value) {
    styles = {
      display: "-webkit-box",
      "-webkit-box-orient": "vertical",
      "-webkit-line-clamp": "var(--clamp-lines)",
      overflow: "hidden",
    };
  }

  return styles;
});

const moreStyle = computed(() => {
  return {
    background: `linear-gradient(90deg,hsl(0deg 0% 100% / 0%), ${props.moreBackground} 20%)`,
  };
});

/** 切换展开状态 */
function toggerExpand(event: Event) {
  event.stopPropagation();
  if (!isExpand.value && props.preventExpandClick) {
    emit("expand-click");
    return;
  }

  isExpand.value = !isExpand.value;

  if (!isExpand.value) {
    nextTick(() => {
      computedIsMultiLineClamp();
    });
  }
}

/** 计算是否过长 */
function computedIsMultiLineClamp() {
  if (!contentRef.value) return;

  const contentElem = contentRef.value;
  nextTick(() => {
    // 计算实际内容高度是否超过显示高度
    const lineHeight = parseInt(getComputedStyle(contentElem).lineHeight);
    const maxHeight = lineHeight * props.clampLines;
    isMultiLineClamp.value = contentElem.scrollHeight > maxHeight;
  });
}

// 监听窗口大小变化
useWindowResize(() => {
  if (isExpand.value) return;
  computedIsMultiLineClamp();
});

// 监听内容变化
watch(
  () => props.content,
  () => {
    nextTick(() => {
      computedIsMultiLineClamp();
    });
  },
);

onMounted(() => {
  computedIsMultiLineClamp();
});
</script>

<style lang="scss">
.c-description {
  --line-height: 22px;

  position: relative;
  font-size: 14px;
  line-height: var(--line-height);

  p {
    margin: 0;
    display: inline;
    opacity: 0.6;
  }

  .c-description__html {
    display: inline;
    opacity: 0.6;
  }

  .c-description__html p {
    margin: 0;
    display: inline;
    opacity: 1;
  }
}

.c-description__content {
  position: relative;
  word-break: break-word;

  img {
    max-width: 100%;
  }
}

.c-description__btn {
  padding-left: 16px;
  color: #5c00cb;
  cursor: pointer;
  user-select: none;
  position: absolute;
  right: 0;
  bottom: 0;
  background: linear-gradient(90deg, hsl(0deg 0% 100% / 0%), #fff 30%);
}

.c-description--expand {
  .c-description__btn {
    position: relative;
    background: none !important;
    padding-left: 8px;
  }
}

.g-layout--mini {
  .c-description {
    font-size: 12px;

    --line-height: 17px;
  }
}
</style>
