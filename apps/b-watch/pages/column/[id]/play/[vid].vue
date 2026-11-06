<template>
  <div
    class="video-play-page"
    :class="{ 'video-play-page--themed': !isLegacyTheme }"
    :data-theme="themeAttr"
  >
    <!-- 视频播放器容器 -->
    <div class="player-container">
      <div ref="playerContainerRef" class="player-wrapper" />
      <VideoWatermark :watermark="playerWatermark" />
    </div>

    <!-- 视频信息（旧版滑动模版） -->
    <div v-if="isLegacyTheme" class="video-info">
      <div class="video-info-content">
        <h1 class="video-title">{{ video?.title || '-' }}</h1>
        <div class="video-description">
          <SafeHtml v-if="video?.intro" :html="video.intro" />
          <p v-else>-</p>
        </div>
        <div class="video-date">{{ video?.updateTime || '2025-10-22' }}</div>
      </div>
    </div>

    <div v-if="isLegacyTheme" class="pdf-section">
      <LearningMaterialPanel :items="learningMaterials" :themed="false" />
    </div>

    <ColumnInlineBody
      v-else
      :column-title="columnDetail?.columnName || ''"
      :column-intro="columnDetail?.columnIntro || ''"
      :column-desc-html="columnDetail?.columnDesc || ''"
      :videos="videoList"
      :active-tab="playActiveTab"
      show-pdf-tab
      :current-video-id="videoId"
      :loading-more="isLoadingMoreVideos"
      :has-more="hasMoreVideos"
      @update:active-tab="playActiveTab = $event"
      @select-video="playVideo"
    >
      <template #pdf>
        <LearningMaterialPanel :items="learningMaterials" :themed="true" />
      </template>
    </ColumnInlineBody>

    <!-- 右侧悬浮控制栏（可拖拽） -->
    <div 
      ref="videoControlsRef"
      class="video-controls"
      :style="{ left: controlsPosition.x + 'px', top: controlsPosition.y + 'px' }"
      @mousedown="startDrag"
      @touchstart="startDrag"
    >
      <button 
        class="control-btn" 
        :disabled="!hasPrevVideo"
        @click.stop="playPrevVideo"
      >
        <svg class="control-btn__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M5 15l7-7 7 7" />
        </svg>
        <span class="sr-only">{{ t('prevVideoAlt') }}</span>
      </button>
      <button
        v-if="isLegacyTheme"
        class="control-btn"
        @click.stop="showVideoList = true"
      >
        <svg class="control-btn__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        <span class="sr-only">{{ t('menuAlt') }}</span>
      </button>
      <button 
        class="control-btn" 
        :disabled="!hasNextVideo"
        @click.stop="playNextVideo"
      >
        <svg class="control-btn__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
        <span class="sr-only">{{ t('nextVideoAlt') }}</span>
      </button>
    </div>

    <!-- 视频列表弹窗 -->
    <div v-if="showVideoList" class="video-list-modal" @click="showVideoList = false">
      <div class="video-list-content" @click.stop>
        <div class="video-list-header">
          <h3 class="video-list-title">{{ t('videoListTitle') }}</h3>
          <button class="video-list-close" @click="showVideoList = false">×</button>
        </div>
        <div class="video-list-body" @scroll="handleVideoListScroll">
          <div 
            v-for="(item, index) in videoList" 
            :key="item.id" 
            class="video-list-item"
            :class="{ active: item.id === videoId }"
            @click="playVideo(item)"
          >
            <div class="video-list-item-index">{{ index + 1 }}</div>
            <div class="video-list-item-info">
              <div class="video-list-item-title">{{ item.title }}</div>
              <div class="video-list-item-meta">
                <span v-if="item.duration">{{ item.duration }}</span>
                <span v-if="item.updateTime">{{ item.updateTime }}</span>
              </div>
            </div>
            <div v-if="item.id === videoId" class="video-list-item-playing">{{ t('nowPlaying') }}</div>
          </div>
          <!-- 加载更多提示 -->
          <div v-if="isLoadingMoreVideos" class="video-list-loading">
            {{ t('loadMoreVideos') }}
          </div>
          <div v-else-if="!hasMoreVideos && videoList.length > 0" class="video-list-end">
            {{ t('allVideosLoaded') }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, computed, watch, nextTick } from 'vue'
import type { VodPlayer } from '~/interface/player'
import type { Video } from '~/utils/mockData'
import { checkLoginStatus } from '~/utils/mockData'
import { ensureViewerSessionForColumn } from '~/utils/columnAuth'
import { getColumnLearningMaterials, getColumnSubscriptionStatus, recordVideoView } from '~/apis/column'
import { useToast } from '~/composables/useToast'
import { getColumnVideosWithPagination, useColumnLearningMaterials } from '~/composables/useColumn'
import { useColumnDetailAsync } from '~/composables/useColumnDetail'
import { appearanceStyleToThemeAttr, isLegacySwipeTheme, normalizeAppearanceStyle } from '~/utils/columnTheme'
import { useColumnVodPlayer } from '~/composables/useColumnVodPlayer'
import VideoWatermark from '~/components/video/video-player/video-watermark.vue'
import type { WatchPageWatermark } from '~/utils/watch-page-watermark'
import { resolvePdfPinchZoom, resolvePdfSwipeStep } from '~/utils/pdfPreviewSwipe'
import { shouldShowPdfBackToTop } from '~/utils/pdfBackToTopVisibility'
import { buildColumnSwipePlayRoute } from '~/utils/videoRoute'
import { getColumnVideoListStorageKey, type ColumnVideoListPayload } from '~/utils/columnVideoListStorage'
import { loadColumnAntiRecordPlayerOptions } from '~/utils/load-column-anti-record'
import { resolveMaterialCdnBase } from '~/utils/materialCdn'
import {
  VIDEO_CONTROLS_MARGIN,
  clampControlsToViewport,
  defaultVideoControlsPosition
} from '~/utils/videoControlsClamp'

// 配置页面元信息，确保同一专栏内切换视频时组件不重新挂载
// key 只基于专栏ID，这样同一专栏内切换视频时组件会保持挂载状态
definePageMeta({
  key: (route) => `video-player-${route.params.id}`
})

