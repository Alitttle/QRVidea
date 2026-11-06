/*
 * @Date: 2024-02-27 18:15:32
 * @Description: 对外暴露的实例
 */
import type { MessageOptions, ToastOptions } from '@player/components'
import type { PlayerEvent } from '@player/core/event-types'
import {
  EVENT_CAN_PLAY,
  EVENT_CAN_PLAY_THROUGH,
  EVENT_ENDED,
  EVENT_FULLSCREEN_CHANGE,
  EVENT_LOADED_DATA,
  EVENT_LOADED_META_DATA,
  EVENT_RATE_CHANGE,
  EVENT_SEEKED,
  EVENT_SEEKING,
  EVENT_TIME_UPDATE,
  EVENT_VOLUME_CHANGE,
  EVENT_WAITING,
  INNER_EVENT_CAN_PLAY,
  INNER_EVENT_CAN_PLAY_THROUGH,
  INNER_EVENT_ENDED,
  INNER_EVENT_FULLSCREEN_CHANGE,
  INNER_EVENT_LOADED_DATA,
  INNER_EVENT_LOADED_META_DATA,
  INNER_EVENT_RATE_CHANGE,
  INNER_EVENT_SEEKED,
  INNER_EVENT_SEEKING,
  INNER_EVENT_TIME_UPDATE,
  INNER_EVENT_VOLUME_CHANGE,
  INNER_EVENT_WAITING,
} from '@player/core/event-types'
import type { PlayerOptions } from '@player/core/options'
import type { HlsBufferTarget } from '@player/core/codec/hls-buffer'
import PlayerCore from '@player/core/player-core'
import type { WildcardHandler } from 'mitt'
import { get } from 'svelte/store'
import { getVideoStore } from './core/video-elem-store'
import './css/icon.scss'

class KingswayPlayer {
  public core: PlayerCore

  constructor(el: string | Element, options?: PlayerOptions, callback?: (event: KingswayPlayer) => void) {
    const _cb = () => {
      callback?.(this)
    }

    this.core = new PlayerCore(el, options, _cb)
    this.listenInnerEvents()
  }

  // 绑定内部监听事件
  listenInnerEvents() {
    this.core.innerEmitter.on(INNER_EVENT_LOADED_META_DATA, () => {
      this.core.emitter.emit(EVENT_LOADED_META_DATA, this)
    })
    this.core.innerEmitter.on(INNER_EVENT_LOADED_DATA, () => {
      this.core.emitter.emit(EVENT_LOADED_DATA, this)
    })
    this.core.innerEmitter.on(INNER_EVENT_CAN_PLAY, () => {
      this.core.emitter.emit(EVENT_CAN_PLAY, this)
    })
    this.core.innerEmitter.on(INNER_EVENT_WAITING, () => {
      this.core.emitter.emit(EVENT_WAITING, this)
    })
    this.core.innerEmitter.on(INNER_EVENT_CAN_PLAY_THROUGH, () => {
      this.core.emitter.emit(EVENT_CAN_PLAY_THROUGH, this)
    })
    this.core.innerEmitter.on(INNER_EVENT_VOLUME_CHANGE, () => {
      this.core.emitter.emit(EVENT_VOLUME_CHANGE, this)
    })
    this.core.innerEmitter.on(INNER_EVENT_RATE_CHANGE, () => {
      this.core.emitter.emit(EVENT_RATE_CHANGE, this)
    })
    this.core.innerEmitter.on(INNER_EVENT_TIME_UPDATE, () => {
      this.core.emitter.emit(EVENT_TIME_UPDATE, this)
    })
    this.core.innerEmitter.on(INNER_EVENT_SEEKING, () => {
      this.core.emitter.emit(EVENT_SEEKING, this)
    })
    this.core.innerEmitter.on(INNER_EVENT_SEEKED, () => {
      this.core.emitter.emit(EVENT_SEEKED, this)
    })
    this.core.innerEmitter.on(INNER_EVENT_FULLSCREEN_CHANGE, () => {
      this.core.emitter.emit(EVENT_FULLSCREEN_CHANGE, get(this.core.store.isFullscreen))
    })
    this.core.innerEmitter.on(INNER_EVENT_ENDED, () => {
      this.core.emitter.emit(EVENT_ENDED, this)
    })
  }

  // ------ Props ------
  // 版本
  get version() {
    return this.core.version
  }

  // 宽高
  set width(value: number | string) {
    this.core.processor.setPlayerSizeCommand({
      width: value
    })
  }

  get width() {
    return get(this.core.store.width)
  }

  set height(value: number | string) {
    this.core.processor.setPlayerSizeCommand({
      height: value
    })
  }

  get height() {
    return get(this.core.store.height)
  }

