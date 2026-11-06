<template>
  <div ref="rootRef" class="pdf-reader">
    <div class="pdf-header">{{ title || t('relatedDoc') }}</div>

    <!-- 新模版加载态：可见等待（D15）；老模版保持一行小字（视觉语言不变） -->
    <div v-if="pdfLoading && themed" class="pdf-loading-themed">
      <span class="pdf-loading-themed__spinner" />
      <p class="pdf-loading-themed__text">{{ t('pdfLoadingLarge') }}</p>
    </div>
    <div v-else-if="pdfLoading" class="pdf-loading">{{ t('docLoading') }}</div>
    <div v-else-if="pdfError" class="pdf-error">{{ pdfError }}</div>
    <div v-else class="pdf-pages">
      <div
        v-for="(page, index) in pdfPages"
        :key="page.pageNumber"
        :ref="(el) => setPdfPageRef(el, index)"
        class="pdf-page-card"
        @click="emit('open', index)"
      >
        <img
          v-if="page.imageUrl"
          :src="page.imageUrl"
          :alt="t('pdfPageAlt', { page: page.pageNumber })"
          class="pdf-page-image"
        >
        <div v-else class="pdf-page-placeholder">
          {{ t('pdfPageCardLoading', { page: page.pageNumber }) }}
        </div>
      </div>
    </div>

    <!-- 回到顶部：仅单份阅读态存在（阅读器只在 1 份资料时渲染），滚动容器由播放页/页面决定 -->
    <button
      v-if="showBackToTop && !pdfLoading && !previewVisible"
      type="button"
      class="pdf-back-to-top"
      aria-label="回到顶部"
      @click="scrollPdfSectionToTop"
    >
      回到顶部
    </button>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useToast } from '~/composables/useToast'
import { shouldShowPdfBackToTop } from '~/utils/pdfBackToTopVisibility'
import {
  ensurePdfJsLoaded,
  getMaterialCdnBase,
  resolvePdfUrl,
} from '~/utils/pdfMaterialAsset'

const props = withDefaults(
  defineProps<{
    url: string
    title: string
    /** 新模版（主题）加载态呈现；老模版传 false 保持一行小字 */
    themed?: boolean
    /** 内滚区（新模版播放页 .play-scroll-area）；缺省回退最近可滚父级 / window */
    scrollRoot?: HTMLElement | null
    /** 全屏预览打开时隐藏回到顶部 */
    previewVisible?: boolean
  }>(),
  {
    themed: false,
    scrollRoot: null,
    previewVisible: false,
  }
)

const emit = defineEmits<{
  (e: 'open', pageIndex: number): void
}>()

const { t } = useAppI18n()
const toast = useToast()
const runtimeConfig = useRuntimeConfig()

const rootRef = ref<HTMLElement | null>(null)
const pdfLoading = ref(false)
const pdfError = ref('')
const pdfPages = ref<Array<{ pageNumber: number; imageUrl: string }>>([])
const pdfPageRefs = ref<Array<HTMLElement | null>>([])
const showBackToTop = ref(false)

/** 进入 PDF 区块后再向下滚动超过该距离时显示「回到顶部」 */
const BACK_TO_TOP_THRESHOLD_PX = 120
const PDF_DEBUG_TOAST_DURATION = 2600

/** 列表缩略图：限制长边像素与 JPEG，避免大 PDF 多页同时渲染卡死 */
const PDF_LIST_MAX_PIXEL_LONG_SIDE = 2600
const PDF_LIST_JPEG_QUALITY = 0.78
const PDF_LIST_MAX_DPR = 1.5

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- pdf.js 无官方 d.ts
let pdfDoc: any = null
let pdfObserver: IntersectionObserver | null = null
let pdfRenderTail: Promise<void> = Promise.resolve()
let scrollRafId = 0

function getReadableMaterialCdnBase(): string {
  return getMaterialCdnBase({
    isClient: import.meta.client,
    hostname: import.meta.client ? window.location.hostname : '',
    runtimeMaterialCdnBase: (runtimeConfig.public as { materialCdnBase?: string })
      .materialCdnBase,
  })
}