const route = useRoute()
const router = useRouter()
const rid = computed(() => route.params.id as string)
const videoId = computed(() => route.params.vid as string)
const { data: columnDetail } = await useColumnDetailAsync(rid)
const themeAttr = computed(() => appearanceStyleToThemeAttr(columnDetail.value?.appearanceStyle))
const isLegacyTheme = computed(() =>
  isLegacySwipeTheme(normalizeAppearanceStyle(columnDetail.value?.appearanceStyle)),
)
const playActiveTab = ref<'detail' | 'catalog' | 'pdf'>('catalog')
const { learningMaterials, refreshLearningMaterials } = useColumnLearningMaterials(
  () => getColumnLearningMaterials(rid.value, videoId.value),
)
const toast = useToast()
const { t } = useAppI18n()
const runtimeConfig = useRuntimeConfig()
const {
  loadPlayer,
  fetchColumnVideoDetail,
  buildClassicPlayerOptions,
  createColumnVodPlayer,
} = useColumnVodPlayer()
const playerContainerRef = ref<HTMLDivElement | null>(null)
const playerWatermark = ref<WatchPageWatermark | null>(null)

// 从 sessionStorage 获取视频信息（从列表页传递过来）
const video = ref<Video | null>(null)
const videoList = ref<Video[]>([])
const showVideoList = ref(false)

// 分页相关状态
const videoListPage = ref(0)
const videoListTotal = ref(0)
const videoListPageSize = ref(10)
const isLoadingMoreVideos = ref(false)
const hasMoreVideos = computed(() => videoList.value.length < videoListTotal.value)

// 初始化标志：跟踪是否已经初始化过，以及当前已初始化的专栏ID
const isInitialized = ref(false)
const initializedRid = ref<string | null>(null)

// 控制栏位置
const controlsPosition = ref({ x: 0, y: 0 })
const videoControlsRef = ref<HTMLElement | null>(null)
const isDragging = ref(false)
const dragStart = ref({ x: 0, y: 0 })
const pdfLoading = ref(false)
const pdfError = ref('')
const pdfPreviewVisible = ref(false)
const previewPageIndex = ref(0)
const pdfPreviewZoom = ref(1)
const pdfPreviewRendering = ref(false)
const pdfPreviewCanvasRef = ref<HTMLCanvasElement | null>(null)
const pdfPreviewBodyRef = ref<HTMLElement | null>(null)
const pdfSectionRef = ref<HTMLElement | null>(null)
const showPdfBackToTopButton = ref(false)
/** 进入 PDF 区块后再向下滚动超过该距离时显示「回到顶部」 */
const PDF_BACK_TO_TOP_THRESHOLD_PX = 120
let pdfBackToTopScrollRafId = 0
const pdfPages = ref<Array<{ pageNumber: number; imageUrl: string }>>([])
const pdfPageRefs = ref<Array<HTMLElement | null>>([])
const pdfPreviewTouchStart = ref<{ x: number; y: number; at: number } | null>(null)
const pdfPreviewPinchStartDistance = ref(0)
const pdfPreviewPinchStartZoom = ref(1)
const pdfPreviewPinching = ref(false)
const pdfPreviewPinchPendingZoom = ref(1)
const pdfPreviewPinchLiveScale = ref(1)

const PDFJS_ASSET_PATH = '/system/uploadmaterial/20260429'

function getMaterialCdnBase(): string {
  return resolveMaterialCdnBase({
    isClient: import.meta.client,
    hostname: import.meta.client ? window.location.hostname : '',
    runtimeMaterialCdnBase: (runtimeConfig.public as { materialCdnBase?: string }).materialCdnBase,
    nuxtBuildEnv: process.env.NUXT_BUILD_ENV,
  })
}

function getPdfJsCdn(): string {
  return `${getMaterialCdnBase()}${PDFJS_ASSET_PATH}`
}

const PDF_MATERIAL_HOSTS = new Set([
  'cuplayer-material.oss-cn-shenzhen.aliyuncs.com',
  'cuplayer-material.oss-cn-shenzhen-internal.aliyuncs.com',
  'material.cuplayer.net',
  'test-material.cuplayer.net'
])
/** 单次 Range 请求块大小（字节）；需源站支持 206，OSS 已验证可用 */
let pdfjsLib: any = null
let pdfDoc: any = null
let pdfObserver: IntersectionObserver | null = null
let pdfPreviewRenderToken = 0

/** 列表缩略图：限制长边像素与 JPEG，避免大 PDF 多页同时渲染卡死 */
const PDF_LIST_MAX_PIXEL_LONG_SIDE = 2600
const PDF_LIST_JPEG_QUALITY = 0.78
const PDF_LIST_MAX_DPR = 1.5
/** 全屏预览略放宽 */
const PDF_PREVIEW_MAX_PIXEL_LONG_SIDE = 5200
const PDF_PREVIEW_JPEG_QUALITY = 0.88
const PDF_PREVIEW_MAX_DPR = 2
const PDF_PREVIEW_MIN_ZOOM = 1
const PDF_PREVIEW_MAX_ZOOM = 5
const PDF_DEBUG_TOAST_DURATION = 2600

type PdfRenderTier = 'list' | 'preview'

/** 串行解码，避免 IntersectionObserver 一次回调多页并发把主线程打满 */
let pdfRenderTail: Promise<void> = Promise.resolve()

