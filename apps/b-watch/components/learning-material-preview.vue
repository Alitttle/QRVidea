<template>
  <div v-if="visible" class="pdf-preview-mask">
    <div class="pdf-preview-header">
      <button type="button" class="pdf-preview-close" @click="emit('close')">
        ×
      </button>
      <span class="pdf-preview-title">{{ title || t('pdfPreviewTitle') }}</span>
      <span class="pdf-preview-page-indicator">
        {{ previewPageIndex + 1 }} / {{ pageCount }}
      </span>
      <span class="pdf-preview-zoom-indicator">
        {{ Math.round(zoom * 100) }}%
      </span>
    </div>
    <div
      ref="bodyRef"
      class="pdf-preview-body"
      @touchstart.passive="onTouchStart"
      @touchmove="onTouchMove"
      @touchend.passive="onTouchEnd"
      @touchcancel="onTouchCancel"
    >
      <div
        class="pdf-preview-canvas-wrap"
        :style="{ transform: `scale(${pinchLiveScale})` }"
      >
        <canvas ref="canvasRef" class="pdf-preview-canvas" />
      </div>
      <div v-if="rendering" class="pdf-preview-loading">
        {{ t('pdfPreviewPageLoading') }}
      </div>
      <div v-if="loadError" class="pdf-preview-error">{{ loadError }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { resolvePdfPinchZoom, resolvePdfSwipeStep } from '~/utils/pdfPreviewSwipe'
import {
  ensurePdfJsLoaded,
  getMaterialCdnBase,
  resolvePdfUrl,
} from '~/utils/pdfMaterialAsset'

const props = withDefaults(
  defineProps<{
    /** 是否展示全屏预览 */
    visible: boolean
    /** 资料地址 */
    url: string
    /** 资料标题（顶部展示） */
    title: string
    /** 打开时定位到第几页（从 0 开始） */
    initialPage?: number
  }>(),
  {
    initialPage: 0
  }
)

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { t } = useAppI18n()
const runtimeConfig = useRuntimeConfig()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const bodyRef = ref<HTMLElement | null>(null)

const pageCount = ref(0)
const previewPageIndex = ref(0)
const zoom = ref(1)
const rendering = ref(false)
const loadError = ref('')

const touchStart = ref<{ x: number; y: number; at: number } | null>(null)
const pinchStartDistance = ref(0)
const pinchStartZoom = ref(1)
const pinching = ref(false)
const pinchPendingZoom = ref(1)
const pinchLiveScale = ref(1)

/** 全屏预览略放宽 */
const PDF_PREVIEW_MAX_PIXEL_LONG_SIDE = 5200
const PDF_PREVIEW_MAX_DPR = 2
const PDF_PREVIEW_MIN_ZOOM = 1
const PDF_PREVIEW_MAX_ZOOM = 5
/** 单次 Range 请求块大小（字节）；需源站支持 206，OSS 已验证可用 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- pdf.js 无官方 d.ts
let pdfjsLib: any = null
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- pdf.js 无官方 d.ts
let pdfDoc: any = null
let renderToken = 0

function getReadableMaterialCdnBase(): string {
  return getMaterialCdnBase({
    isClient: import.meta.client,
    hostname: import.meta.client ? window.location.hostname : '',
    runtimeMaterialCdnBase: (runtimeConfig.public as { materialCdnBase?: string })
      .materialCdnBase,
  })
}

function resetState() {
  pdfDoc = null
  pageCount.value = 0
  previewPageIndex.value = 0
  zoom.value = 1
  rendering.value = false
  loadError.value = ''
  touchStart.value = null
  pinchStartDistance.value = 0
  pinching.value = false
  pinchLiveScale.value = 1
}

async function loadDocument() {
  if (!import.meta.client || !props.url) return
  loadError.value = ''
  try {
    pdfjsLib = await ensurePdfJsLoaded(
      getReadableMaterialCdnBase(),
      t('pdfJsLoadFailed')
    )
    if (!pdfjsLib) throw new Error(t('pdfJsUnavailable'))
    pdfDoc = await pdfjsLib
      .getDocument({
        url: resolvePdfUrl(props.url, getReadableMaterialCdnBase()),
        cMapPacked: true,
        // 与逐页阅读同一加载链路（整包加载，移动端稳定）
        disableRange: true,
        disableStream: false,
        disableAutoFetch: false
      })
      .promise
    pageCount.value = pdfDoc.numPages
    previewPageIndex.value = Math.min(
      Math.max(props.initialPage, 0),
      Math.max(pageCount.value - 1, 0)
    )
    await nextTick()
    await renderPreviewCanvas(previewPageIndex.value)
  } catch (error) {
    console.error('加载PDF预览失败:', error)
    loadError.value = t('docLoadFailed')
  }
}

async function renderPreviewCanvas(index: number) {
  if (!import.meta.client || !pdfDoc) return
  const canvas = canvasRef.value
  if (!canvas) return
  const pageNumber = index + 1
  if (pageNumber < 1 || pageNumber > pageCount.value) return

  const token = ++renderToken
  rendering.value = true
  try {
    const pdfPage = await pdfDoc.getPage(pageNumber)
    if (token !== renderToken) return

    const bodyEl = bodyRef.value
    const containerWidth =
      bodyEl?.clientWidth && bodyEl.clientWidth > 0
        ? bodyEl.clientWidth - 20
        : Math.max(window.innerWidth - 24, 320)
    const baseViewport = pdfPage.getViewport({ scale: 1 })
    const fitScale = Math.max(containerWidth / baseViewport.width, 0.15)
    let scale = fitScale * zoom.value
    let viewport = pdfPage.getViewport({ scale })
    const dpr = Math.min(window.devicePixelRatio || 1, PDF_PREVIEW_MAX_DPR)
    const maxLong =
      PDF_PREVIEW_MAX_PIXEL_LONG_SIDE *
      Math.min(Math.max(zoom.value, 1), 2)
    const pixelLong = Math.max(viewport.width * dpr, viewport.height * dpr)
    if (pixelLong > maxLong) {
      const factor = maxLong / pixelLong
      scale *= factor
      viewport = pdfPage.getViewport({ scale })
    }

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    canvas.width = Math.floor(viewport.width * dpr)
    canvas.height = Math.floor(viewport.height * dpr)
    canvas.style.width = `${Math.floor(viewport.width)}px`
    canvas.style.height = `${Math.floor(viewport.height)}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    await pdfPage.render({ canvasContext: ctx, viewport }).promise
    try {
      pdfPage.cleanup?.()
    } catch {
      /* ignore */
    }
  } catch (error) {
    console.error('渲染PDF预览失败:', error)
  } finally {
    if (token === renderToken) {
      rendering.value = false
    }
  }
}

