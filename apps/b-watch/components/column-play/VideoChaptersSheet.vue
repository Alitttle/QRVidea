<template>
  <Teleport :to="teleportTo">
    <Transition :name="transitionName">
      <div
        v-if="open"
        class="chapters-sheet-root"
        :class="{
          'chapters-sheet-root--side': placement === 'right',
          'chapters-sheet-root--in-rotated-stage': stageLocalLayout
        }"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
      >
        <button
          type="button"
          class="chapters-sheet-backdrop"
          :aria-label="t('chaptersCloseSheet')"
          @click="emit('close')"
        />
        <div class="chapters-sheet-panel">
          <div
            v-if="placement === 'bottom'"
            class="chapters-sheet-handle-wrap"
            aria-hidden="true"
          >
            <span class="chapters-sheet-handle" />
          </div>
          <header class="chapters-sheet-header">
            <h2 :id="titleId" class="chapters-sheet-title">{{ t('chaptersSheetTitle') }}</h2>
            <button
              type="button"
              class="chapters-sheet-close"
              :aria-label="t('chaptersClose')"
              @click="emit('close')"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </header>
          <div class="chapters-sheet-body">
            <div v-if="loading" class="chapters-sheet-state">
              <span class="chapters-sheet-spinner" aria-hidden="true" />
              <p>{{ t('chaptersLoading') }}</p>
            </div>
            <div v-else-if="errorMessage" class="chapters-sheet-state chapters-sheet-state--error">
              <p>{{ errorMessage }}</p>
            </div>
            <template v-else>
              <p v-if="introduction" class="chapters-intro">{{ introduction }}</p>
              <p v-if="stateMessage" class="chapters-status-msg">{{ stateMessage }}</p>
              <ul v-if="chapters.length" class="chapters-list" role="list">
                <li v-for="ch in chapters" :key="ch.id" class="chapters-list__item" role="listitem">
                  <button
                    type="button"
                    class="chapters-row"
                    :disabled="!selectable"
                    @click="emit('select', ch)"
                  >
                    <span class="chapters-row__time">{{ formatOutlineTimeDisplay(ch.startTime) }}</span>
                    <span class="chapters-row__main">
                      <span class="chapters-row__title">{{ ch.title || t('unnamedChapter') }}</span>
                      <div
                        v-if="ch.summary?.length"
                        class="chapters-row__summary"
                      >
                        <span
                          v-for="(line, idx) in ch.summary"
                          :key="idx"
                          class="chapters-row__summary-line"
                        >{{ line }}</span>
                      </div>
                    </span>
                  </button>
                </li>
              </ul>
              <p
                v-else-if="status === 'success' && !loading && !errorMessage"
                class="chapters-status-msg chapters-status-msg--muted"
              >
                {{ t('chaptersEmpty') }}
              </p>
            </template>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { VideoOutlineChapter } from '~/apis/videoOutline'
import { formatOutlineTimeDisplay } from '~/utils/outlineTime'

const { t } = useAppI18n()

const props = withDefaults(
  defineProps<{
    open: boolean
    loading?: boolean
    errorMessage?: string | null
    status?: string
    introduction?: string
    chapters?: VideoOutlineChapter[]
    /** 为 false 时列表仅展示，不可跳转（如生成中） */
    selectable?: boolean
    lastError?: string
    /** 底部抽屉（默认）或全屏横屏时右侧滑入 */
    placement?: 'bottom' | 'right'
    /** Teleport 目标，默认挂到 body */
    teleportTo?: string
    /**
     * 为 true 时根层直接套用与横屏全屏舞台相同的 90deg 旋转。
     * 这样即使不依赖父层 transform 传递，在部分 WebView 中也能保持章节面板与视频同向。
     */
    stageLocalLayout?: boolean
  }>(),
  {
    loading: false,
    errorMessage: null,
    status: '',
    introduction: '',
    chapters: () => [],
    selectable: true,
    lastError: '',
    placement: 'bottom',
    teleportTo: 'body',
    stageLocalLayout: false
  }
)

const emit = defineEmits<{
  close: []
  select: [chapter: VideoOutlineChapter]
}>()

const titleId = 'column-play-chapters-sheet-title'

const transitionName = computed(() =>
  props.placement === 'right' ? 'chapters-side' : 'chapters-sheet'
)