function showPdfDebugStep(message: string, type: 'info' | 'success' | 'error' = 'info') {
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

function resolvePdfUrl(url?: string): string {
  if (!url) return ''
  try {
    const parsed = new URL(url, import.meta.client ? window.location.origin : 'https://material.cuplayer.net')
    if (!PDF_MATERIAL_HOSTS.has(parsed.host)) {
      return parsed.toString()
    }
    const targetOrigin = new URL(getMaterialCdnBase())
    parsed.protocol = targetOrigin.protocol
    parsed.host = targetOrigin.host
    return parsed.toString()
  } catch {
    return url
  }
}

function updatePdfBackToTopVisibility() {
  if (!import.meta.client) return
  if (!video.value?.pdfUrl || pdfPreviewVisible.value || pdfLoading.value) {
    showPdfBackToTopButton.value = false
    return
  }
  const el = pdfSectionRef.value
  if (!el) {
    showPdfBackToTopButton.value = false
    return
  }
  const rect = el.getBoundingClientRect()
  const sectionTop = rect.top + window.scrollY
  showPdfBackToTopButton.value = shouldShowPdfBackToTop(
    window.scrollY,
    sectionTop,
    PDF_BACK_TO_TOP_THRESHOLD_PX
  )
}

function onWindowScrollForPdfBackToTop() {
  if (!import.meta.client) return
  if (!isLegacyTheme.value && playActiveTab.value === 'catalog') {
    const remaining = document.documentElement.scrollHeight - window.scrollY - window.innerHeight
    if (remaining < 80) {
      void loadMoreVideos()
    }
  }
  if (pdfBackToTopScrollRafId) return
  pdfBackToTopScrollRafId = requestAnimationFrame(() => {
    pdfBackToTopScrollRafId = 0
    updatePdfBackToTopVisibility()
  })
}

function scrollPdfSectionToTop() {
  const el = pdfSectionRef.value
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  nextTick(() => {
    updatePdfBackToTopVisibility()
  })
}

function schedulePdfRender(index: number) {
  if (!import.meta.client) return
  const page = pdfPages.value[index]
  if (!page || page.imageUrl || !pdfDoc) return
  pdfRenderTail = pdfRenderTail
    .then(async () => {
      const p = pdfPages.value[index]
      if (!p?.imageUrl && pdfDoc) {
        await renderPdfPage(index, { tier: 'list' })
      }
    })
    .catch(() => {})
}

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

/** 悬浮条大致尺寸（在 ref 尚未测量或首帧前作为兜底） */
const CONTROLS_FALLBACK = { width: 48, height: 144 }

function getControlsSize(): { width: number; height: number } {
  const el = videoControlsRef.value
  if (el) {
    const { width, height } = el.getBoundingClientRect()
    if (width > 0 && height > 0) {
      return { width, height }
    }
  }
  return { ...CONTROLS_FALLBACK }
}

/** 将控制栏完全约束在当前布局视口内（修复跨设备 localStorage 与窄屏裁切） */
function clampControlsPosition() {
  if (!import.meta.client || window.innerWidth <= 0) return

  const { width: cw, height: ch } = getControlsSize()
  controlsPosition.value = clampControlsToViewport(
    controlsPosition.value.x,
    controlsPosition.value.y,
    cw,
    ch,
    window.innerWidth,
    window.innerHeight,
    VIDEO_CONTROLS_MARGIN
  )
}

function defaultControlsPosition(): { x: number; y: number } {
  const { width: cw, height: ch } = getControlsSize()
  return defaultVideoControlsPosition(cw, ch, window.innerWidth, window.innerHeight, VIDEO_CONTROLS_MARGIN)
}

// 加载控制栏位置
const loadControlsPosition = async () => {
  if (!import.meta.client) return

  const saved = localStorage.getItem('video_controls_position')
  let restored = false
  if (saved) {
    try {
      const pos = JSON.parse(saved) as { x?: number; y?: number }
      if (typeof pos.x === 'number' && typeof pos.y === 'number') {
        controlsPosition.value = { x: pos.x, y: pos.y }
        restored = true
      }
    } catch (error) {
      console.error('解析控制栏位置失败:', error)
    }
  }
  if (!restored && window.innerWidth > 0) {
    controlsPosition.value = defaultControlsPosition()
  }

  await nextTick()
  clampControlsPosition()
}

// 保存控制栏位置
const saveControlsPosition = () => {
  if (import.meta.client) {
    localStorage.setItem('video_controls_position', JSON.stringify(controlsPosition.value))
  }
}

// 开始拖拽
const startDrag = (e: MouseEvent | TouchEvent) => {
  // 如果点击的是按钮，不触发拖拽
  const target = e.target as HTMLElement
  if (target.closest('.control-btn')) {
    return
  }
  
  e.preventDefault()
  isDragging.value = true
  
  const touch = 'touches' in e ? e.touches[0] : null
  const startX = touch ? touch.clientX : (e as MouseEvent).clientX
  const startY = touch ? touch.clientY : (e as MouseEvent).clientY
  
  dragStart.value = {
    x: startX - controlsPosition.value.x,
    y: startY - controlsPosition.value.y
  }
  
  document.addEventListener('mousemove', onDrag)
  document.addEventListener('mouseup', stopDrag)
  document.addEventListener('touchmove', onDrag)
  document.addEventListener('touchend', stopDrag)
}

// 拖拽中
const onDrag = (e: MouseEvent | TouchEvent) => {
  if (!isDragging.value) return
  
  e.preventDefault()
  
  const touch = 'touches' in e ? e.touches[0] : null
  const clientX = touch ? touch.clientX : (e as MouseEvent).clientX
  const clientY = touch ? touch.clientY : (e as MouseEvent).clientY
  
  const newX = clientX - dragStart.value.x
  const newY = clientY - dragStart.value.y

  const { width: cw, height: ch } = getControlsSize()
  controlsPosition.value = clampControlsToViewport(
    newX,
    newY,
    cw,
    ch,
    window.innerWidth,
    window.innerHeight,
    VIDEO_CONTROLS_MARGIN
  )
}

// 停止拖拽
const stopDrag = () => {
  if (isDragging.value) {
    saveControlsPosition()
  }
  isDragging.value = false
  
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
  document.removeEventListener('touchmove', onDrag)
  document.removeEventListener('touchend', stopDrag)
}

// 当前视频在列表中的索引
const currentVideoIndex = computed(() => {
  return videoList.value.findIndex(v => v.id === videoId.value)
})

// 是否有上一个视频
const hasPrevVideo = computed(() => {
  return currentVideoIndex.value > 0
})

// 是否有下一个视频
const hasNextVideo = computed(() => {
  // 如果当前视频在已加载列表中有下一个视频
  if (currentVideoIndex.value >= 0 && currentVideoIndex.value < videoList.value.length - 1) {
    return true
  }
  // 如果当前视频是已加载列表的最后一个，但服务器上还有更多视频
  if (currentVideoIndex.value >= 0 && currentVideoIndex.value === videoList.value.length - 1 && hasMoreVideos.value) {
    return true
  }
  return false
})

// 获取视频信息
const getVideoInfo = () => {
  if (import.meta.client) {
    const videoData = sessionStorage.getItem(`video_${videoId.value}`)
    if (videoData) {
      try {
        video.value = JSON.parse(videoData) as Video
      } catch (error) {
        console.error('解析视频信息失败:', error)
      }
    }
  }
}

// 获取视频列表（首次加载）：优先使用列表页传入的已加载列表作为初始值
const fetchVideoList = async (force = false) => {
  // 如果已经初始化过且是同一个专栏，且不是强制刷新，则跳过
  if (isInitialized.value && initializedRid.value === rid.value && !force) {
    return
  }

  if (import.meta.client) {
    const stored = sessionStorage.getItem(getColumnVideoListStorageKey(rid.value))
    if (stored) {
      try {
        const payload = JSON.parse(stored) as ColumnVideoListPayload
        if (Array.isArray(payload.list) && payload.list.length > 0) {
          videoList.value = payload.list
          videoListTotal.value = payload.total ?? payload.list.length
          videoListPage.value = payload.page ?? 1
          if (typeof payload.pageSize === 'number') {
            videoListPageSize.value = payload.pageSize
          }
          isInitialized.value = true
          initializedRid.value = rid.value
          sessionStorage.removeItem(getColumnVideoListStorageKey(rid.value))
          if (!video.value) {
            const currentVideo = videoList.value.find(v => v.id === videoId.value)
            if (currentVideo) {
              video.value = currentVideo
            }
          }
          return
        }
      } catch (e) {
        console.warn('解析列表页传入的视频列表失败，改用接口拉取', e)
        sessionStorage.removeItem(getColumnVideoListStorageKey(rid.value))
      }
    }
  }

  try {
    videoListPage.value = 1
    const data = await getColumnVideosWithPagination(rid.value, 1, videoListPageSize.value)
    videoList.value = data.list
    videoListTotal.value = data.total

    isInitialized.value = true
    initializedRid.value = rid.value

    if (videoList.value.length > 0 && !video.value) {
      const currentVideo = videoList.value.find(v => v.id === videoId.value)
      if (currentVideo) {
        video.value = currentVideo
      }
    }
  } catch (error) {
    console.error('获取视频列表失败:', error)
  }
}

// 加载更多视频
const loadMoreVideos = async () => {
  if (isLoadingMoreVideos.value || !hasMoreVideos.value) {
    return
  }
  
  try {
    isLoadingMoreVideos.value = true
    const nextPage = videoListPage.value + 1
    const data = await getColumnVideosWithPagination(rid.value, nextPage, videoListPageSize.value)
    
    videoList.value = [...videoList.value, ...data.list]
    videoListPage.value = nextPage
    videoListTotal.value = data.total
  } catch (error) {
    console.error('加载更多视频失败:', error)
    toast.error(t('toastLoadMoreFailed'))
  } finally {
    isLoadingMoreVideos.value = false
  }
}

// 视频列表滚动处理
const handleVideoListScroll = (e: Event) => {
  const target = e.target as HTMLElement
  const scrollTop = target.scrollTop
  const scrollHeight = target.scrollHeight
  const clientHeight = target.clientHeight
  
  // 距离底部50px时加载更多
  if (scrollHeight - scrollTop - clientHeight < 50) {
    loadMoreVideos()
  }
}

// 播放指定视频
const playVideo = (targetVideo: Video) => {
  if (targetVideo.id === videoId.value) {
    showVideoList.value = false
    return
  }
  
  // 保存视频信息到 sessionStorage
  if (import.meta.client) {
    sessionStorage.setItem(`video_${targetVideo.id}`, JSON.stringify(targetVideo))
  }

  // 跳转到新视频（使用 replace 避免页面刷新，保持状态）
  router.replace(`/column/${rid.value}/play/${targetVideo.id}`)
}

// 播放上一个视频
const playPrevVideo = () => {
  if (!hasPrevVideo.value) return
  
  const prevIndex = currentVideoIndex.value - 1
  const prevVideo = videoList.value[prevIndex]
  if (prevVideo) {
    playVideo(prevVideo)
  }
}

// 播放下一个视频
const playNextVideo = async () => {
  if (!hasNextVideo.value) return

  const nextIndex = currentVideoIndex.value + 1

  // 如果下一个视频在已加载列表中
  if (nextIndex < videoList.value.length) {
    const nextVideo = videoList.value[nextIndex]
    if (nextVideo) {
      playVideo(nextVideo)
    }
    return
  }

  // 如果下一个视频不在已加载列表中，但还有更多视频可以加载
  // 这种情况发生在当前视频是已加载列表的最后一个时
  if (nextIndex >= videoList.value.length && hasMoreVideos.value) {
    try {
      // 先加载更多视频
      await loadMoreVideos()

      // 加载完成后，播放新加载的第一个视频
      // 注意：加载后，当前视频索引不变，但videoList增加了
      // 所以nextIndex现在应该在videoList范围内
      if (nextIndex < videoList.value.length) {
        const nextVideo = videoList.value[nextIndex]
        if (nextVideo) {
          playVideo(nextVideo)
        }
      }
    } catch (error) {
      console.error('加载并播放下一个视频失败:', error)
      toast.error(t('loadVideoNextFailed'))
    }
  }
}

type FullscreenClickEvent = MouseEvent & {
  stopImmediatePropagation?: () => void
}

let player: VodPlayer | null = null
let fullscreenButtonHandler: ((event: FullscreenClickEvent) => void) | null = null
let fullscreenBindAttempts = 0

const COLUMN_FULLSCREEN_BUTTON_SELECTORS = [
  '.kwplayer-control-fullscreen',
  '.kwplayer-video-fullscreen',
]

const unbindPlayerFullscreenButton = () => {
  if (!import.meta.client || !playerContainerRef.value) {
    return
  }

  COLUMN_FULLSCREEN_BUTTON_SELECTORS.forEach((selector) => {
    const btn = playerContainerRef.value?.querySelector(selector) as HTMLElement | null
    if (btn && fullscreenButtonHandler) {
      btn.removeEventListener('click', fullscreenButtonHandler, true)
    }
  })
  fullscreenButtonHandler = null
}

const bindPlayerFullscreenButton = () => {
  if (!import.meta.client || !playerContainerRef.value) {
    return
  }

  const btn = COLUMN_FULLSCREEN_BUTTON_SELECTORS
    .map((selector) => playerContainerRef.value?.querySelector(selector) as HTMLElement | null)
    .find(Boolean)

  if (!btn) {
    if (fullscreenBindAttempts < 10) {
      fullscreenBindAttempts += 1
      window.setTimeout(bindPlayerFullscreenButton, 300)
    }
    return
  }

  fullscreenBindAttempts = 0

  if (fullscreenButtonHandler) {
    unbindPlayerFullscreenButton()
  }

  fullscreenButtonHandler = (event: FullscreenClickEvent) => {
    event.preventDefault()
    event.stopPropagation()
    event.stopImmediatePropagation?.()

    const routeConfig = buildColumnSwipePlayRoute(rid.value, videoId.value)
    router.push(routeConfig)
  }

  COLUMN_FULLSCREEN_BUTTON_SELECTORS.forEach((selector) => {
    const target = playerContainerRef.value?.querySelector(selector) as HTMLElement | null
    if (target) {
      target.addEventListener('click', fullscreenButtonHandler!, true)
    }
  })
}

// 初始化播放器
const initPlayer = async () => {
  if (!import.meta.client || !playerContainerRef.value) {
    return
  }

  try {
    await loadPlayer()

    if (player?.destroy) {
      player.destroy()
      player = null
    }

    const currentVideoId = video.value?.id || videoId.value
    if (!currentVideoId) {
      return
    }

    const videoDetail = await fetchColumnVideoDetail(currentVideoId)
    playerWatermark.value = videoDetail?.player?.watermark ?? null
    const antiRecordOptions = await loadColumnAntiRecordPlayerOptions({
      rid: rid.value,
      vid: currentVideoId,
      videoEnabled: video.value?.antiRecordEnabled === true,
    })
    player = await createColumnVodPlayer(
      playerContainerRef.value,
      currentVideoId,
      buildClassicPlayerOptions(currentVideoId, videoDetail, antiRecordOptions),
      videoDetail,
    )
    player.play()
    bindPlayerFullscreenButton()
  } catch (error) {
    console.error('初始化播放器失败:', error)
    toast.error(t('playerLoadRetry'))
  }
}

// 检查登录和订阅状态（仅在客户端）
const checkAuthAndSubscription = async () => {
  if (!(await checkLoginStatus(rid.value))) {
    if (!(await ensureViewerSessionForColumn(rid.value))) {
      toast.error(t('toastServerError'))
      return false
    }
  }

  // 检查订阅状态
  try {
    const data = await getColumnSubscriptionStatus(rid.value)
    if (!data.isSubscribed) {
      // 未订阅，提示并跳转回专栏页
      toast.error(t('toastSubscribeToWatch'))
      setTimeout(() => {
        router.push(`/column/${rid.value}`)
      }, 1500)
      return false
    }
    return true
  } catch (error) {
    console.error('获取订阅状态失败:', error)
    // 如果获取订阅状态失败，也跳转回专栏页
    toast.error(t('toastSubscriptionFetchFailed'))
    setTimeout(() => {
      router.push(`/column/${rid.value}`)
    }, 1500)
    return false
  }
}

// 监听专栏ID变化，重新加载视频列表
watch(() => rid.value, async (newRId, oldRId) => {
  if (newRId && newRId !== oldRId) {
    // 专栏ID变化，重置初始化状态并重新加载列表
    isInitialized.value = false
    initializedRid.value = null
    videoList.value = []
    videoListPage.value = 0
    await fetchVideoList(true)
  }
}, { immediate: false })

// 监听视频ID变化，重新初始化播放器
watch(() => route.params.vid, async (newVideoId, oldVideoId) => {
  if (newVideoId && newVideoId !== oldVideoId) {
    // 更新当前视频信息
    const newVideo = videoList.value.find(v => v.id === newVideoId)
    if (newVideo) {
      video.value = newVideo
      // 保存到 sessionStorage
      if (import.meta.client) {
        sessionStorage.setItem(`video_${newVideoId}`, JSON.stringify(newVideo))
      }
    } else {
      // 如果视频不在列表中，尝试从 sessionStorage 获取
      getVideoInfo()
    }
    // 记录视频观看
    recordVideoView(rid.value, videoId.value)
    await initPlayer()
  }
}, { immediate: false })

// 窗口大小变化时调整控制栏位置
const handleResize = () => {
  if (import.meta.client) {
    clampControlsPosition()
    saveControlsPosition()
    updatePdfBackToTopVisibility()
  }
}

const handleVisualViewportChange = () => {
  if (import.meta.client) {
    clampControlsPosition()
    updatePdfBackToTopVisibility()
  }
}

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

async function ensurePdfJsLoaded() {
  if (!import.meta.client) return null
  if (pdfjsLib) return pdfjsLib
  if ((window as any).pdfjsLib) {
    pdfjsLib = (window as any).pdfjsLib
    return pdfjsLib
  }

  await new Promise<void>((resolve, reject) => {
    const existingScript = document.querySelector(
      `script[src="${getPdfJsCdn()}/pdf.min.js"]`
    ) as HTMLScriptElement | null
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve())
      existingScript.addEventListener('error', () => reject(new Error(t('pdfJsLoadFailed'))))
      return
    }
    const script = document.createElement('script')
    script.src = `${getPdfJsCdn()}/pdf.min.js`
    script.onload = () => resolve()
    script.onerror = () => reject(new Error(t('pdfJsLoadFailed')))
    document.head.appendChild(script)
  })

  pdfjsLib = (window as any).pdfjsLib
  if (pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `${getPdfJsCdn()}/pdf.worker.min.js`
  }
  return pdfjsLib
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
  opts?: { tier?: PdfRenderTier; force?: boolean }
) {
  const tier = opts?.tier ?? 'list'
  const page = pdfPages.value[index]
  if (!page || !pdfDoc) return
  if (page.imageUrl && !opts?.force) return
  if (opts?.force) {
    page.imageUrl = ''
  }

  const maxLong =
    tier === 'preview' ? PDF_PREVIEW_MAX_PIXEL_LONG_SIDE : PDF_LIST_MAX_PIXEL_LONG_SIDE
  const jpegQ =
    tier === 'preview' ? PDF_PREVIEW_JPEG_QUALITY : PDF_LIST_JPEG_QUALITY
  const maxDpr = tier === 'preview' ? PDF_PREVIEW_MAX_DPR : PDF_LIST_MAX_DPR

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
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr)

    let pixelLong = Math.max(viewport.width * dpr, viewport.height * dpr)
    if (pixelLong > maxLong) {
      const factor = maxLong / pixelLong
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
    page.imageUrl = canvas.toDataURL('image/jpeg', jpegQ)
    try {
      pdfPage.cleanup?.()
    } catch {
      /* ignore */
    }
  } catch (error) {
    console.error('渲染PDF页面失败:', error)
  }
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
    const lib = await ensurePdfJsLoaded()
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
    await renderPdfPage(0, { tier: 'list' })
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

