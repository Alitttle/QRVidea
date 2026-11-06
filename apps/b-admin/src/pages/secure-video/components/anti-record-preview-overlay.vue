<template>
  <div class="anti-record-overlay">
    <div
      v-if="state.kind === 'watermark'"
      ref="boxRef"
      class="anti-record-watermark"
      :style="watermarkOverlayStyle"
    >
      <span
        v-for="n in tileCount"
        :key="n"
        class="anti-record-watermark-cell"
        :style="watermarkCellStyle"
      >
        <span
          class="anti-record-watermark-text"
          :style="{ transform: `rotate(-${WATERMARK_ANGLE_DEG}deg)` }"
        >
          {{ state.content }}
        </span>
      </span>
    </div>
    <div v-else-if="state.kind === 'marquee'" class="anti-record-marquee-layer">
      <div
        v-for="(item, idx) in state.marqueeItems"
        :key="idx"
        class="anti-record-marquee"
        :class="'anti-record-marquee--' + state.showMode"
        :style="marqueeItemStyle(item.top)"
      >
        {{ state.content }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import {
  FLICKER_VISIBLE_PERCENT,
  MARQUEE_ROLL_TRANSLATE_X,
  WATERMARK_ANGLE_DEG,
  WATERMARK_COLOR,
  WATERMARK_FONT_FAMILY,
  watermarkTileGrid,
  type AntiRecordPreviewState
} from '../utils/anti-record-preview';

const props = defineProps<{
  state: AntiRecordPreviewState;
}>();

const boxRef = ref<HTMLElement | null>(null);
const tileCount = ref(12);
const cellWidth = ref(80);
const cellHeight = ref(48);
let resizeObserver: ResizeObserver | null = null;
let rollStyleEl: HTMLStyleElement | null = null;
const animName = `anti-record-roll-${Math.random().toString(36).slice(2, 10)}`;

function syncWatermarkTiles() {
  const box = boxRef.value;
  if (!box || props.state.kind !== 'watermark') {
    return;
  }
  const fontSize = parseFloat(props.state.watermarkFontSize) || 16;
  const grid = watermarkTileGrid(
    box.clientWidth || 1,
    box.clientHeight || 1,
    props.state.content,
    fontSize
  );
  tileCount.value = grid.count;
  cellWidth.value = grid.cellWidth;
  cellHeight.value = grid.cellHeight;
}

const watermarkOverlayStyle = computed(() => ({
  opacity: String(props.state.watermarkOpacity),
  color: WATERMARK_COLOR,
  fontFamily: WATERMARK_FONT_FAMILY,
  fontSize: props.state.watermarkFontSize
}));

const watermarkCellStyle = computed(() => ({
  width: `${cellWidth.value}px`,
  height: `${cellHeight.value}px`
}));

const rollKeyframes = computed(() => {
  const end = props.state.rollEndPercent;
  return `@keyframes ${animName}{0%{transform:translateX(0)} ${end}%{transform:translateX(${MARQUEE_ROLL_TRANSLATE_X})} 100%{transform:translateX(${MARQUEE_ROLL_TRANSLATE_X})}}`;
});

function marqueeItemStyle(top: string) {
  const preview = props.state;
  const style: Record<string, string> = {
    top,
    fontSize: preview.fontSize,
    color: preview.color,
    opacity: String(preview.opacity),
    animationDuration: preview.animationDuration,
    '--mq-opacity': String(preview.opacity),
    '--mq-visible': `${FLICKER_VISIBLE_PERCENT}%`
  };
  if (preview.showMode === 'roll') {
    style.animationName = animName;
  }
  return style;
}

watch(
  rollKeyframes,
  (css) => {
    if (typeof document === 'undefined') {
      return;
    }
    if (!rollStyleEl) {
      rollStyleEl = document.createElement('style');
      document.head.appendChild(rollStyleEl);
    }
    rollStyleEl.textContent = css;
  },
  { immediate: true }
);

watch(boxRef, (el, prev) => {
  if (typeof ResizeObserver === 'undefined') {
    syncWatermarkTiles();
    return;
  }
  if (!resizeObserver) {
    resizeObserver = new ResizeObserver(() => {
      syncWatermarkTiles();
    });
  }
  if (prev) {
    resizeObserver.unobserve(prev);
  }
  if (el) {
    resizeObserver.observe(el);
    syncWatermarkTiles();
  }
});

watch(
  () => [
    props.state.kind,
    props.state.content,
    props.state.watermarkFontSize,
    props.state.device
  ],
  () => {
    syncWatermarkTiles();
  }
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  rollStyleEl?.parentNode?.removeChild(rollStyleEl);
  rollStyleEl = null;
});
</script>

<style scoped lang="scss">
.anti-record-overlay,
.anti-record-watermark,
.anti-record-marquee-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 3;
}

.anti-record-watermark {
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  overflow: hidden;
  font-weight: normal;
}

.anti-record-watermark-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  overflow: visible;
}

.anti-record-watermark-text {
  white-space: nowrap;
  text-shadow: 0 0 2px #FFFFFF;
}

.anti-record-marquee {
  position: absolute;
  left: 100%;
  white-space: nowrap;
  pointer-events: none;
  z-index: 3;
  animation-timing-function: linear;
  animation-iteration-count: infinite;

  &--flicker {
    left: 50%;
    transform: translateX(-50%);
    animation-name: anti-record-flicker;
    animation-timing-function: step-end;
  }
}

@keyframes anti-record-flicker {
  0%,
  60% {
    opacity: var(--mq-opacity, 0.8);
  }
  60.01%,
  100% {
    opacity: 0;
  }
}
</style>
