/*
 * @Date: 2024-02-28 16:01:24
 * @Description: 用于管理 player 的状态（svelte 4 版本不支持模板外响应式，因此也没有hook的写法；svelte 5 后才添加支持，因此目前妥协方案使用 store）
 */
import { defaultOptions, type ValidatedPlayerOptions } from '@player/core/options'

export type EmbedBackground = {
  backgroundImage?: string
  backgroundColor?: string
  backgroundSize?: string
  backgroundPosition?: string
  backgroundRepeat?: string
  width?: string
}

export type ShellAppearance = {
  showPlayIcon?: boolean
  embedBackground?: EmbedBackground
}
import type { SpeedLevel } from '@player/types/player'
import { PreloadType } from '@player/types/player'
import { isMobile } from '@packages/utils/js'
import { getContext } from 'svelte'
import { writable, type Writable } from 'svelte/store'

export interface PlayerStore {
  isPaused: Writable<boolean>
  isFullscreen: Writable<boolean>
  isPictureInPicture: Writable<boolean>
  isEnded: Writable<boolean>
  isWaiting: Writable<boolean>
  isFirstPlay: Writable<boolean>

  autoplay: Writable<boolean>
  currentTime: Writable<number>
  duration: Writable<number>
  volume: Writable<number>
  previewVolume: Writable<number>
  playrate: Writable<number>
  preload: Writable<PreloadType>
  muted: Writable<boolean>
  loop: Writable<boolean>
  poster: Writable<string>
  source: Writable<string>

  width: Writable<string | number>
  height: Writable<string | number>
  fixedRatio: Writable<string | undefined>;
  speedLevels: Writable<SpeedLevel[]>
  popoverPlay: Writable<boolean>
  popoverVisible: Writable<boolean>
  sizeProp: Writable<number | undefined>
  /** 当前是否按移动端布局渲染（可运行时切换） */
  layoutIsMobile: Writable<boolean>
  showPlayIcon: Writable<boolean>
  embedBackground: Writable<EmbedBackground | undefined>
}

/**
 * @description: 创建 store
 * @return {PlayerStore}
 */
export function createPlayerstore(defaultStore?: ValidatedPlayerOptions & ShellAppearance): PlayerStore {
  /** 是否暂停 */
  const isPaused = writable(true)

  const currentIsFullscreen = !!document.fullscreenElement;
  /** 是否全屏 */
  const isFullscreen = writable(currentIsFullscreen)

  /** 是否处于画中画 */
  const isPictureInPicture = writable(false)
  /** 是否播放结束 */
  const isEnded = writable(false)
  /** 是否第一次播放 */
  const isFirstPlay = writable(true)
  /** 是否正在等待加载 */
  const isWaiting = writable(false)

  /** 是否自动播放 */
  const autoplay = writable(false)
  /** 当前播放时间 */
  const currentTime = writable(0)
  /** 总时长 */
  const duration = writable(0)
  /** 音量, 真实音量 */
  const volume = writable(0.75)
  /** 音量控制条显示 */
  const previewVolume = writable(1)
  /** 播放速率 */
  const playrate = writable(1)
  /** 是否静音 */
  const muted = writable(false)
  /** 是否循环播放 */
  const loop = writable(false)
  /** 封面图地址 */
  const poster = writable('')
  /** 预加载 */
  const preload = writable(PreloadType.Empty)
  /** 视频地址 */
  const source = writable('')

  const width = writable<string | number>(defaultOptions.width)
  const height = writable<string | number>(defaultOptions.height)
  const fixedRatio = writable(defaultStore?.fixedRatio);
  const speedLevels = writable<SpeedLevel[]>(defaultStore?.speedLevels ?? defaultOptions.speedLevels) // 播放倍速
  const sizeProp = writable(defaultStore?.sizeProp);  

  const popoverPlay = writable(defaultStore?.popoverPlay ?? defaultOptions.popoverPlay);
  const popoverVisible = writable(false);
  const layoutIsMobile = writable(defaultStore?.forceMobile ?? isMobile)
  const showPlayIcon = writable(defaultStore?.showPlayIcon !== false)
  const embedBackground = writable(defaultStore?.embedBackground)

  return {
    isPaused,
    isFullscreen,
    isPictureInPicture,
    isEnded,
    isWaiting,
    isFirstPlay,
    autoplay,
    currentTime,
    duration,
    volume,
    previewVolume,
    playrate,
    preload,
    muted,
    loop,
    poster,
    source,
    width,
    height,
    fixedRatio,
    speedLevels,
    sizeProp,

    popoverPlay,
    popoverVisible,
    layoutIsMobile,
    showPlayIcon,
    embedBackground,
  }
}


export const playerStoreContextKey = Symbol('playerStoreContextKey')
export function usePlayerStore() {
  return getContext<PlayerStore>(playerStoreContextKey)
}