async function openPdfPreview(index: number) {
  previewPageIndex.value = index
  pdfPreviewVisible.value = true
  pdfPreviewZoom.value = 1
  await pdfRenderTail
  await nextTick()
  await renderPdfPreviewCanvas(index)
}

function closePdfPreview() {
  pdfPreviewVisible.value = false
  pdfPreviewTouchStart.value = null
  pdfPreviewPinchStartDistance.value = 0
  pdfPreviewPinching.value = false
  pdfPreviewPinchLiveScale.value = 1
}

async function goPreviewPage(step: 1 | -1) {
  const target = previewPageIndex.value + step
  if (target < 0 || target >= pdfPages.value.length) return
  previewPageIndex.value = target
  await pdfRenderTail
  await renderPdfPreviewCanvas(target)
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

function onPdfPreviewTouchStart(event: TouchEvent) {
  if (!pdfPreviewVisible.value) {
    pdfPreviewTouchStart.value = null
    return
  }
  if (event.touches.length === 2) {
    const distance = getTouchDistance(event.touches)
    if (distance > 0) {
      pdfPreviewPinching.value = true
      pdfPreviewPinchStartDistance.value = distance
      pdfPreviewPinchStartZoom.value = pdfPreviewZoom.value
      pdfPreviewPinchPendingZoom.value = pdfPreviewZoom.value
      pdfPreviewPinchLiveScale.value = 1
    }
    pdfPreviewTouchStart.value = null
    return
  }
  if (event.touches.length !== 1) {
    pdfPreviewTouchStart.value = null
    return
  }
  const touch = event.touches[0]
  if (!touch) {
    pdfPreviewTouchStart.value = null
    return
  }
  pdfPreviewTouchStart.value = {
    x: touch.clientX,
    y: touch.clientY,
    at: Date.now()
  }
}

function onPdfPreviewTouchMove(event: TouchEvent) {
  if (!pdfPreviewVisible.value || event.touches.length !== 2 || !pdfPreviewPinching.value) return
  const currentDistance = getTouchDistance(event.touches)
  if (currentDistance <= 0 || pdfPreviewPinchStartDistance.value <= 0) return
  const nextZoom = resolvePdfPinchZoom({
    startZoom: pdfPreviewPinchStartZoom.value,
    startDistance: pdfPreviewPinchStartDistance.value,
    currentDistance,
    minZoom: PDF_PREVIEW_MIN_ZOOM,
    maxZoom: PDF_PREVIEW_MAX_ZOOM
  })
  if (Math.abs(nextZoom - pdfPreviewPinchPendingZoom.value) < 0.001) return
  event.preventDefault()
  pdfPreviewPinchPendingZoom.value = nextZoom
  pdfPreviewPinchLiveScale.value = nextZoom / Math.max(pdfPreviewPinchStartZoom.value, 0.01)
}

function onPdfPreviewTouchEnd(event: TouchEvent) {
  if (pdfPreviewPinching.value) {
    if (event.touches.length < 2) {
      pdfPreviewPinching.value = false
      pdfPreviewPinchStartDistance.value = 0
      const finalZoom = pdfPreviewPinchPendingZoom.value
      pdfPreviewPinchLiveScale.value = 1
      if (Math.abs(finalZoom - pdfPreviewZoom.value) >= 0.001) {
        pdfPreviewZoom.value = finalZoom
        renderPdfPreviewCanvas(previewPageIndex.value)
      }
    }
    return
  }
  const start = pdfPreviewTouchStart.value
  pdfPreviewTouchStart.value = null
  if (!start || event.changedTouches.length === 0) return
  const touch = event.changedTouches[0]
  if (!touch) return
  const step = resolvePdfSwipeStep({
    deltaX: touch.clientX - start.x,
    deltaY: touch.clientY - start.y,
    durationMs: Date.now() - start.at,
    zoom: pdfPreviewZoom.value,
    currentPageIndex: previewPageIndex.value,
    pageCount: pdfPages.value.length
  })
  if (step !== 0) {
    void goPreviewPage(step)
  }
}

function onPdfPreviewTouchCancel() {
  pdfPreviewTouchStart.value = null
  pdfPreviewPinchStartDistance.value = 0
  pdfPreviewPinching.value = false
  pdfPreviewPinchLiveScale.value = 1
}

function preventPagePinchZoom(event: TouchEvent) {
  if (event.touches.length > 1) {
    event.preventDefault()
  }
}

function preventPageIosGesture(event: Event) {
  event.preventDefault()
}

async function renderPdfPreviewCanvas(index: number) {
  if (!import.meta.client || !pdfDoc) return
  const canvas = pdfPreviewCanvasRef.value
  if (!canvas) return
  const page = pdfPages.value[index]
  if (!page) return

  const token = ++pdfPreviewRenderToken
  pdfPreviewRendering.value = true
  try {
    const pdfPage = await pdfDoc.getPage(page.pageNumber)
    if (token !== pdfPreviewRenderToken) return

    const bodyEl = pdfPreviewBodyRef.value
    const containerWidth =
      bodyEl?.clientWidth && bodyEl.clientWidth > 0
        ? bodyEl.clientWidth - 20
        : Math.max(window.innerWidth - 24, 320)
    const baseViewport = pdfPage.getViewport({ scale: 1 })
    const fitScale = Math.max(containerWidth / baseViewport.width, 0.15)
    let scale = fitScale * pdfPreviewZoom.value
    let viewport = pdfPage.getViewport({ scale })
    const dpr = Math.min(window.devicePixelRatio || 1, PDF_PREVIEW_MAX_DPR)
    const maxLong = PDF_PREVIEW_MAX_PIXEL_LONG_SIDE * Math.min(Math.max(pdfPreviewZoom.value, 1), 2)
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
    if (token === pdfPreviewRenderToken) {
      pdfPreviewRendering.value = false
    }
  }
}

onMounted(async () => {
  if (import.meta.client) {
    window.addEventListener('scroll', onWindowScrollForPdfBackToTop, { passive: true })
  }
  document.addEventListener('touchmove', preventPagePinchZoom, { passive: false })
  document.addEventListener('gesturestart', preventPageIosGesture)
  document.addEventListener('gesturechange', preventPageIosGesture)
  document.addEventListener('gestureend', preventPageIosGesture)
  // 加载控制栏位置（只在首次挂载时执行）
  if (!isInitialized.value) {
    await loadControlsPosition()

    // 监听窗口大小变化（只在首次挂载时添加）
    window.addEventListener('resize', handleResize)
    window.visualViewport?.addEventListener('resize', handleVisualViewportChange)
    window.visualViewport?.addEventListener('scroll', handleVisualViewportChange)
  }

  // 先获取视频列表（fetchVideoList 内部会检查是否已初始化）
  await fetchVideoList()
  await refreshLearningMaterials()
  
  // 获取视频信息
  getVideoInfo()
  
  // 先检查登录和订阅状态
  const canPlay = await checkAuthAndSubscription()
  if (!canPlay) {
    return
  }

  // 已登录且已订阅，记录视频观看
  recordVideoView(rid.value, videoId.value)

  // 初始化播放器
  await initPlayer()
})

// 清理播放器
onUnmounted(() => {
  if (import.meta.client) {
    window.removeEventListener('scroll', onWindowScrollForPdfBackToTop)
    if (pdfBackToTopScrollRafId) {
      cancelAnimationFrame(pdfBackToTopScrollRafId)
      pdfBackToTopScrollRafId = 0
    }
  }
  document.removeEventListener('touchmove', preventPagePinchZoom)
  document.removeEventListener('gesturestart', preventPageIosGesture)
  document.removeEventListener('gesturechange', preventPageIosGesture)
  document.removeEventListener('gestureend', preventPageIosGesture)
  if (player && player.destroy) {
    player.destroy()
  }
  unbindPlayerFullscreenButton()
  // 清理拖拽事件监听
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
  document.removeEventListener('touchmove', onDrag)
  document.removeEventListener('touchend', stopDrag)
  // 清理窗口大小变化监听
  window.removeEventListener('resize', handleResize)
  window.visualViewport?.removeEventListener('resize', handleVisualViewportChange)
  window.visualViewport?.removeEventListener('scroll', handleVisualViewportChange)
  if (pdfObserver) {
    pdfObserver.disconnect()
    pdfObserver = null
  }
})

watch(videoId, () => {
  void refreshLearningMaterials()
})

watch(
  () => video.value?.pdfUrl,
  (url) => {
    // 学习资料面板接管 PDF，旧的页面内联渲染不再启动
    if (learningMaterials.value || !url) return
    loadPdfPages(resolvePdfUrl(url))
  },
  { immediate: true }
)

watch([pdfPreviewVisible, pdfLoading], () => {
  nextTick(() => updatePdfBackToTopVisibility())
})

watch(
  () => pdfPages.value.length,
  () => {
    nextTick(() => updatePdfBackToTopVisibility())
  }
)

// 设置页面标题
useHead({
  title: video.value?.title || t('videoPlayTitle'),
  meta: [
    {
      name: 'viewport',
      content: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no'
    },
    { name: 'description', content: video.value?.description || t('videoPlayDesc') }
  ]
})

</script>

<style scoped>
.video-play-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding-bottom: env(safe-area-inset-bottom);
}