const stateMessage = computed(() => {
  if (props.loading || props.errorMessage) return ''
  switch (props.status) {
    case 'disabled':
      return t('chaptersDisabled')
    case 'pending':
      return t('chaptersPending')
    case 'processing':
      return t('chaptersProcessing')
    case 'waiting_srt':
      return t('chaptersWaitingSrt')
    case 'failed':
      return props.lastError || (props.chapters.length ? '' : t('chaptersFailed'))
    default:
      return ''
  }
})
</script>

<style scoped>
.chapters-sheet-root {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  pointer-events: none;
}

.chapters-sheet-root > * {
  pointer-events: auto;
}

.chapters-sheet-root--in-rotated-stage {
  position: fixed !important;
  inset: auto;
  left: 50%;
  top: 50%;
  width: 100vh;
  height: 100vw;
  transform: translate(-50%, -50%) rotate(90deg);
  transform-origin: center center;
  z-index: 340;
}

@supports (width: 100dvh) {
  .chapters-sheet-root--in-rotated-stage {
    width: 100dvh;
    height: 100dvw;
  }
}

.chapters-sheet-root--in-rotated-stage .chapters-sheet-panel {
  max-height: 100%;
  padding-bottom: max(12px, env(safe-area-inset-bottom));
}

.chapters-sheet-backdrop {
  position: absolute;
  inset: 0;
  margin: 0;
  padding: 0;
  border: none;
  background: rgba(10, 10, 12, 0.62);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.chapters-sheet-backdrop:focus-visible {
  outline: 2px solid rgba(255, 220, 180, 0.9);
  outline-offset: -2px;
}

.chapters-sheet-panel {
  position: relative;
  max-height: min(72vh, 560px);
  display: flex;
  flex-direction: column;
  background: color-mix(in oklab, #1e1c18 96%, #3d3428);
  border-radius: 20px 20px 0 0;
  border: 1px solid color-mix(in oklab, #fff 10%, transparent);
  border-bottom: none;
  box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.45);
  padding-bottom: env(safe-area-inset-bottom);
  will-change: transform;
}

.chapters-sheet-root--side {
  flex-direction: row;
  align-items: stretch;
  justify-content: flex-end;
  /* 高于横屏旋转层内视频与进度条，低于页面级退出按钮 */
  z-index: 350;
}

.chapters-sheet-root--side .chapters-sheet-panel {
  max-height: 100%;
  height: 100%;
  width: min(400px, 88vw);
  max-width: min(400px, 88vw);
  border-radius: 20px 0 0 20px;
  border: 1px solid color-mix(in oklab, #fff 10%, transparent);
  border-right: none;
  box-shadow: -12px 0 40px rgba(0, 0, 0, 0.45);
  padding-bottom: env(safe-area-inset-bottom);
  padding-top: env(safe-area-inset-top);
}

.chapters-sheet-handle-wrap {
  display: flex;
  justify-content: center;
  padding: 10px 0 4px;
}

.chapters-sheet-handle {
  width: 36px;
  height: 4px;
  border-radius: 999px;
  background: color-mix(in oklab, #fff 22%, transparent);
}

.chapters-sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 16px 12px;
  border-bottom: 1px solid color-mix(in oklab, #fff 8%, transparent);
}

.chapters-sheet-title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: color-mix(in oklab, #fff 94%, #c4a574);
}

.chapters-sheet-close {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 12px;
  background: color-mix(in oklab, #fff 6%, transparent);
  color: color-mix(in oklab, #fff 88%, transparent);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background 0.15s ease, color 0.15s ease;
}

.chapters-sheet-close:hover {
  background: color-mix(in oklab, #fff 12%, transparent);
  color: #fff;
}

.chapters-sheet-close:focus-visible {
  outline: 2px solid color-mix(in oklab, #e8c48a 80%, #fff);
  outline-offset: 2px;
}

.chapters-sheet-close svg {
  width: 20px;
  height: 20px;
}

.chapters-sheet-body {
  flex: 1;
  min-height: 120px;
  overflow-y: auto;
  padding: 12px 16px 20px;
  -webkit-overflow-scrolling: touch;
}

.chapters-sheet-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 32px 16px;
  text-align: center;
  font-size: 14px;
  line-height: 1.5;
  color: color-mix(in oklab, #fff 72%, transparent);
}

.chapters-sheet-state--error {
  color: color-mix(in oklab, #ffb4a8 85%, #fff);
}

.chapters-sheet-spinner {
  width: 28px;
  height: 28px;
  border: 2px solid color-mix(in oklab, #fff 18%, transparent);
  border-top-color: color-mix(in oklab, #e8c48a 90%, #fff);
  border-radius: 50%;
  animation: chapters-spin 0.75s linear infinite;
}

@keyframes chapters-spin {
  to {
    transform: rotate(360deg);
  }
}

.chapters-intro {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.55;
  color: color-mix(in oklab, #fff 78%, transparent);
}

.chapters-status-msg {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.5;
  color: color-mix(in oklab, #e8c48a 75%, #fff);
}

.chapters-status-msg--muted {
  color: color-mix(in oklab, #fff 58%, transparent);
}

.chapters-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.chapters-row {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 14px;
  text-align: left;
  border: none;
  border-radius: 14px;
  background: color-mix(in oklab, #fff 5%, transparent);
  cursor: pointer;
  transition: background 0.15s ease, transform 0.12s ease;
  -webkit-tap-highlight-color: transparent;
}

.chapters-row:hover:not(:disabled) {
  background: color-mix(in oklab, #fff 10%, transparent);
}

.chapters-row:active:not(:disabled) {
  transform: scale(0.99);
}

.chapters-row:disabled {
  opacity: 0.55;
  cursor: default;
}

.chapters-row:focus-visible {
  outline: 2px solid color-mix(in oklab, #e8c48a 85%, #fff);
  outline-offset: 2px;
}

.chapters-row__time {
  flex-shrink: 0;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: color-mix(in oklab, #e8c48a 70%, #fff);
  padding-top: 2px;
}

.chapters-row__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.chapters-row__title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  color: color-mix(in oklab, #fff 94%, transparent);
}

.chapters-row__summary {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.chapters-row__summary-line {
  display: block;
  font-size: 12px;
  line-height: 1.45;
  color: color-mix(in oklab, #fff 62%, transparent);
}

/* 单层 Transition：遮罩淡入 + 面板自底部滑入（避免嵌套 Transition 进入动画不触发） */
.chapters-sheet-enter-active .chapters-sheet-backdrop,
.chapters-sheet-leave-active .chapters-sheet-backdrop {
  transition: opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.chapters-sheet-enter-from .chapters-sheet-backdrop,
.chapters-sheet-leave-to .chapters-sheet-backdrop {
  opacity: 0;
}

.chapters-sheet-enter-active .chapters-sheet-panel,
.chapters-sheet-leave-active .chapters-sheet-panel {
  transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.chapters-sheet-enter-from .chapters-sheet-panel,
.chapters-sheet-leave-to .chapters-sheet-panel {
  transform: translateY(100%);
}

/* 右侧滑入（横屏全屏内大纲） */
.chapters-side-enter-active .chapters-sheet-backdrop,
.chapters-side-leave-active .chapters-sheet-backdrop {
  transition: opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.chapters-side-enter-from .chapters-sheet-backdrop,
.chapters-side-leave-to .chapters-sheet-backdrop {
  opacity: 0;
}

.chapters-side-enter-active .chapters-sheet-panel,
.chapters-side-leave-active .chapters-sheet-panel {
  transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}

.chapters-side-enter-from .chapters-sheet-panel,
.chapters-side-leave-to .chapters-sheet-panel {
  transform: translateX(100%);
}

@media (prefers-reduced-motion: reduce) {
  .chapters-sheet-spinner {
    animation: none;
    border-top-color: color-mix(in oklab, #e8c48a 90%, #fff);
  }

  .chapters-sheet-enter-active .chapters-sheet-backdrop,
  .chapters-sheet-leave-active .chapters-sheet-backdrop,
  .chapters-sheet-enter-active .chapters-sheet-panel,
  .chapters-sheet-leave-active .chapters-sheet-panel,
  .chapters-side-enter-active .chapters-sheet-backdrop,
  .chapters-side-leave-active .chapters-sheet-backdrop,
  .chapters-side-enter-active .chapters-sheet-panel,
  .chapters-side-leave-active .chapters-sheet-panel {
    transition-duration: 0.01ms;
  }

  .chapters-row {
    transition: none;
  }
}
</style>