function goPreviewPage(step: 1 | -1) {
  const target = previewPageIndex.value + step
  if (target < 0 || target >= pageCount.value) return
  previewPageIndex.value = target
  renderPreviewCanvas(target)
}

function getTouchDistance(touches: TouchList): number {
  if (touches.length < 2) return 0
  const a = touches[0]
  const b = touches[1]
  if (!a || !b) return 0
  const dx = a.clientX - b.clientX
  const dy = a.clientY - b.clientY
  return Math.hypot(dx, dy)
}

function onTouchStart(event: TouchEvent) {
  if (event.touches.length === 2) {
    const distance = getTouchDistance(event.touches)
    if (distance > 0) {
      pinching.value = true
      pinchStartDistance.value = distance
      pinchStartZoom.value = zoom.value
      pinchPendingZoom.value = zoom.value
      pinchLiveScale.value = 1
    }
    touchStart.value = null
    return
  }
  if (event.touches.length !== 1) {
    touchStart.value = null
    return
  }
  const touch = event.touches[0]
  if (!touch) {
    touchStart.value = null
    return
  }
  touchStart.value = {
    x: touch.clientX,
    y: touch.clientY,
    at: Date.now()
  }
}

function onTouchMove(event: TouchEvent) {
  if (event.touches.length !== 2 || !pinching.value) return
  const currentDistance = getTouchDistance(event.touches)
  if (currentDistance <= 0 || pinchStartDistance.value <= 0) return
  const nextZoom = resolvePdfPinchZoom({
    startZoom: pinchStartZoom.value,
    startDistance: pinchStartDistance.value,
    currentDistance,
    minZoom: PDF_PREVIEW_MIN_ZOOM,
    maxZoom: PDF_PREVIEW_MAX_ZOOM
  })
  if (Math.abs(nextZoom - pinchPendingZoom.value) < 0.001) return
  event.preventDefault()
  pinchPendingZoom.value = nextZoom
  pinchLiveScale.value = nextZoom / Math.max(pinchStartZoom.value, 0.01)
}