.video-play-page--themed {
  background: var(--col-page-bg, #f5f5f5);
}

/* 顶部返回按钮 */
.header-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  padding: 8px 12px;
  padding-top: calc(8px + env(safe-area-inset-top));
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0.6), transparent);
  pointer-events: none;
}

.back-btn {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
  border: none;
  border-radius: 50%;
  color: #fff;
  cursor: pointer;
  pointer-events: auto;
  transition: all 0.2s;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}

.back-btn:active {
  background: rgba(0, 0, 0, 0.7);
  transform: scale(0.95);
}

.back-btn svg {
  width: 20px;
  height: 20px;
}

/* 播放器容器 */
.player-container {
  width: 100%;
  aspect-ratio: 16/9;
  position: relative;
  overflow: hidden;
}

.player-wrapper {
  width: 100%;
  height: 100%;
  position: relative;
}

/* kingsway 播放器样式 */
.player-wrapper :deep(iframe),
.player-wrapper :deep(video),
.player-wrapper :deep(.kplayer),
.player-wrapper :deep(.kplayer-video-wrap) {
  width: 100% !important;
  height: 100% !important;
  border: none;
  display: block;
}

/* 专栏播放页不展示播放器底部 Powered by */
.player-wrapper :deep(.kwplayer-powered-by) {
  display: none !important;
}