function showPdfDebugStep(
  message: string,
  type: 'info' | 'success' | 'error' = 'info'
) {
  if (!import.meta.client) return
  const text = `[PDF] ${message}`
  if (type === 'success') {
    toast.success(text, PDF_DEBUG_TOAST_DURATION)
    return
  }
  if (type === 'error') {
    toast.error(text, PDF_DEBUG_TOAST_DURATION + 400)
    return
  }
  toast.info(text, PDF_DEBUG_TOAST_DURATION)
}

/* ============================== 回到顶部（D14，迁移到 reader） ============================== */

function getScrollParent(el: HTMLElement | null): HTMLElement | null {
  let current = el?.parentElement ?? null
  while (current) {
    const style = window.getComputedStyle(current)
    const overflowY = style.overflowY
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      current.scrollHeight > current.clientHeight
    ) {
      return current
    }
    current = current.parentElement
  }
  return null
}

function resolveScrollTarget(): HTMLElement | Window {
  if (props.scrollRoot) return props.scrollRoot
  return getScrollParent(rootRef.value) ?? window
}

function getScrollTop(target: HTMLElement | Window): number {
  return target instanceof HTMLElement ? target.scrollTop : window.scrollY
}

/** PDF 区块顶边在「当前滚动容器」坐标系里的 Y（rect 差值换算，避免 offsetParent 影响） */
function getPdfSectionTopInScrollArea(target: HTMLElement | Window): number {
  const el = rootRef.value
  if (!el) return 0
  if (target instanceof HTMLElement) {
    return (
      el.getBoundingClientRect().top -
      target.getBoundingClientRect().top +
      target.scrollTop
    )
  }
  return el.getBoundingClientRect().top + window.scrollY
}

function updateBackToTopVisibility() {
  if (!import.meta.client) return
  if (pdfLoading.value || props.previewVisible) {
    showBackToTop.value = false
    return
  }
  const target = resolveScrollTarget()
  showBackToTop.value = shouldShowPdfBackToTop(
    getScrollTop(target),
    getPdfSectionTopInScrollArea(target),
    BACK_TO_TOP_THRESHOLD_PX
  )
}

function onScroll() {
  if (!import.meta.client) return
  if (scrollRafId) return
  scrollRafId = requestAnimationFrame(() => {
    scrollRafId = 0
    updateBackToTopVisibility()
  })
}

let boundScrollTarget: HTMLElement | Window | null = null

function bindScrollTarget() {
  if (!import.meta.client) return
  const target = resolveScrollTarget()
  if (target === boundScrollTarget) return
  if (boundScrollTarget) {
    boundScrollTarget.removeEventListener('scroll', onScroll)
  }
  boundScrollTarget = target
  target.addEventListener('scroll', onScroll, { passive: true })
  updateBackToTopVisibility()
}

function scrollPdfSectionToTop() {
  const target = resolveScrollTarget()
  const el = rootRef.value
  if (!el) return
  if (target instanceof HTMLElement) {
    target.scrollTo({
      top: Math.max(getPdfSectionTopInScrollArea(target), 0),
      behavior: 'smooth'
    })
  } else {
    window.scrollTo({
      top: Math.max(getPdfSectionTopInScrollArea(target), 0),
      behavior: 'smooth'
    })
  }
  nextTick(() => updateBackToTopVisibility())
}

/* ============================== 逐页渲染 + 懒加载 ============================== */

function setPdfPageRef(el: Element | { $el?: Element } | null, index: number) {
  if (el instanceof HTMLElement) {
    pdfPageRefs.value[index] = el
    return
  }
  const maybeEl = el && '$el' in el ? el.$el : null
  pdfPageRefs.value[index] = maybeEl instanceof HTMLElement ? maybeEl : null
}

function resetPdfState() {
  pdfPages.value = []
  pdfPageRefs.value = []
  pdfError.value = ''
  pdfLoading.value = false
  pdfDoc = null
  pdfRenderTail = Promise.resolve()
  if (pdfObserver) {
    pdfObserver.disconnect()
    pdfObserver = null
  }
}

function getPdfPageCardEl(index: number): HTMLElement | null {
  const fromRef = pdfPageRefs.value[index]
  if (fromRef instanceof HTMLElement) {
    return fromRef
  }
  const fromDom = document.querySelectorAll('.pdf-page-card')[index]
  return fromDom instanceof HTMLElement ? fromDom : null
}