function onTouchEnd(event: TouchEvent) {
  if (pinching.value) {
    if (event.touches.length < 2) {
      pinching.value = false
      pinchStartDistance.value = 0
      const finalZoom = pinchPendingZoom.value
      pinchLiveScale.value = 1
      if (Math.abs(finalZoom - zoom.value) >= 0.001) {
        zoom.value = finalZoom
        renderPreviewCanvas(previewPageIndex.value)
      }
    }
    return
  }
  const start = touchStart.value
  touchStart.value = null
  if (!start || event.changedTouches.length === 0) return
  const touch = event.changedTouches[0]
  if (!touch) return
  const step = resolvePdfSwipeStep({
    deltaX: touch.clientX - start.x,
    deltaY: touch.clientY - start.y,
    durationMs: Date.now() - start.at,
    zoom: zoom.value,
    currentPageIndex: previewPageIndex.value,
    pageCount: pageCount.value
  })
  if (step !== 0) {
    goPreviewPage(step)
  }
}

function onTouchCancel() {
  touchStart.value = null
  pinchStartDistance.value = 0
  pinching.value = false
  pinchLiveScale.value = 1
}

function preventPagePinchZoom(event: TouchEvent) {
  if (event.touches.length > 1) {
    event.preventDefault()
  }
}

function preventPageIosGesture(event: Event) {
  event.preventDefault()
}

onMounted(() => {
  document.addEventListener('touchmove', preventPagePinchZoom, { passive: false })
  document.addEventListener('gesturestart', preventPageIosGesture)
  document.addEventListener('gesturechange', preventPageIosGesture)
  document.addEventListener('gestureend', preventPageIosGesture)
})

onUnmounted(() => {
  document.removeEventListener('touchmove', preventPagePinchZoom)
  document.removeEventListener('gesturestart', preventPageIosGesture)
  document.removeEventListener('gesturechange', preventPageIosGesture)
  document.removeEventListener('gestureend', preventPageIosGesture)
})

watch(
  () => props.visible,
  async (visible) => {
    if (visible) {
      resetState()
      await loadDocument()
    } else {
      resetState()
    }
  },
  { immediate: true }
)
</script>

<style scoped>
.pdf-preview-mask {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: #101010;
  display: flex;
  flex-direction: column;
}

.pdf-preview-header {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #fff;
  padding: 10px 12px;
  background: #1b1b1b;
}

.pdf-preview-close {
  width: 36px;
  height: 36px;
  border: none;
  background: transparent;
  color: #fff;
  font-size: 24px;
}

.pdf-preview-title {
  flex: 1;
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pdf-preview-page-indicator {
  font-size: 13px;
  color: #cfcfcf;
  flex-shrink: 0;
  margin-left: 8px;
}

.pdf-preview-zoom-indicator {
  font-size: 13px;
  color: #cfcfcf;
  flex-shrink: 0;
  margin-left: 6px;
}

.pdf-preview-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  position: relative;
  padding: 10px 10px calc(10px + env(safe-area-inset-bottom));
}

.pdf-preview-canvas-wrap {
  margin: 0 auto;
  width: fit-content;
  display: flex;
  min-height: 100%;
  align-items: center;
  justify-content: flex-start;
  transform-origin: left top;
  will-change: transform;
}

.pdf-preview-canvas {
  display: block;
  margin: 0;
  max-width: none;
}

.pdf-preview-loading {
  color: #ccc;
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  padding: 6px 10px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.55);
}

.pdf-preview-error {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: #e5252a;
  font-size: 14px;
}

@media (max-width: 768px) {
  .pdf-preview-zoom-indicator {
    margin-left: 4px;
  }
}
</style>