  // 是否暂停
  get paused() {
    return get(this.core.store.isPaused)
  }

  // 当前播放时间
  set currentTime(value: number) {
    this.core.processor.setCurrentTimeCommand(value)
  }

  get currentTime() {
    return get(this.core.store.currentTime)
  }

  // 音量
  set volume(value: number) {
    this.core.processor.setVolumeCommand(value)
  }

  get volume() {
    return get(this.core.store.volume)
  }

  // 循环播放
  set loop(value: boolean) {
    this.core.processor.setLoopCommand(value)
  }

  get loop() {
    return get(this.core.store.loop)
  }

  set sizeProp(value: number) {
    this.core.store.sizeProp.set(value);
  }

  // 静音
  set muted(value: boolean) {
    this.core.processor.setMutedCommand(value)
  }

  get muted() {
    return get(this.core.store.muted)
  }

  // 自动播放
  set autoplay(value: boolean) {
    this.core.processor.setAutoplayCommand(value)
  }

  get autoplay() {
    return get(this.core.store.autoplay)
  }

  // 海报图
  set poster(value: string) {
    this.core.processor.setPosterCommand(value)
  }

  get poster() {
    return get(this.core.store.poster)
  }

  // 视频长度
  get duration() {
    return get(this.core.store.duration)
  }

  // 视频链接
  set source(value: string) {
    void this.core.resolveVideoPath(value)
  }

  get source() {
    return get(this.core.store.source)
  }

  // 视频结束
  get ended() {
    return get(this.core.store.isEnded)
  }

  // 播放速率
  get playrate() {
    return get(this.core.store.playrate)
  }

  set playrate(value: number) {
    this.core.processor.setPlaybackRateCommand(value)
  }

  /** 预加载 */
  get preload() {
    return get(this.core.store.preload)
  }

  set preload(value) {    
    this.core.processor.setPreloadCommand(value)
  }

  get videoStore() {
    return getVideoStore();
  }

  get store() {
    return this.core.store;
  }

  get codecType() {
    return this.core.codec?.type;
  }

  // ------ Methods ------
  /**
   * @description: 显示message， 返回message 唯一key
   * @param {MessageOptions} opts
   * @return {string}
   */
  showMessage(opts: MessageOptions) {
    return this.core.message(opts)
  }

  /**
   * @description: 显示toast， 返回toast 唯一key
   * @param {ToastOptions} opts
   * @return {string}
   */
  showToast(opts: ToastOptions) {
    return this.core.toast(opts)
  }

  /**
   * @description: 获取根元素
   * @return {Element | null}
   */
  getRootElement() {
    return this.core.getRootElement()
  }

  /**
   * @description: 获取视频元素（只有挂载完毕的时候才能获取到）
   * @return {Element | null}
   */
  getVideoElement() {
    return this.core.getVideoElement()
  }

  toggleMutedCommand() {
    this.core.processor.toggleMutedCommand();
  }

  togglePlayCommand() {
    this.core.processor.togglePlayCommand();
  }

  // 开始播放
  play() {
    return this.core.processor.playCommand()
  }

  // 暂停
  pause() {
    this.core.processor.pauseCommand()
  }

  // 进入全屏模式
  requestFullscreen() {
    // remark: 是否在这里传入 dom 更好，而不是在处理器中预传
    return this.core.processor.requestFullscreenCommand()
  }

  // 退出全屏模式
  exitFullscreen() {
    this.core.processor.exitFullscreenCommand()
  }

  toggleFullScreenCommand() {
    this.core.processor.toggleFullScreenCommand();
  }

  // 进入画中画模式
  requestPictureInPicture() {
    this.core.processor.requestPictureInPictureCommand()
  }

  // 退出画中画模式
  exitPictureInPicture() {
    this.core.processor.exitPictureInPictureCommand()
  }

  switchTrack(name: string, url: string) {
    this.core.switchTrack(name, url);
  }

  setHlsForwardBuffer(target: HlsBufferTarget) {
    this.core.setHlsForwardBuffer(target)
  }

  // 监听事件
  on(type: keyof PlayerEvent, handler: WildcardHandler<PlayerEvent>) {
    this.core.emitter.on(type as "*", handler)
  }

  // 移除事件
  off(type: keyof PlayerEvent, handler: WildcardHandler<PlayerEvent>) {
    this.core.emitter.off(type as "*", handler)
  }

  emit(event: string, data: any) {
    this.core.emitter.emit(event, data);
  }

  // 销毁
  destroy() {
    this.core.destroy()
  }
}

export {
  type PlayerEvent
}
export { isAbrMasterM3u8 } from './core/utils/m3u8'
export type { HlsBufferProfile, HlsBufferTarget, HlsForwardBuffer } from './core/codec/hls-buffer'

export default KingswayPlayer