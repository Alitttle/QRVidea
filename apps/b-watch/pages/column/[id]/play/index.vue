<template>
  <div
    ref="overscrollRootRef"
    class="overscroll-root"
    :class="{ 'overscroll-root--landscape-rotate-immersive': landscapeRotateVideoId != null }"
    @touchstart.passive="onOverscrollTouchStart"
    @touchend="onOverscrollTouchEnd"
  >
    <!-- 顶部：第一集时下拉露出的提示 -->
    <div class="overscroll-zone overscroll-top" aria-hidden="true">
      <span class="overscroll-text">{{ t('swipeFirstEpisode') }}</span>
    </div>
    <!-- 主内容区：随拉动做弹簧位移 -->
    <div
      class="overscroll-main"
      :class="{ 'no-transition': isOverscrollDragging }"
      :style="{ transform: `translateY(${overscrollOffset}px)` }"
    >
      <div
        class="swipe-video-page"
        :class="{ 'swipe-video-page--portrait-overflow': isActiveSlidePortrait }"
      >
    <swiper
      class="swipe-video-swiper"
      direction="vertical"
      :slides-per-view="1"
      :space-between="0"
      :touch-start-prevent-default="false"
      :touch-start-force-prevent-default="false"
      :touch-move-stop-propagation="false"
      :resistance="true"
      :resistance-ratio="0.75"
      @swiper="setSwiper"
      @active-index-change="onActiveIndexChange"
      @slide-change="onSlideChange"
    >
      <swiper-slide
        v-for="(item, index) in videoList"
        :key="item.id"
        class="swipe-video-slide"
      >
        <div
          :id="landscapeFsWrapId(item.id)"
          class="video-player-container"
          :class="{
            'video-landscape': videoOrientation[item.id] === 'landscape',
            'video-portrait': videoOrientation[item.id] === 'portrait',
            'video-landscape--rotate-immersive': landscapeRotateVideoId === item.id,
            'video-landscape--rotate-immersive-device-landscape':
              landscapeRotateVideoId === item.id && deviceLandscapeInImmersive
          }"
        >
          <!--
            横屏沉浸：竖屏握机时 rotate(90deg)；设备真横屏时不旋转，避免 iPhone 横屏双重旋转异常。
          -->
          <div
            class="landscape-rotate-stage"
            :class="{
              'landscape-rotate-stage--immersive': landscapeRotateVideoId === item.id,
              'landscape-rotate-stage--device-landscape':
                landscapeRotateVideoId === item.id && deviceLandscapeInImmersive
            }"
          >
          <!-- 横屏：高度 = 全屏 - 底部名称/简介区并居中；竖屏/未识别：占满整屏 -->
          <div class="video-center-area">
            <div class="video-center-area__inner">
              <div :id="`player-${item.id}`" class="player-wrapper" />
            </div>
            <div
              v-if="shouldShowLandscapeFullscreenEnterFor(item.id, index)"
              class="landscape-fs-enter-wrap"
            >
              <button
                type="button"
                class="landscape-fs-enter-btn"
                :aria-label="t('ariaEnterFullscreen')"
                @click.stop="onLandscapeFullscreenEnter(item.id)"
              >
                <svg class="landscape-fs-enter-btn__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4h4M4 4l5 5M20 8V4h-4m4 0l-5 5M4 16v4h4m-4 0l5-5m12 5l-5-5m5 5v-4h-4" />
                </svg>
                <span>{{ t('fullscreen') }}</span>
              </button>
            </div>
          </div>
          <!-- 点击区域：单击切换当前视频播放/暂停，并显示进度条 -->
          <div class="video-click-layer" @click.stop="onVideoAreaClick(item.id)" />
          <!--
            暂停图标必须在点击层之上（z-index），否则微信 X5/WebView 中视频合成层会盖住下层 DOM；
            Chrome 模拟器透明点击层仍能「透出」看到图标，微信里会表现为暂停按钮消失。
          -->
          <div
            v-if="shouldShowPauseIconFor(item.id, index)"
            class="video-pause-overlay"
            aria-hidden="true"
          >
            <div class="video-pause-icon">
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="32" r="30" fill="rgba(0, 0, 0, 0.55)" />
                <rect x="24" y="20" width="6" height="24" rx="2" fill="#ffffff" />
                <rect x="34" y="20" width="6" height="24" rx="2" fill="#ffffff" />
              </svg>
            </div>
          </div>
          <!-- 点赞按钮与爱心动画 -->
          <div class="like-overlay">
            <button
              type="button"
              class="like-button"
              @click.stop="onLikeClick(item.id)"
            >
              <svg
                class="like-button__icon"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  d="M12.1 21.35c-.2.13-.45.13-.65 0C7.14 18.24 4 14.98 4 11.35 4 8.5 6.02 6.5 8.36 6.5c1.3 0 2.54.6 3.34 1.57.8-.97 2.04-1.57 3.34-1.57C17.98 6.5 20 8.5 20 11.35c0 3.63-3.14 6.89-7.45 10.0l-.45.32-.45-.32z"
                  fill="currentColor"
                />
              </svg>
            </button>
            <span
              v-if="item.totalLikeCount != null"
              class="like-count"
            >
              {{ item.totalLikeCount }}
            </span>
            <div class="like-hearts-layer" aria-hidden="true">
              <span
                v-for="heart in visibleHeartsForVideo(item.id)"
                :key="heart.id"
                class="floating-heart"
                :style="{
                  '--heart-x-offset': `${heart.xOffset}px`,
                  '--heart-duration': `${heart.durationMs}ms`
                }"
                @animationend="onHeartAnimationEnd(heart.id)"
              >
                ❤️
              </span>
            </div>
          </div>
          <!-- 视频信息叠加层 -->
          <div class="video-info-overlay">
            <div class="video-info-content">
              <div class="video-title-row">
                <h2 class="video-title">{{ item.title || '-' }}</h2>
              </div>
              <div
                :ref="(el) => setDescElRef(el as HTMLElement | null, index === activeIndex)"
                class="video-description"
                :class="{ 'video-description--expanded': descriptionExpanded[item.id] }"
              >
                <SafeHtml v-if="item.intro" :html="item.intro" />
                <p v-else>{{ item.description || '-' }}</p>
              </div>
              <button
                v-if="(item.intro || item.description) && (descriptionOverflows[item.id] || descriptionExpanded[item.id])"
                type="button"
                class="video-description-toggle"
                @click.stop="toggleDescriptionExpanded(item.id)"
              >
                {{ descriptionExpanded[item.id] ? t('descCollapse') : t('descExpand') }}
              </button>
              <div class="video-meta">
                <span v-if="item.updateTime" class="video-date">{{ item.updateTime }}</span>
                <span v-if="item.duration" class="video-duration">{{ item.duration }}</span>
              </div>
            </div>
          </div>
          <div
            v-if="landscapeRotateVideoId === item.id"
            class="landscape-fs-exit-wrap"
          >
            <button
              type="button"
              class="landscape-fs-exit-btn"
              :aria-label="t('ariaExitFullscreen')"
              @click.stop="onLandscapeFullscreenExit"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 9L4 4m0 5V4h5M15 9l5-5m0 5V4h-5M9 15l-5 5m0-5v5h5m6-5l5 5m0-5v5h-5" />
              </svg>
            </button>
          </div>
          <div
            v-if="landscapeRotateVideoId === item.id && index === activeIndex"
            :id="`landscape-progress-port-${item.id}`"
            class="landscape-progress-port"
            aria-hidden="true"
          />
        </div>
        </div>
      </swiper-slide>
    </swiper>

    <!-- 返回按钮 -->
    <div class="back-button-container">
      <button class="back-btn" @click="goBack">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
    </div>

    <!-- 底部视频进度条：沉浸时 Teleport 进旋转舞台，与画面同转 90° -->
    <Teleport :disabled="landscapeRotateVideoId == null" :to="progressTeleportTarget">
      <div
        class="video-progress-bar"
        :class="{
          'video-progress-bar--hidden': !progressBarVisible,
          'video-progress-bar--in-rotated-stage': landscapeRotateVideoId != null
        }"
        @click.stop="showProgressBar"
      >
        <div
          ref="progressTrackElRef"
          class="video-progress-bar__track"
          @click.stop="onProgressTrackClick"
          @touchstart.prevent="onProgressTrackPointerDown"
          @touchmove.prevent="onProgressTrackPointerMove"
          @touchend.prevent="onProgressTrackPointerUp"
          @mousedown="onProgressTrackPointerDown"
          @mousemove="onProgressTrackPointerMove"
          @mouseup="onProgressTrackPointerUp"
        >
          <div class="video-progress-bar__fill" :style="{ width: `${progressPercentDisplay}%` }" />
        </div>
        <div class="video-progress-bar__time">
          <span>{{ formatTime(progressTimeDisplay) }}</span>
          <span class="video-progress-bar__sep">/</span>
          <span>{{ formatTime(videoDuration) }}</span>
        </div>
      </div>
    </Teleport>

    <!-- 加载提示 -->
    <div v-if="isLoading" class="loading-indicator">
      <div class="loading-spinner" />
    </div>
      </div>
    </div>
    <!-- 底部：最后一集时上拉露出的提示 -->
    <div class="overscroll-zone overscroll-bottom" aria-hidden="true">
      <span class="overscroll-text">{{ t('swipeFinished') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { Swiper, SwiperSlide } from 'swiper/vue'
import type { Swiper as SwiperInstance } from 'swiper'
import 'swiper/css'
import type { VodPlayer } from '~/interface/player'
import type { Video } from '~/utils/mockData'
import { checkLoginStatus } from '~/utils/mockData'
import { ensureViewerSessionForColumn } from '~/utils/columnAuth'
import { getColumnSubscriptionStatus, recordVideoView } from '~/apis/column'
import { useToast } from '~/composables/useToast'
import { getColumnVideosWithPagination } from '~/composables/useColumn'
import { useColumnVodPlayer } from '~/composables/useColumnVodPlayer'
import { computeProgressPercentage } from '~/utils/videoProgress'
import { apiFetch, type ApiResponse } from '~/apis'
import { addHeartWithLimit, type LikeHeart } from '~/utils/likeHearts'
import { isPausedOverlayVisible } from '~/utils/videoPauseState'
import { landscapeFsWrapId } from '~/utils/fullscreenApi'
import {
  readDeviceLandscapeFromWindow,
  shouldAutoEnterLandscapeImmersive,
  shouldShowLandscapeFullscreenEnterButton
} from '~/utils/landscapeImmersiveOrientation'
import { resolveVideoChaptersSheetPresentation } from '~/utils/videoChaptersSheetPlacement'
import { fetchViewerOutline } from '~/apis/videoOutline'
import { loadColumnAntiRecordPlayerOptions } from '~/utils/load-column-anti-record'

// 配置页面元信息
definePageMeta({
  key: (route) => `swipe-video-player-${route.params.id}`
})

const route = useRoute()
const router = useRouter()
const rid = computed(() => route.params.id as string)
const initialVideoId = computed(() => route.query.vid as string | undefined)
const toast = useToast()
const { t } = useAppI18n()
const {
  loadPlayer,
  buildSwipePlayerOptions,
  createColumnVodPlayer,
  getPlayerCurrentTime,
  getPlayerDuration,
  seekPlayer,
  resumePlayer,
  pausePlayer,
} = useColumnVodPlayer()

type ColumnSwipePlayer = VodPlayer & {
  pause?: () => void
  duration?: number
  videoFocus?: boolean
  videoStore?: { initCount: (count: number) => void }
}

// 章节大纲面板（普通态底部抽屉，全屏态右侧侧滑）
const chaptersSheetOpen = ref(false)
const outlineLoading = ref(false)
const outlineError = ref<string | null>(null)
const outlineData = ref<Awaited<ReturnType<typeof fetchViewerOutline>> | null>(null)

/**
 * 横屏沉浸全屏：竖屏握机时 CSS rotate(90deg)；设备真横屏时不旋转。
 * 物理横屏 + 横屏视频时自动进入沉浸；物理横屏下隐藏「全屏」按钮。
 */
const landscapeRotateVideoId = ref<string | null>(null)
const deviceLandscapeInImmersive = ref(false)
/** 设备是否物理横屏（响应式，供模板与自动沉浸判断） */
const deviceIsLandscape = ref(false)

const progressTeleportTarget = computed(() =>
  landscapeRotateVideoId.value
    ? `#landscape-progress-port-${landscapeRotateVideoId.value}`
    : 'body'
)

const chaptersSheetPresentation = computed(() =>
  resolveVideoChaptersSheetPresentation(
    landscapeRotateVideoId.value != null && !deviceLandscapeInImmersive.value
  )
)

function closeChaptersSheet() {
  chaptersSheetOpen.value = false
}

async function prefetchOutlineForVideo(_videoId: string) {
  outlineLoading.value = true
  outlineError.value = null
  try {
    outlineData.value = await fetchViewerOutline(_videoId)
  } catch (error) {
    outlineError.value = error instanceof Error ? error.message : 'Failed to load outline'
  } finally {
    outlineLoading.value = false
  }
}

let landscapeOrientationRebuildTimer: ReturnType<typeof setTimeout> | null = null
let landscapeOrientationResizeBound: (() => void) | null = null

function isDeviceLandscape(): boolean {
  if (!import.meta.client) return false
  return readDeviceLandscapeFromWindow(window)
}

function refreshDeviceIsLandscape() {
  deviceIsLandscape.value = isDeviceLandscape()
}

function getActiveLandscapeVideoId(): string | null {
  const id = videoList.value[activeIndex.value]?.id
  if (!id || videoOrientation.value[id] !== 'landscape') return null
  return id
}

function shouldShowLandscapeFullscreenEnterFor(videoId: string, slideIndex: number): boolean {
  return shouldShowLandscapeFullscreenEnterButton({
    isLandscapeVideo: videoOrientation.value[videoId] === 'landscape',
    isActiveSlide: slideIndex === activeIndex.value,
    alreadyImmersive: landscapeRotateVideoId.value === videoId,
    deviceIsLandscape: deviceIsLandscape.value
  })
}

function tryAutoEnterLandscapeImmersive() {
  if (!import.meta.client) return
  const videoId = getActiveLandscapeVideoId()
  if (!shouldAutoEnterLandscapeImmersive({
    deviceIsLandscape: deviceIsLandscape.value,
    isLandscapeVideo: videoId != null,
    alreadyImmersive: landscapeRotateVideoId.value != null
  }) || !videoId) {
    return
  }
  onLandscapeFullscreenEnter(videoId)
}

function syncLandscapeImmersiveForDeviceOrientation() {
  if (!landscapeRotateVideoId.value) return
  const nowLandscape = deviceIsLandscape.value
  if (nowLandscape === deviceLandscapeInImmersive.value) return
  deviceLandscapeInImmersive.value = nowLandscape
  const vid = landscapeRotateVideoId.value
  void nextTick(() => rebuildPlayerForLayoutChange(vid))
}

function applyLandscapeImmersiveForDeviceState() {
  refreshDeviceIsLandscape()
  if (landscapeRotateVideoId.value) {
    syncLandscapeImmersiveForDeviceOrientation()
    return
  }
  tryAutoEnterLandscapeImmersive()
}

function onLandscapeImmersiveOrientationOrResize() {
  if (landscapeOrientationRebuildTimer) {
    clearTimeout(landscapeOrientationRebuildTimer)
  }
  // iOS orientationchange 常早于视口尺寸更新，延迟一帧再同步
  landscapeOrientationRebuildTimer = setTimeout(() => {
    landscapeOrientationRebuildTimer = null
    applyLandscapeImmersiveForDeviceState()
  }, 150)
}

function bindLandscapeImmersiveOrientationListeners() {
  if (!import.meta.client || landscapeOrientationResizeBound) return
  landscapeOrientationResizeBound = () => onLandscapeImmersiveOrientationOrResize()
  window.addEventListener('orientationchange', landscapeOrientationResizeBound)
  window.visualViewport?.addEventListener('resize', landscapeOrientationResizeBound)
}

function unbindLandscapeImmersiveOrientationListeners() {
  if (!import.meta.client || !landscapeOrientationResizeBound) return
  window.removeEventListener('orientationchange', landscapeOrientationResizeBound)
  window.visualViewport?.removeEventListener('resize', landscapeOrientationResizeBound)
  landscapeOrientationResizeBound = null
  if (landscapeOrientationRebuildTimer) {
    clearTimeout(landscapeOrientationRebuildTimer)
    landscapeOrientationRebuildTimer = null
  }
}

function clearLandscapeRotateImmersive() {
  if (landscapeRotateVideoId.value) {
    landscapeRotateVideoId.value = null
    deviceLandscapeInImmersive.value = false
    if (chaptersSheetOpen.value) closeChaptersSheet()
  }
}

function onLandscapeFullscreenEnter(videoId: string) {
  landscapeRotateVideoId.value = videoId
  refreshDeviceIsLandscape()
  deviceLandscapeInImmersive.value = deviceIsLandscape.value
  void prefetchOutlineForVideo(videoId)
  void nextTick(() => rebuildPlayerForLayoutChange(videoId))
}

function onLandscapeFullscreenExit() {
  const targetVideoId = landscapeRotateVideoId.value
  clearLandscapeRotateImmersive()
  if (targetVideoId) {
    // 退出旋转后再重建一次，让播放器重新按普通布局计算尺寸
    void nextTick(() => rebuildPlayerForLayoutChange(targetVideoId))
  }
}

// Swiper 实例
const swiperInstance = ref<SwiperInstance | null>(null)
const activeIndex = ref(0)

watch(landscapeRotateVideoId, (id) => {
  const s = swiperInstance.value
  if (!s) return
  s.allowTouchMove = !id
})

// 视频列表和分页
const videoList = ref<Video[]>([])
const currentPage = ref(0)
const pageSize = ref(5)
const totalVideos = ref(0)
const isLoading = ref(false)
const hasMoreVideos = computed(() => videoList.value.length < totalVideos.value)

// 播放器实例映射
const players = ref<Map<string, { player: ColumnSwipePlayer, initDone: boolean }>>(new Map())
const currentPlayingVideoId = ref<string | null>(null)
const pausedVideoId = ref<string | null>(null)

// 视频朝向：竖屏时占满整屏，横屏时在排除底部信息区后居中
const videoOrientation = ref<Record<string, 'landscape' | 'portrait'>>({})

watch(activeIndex, () => {
  clearLandscapeRotateImmersive()
})

watch(
  () => {
    const id = videoList.value[activeIndex.value]?.id
    return id ? videoOrientation.value[id] : undefined
  },
  (orientation) => {
    if (orientation === 'landscape') {
      void nextTick(() => tryAutoEnterLandscapeImmersive())
    }
  }
)

// 是否已经跳转到指定视频
const hasJumpedToInitialVideo = ref(false)

// 当前激活的 slide 是否为竖屏（用于允许竖屏视频溢出显示）
const isActiveSlidePortrait = computed(() => {
  const id = videoList.value[activeIndex.value]?.id
  return id ? videoOrientation.value[id] === 'portrait' : false
})

// 底部进度条：显示/隐藏、当前时间、总时长
const progressBarVisible = ref(true)
const videoCurrentTime = ref(0)
const videoDuration = ref(0)
const PROGRESS_BAR_HIDE_DELAY_MS = 5000
const PROGRESS_POLL_INTERVAL_MS = 500
let progressPollTimer: ReturnType<typeof setInterval> | null = null
let progressBarHideTimer: ReturnType<typeof setTimeout> | null = null

const progressPercent = computed(() =>
  computeProgressPercentage(videoCurrentTime.value, videoDuration.value)
)

// 拖拽进度条时：跟随手指的进度与时间显示，松手后 seek
const progressBarDragging = ref(false)
const progressBarDragSec = ref<number | null>(null)
const progressTrackElRef = ref<HTMLElement | null>(null)
const progressBarDocumentCleanup = ref<(() => void) | null>(null)
const progressBarJustEndedDrag = ref(false)

const progressPercentDisplay = computed(() => {
  if (progressBarDragging.value && progressBarDragSec.value != null) {
    return computeProgressPercentage(progressBarDragSec.value, videoDuration.value)
  }
  return progressPercent.value
})

const progressTimeDisplay = computed(() => {
  if (progressBarDragging.value && progressBarDragSec.value != null) {
    return progressBarDragSec.value
  }
  return videoCurrentTime.value
})

function getSeekSecFromTrack(el: HTMLElement, e: MouseEvent | TouchEvent): number {
  const clientX = 'touches' in e && e.touches.length
    ? (e.touches[0]?.clientX ?? 0)
    : 'changedTouches' in e && e.changedTouches.length
      ? (e.changedTouches[0]?.clientX ?? 0)
      : (e as MouseEvent).clientX
  const rect = el.getBoundingClientRect()
  const x = clientX - rect.left
  const ratio = Math.max(0, Math.min(1, x / rect.width))
  return ratio * videoDuration.value
}

function onProgressTrackPointerMove(e: MouseEvent | TouchEvent) {
  if (!progressBarDragging.value) return
  if ('touches' in e) e.preventDefault()
  const track = progressTrackElRef.value
  if (track) progressBarDragSec.value = getSeekSecFromTrack(track, e)
}

function onProgressTrackPointerUp(_e: MouseEvent | TouchEvent) {
  if (!progressBarDragging.value) return
  progressBarDocumentCleanup.value?.()
  progressBarDocumentCleanup.value = null
  progressBarDragging.value = false
  progressBarJustEndedDrag.value = true
  const sec = progressBarDragSec.value
  progressBarDragSec.value = null
  const videoId = currentPlayingVideoId.value ?? videoList.value[activeIndex.value]?.id
  if (videoId && sec != null) {
    const playerObj = players.value.get(videoId)
    if (playerObj?.player) {
      seekPlayer(playerObj.player, sec)
      videoCurrentTime.value = sec
    }
  }
  showProgressBar()
  setTimeout(() => { progressBarJustEndedDrag.value = false }, 150)
}

function onProgressTrackPointerDown(e: MouseEvent | TouchEvent) {
  const trackEl = e.currentTarget as HTMLElement
  if (!trackEl || videoDuration.value <= 0) return
  progressTrackElRef.value = trackEl
  progressBarDragging.value = true
  progressBarDragSec.value = getSeekSecFromTrack(trackEl, e)
  showProgressBar()
  const isTouch = 'touches' in e
  const onMove = (e2: MouseEvent | TouchEvent) => onProgressTrackPointerMove(e2)
  const onUp = (e2: MouseEvent | TouchEvent) => onProgressTrackPointerUp(e2)
  if (isTouch) {
    document.addEventListener('touchmove', onMove as (e: TouchEvent) => void, { passive: false })
    document.addEventListener('touchend', onUp as (e: TouchEvent) => void, { passive: true })
    progressBarDocumentCleanup.value = () => {
      document.removeEventListener('touchmove', onMove as (e: TouchEvent) => void)
      document.removeEventListener('touchend', onUp as (e: TouchEvent) => void)
    }
  } else {
    document.addEventListener('mousemove', onMove as (e: MouseEvent) => void)
    document.addEventListener('mouseup', onUp as (e: MouseEvent) => void)
    progressBarDocumentCleanup.value = () => {
      document.removeEventListener('mousemove', onMove as (e: MouseEvent) => void)
      document.removeEventListener('mouseup', onUp as (e: MouseEvent) => void)
    }
  }
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(Number(seconds) || 0))
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`
}

function showProgressBar() {
  progressBarVisible.value = true
  if (progressBarHideTimer) {
    clearTimeout(progressBarHideTimer)
    progressBarHideTimer = null
  }
  progressBarHideTimer = setTimeout(() => {
    progressBarVisible.value = false
    progressBarHideTimer = null
  }, PROGRESS_BAR_HIDE_DELAY_MS)
}

function hideProgressBar() {
  progressBarVisible.value = false
  if (progressBarHideTimer) {
    clearTimeout(progressBarHideTimer)
    progressBarHideTimer = null
  }
}

function startProgressPoll() {
  stopProgressPoll()
  progressPollTimer = setInterval(() => {
    const videoId = currentPlayingVideoId.value
    if (!videoId) return
    const playerObj = players.value.get(videoId)
    if (!playerObj?.player) return
    try {
      const current = getPlayerCurrentTime(playerObj.player)
      const duration = getPlayerDuration(playerObj.player)
      videoCurrentTime.value = Number.isInteger(current) ? current : Math.floor(current)
      videoDuration.value = duration
    } catch {
      // ignore
    }
  }, PROGRESS_POLL_INTERVAL_MS)
}

function stopProgressPoll() {
  if (progressPollTimer) {
    clearInterval(progressPollTimer)
    progressPollTimer = null
  }
}

function onProgressTrackClick(e: MouseEvent) {
  if (progressBarJustEndedDrag.value) return
  const el = (e.currentTarget as HTMLElement)
  if (!el || videoDuration.value <= 0) return
  const rect = el.getBoundingClientRect()
  const trackWidth = rect.right - rect.left
  const offsetX = e.clientX - rect.left
  const ratio = trackWidth > 0 ? Math.max(0, Math.min(1, offsetX / trackWidth)) : 0

  const seekSec = ratio * videoDuration.value
  const videoId = currentPlayingVideoId.value ?? videoList.value[activeIndex.value]?.id
  if (videoId) {
    const playerObj = players.value.get(videoId)
    if (playerObj?.player) {
      seekPlayer(playerObj.player, seekSec)
      videoCurrentTime.value = seekSec
    }
  }
  showProgressBar()
}

function onVideoAreaClick(videoId: string) {
  showProgressBar()
  onVideoClick(videoId)
}

// 简介展开状态：按视频 id 记录是否已展开
const descriptionExpanded = ref<Record<string, boolean>>({})
// 简介是否超出 2 行被截断（仅超过显示上限时才显示「显示全部」）
const descriptionOverflows = ref<Record<string, boolean>>({})
const descElRef = ref<HTMLElement | null>(null)
const DESCRIPTION_OVERFLOW_CHECK_DELAY_MS = 400
let descriptionOverflowCheckTimer: ReturnType<typeof setTimeout> | null = null

function toggleDescriptionExpanded(videoId: string) {
  descriptionExpanded.value = {
    ...descriptionExpanded.value,
    [videoId]: !descriptionExpanded.value[videoId]
  }
}

function setDescElRef(el: HTMLElement | null, isActive: boolean) {
  if (isActive) descElRef.value = el ?? null
}

function checkDescriptionOverflow() {
  const runCheck = () => {
    const videoId = videoList.value[activeIndex.value]?.id
    const el = descElRef.value
    if (videoId && el) {
      const overflows = el.scrollHeight > el.clientHeight
      descriptionOverflows.value = { ...descriptionOverflows.value, [videoId]: overflows }
    }
  }
  if (descriptionOverflowCheckTimer) {
    clearTimeout(descriptionOverflowCheckTimer)
    descriptionOverflowCheckTimer = null
  }
  nextTick(() => {
    runCheck()
    nextTick(runCheck)
  })
  descriptionOverflowCheckTimer = setTimeout(() => {
    nextTick(runCheck)
    descriptionOverflowCheckTimer = null
  }, DESCRIPTION_OVERFLOW_CHECK_DELAY_MS)
}

// 触摸起始位置，用于边界提示（在第一集下滑 / 最后一集上滑时弹出提示）
const touchStartY = ref(0)
const touchStartIndex = ref(0)

// 弹簧阻尼：边界拉动时的位移（正=第一集下拉，负=最后一集上拉），松手回弹
const overscrollOffset = ref(0)
const overscrollRootRef = ref<HTMLElement | null>(null)
const isOverscrollDragging = ref(false)
/** 阻尼曲线：拉得越远越费力，位移有上限。rawDelta 为手指移动像素 */
const overscrollResistance = (rawDelta: number, maxPull = 120, stiffness = 180): number => {
  const d = Math.abs(rawDelta)
  const sign = rawDelta >= 0 ? 1 : -1
  const value = sign * Math.min(maxPull, (d * stiffness) / (stiffness + d))
  return value
}

// 检查登录和订阅状态
const checkAuthAndSubscription = async () => {
  if (!(await checkLoginStatus(rid.value))) {
    if (!(await ensureViewerSessionForColumn(rid.value))) {
      toast.error(t('toastServerError'))
      return false
    }
  }

  try {
    const data = await getColumnSubscriptionStatus(rid.value)
    if (!data.isSubscribed) {
      toast.error(t('toastSubscribeToWatch'))
      setTimeout(() => {
        router.push(`/column/${rid.value}`)
      }, 1500)
      return false
    }
    return true
  } catch (error) {
    console.error('获取订阅状态失败:', error)
    toast.error(t('toastSubscriptionFetchFailed'))
    setTimeout(() => {
      router.push(`/column/${rid.value}`)
    }, 1500)
    return false
  }
}

// 初始化播放器
const initPlayer = async (video: Video, index: number) => {
  if (!import.meta.client) return

  await nextTick()

  const playerId = `player-${video.id}`
  const playerElement = document.getElementById(playerId) as HTMLDivElement | null

  if (!playerElement) {
    console.error(`播放器容器 ${playerId} 不存在`)
    return
  }

  if (players.value.has(video.id)) {
    return
  }

  try {
    await loadPlayer()

    const antiRecordOptions = await loadColumnAntiRecordPlayerOptions({
      rid: rid.value,
      vid: video.id,
      videoEnabled: video.antiRecordEnabled === true,
    })
    const player = await createColumnVodPlayer(
      playerElement,
      video.id,
      buildSwipePlayerOptions(video.id, {
        defaultFocus: index === activeIndex.value,
        getFullscreenElement: () => document.getElementById(landscapeFsWrapId(video.id)),
        ...antiRecordOptions,
      }),
    )

    if (index === activeIndex.value) {
      currentPlayingVideoId.value = video.id
    }

    players.value.set(video.id, { player, initDone: false })
    detectVideoOrientation(video, playerId)

    player.on('pause', () => {
      if (currentPlayingVideoId.value && currentPlayingVideoId.value !== video.id) {
        playVideo(currentPlayingVideoId.value)
      }
    })
    player.on('play', () => {
      if (currentPlayingVideoId.value && currentPlayingVideoId.value !== video.id) {
        pauseVideo(video.id)
      }
    })
    player.on('loadedmetadata', () => {
      const playerObj = players.value.get(video.id)
      if (playerObj) {
        playerObj.initDone = true
      }
    })

    if (player.videoStore) {
      player.videoStore.initCount(20)
    }
  } catch (error) {
    console.error('初始化播放器失败:', error)
  }
}

// 检测视频横竖屏：竖屏占满整屏，横屏在排除底部信息区后居中
const detectVideoOrientation = (video: Video, playerId: string) => {
  const videoId = video.id
  const setOrientation = (w: number, h: number) => {
    const orientation = h > w ? 'portrait' : 'landscape'
    videoOrientation.value = { ...videoOrientation.value, [videoId]: orientation }
  }

  // 尝试用封面图提前判断（不依赖播放/metadata）
  if (video.thumbnail) {
    const img = new Image()
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        setOrientation(img.naturalWidth, img.naturalHeight)
      }
    }
    
    img.src = video.thumbnail
  }

  const tryGetDimensions = (): boolean => {
    const el = document.getElementById(playerId)
    const video = el?.querySelector?.('video') as HTMLVideoElement | null
    if (video && video.videoWidth > 0 && video.videoHeight > 0) {
      setOrientation(video.videoWidth, video.videoHeight)
      return true
    }
    return false
  }

  const playerObj = players.value.get(videoId);
  if (playerObj && playerObj.player?.on) {
    playerObj.player.on('loadedmetadata', () => {
      setTimeout(() => tryGetDimensions(), 100)
    })
  }

  let attempts = 0
  const maxAttempts = 20
  const poll = setInterval(() => {
    if (tryGetDimensions() || ++attempts >= maxAttempts) {
      clearInterval(poll)
    }
  }, 500)
}

// 销毁播放器
const destroyPlayer = (videoId: string) => {
  const playerObj = players.value.get(videoId);
  if (playerObj && playerObj.player.destroy) {
    playerObj.player.destroy()
    players.value.delete(videoId)
  }
}

function runWhenPlayerReady(videoId: string, cb: (player: ColumnSwipePlayer) => void) {
  const playerObj = players.value.get(videoId)
  if (!playerObj) return
  if (playerObj.initDone) {
    cb(playerObj.player)
    return
  }
  playerObj.player.on('loadedmetadata', () => {
    const latest = players.value.get(videoId)
    if (latest) cb(latest.player)
  })
}

async function rebuildPlayerForLayoutChange(videoId: string) {
  const index = videoList.value.findIndex(v => v.id === videoId)
  const video = index >= 0 ? videoList.value[index] : null
  if (!video) return

  const oldObj = players.value.get(videoId)
  const wasPlaying = currentPlayingVideoId.value === videoId
  let restoreSec = 0
  if (oldObj?.player) {
    restoreSec = getPlayerCurrentTime(oldObj.player)
  }

  destroyPlayer(videoId)
  await nextTick()
  await initPlayer(video, index)

  runWhenPlayerReady(videoId, (player) => {
    if (restoreSec > 0) {
      seekPlayer(player, restoreSec)
      videoCurrentTime.value = restoreSec
    }
    if (wasPlaying) {
      currentPlayingVideoId.value = videoId
      pausedVideoId.value = null
      startProgressPoll()
      resumePlayer(player)
    } else {
      pausePlayer(player)
      if (currentPlayingVideoId.value === videoId) currentPlayingVideoId.value = null
      pausedVideoId.value = videoId
      stopProgressPoll()
    }
  })
}

// 播放指定视频
const playVideo = async (videoId: string) => {
  const playerObj = players.value.get(videoId);
  if (playerObj?.player) {
    currentPlayingVideoId.value = videoId
    pausedVideoId.value = null
    startProgressPoll()
    if (playerObj.initDone) {
      resumePlayer(playerObj.player)
    } else {
      playerObj.player.on('loadedmetadata', () => {
        resumePlayer(playerObj.player)
      })
    }
  }
}

// 暂停指定视频
const pauseVideo = (videoId: string) => {
  const playerObj = players.value.get(videoId);
  if (playerObj?.player) {
    pausePlayer(playerObj.player);
  }
  pausedVideoId.value = videoId
  stopProgressPoll()
}

// 点击当前视频区域：单击切换播放 / 暂停
const onVideoClick = (videoId: string) => {
  // 如果当前就是在播的视频，则单击 = 暂停
  if (currentPlayingVideoId.value === videoId) {
    pauseVideo(videoId)
    currentPlayingVideoId.value = null
    return
  }

  // 如果有其他视频在播放，先暂停它
  if (currentPlayingVideoId.value && currentPlayingVideoId.value !== videoId) {
    pauseVideo(currentPlayingVideoId.value)
  }

  // 再播放当前点击的视频
  playVideo(videoId)
}

const shouldShowPauseIconFor = (videoId: string, index: number) =>
  isPausedOverlayVisible(pausedVideoId.value, videoId, activeIndex.value, index)

// 获取视频列表
const fetchVideoList = async (page: number = 1) => {
  if (isLoading.value) return

  try {
    isLoading.value = true
    const data = await getColumnVideosWithPagination(rid.value, page, pageSize.value)
    
    if (page === 1) {
      videoList.value = data.list
    } else {
      videoList.value = [...videoList.value, ...data.list]
    }
    
    currentPage.value = page
    totalVideos.value = data.total

    // 为新加载的视频初始化播放器
    await nextTick()
    const startIndex = (page - 1) * pageSize.value
    for (let i = 0; i < data.list.length; i++) {
      const video = data.list[i]
      if (video) {
        const index = startIndex + i
        await initPlayer(video, index)
      }
    }
  } catch (error) {
    console.error('获取视频列表失败:', error)
    toast.error(t('getVideoListFailed'))
  } finally {
    isLoading.value = false
  }
}

// 加载更多视频
const loadMoreVideos = async () => {
  if (!hasMoreVideos.value || isLoading.value) return
  await fetchVideoList(currentPage.value + 1)
}

// 查找并跳转到指定视频
const jumpToVideo = async (videoId: string) => {
  if (hasJumpedToInitialVideo.value) return
  
  // 先在当前列表中查找
  const videoIndex = videoList.value.findIndex(v => v.id === videoId)
  
  // 如果找到了，直接跳转
  if (videoIndex >= 0) {
    hasJumpedToInitialVideo.value = true
    await nextTick()
    
    if (swiperInstance.value) {
      swiperInstance.value.slideTo(videoIndex, 0) // 立即跳转，无动画
      activeIndex.value = videoIndex
      
      // 播放指定视频
      const targetVideo = videoList.value[videoIndex]
      if (targetVideo) {
        recordVideoView(rid.value, targetVideo.id)
        playVideo(targetVideo.id)
      }
    }
    return true
  }
  
  // 如果没找到且还有更多视频，继续加载
  if (hasMoreVideos.value && !isLoading.value) {
    await loadMoreVideos()
    // 递归查找
    return jumpToVideo(videoId)
  }
  
  // 如果加载完所有视频仍未找到，返回 false
  hasJumpedToInitialVideo.value = true
  return false
}

// Swiper 实例设置：同步边界控制 + 边界滑动时提示
const setSwiper = (swiper: SwiperInstance) => {
  swiperInstance.value = swiper
  swiper.allowTouchMove = !landscapeRotateVideoId.value

  type TouchLikeEvent = MouseEvent | TouchEvent | PointerEvent
  const getStartY = (e: TouchLikeEvent): number => {
    if ('touches' in e && e.touches?.length) return e.touches[0]?.clientY ?? 0
    return (e as MouseEvent).clientY ?? 0
  }
  swiper.on('touchStart', (_swiper, event: TouchLikeEvent) => {
    touchStartY.value = getStartY(event)
    touchStartIndex.value = _swiper.activeIndex
  });
}

// 弹簧阻尼：在边界时由 overscroll-root 的 touch 处理，阻止 Swiper 响应并驱动主区域位移
const onOverscrollTouchStart = (e: TouchEvent) => {
  touchStartY.value = e.touches[0]?.clientY ?? 0
  touchStartIndex.value = activeIndex.value
}

const onOverscrollTouchMove = (e: TouchEvent) => {
  const currentY = e.touches[0]?.clientY ?? 0
  const deltaY = currentY - touchStartY.value
  const idx = activeIndex.value
  const total = videoList.value.length

  const isFirstPullDown = idx === 0 && deltaY > 0
  const isLastPullUp = total > 0 && idx === total - 1 && deltaY < 0

  if (isFirstPullDown) {
    e.preventDefault()
    e.stopPropagation()
    hideProgressBar()
    isOverscrollDragging.value = true
    overscrollOffset.value = overscrollResistance(deltaY)
  } else if (isLastPullUp) {
    e.preventDefault()
    e.stopPropagation()
    hideProgressBar()
    isOverscrollDragging.value = true
    overscrollOffset.value = overscrollResistance(deltaY)
  }
}

const onOverscrollTouchEnd = () => {
  isOverscrollDragging.value = false
  overscrollOffset.value = 0
}

// 激活索引变化
const onActiveIndexChange = (swiper: SwiperInstance) => {
  activeIndex.value = swiper.activeIndex
  checkDescriptionOverflow()

  // 当滑动到倒数第2个视频时，自动加载更多
  if (activeIndex.value >= videoList.value.length - pageSize.value) {
    loadMoreVideos()
  }
}

// 滑动切换时的处理
const onSlideChange = async (swiper: SwiperInstance) => {
  const newIndex = swiper.activeIndex
  
  // 暂停之前播放的视频
  if (currentPlayingVideoId.value) {
    pauseVideo(currentPlayingVideoId.value)
  }
  
  // 播放当前视频
  if (videoList.value[newIndex]) {
    const currentVideo = videoList.value[newIndex]
    
    // 记录视频观看
    recordVideoView(rid.value, currentVideo.id)
    
    // 播放当前视频
    playVideo(currentVideo.id)
  }
}

// 返回
const goBack = () => {
  router.push(`/column/${rid.value}/play/${initialVideoId.value}`)
}

// 被动设为 false 才能 preventDefault，需在 onMounted 里手动绑定 touchmove
let overscrollTouchMoveBound: ((e: TouchEvent) => void) | null = null

// 组件挂载
onMounted(async () => {
  bindLandscapeImmersiveOrientationListeners()
  refreshDeviceIsLandscape()
  showProgressBar()
  const el = overscrollRootRef.value
  if (el) {
    overscrollTouchMoveBound = (e: TouchEvent) => onOverscrollTouchMove(e)
    el.addEventListener('touchmove', overscrollTouchMoveBound, { passive: false })
  }

  // 检查登录和订阅状态
  const canPlay = await checkAuthAndSubscription()
  if (!canPlay) return

  // 加载播放器并获取视频列表
  try {
    await loadPlayer()
  } catch (error) {
    console.error('加载播放器脚本失败:', error)
    toast.error(t('playerLoadRetry'))
    return
  }

  await fetchVideoList(1)

  // 初始预加载：保证至少 4 个视频（或总数不足 4 时加载全部），否则 pageSize=1 时无法继续下滑
  while (hasMoreVideos.value && videoList.value.length < Math.min(pageSize.value, totalVideos.value)) {
    const beforeLen = videoList.value.length
    await loadMoreVideos()
    // 如果接口异常导致没有新数据，避免死循环
    if (videoList.value.length === beforeLen) break
  }

  // 如果有指定的视频ID，跳转到该视频
  if (initialVideoId.value && videoList.value.length > 0) {
    const found = await jumpToVideo(initialVideoId.value)
    if (!found) {
      console.warn(`未找到指定的视频: ${initialVideoId.value}，将播放第一个视频`)
      toast.error(t('videoNotFound'))
      // 播放第一个视频作为备选
      const firstVideo = videoList.value[0]
      if (firstVideo) {
        recordVideoView(rid.value, firstVideo.id)
        playVideo(firstVideo.id)
      }
    }
  } else {
    // 没有指定视频ID，播放第一个视频
    if (videoList.value.length > 0) {
      const firstVideo = videoList.value[0]
      if (firstVideo) {
        recordVideoView(rid.value, firstVideo.id)
        playVideo(firstVideo.id)
      }
    }
  }
  nextTick(() => {
    checkDescriptionOverflow()
    const id = videoList.value[activeIndex.value]?.id
    if (id) void prefetchOutlineForVideo(id)
    tryAutoEnterLandscapeImmersive()
  })
})

// 组件卸载
onUnmounted(() => {
  unbindLandscapeImmersiveOrientationListeners()
  const el = overscrollRootRef.value
  if (el && overscrollTouchMoveBound) {
    el.removeEventListener('touchmove', overscrollTouchMoveBound)
  }
  if (descriptionOverflowCheckTimer) {
    clearTimeout(descriptionOverflowCheckTimer)
    descriptionOverflowCheckTimer = null
  }
  stopProgressPoll()
  progressBarDocumentCleanup.value?.()
  progressBarDocumentCleanup.value = null
  if (progressBarHideTimer) {
    clearTimeout(progressBarHideTimer)
    progressBarHideTimer = null
  }
  // 清理所有播放器
  players.value.forEach((player, videoId) => {
    destroyPlayer(videoId)
  })
  players.value.clear()
})

// 设置页面标题
useHead(() => ({
  title: t('videoPlayTitle'),
  meta: [{ name: 'description', content: t('videoPlayDesc') }]
}))

// 点赞逻辑：防抖请求 + 爱心动画
const likeHearts = ref<LikeHeart[]>([])
const MAX_FLOATING_HEARTS = 10
const MIN_HEART_DURATION_MS = 800
const MAX_HEART_DURATION_MS = 1400
const LIKE_DEBOUNCE_MS = 800
const MAX_LIKE_COUNT_PER_REQUEST = 100

const pendingLikeCounts = ref<Record<string, number>>({})
const likeTimers = new Map<string, ReturnType<typeof setTimeout>>()

const visibleHeartsForVideo = (videoId: string) =>
  likeHearts.value.filter((heart) => heart.videoId === videoId)

let heartIdSeed = 1

function onLikeClick(videoId: string) {
  addFloatingHeart(videoId)
  enqueueLike(videoId)
}

function addFloatingHeart(videoId: string) {
  const xOffset = Math.round((Math.random() - 0.5) * 40) // -20px ~ 20px
  const durationMs =
    MIN_HEART_DURATION_MS +
    Math.round(Math.random() * (MAX_HEART_DURATION_MS - MIN_HEART_DURATION_MS))

  const heart: LikeHeart = {
    id: heartIdSeed++,
    videoId,
    xOffset,
    durationMs
  }

  likeHearts.value = addHeartWithLimit(likeHearts.value, heart, MAX_FLOATING_HEARTS)
}

function onHeartAnimationEnd(id: number) {
  likeHearts.value = likeHearts.value.filter((heart) => heart.id !== id)
}

function enqueueLike(videoId: string) {
  const current = pendingLikeCounts.value[videoId] ?? 0
  pendingLikeCounts.value = {
    ...pendingLikeCounts.value,
    [videoId]: current + 1
  }

  const existingTimer = likeTimers.get(videoId)
  if (existingTimer) {
    clearTimeout(existingTimer)
  }

  const timer = setTimeout(() => {
    void flushLikes(videoId)
  }, LIKE_DEBOUNCE_MS)

  likeTimers.set(videoId, timer)
}

async function flushLikes(videoId: string) {
  const count = pendingLikeCounts.value[videoId] ?? 0
  likeTimers.delete(videoId)

  if (count <= 0) {
    return
  }

  const toSend = Math.min(count, MAX_LIKE_COUNT_PER_REQUEST)
  const remaining = count - toSend

  pendingLikeCounts.value = {
    ...pendingLikeCounts.value,
    [videoId]: remaining
  }

  try {
    const response = await apiFetch<ApiResponse<{ videoPoolId: string; totalLikeCount: number }>>(
      '/viewer/like',
      {
        method: 'POST',
        body: {
          video_pool_id: videoId,
          count: toSend
        }
      }
    )

    if (response.statusCode !== 200 || response.data == null) {
      throw new Error(response.message || t('likeFailed'))
    }

    // 同步更新当前视频的本地点赞总数，优先使用后端返回值
    const target = videoList.value.find((item) => item.id === videoId)
    if (target) {
      if (response.data.totalLikeCount != null) {
        target.totalLikeCount = response.data.totalLikeCount
      } else {
        target.totalLikeCount = (target.totalLikeCount ?? 0) + toSend
      }
    }
  } catch (error) {
    console.error('点赞失败:', error)
  } finally {
    if (remaining > 0 && !likeTimers.has(videoId)) {
      const timer = setTimeout(() => {
        void flushLikes(videoId)
      }, LIKE_DEBOUNCE_MS)
      likeTimers.set(videoId, timer)
    }
  }
}
</script>

<style scoped>
.overscroll-root {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  touch-action: pan-y;
  background: #1a1a1a;
}

.overscroll-zone {
  position: absolute;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 0;
  background: #1a1a1a;
  color: rgba(255, 255, 255, 0.85);
  font-size: 14px;
  pointer-events: none;
}

.overscroll-top {
  top: 0;
  height: 100px;
}

.overscroll-bottom {
  bottom: 0;
  height: 100px;
}

.overscroll-text {
  user-select: none;
}

.overscroll-main {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  transition: transform 0.35s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  will-change: transform;
}

.overscroll-main.no-transition {
  transition: none;
}

.swipe-video-page {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100vw;
  height: 100vh;
  background: #000;
  overflow: hidden;
}

/* 当前为竖屏视频时允许内容溢出屏幕显示 */
.swipe-video-page--portrait-overflow {
  overflow: visible;
}

.swipe-video-page--portrait-overflow .swipe-video-slide {
  overflow: visible;
}

.swipe-video-swiper {
  width: 100%;
  height: 100%;
}

.swipe-video-slide {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.video-player-container {
  position: relative;
  width: 100%;
  height: 100%;
  background: #212121;
}

/* 非沉浸时等价于透明包装；沉浸时由 --immersive 承担唯一一次 90° 旋转 */
.landscape-rotate-stage {
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.landscape-rotate-stage--immersive {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 100vh;
  height: 100vw;
  max-width: 100vh;
  max-height: 100vw;
  transform: translate(-50%, -50%) rotate(90deg);
  transform-origin: center center;
}

@supports (width: 100dvh) {
  .landscape-rotate-stage--immersive {
    width: 100dvh;
    height: 100dvw;
    max-width: 100dvh;
    max-height: 100dvw;
  }
}

/* 设备真横屏：取消 CSS rotate，舞台铺满沉浸容器，避免 iPhone 横屏双重旋转 */
.landscape-rotate-stage--immersive.landscape-rotate-stage--device-landscape {
  width: 100% !important;
  height: 100% !important;
  max-width: none;
  max-height: none;
  transform: translate(-50%, -50%);
}

.landscape-progress-port {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 80;
  pointer-events: none;
}

.landscape-chapters-port {
  position: absolute;
  inset: 0;
  z-index: 100;
  pointer-events: none;
}

/* 与 .video-center-area 同一块视频区域，避免盖住底部点赞/信息区 */
.video-pause-overlay {
  --info-overlay-height: calc(200px + env(safe-area-inset-bottom));
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 45;
  pointer-events: none;
  /* 微信等 WebView 中抬升合成层，避免被视频原生层盖住 */
  transform: translateZ(0);
  -webkit-transform: translateZ(0);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.video-player-container.video-landscape .video-pause-overlay {
  height: calc(100% - var(--info-overlay-height));
}

.video-pause-icon {
  width: 68px;
  height: 68px;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: scale(1);
  animation: pause-pop-in 0.2s ease-out;
}

@keyframes pause-pop-in {
  0% {
    transform: scale(0.6);
    opacity: 0;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}

/* 默认（竖屏/未识别）：视频区域占满整屏 */
.video-center-area {
  --info-overlay-height: calc(200px + env(safe-area-inset-bottom));
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 横屏：排除底部名称、简介后的可视高度，在该区域内垂直水平居中 */
.video-player-container.video-landscape .video-center-area {
  height: calc(100% - var(--info-overlay-height));
}

.video-center-area__inner {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 横屏「全屏」：fixed 层 + 播放区域 translate + rotate(90deg)，使横屏片在竖屏持机时铺满视口 */
.video-player-container.video-landscape.video-landscape--rotate-immersive {
  position: fixed !important;
  inset: 0;
  z-index: 300;
  width: 100vw !important;
  height: 100vh !important;
  max-width: none;
  background: #000;
  touch-action: none;
}

@supports (height: 100dvh) {
  .video-player-container.video-landscape.video-landscape--rotate-immersive {
    height: 100dvh !important;
  }
}

.video-player-container.video-landscape--rotate-immersive.video-landscape--rotate-immersive-device-landscape {
  touch-action: auto;
}

.video-player-container.video-landscape--rotate-immersive .video-info-overlay,
.video-player-container.video-landscape--rotate-immersive .like-overlay {
  display: none !important;
}

.video-player-container.video-landscape--rotate-immersive .video-center-area {
  height: 100% !important;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}

.video-player-container.video-landscape--rotate-immersive .video-pause-overlay {
  height: 100% !important;
}

/* 旋转仅发生在 .landscape-rotate-stage--immersive，内层只铺满舞台 */
.video-player-container.video-landscape--rotate-immersive .video-center-area__inner {
  position: relative;
  width: 100%;
  height: 100%;
  left: auto;
  top: auto;
  max-width: none;
  max-height: none;
  transform: none;
}

.overscroll-root--landscape-rotate-immersive .back-button-container {
  visibility: hidden;
  pointer-events: none;
}

/* 横屏：底部居中全屏入口（参考短视频横屏条） */
.landscape-fs-enter-wrap {
  position: absolute;
  left: 50%;
  bottom: max(10px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 48;
  pointer-events: auto;
}

.landscape-fs-enter-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: #fff;
  background: rgba(0, 0, 0, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 999px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
}

.landscape-fs-enter-btn:active {
  transform: scale(0.97);
}

.landscape-fs-enter-btn:focus-visible {
  outline: 2px solid color-mix(in oklab, #e8c48a 80%, #fff);
  outline-offset: 2px;
}

.landscape-fs-enter-btn__icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.landscape-fs-exit-wrap {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 120;
  pointer-events: auto;
}

.landscape-fs-exit-btn {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.52);
  color: #fff;
  cursor: pointer;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  -webkit-tap-highlight-color: transparent;
  transition: background 0.15s ease, transform 0.12s ease;
}

.landscape-fs-exit-btn:active {
  transform: scale(0.96);
}

.landscape-fs-exit-btn:focus-visible {
  outline: 2px solid color-mix(in oklab, #e8c48a 80%, #fff);
  outline-offset: 2px;
}

.landscape-fs-exit-btn svg {
  width: 22px;
  height: 22px;
}

/* 与视频同属旋转舞台，仅需在舞台局部坐标里贴边，不再单独 rotate */
.landscape-immersive-chapters-wrap {
  position: absolute;
  top: 50%;
  right: 12px;
  transform: translateY(-50%);
  z-index: 120;
  pointer-events: auto;
}

.landscape-immersive-chapters-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: #fff;
  background: rgba(0, 0, 0, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 999px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.landscape-immersive-chapters-btn__icon {
  width: 16px;
  height: 16px;
}

@media (prefers-reduced-motion: reduce) {
  .landscape-fs-enter-btn,
  .landscape-fs-exit-btn {
    transition: none;
  }

  .landscape-fs-enter-btn:active,
  .landscape-fs-exit-btn:active {
    transform: none;
  }
}

/* 竖屏：按比例铺满整屏，允许超出屏幕显示；保持容器 100% 高度避免 iframe 塌陷 */
.video-player-container.video-portrait .video-center-area {
  overflow: visible;
}

.video-player-container.video-portrait .player-wrapper {
  overflow: visible;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.player-wrapper {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 覆盖在视频上的点击层：用于单击切换播放/暂停 */
.video-click-layer {
  position: absolute;
  inset: 0;
  z-index: 20;
  /* 需要拦截点击事件 */
  pointer-events: auto;
}

/* kingsway 播放器样式 */
.player-wrapper :deep(iframe),
.player-wrapper :deep(video),
.player-wrapper :deep(.kplayer),
.player-wrapper :deep(.kplayer-video-wrap) {
  width: 100% !important;
  height: 100% !important;
  max-width: 100vw;
  max-height: 100%;
  object-fit: contain;
  border: none;
  display: block;
}

/* 竖滑页使用自定义进度条，隐藏播放器内置控制栏（含 Powered by） */
.swipe-video-page .player-wrapper :deep(.kwplayer-control) {
  display: none !important;
  pointer-events: none !important;
}

/* 旋转沉浸时舞台宽度会大于 100vw，不能再被 max-width:100vw 限死，否则播放后画面过窄 */
.video-player-container.video-landscape--rotate-immersive .player-wrapper :deep(iframe),
.video-player-container.video-landscape--rotate-immersive .player-wrapper :deep(video),
.video-player-container.video-landscape--rotate-immersive .player-wrapper :deep(.kplayer),
.video-player-container.video-landscape--rotate-immersive .player-wrapper :deep(.kplayer-video-wrap) {
  max-width: 100% !important;
  max-height: 100% !important;
}

/* 竖屏视频：若有同文档内的 video 元素则用 cover 铺满 */
.video-player-container.video-portrait .player-wrapper :deep(video),
.video-player-container.video-portrait .player-wrapper :deep(.kplayer video),
.video-player-container.video-portrait .player-wrapper :deep(.kplayer-video-wrap video) {
  width: 100% !important;
  height: 100% !important;
  object-fit: cover !important;
  object-position: center center;
  display: block;
}

/* 视频信息叠加层：z-index 高于点击层，使简介和「显示全部」可点击 */
/* 底部预留进度条高度，避免简介与进度条重叠 */
.video-info-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: transparent;
  padding: 60px 20px 20px;
  padding-right: 72px; /* 留出点赞按钮(48px)+边距(16px)+间距(8px)，避免与点赞重叠 */
  padding-bottom: calc(20px + 56px + env(safe-area-inset-bottom));
  pointer-events: none;
  z-index: 25;
}

.video-info-content {
  color: #fff;
  pointer-events: auto;
}

.video-title-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 8px;
}

.video-title {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
  margin: 0;
  flex: 1;
  min-width: 0;
  color: #fff;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.video-chapters-trigger {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 1px;
  padding: 5px 11px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: color-mix(in oklab, #fff 90%, #e8c48a);
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.video-chapters-trigger:hover {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(255, 255, 255, 0.26);
  color: #fff;
}

.video-chapters-trigger:active {
  transform: scale(0.97);
}

.video-chapters-trigger:focus-visible {
  outline: 2px solid color-mix(in oklab, #e8c48a 80%, #fff);
  outline-offset: 2px;
}

.video-chapters-trigger__icon {
  width: 15px;
  height: 15px;
  opacity: 0.92;
}

@media (prefers-reduced-motion: reduce) {
  .video-chapters-trigger {
    transition: none;
  }

  .video-chapters-trigger:active {
    transform: none;
  }
}

.video-description {
  font-size: 13px;
  line-height: 1.5;
  margin-bottom: 4px;
  color: rgba(255, 255, 255, 0.9);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.video-description--expanded {
  display: block;
  -webkit-line-clamp: unset;
  line-clamp: unset;
  overflow: visible;
}

.video-description p {
  margin: 0;
}

.video-description-toggle {
  display: inline-block;
  margin-bottom: 8px;
  padding: 0;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.85);
  background: none;
  border: none;
  cursor: pointer;
  text-decoration: none;
}

.video-description-toggle:hover {
  color: #fff;
  text-decoration: underline;
}

.video-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.8);
}

/* 返回按钮 */
.back-button-container {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  padding: 12px 16px;
  padding-top: calc(12px + env(safe-area-inset-top));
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
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.back-btn:active {
  background: rgba(0, 0, 0, 0.7);
  transform: scale(0.95);
}

.back-btn svg {
  width: 20px;
  height: 20px;
}

/* 底部视频进度条：无操作几秒后向下滑出隐藏 */
.video-progress-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 50;
  padding: 12px 16px;
  padding-bottom: calc(12px + env(safe-area-inset-bottom));
  background: linear-gradient(to top, rgba(0, 0, 0, 0.85), transparent);
  color: #fff;
  opacity: 1;
  transition: transform 0.3s ease, opacity 0.2s ease;
  pointer-events: auto;
}

/* Teleport 进旋转舞台后改由插槽定位，与画面一起转 90° */
.video-progress-bar--in-rotated-stage {
  position: relative !important;
  left: auto !important;
  right: auto !important;
  bottom: auto !important;
  width: 100%;
  z-index: 1;
  box-sizing: border-box;
}

.video-progress-bar--hidden {
  transform: translateY(100%);
  opacity: 0;
  pointer-events: none;
}

/* 轨道：视觉 4px 细条，可拖拽区域约 56px 高，避免手指滑出区域导致拖拽中断 */
.video-progress-bar__track {
  position: relative;
  width: 100%;
  min-height: 56px;
  margin: -8px 0 0;
  padding: 24px 0;
  display: flex;
  align-items: center;
  cursor: pointer;
  touch-action: none;
  user-select: none;
}

.video-progress-bar__track::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  height: 4px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 2px;
  pointer-events: none;
  z-index: 0;
}

.video-progress-bar__markers {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
}

.video-progress-bar__chapter-tip {
  position: absolute;
  bottom: calc(50% + 14px);
  width: max-content;
  padding: 6px 10px;
  max-width: min(240px, calc(100% - 8px));
  min-width: 88px;
  box-sizing: border-box;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.35;
  color: rgba(255, 255, 255, 0.95);
  word-break: normal;
  overflow-wrap: anywhere;
  pointer-events: none;
  background: rgba(10, 10, 12, 0.88);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);
  z-index: 3;
  /* left / transform / text-align 由内联样式按圆点位置生成，避免 0% 时居中裁切 */
}

.chapter-marker-tip-enter-active,
.chapter-marker-tip-leave-active {
  transition: opacity 0.2s ease;
}

.chapter-marker-tip-enter-from,
.chapter-marker-tip-leave-to {
  opacity: 0;
}

.chapter-marker-tip-enter-to,
.chapter-marker-tip-leave-from {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .chapter-marker-tip-enter-active,
  .chapter-marker-tip-leave-active {
    transition-duration: 0.01ms;
  }
}

.video-progress-bar__marker {
  position: absolute;
  top: 50%;
  left: 0;
  width: 8px;
  height: 8px;
  margin: 0;
  padding: 0;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.4);
  transform: translate(-50%, -50%);
  pointer-events: auto;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}

.video-progress-bar__marker:focus-visible {
  outline: 2px solid rgba(255, 220, 180, 0.95);
  outline-offset: 3px;
}

.video-progress-bar__track .video-progress-bar__fill {
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  height: 4px;
  width: 0;
  border-radius: 2px;
  pointer-events: none;
  z-index: 1;
}

.video-progress-bar__fill {
  height: 100%;
  background: #fff;
  border-radius: 2px;
  transition: width 0.15s linear;
}

.video-progress-bar__time {
  margin-top: 0;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.9);
  line-height: 1.2;
}

.video-progress-bar__sep {
  margin: 0 4px;
  opacity: 0.7;
}

/* 加载提示 */
.loading-indicator {
  position: fixed;
  bottom: 40px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  padding: 8px 16px;
  background: rgba(0, 0, 0, 0.7);
  border-radius: 20px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: #fff;
  font-size: 13px;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.loading-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.like-overlay {
  position: absolute;
  right: 16px;
  bottom: calc(80px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  z-index: 40;
  pointer-events: none;
}

.like-button {
  width: 48px;
  height: 48px;
  border-radius: 999px;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
  color: #ff4b6a;
  cursor: pointer;
  pointer-events: auto;
  box-shadow: 0 6px 12px rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  transition: transform 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}

.like-button:active {
  transform: scale(0.9);
  background: rgba(0, 0, 0, 0.7);
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.5);
}

.like-button__icon {
  width: 24px;
  height: 24px;
}

.like-count {
  margin-top: 4px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.9);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
}

.like-hearts-layer {
  position: absolute;
  left: 50%;
  bottom: 24px; /* 按钮高度一半，使爱心从按钮中心起飞 */
  width: 48px;
  height: 120px;
  transform: translateX(-50%);
  overflow: visible;
  pointer-events: none;
}

.floating-heart {
  position: absolute;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  font-size: 22px;
  filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.5));
  animation-name: float-heart;
  animation-duration: var(--heart-duration, 1000ms);
  animation-timing-function: cubic-bezier(0.25, 0.46, 0.45, 0.94);
  animation-fill-mode: forwards;
  pointer-events: none;
}

@keyframes float-heart {
  0% {
    transform: translate(-50%, 0) translateX(var(--heart-x-offset, 0));
    opacity: 1;
  }
  60% {
    transform: translate(-50%, -60px) translateX(var(--heart-x-offset, 0));
    opacity: 0.9;
  }
  100% {
    transform: translate(-50%, -110px) translateX(calc(var(--heart-x-offset, 0) * 1.3));
    opacity: 0;
  }
}

/* 移动端优化 */
@media (max-width: 768px) {
  .video-title {
    font-size: 15px;
  }

  .video-description {
    font-size: 12px;
  }

  .video-meta {
    font-size: 11px;
  }
}

/* ========== PC 适配（≥900px）：居中 9:16 手机框 ========== */
/* 策略：抖音式竖向短视频在 PC 上若拉满全屏会严重违和（控件散开、视频黑边/变形），
   参照 TikTok / Reels Web 做法，把整个播放体验放进一个居中的"手机形"容器里，
   所有原本 position: fixed 的元素在 PC 下改为 position: absolute，相对该容器定位。*/
@media (min-width: 900px) {
  .overscroll-root {
    inset: auto;
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: auto;
    height: min(calc(100vh - 40px), 780px);
    aspect-ratio: 9 / 16;
    border-radius: 18px;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.45);
  }

  /* 主内容区：替换原来的 position: fixed + 100vw/100vh，变为相对容器填充 */
  .swipe-video-page {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  /* 返回按钮 / 进度条 / 加载提示：从视口定位改为容器定位 */
  .back-button-container {
    position: absolute;
    padding-top: 12px;
  }

  .video-progress-bar {
    position: absolute;
    padding-bottom: 12px;
  }

  .loading-indicator {
    position: absolute;
    bottom: 80px;
  }

  /* PC 下不再需要 iOS 安全区内边距 */
  .video-info-overlay {
    padding-bottom: calc(20px + 56px);
  }

  .like-overlay {
    bottom: 96px;
  }

  /* 交互反馈：PC 增加 hover */
  .back-btn {
    transition: background 0.2s, transform 0.2s;
  }

  .back-btn:hover {
    background: rgba(0, 0, 0, 0.7);
  }

  .like-button {
    transition: transform 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
  }

  .like-button:hover {
    background: rgba(0, 0, 0, 0.65);
    transform: scale(1.05);
  }

  /* iframe / video 内部播放器最大宽度不再按视口 100vw，而按容器 */
  .player-wrapper :deep(iframe),
  .player-wrapper :deep(video),
  .player-wrapper :deep(.kplayer),
  .player-wrapper :deep(.kplayer-video-wrap) {
    max-width: 100%;
  }
}
</style>