/* 视频信息区域 */
.video-info {
  position: relative;
  background: #fff;
  border-radius: 12px;
  margin: 16px;
  margin-bottom: calc(16px + env(safe-area-inset-bottom));
  padding: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

.pdf-section {
  background: #fff;
  border-radius: 12px;
  margin: 16px;
  padding: 14px 12px;
  overflow: visible;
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

.video-info-content {
  flex: 1;
}

.video-title {
  font-size: 18px;
  font-weight: 600;
  color: #000;
  line-height: 1.4;
  margin: 0 0 12px 0;
  word-break: break-word;
}

.video-description {
  font-size: 14px;
  color: #666;
  line-height: 1.6;
  margin-bottom: 12px;
}

.video-description p {
  margin: 0;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.video-date {
  font-size: 13px;
  color: #666;
}

/* 右侧悬浮控制栏（可拖拽） */
.video-controls {
  position: fixed;
  width: 48px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 12px;
  padding: 8px 4px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 999;
  cursor: move;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  touch-action: none;
  transition: box-shadow 0.2s;
}

.video-controls:active {
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
}

.control-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 0;
  color: #333;
  transition: opacity 0.2s;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}

.control-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.control-btn:not(:disabled):active {
  opacity: 0.6;
}

.control-btn__icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* 视频列表弹窗 */
.video-list-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 1000;
  animation: fadeIn 0.3s;
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.video-list-content {
  width: 100%;
  max-width: 100%;
  background: #fff;
  border-radius: 16px 16px 0 0;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  animation: slideUp 0.3s;
}

@keyframes slideUp {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

.video-list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid #eee;
  position: sticky;
  top: 0;
  background: #fff;
  z-index: 10;
}

.video-list-title {
  font-size: 17px;
  font-weight: 600;
  color: #000;
  margin: 0;
}

.video-list-close {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  font-size: 24px;
  color: #666;
  cursor: pointer;
  padding: 0;
  line-height: 1;
  transition: color 0.2s;
}

.video-list-close:active {
  color: #000;
}

.video-list-body {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.video-list-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  cursor: pointer;
  transition: background 0.2s;
}

.video-list-item:active {
  background: #f5f5f5;
}

.video-list-item.active {
  background: #f0f7ff;
}

.video-list-item-index {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f5f5f5;
  border-radius: 50%;
  font-size: 12px;
  color: #666;
  flex-shrink: 0;
}

.video-list-item.active .video-list-item-index {
  background: #1890ff;
  color: #fff;
}

.video-list-item-info {
  flex: 1;
  min-width: 0;
}

.video-list-item-title {
  font-size: 15px;
  color: #000;
  line-height: 1.4;
  margin-bottom: 4px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

.video-list-item.active .video-list-item-title {
  color: #1890ff;
}

.video-list-item-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #666;
}

.video-list-item-playing {
  font-size: 12px;
  color: #1890ff;
  flex-shrink: 0;
}

.video-list-loading,
.video-list-end {
  padding: 16px;
  text-align: center;
  font-size: 14px;
  color: #666;
}

.video-list-loading {
  color: #1890ff;
}

/* 移动端适配 */
@media (max-width: 768px) {
  .video-info {
    margin: 12px;
    padding: 12px;
  }

  .pdf-section {
    margin: 12px;
  }

  .video-title {
    font-size: 16px;
  }

  .video-controls {
    width: 44px;
  }

  .control-btn {
    width: 28px;
    height: 28px;
  }

  .control-btn__icon {
    width: 18px;
    height: 18px;
  }

  .pdf-preview-zoom-indicator {
    margin-left: 4px;
  }
}

/* 横屏适配 */
@media (orientation: landscape) and (max-height: 500px) {
  .video-info {
    margin: 8px;
    padding: 12px;
  }

  .video-title {
    font-size: 16px;
    margin-bottom: 8px;
  }

  .video-description {
    font-size: 13px;
    margin-bottom: 8px;
  }

  .video-date {
    font-size: 12px;
  }
}

/* ========== PC / 平板适配（≥768px） ========== */
@media (min-width: 768px) {
  .video-play-page {
    padding-top: 24px;
    padding-bottom: 32px;
  }

  /* 播放器：居中 + 圆角卡片 */
  .player-container {
    max-width: 960px;
    margin: 0 auto;
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
  }

  /* 视频信息卡片：居中 + 对齐播放器 */
  .video-info {
    max-width: 960px;
    margin: 20px auto 0;
    padding: 24px 28px;
  }

  .pdf-section {
    max-width: 960px;
    margin: 20px auto 0;
    padding: 20px;
  }

  .video-title {
    font-size: 22px;
    margin-bottom: 14px;
  }

  .video-description {
    font-size: 15px;
    margin-bottom: 14px;
  }

  /* PC 空间充足，简介不截断 */
  .video-description p {
    -webkit-line-clamp: unset;
    line-clamp: unset;
    display: block;
    overflow: visible;
  }

  .video-date {
    font-size: 14px;
  }

  /* 悬浮控制栏：PC 端略大 + hover 反馈 */
  .video-controls {
    width: 52px;
    padding: 10px 4px;
  }

  .video-controls:hover {
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
  }

  .control-btn {
    width: 36px;
    height: 36px;
    transition: opacity 0.2s, transform 0.2s;
  }

  .control-btn:not(:disabled):hover {
    opacity: 0.65;
  }

  .control-btn__icon {
    width: 22px;
    height: 22px;
  }

  /* 视频列表弹窗：PC 居中显示 */
  .video-list-modal {
    align-items: center;
  }

  .video-list-content {
    max-width: 480px;
    max-height: 75vh;
    border-radius: 16px;
    animation: fadeInScale 0.2s ease-out;
  }

  @keyframes fadeInScale {
    from {
      opacity: 0;
      transform: scale(0.96);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }

  .video-list-item {
    transition: background 0.15s;
  }

  .video-list-item:hover:not(.active) {
    background: #f5f7fa;
  }
}
</style>