async function renderPdfPage(
  index: number,
  opts?: { force?: boolean }
) {
  const page = pdfPages.value[index]
  if (!page || !pdfDoc) return
  if (page.imageUrl && !opts?.force) return
  if (opts?.force) {
    page.imageUrl = ''
  }

  try {
    const pdfPage = await pdfDoc.getPage(page.pageNumber)
    const cardEl = getPdfPageCardEl(index)
    const targetWidth =
      cardEl?.clientWidth && cardEl.clientWidth > 0
        ? cardEl.clientWidth
        : Math.max(window.innerWidth - 40, 320)
    const baseViewport = pdfPage.getViewport({ scale: 1 })
    let scale = Math.max(targetWidth / baseViewport.width, 0.15)
    let viewport = pdfPage.getViewport({ scale })
    const dpr = Math.min(window.devicePixelRatio || 1, PDF_LIST_MAX_DPR)

    let pixelLong = Math.max(viewport.width * dpr, viewport.height * dpr)
    if (pixelLong > PDF_LIST_MAX_PIXEL_LONG_SIDE) {
      const factor = PDF_LIST_MAX_PIXEL_LONG_SIDE / pixelLong
      scale *= factor
      viewport = pdfPage.getViewport({ scale })
      pixelLong = Math.max(viewport.width * dpr, viewport.height * dpr)
    }

    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    canvas.width = Math.floor(viewport.width * dpr)
    canvas.height = Math.floor(viewport.height * dpr)
    canvas.style.width = `${Math.floor(viewport.width)}px`
    canvas.style.height = `${Math.floor(viewport.height)}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    await pdfPage.render({ canvasContext: ctx, viewport }).promise
    page.imageUrl = canvas.toDataURL('image/jpeg', PDF_LIST_JPEG_QUALITY)
    try {
      pdfPage.cleanup?.()
    } catch {
      /* ignore */
    }
  } catch (error) {
    console.error('渲染PDF页面失败:', error)
  }
}

function schedulePdfRender(index: number) {
  if (!import.meta.client) return
  const page = pdfPages.value[index]
  if (!page || page.imageUrl || !pdfDoc) return
  pdfRenderTail = pdfRenderTail
    .then(async () => {
      const p = pdfPages.value[index]
      if (!p?.imageUrl && pdfDoc) {
        await renderPdfPage(index)
      }
    })
    .catch(() => {})
}

async function initPdfObserver() {
  if (!import.meta.client || !pdfPages.value.length) return
  if (pdfObserver) {
    pdfObserver.disconnect()
  }

  // 不能依赖 pdfPageRefs：v-for 的 ref 回调可能在 nextTick 之后才写回数组，
  // 过早 init 会导致未 observe、后续页永远「加载中」。这里以真实 DOM 为准。
  await nextTick()
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })

  const cards = Array.from(document.querySelectorAll('.pdf-page-card')).filter(
    (n): n is HTMLElement => n instanceof HTMLElement
  )
  const firstCard = cards[0] ?? null
  const scrollRoot = getScrollParent(firstCard)

  pdfObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        const index = Number((entry.target as HTMLElement).dataset.pdfIndex || -1)
        if (index >= 0) {
          schedulePdfRender(index)
        }
      })
    },
    {
      root: scrollRoot,
      // 预取不要太大，否则大 PDF 一次进入观察区的页数过多
      rootMargin: '80px 0px',
      threshold: 0.01
    }
  )

  cards.forEach((el, index) => {
    el.dataset.pdfIndex = String(index)
    pdfObserver?.observe(el)
  })
}

async function loadPdfPages(url?: string) {
  resetPdfState()
  if (!url || !import.meta.client) return
  pdfLoading.value = true
  let step = '开始加载'
  try {
    step = '加载 pdf.js SDK'
    const lib = await ensurePdfJsLoaded(getReadableMaterialCdnBase(), t('pdfJsLoadFailed'))
    if (!lib) throw new Error(t('pdfJsUnavailable'))
    step = '请求 PDF 文档, url:' + url
    const loadedDoc = await lib
      .getDocument({
        url,
        cMapPacked: true,
        // 关闭 Range 分片，走常规整包加载，优先保证移动端稳定
        disableRange: true,
        disableStream: false,
        disableAutoFetch: false
      })
      .promise
    step = '解析文档页数'
    pdfDoc = loadedDoc
    pdfPages.value = Array.from({ length: loadedDoc.numPages }, (_, i) => ({
      pageNumber: i + 1,
      imageUrl: ''
    }))
    // 必须先结束「文档加载中」分支，否则 v-if 不会渲染 .pdf-pages，
    // initPdfObserver 永远拿不到 .pdf-page-card，懒加载会失效。
    pdfLoading.value = false
    await nextTick()
    // 先只渲染第 1 页，再挂观察器并重置队列，避免与其它页的 queue 任务并发抢主线程
    step = '渲染第一页'
    await renderPdfPage(0)
    pdfRenderTail = Promise.resolve()
    step = '挂载懒加载观察器'
    await initPdfObserver()
  } catch (error) {
    console.error('加载PDF失败:', error)
    const detail = error instanceof Error ? error.message : '未知错误'
    showPdfDebugStep(`${step}失败：${detail}`, 'error')
    pdfError.value = `${t('docLoadFailed')}（${step}）`
  } finally {
    pdfLoading.value = false
  }
}

onMounted(() => {
  bindScrollTarget()
  window.addEventListener('resize', updateBackToTopVisibility)
})

onUnmounted(() => {
  if (scrollRafId) {
    cancelAnimationFrame(scrollRafId)
    scrollRafId = 0
  }
  if (boundScrollTarget) {
    boundScrollTarget.removeEventListener('scroll', onScroll)
    boundScrollTarget = null
  }
  window.removeEventListener('resize', updateBackToTopVisibility)
  if (pdfObserver) {
    pdfObserver.disconnect()
    pdfObserver = null
  }
})

watch(
  () => props.url,
  (url) => {
    loadPdfPages(resolvePdfUrl(url, getReadableMaterialCdnBase()))
  },
  { immediate: true }
)

watch(
  () => props.scrollRoot,
  () => {
    nextTick(() => bindScrollTarget())
  }
)

watch(
  () => props.previewVisible,
  () => {
    nextTick(() => updateBackToTopVisibility())
  }
)

watch(
  () => pdfPages.value.length,
  () => {
    nextTick(() => updateBackToTopVisibility())
  }
)
</script>

<style scoped>
.pdf-reader {
  position: relative;
}

.pdf-header {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 10px;
  color: #111;
}

.pdf-loading,
.pdf-error {
  color: #666;
  font-size: 13px;
  padding: 18px 0;
  text-align: center;
}

.pdf-error {
  color: #e5252a;
}

.pdf-pages {
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow: visible !important;
  max-height: none !important;
}

.pdf-page-card {
  width: 100%;
  border-radius: 8px;
  overflow: hidden;
  background: #f3f3f3;
  cursor: pointer;
}

.pdf-page-image {
  width: 100%;
  height: auto;
  display: block;
}

.pdf-page-placeholder {
  width: 100%;
  min-height: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #888;
  font-size: 13px;
}

/* 新模版加载态：居中 spinner + 一行可见文案（D15） */
.pdf-loading-themed {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 160px;
  padding: 24px 0;
  color: var(--col-text-2, #666);
}

.pdf-loading-themed__spinner {
  display: block;
  width: 28px;
  height: 28px;
  border: 3px solid transparent;
  border-top-color: var(--col-accent, #1890ff);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.pdf-loading-themed__text {
  margin: 0;
  font-size: 14px;
  text-align: center;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.pdf-back-to-top {
  position: fixed;
  right: 16px;
  bottom: calc(24px + env(safe-area-inset-bottom));
  z-index: 998;
  padding: 10px 16px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: rgba(0, 0, 0, 0.72);
  border: none;
  border-radius: 22px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.18);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}

.pdf-back-to-top:active {
  background: rgba(0, 0, 0, 0.85);
  transform: scale(0.97);
}

@media (prefers-reduced-motion: reduce) {
  .pdf-loading-themed__spinner {
    animation: none;
  }
}
</style>
