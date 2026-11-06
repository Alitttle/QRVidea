import { usePlayerLoader } from '~/hooks/business/use-player-loader'
import { useProjectEnv } from '~/hooks/use-project-env'
import type { VodPlayer } from '~/interface/player'
import type { VideoDetail } from '~/interface/video'

type ColumnVodPlayerInstance = VodPlayer & {
  pause?: () => void
  duration?: number
  videoFocus?: boolean
  videoStore?: { initCount: (count: number) => void }
}

type VideoDetailResponse = {
  statusCode?: number
  data?: VideoDetail
}

export function useColumnVodPlayer() {
  const { loadPlayer } = usePlayerLoader()
  const { getProjectEnv } = useProjectEnv()

  function getClientApiDomain() {
    return getProjectEnv('NUXT_CLIENT_API_DOMAIN')
  }

  async function fetchColumnVideoDetail(videoId: string): Promise<VideoDetail | null> {
    try {
      const apiDomain = getClientApiDomain().replace(/\/$/, '')
      const response = (await $fetch(
        `${apiDomain}/vod/video-no-cache/${encodeURIComponent(videoId)}.json`,
      )) as VideoDetailResponse
      if (response?.statusCode === 200 && response.data) {
        return response.data
      }
      return null
    } catch {
      return null
    }
  }

  function buildClassicPlayerOptions(
    videoId: string,
    videoDetail?: VideoDetail | null,
    overrides: object = {},
  ) {
    return {
      vid: videoId,
      width: '100%',
      height: '100%',
      apiDomain: getClientApiDomain(),
      disableDataReport: true,
      autoplay: true,
      controlBarElem: ['play', 'progress', 'currentTime', 'fullscreen'],
      controlBarVisibility: 'hover',
      controlBarTransition: 'fade',
      videoInfo: {
        showTitle: false,
        showDescription: false,
        showBrandLogo: false,
        showCta: false,
        showMore: false,
      },
      showPoweredBy: getProjectEnv('NUXT_ENV_NAME') !== 'private',
      ...(videoDetail ? { videoDetail } : {}),
      ...(overrides as Record<string, unknown>),
    }
  }

  function buildSwipePlayerOptions(
    videoId: string,
    overrides: object = {},
  ) {
    return {
      vid: videoId,
      width: '100%',
      height: '100%',
      apiDomain: getClientApiDomain(),
      disableDataReport: true,
      autoplay: false,
      muted: false,
      loop: false,
      showPlayIcon: false,
      needFullscreenButton: false,
      needSwitchLanguageButton: false,
      // 非空且不含 progress/play/currentTime，避免与专栏页自定义进度条重复
      controlBarElem: ['volume'],
      videoInfo: {
        showTitle: false,
        showDescription: false,
        showBrandLogo: false,
        showCta: false,
        showMore: false,
      },
      showPoweredBy: getProjectEnv('NUXT_ENV_NAME') !== 'private',
      ...(overrides as Record<string, unknown>),
    }
  }

  async function createColumnVodPlayer(
    container: HTMLDivElement,
    videoId: string,
    options: Record<string, unknown>,
    videoDetail?: VideoDetail | null,
  ): Promise<ColumnVodPlayerInstance> {
    const VodPlayerCtor = await loadPlayer()
    const detail = videoDetail ?? await fetchColumnVideoDetail(videoId)
    const playerOptions = {
      ...options,
      vid: videoId,
      ...(detail ? { videoDetail: detail } : {}),
    }
    return new VodPlayerCtor(container, playerOptions) as ColumnVodPlayerInstance
  }

  function getPlayerCurrentTime(player: ColumnVodPlayerInstance): number {
    const current = player.currentTime
    return typeof current === 'number' ? current : 0
  }

  function getPlayerDuration(player: ColumnVodPlayerInstance): number {
    const duration = player.duration
    return typeof duration === 'number' ? duration : 0
  }

  function seekPlayer(player: ColumnVodPlayerInstance, seconds: number) {
    player.currentTime = seconds
  }

  function resumePlayer(player: ColumnVodPlayerInstance) {
    player.play()
  }

  function pausePlayer(player: ColumnVodPlayerInstance) {
    player.pause?.()
  }

  return {
    loadPlayer,
    getClientApiDomain,
    fetchColumnVideoDetail,
    buildClassicPlayerOptions,
    buildSwipePlayerOptions,
    createColumnVodPlayer,
    getPlayerCurrentTime,
    getPlayerDuration,
    seekPlayer,
    resumePlayer,
    pausePlayer,
  }
}
