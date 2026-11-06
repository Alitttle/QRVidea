/*
 * @Date: 2024-02-27 16:29:31
 * @Description: 事件监听器
 */
import { get } from 'svelte/store'
import {
  INNER_EVENT_VOLUME_CHANGE,
  INNER_EVENT_RATE_CHANGE,
  INNER_EVENT_TIME_UPDATE,
  INNER_EVENT_FULLSCREEN_CHANGE,
  INNER_EVENT_ENDED,
  INNER_EVENT_SEEKED,
  INNER_EVENT_LOADED_META_DATA,
  INNER_EVENT_LOADED_DATA,
  INNER_EVENT_CAN_PLAY,
  INNER_EVENT_CAN_PLAY_THROUGH,
  INNER_EVENT_WAITING,
  EVENT_PLAY,
  EVENT_PAUSE,
  EVENT_SEND_QOS,
} from './event-types'
import type PlayerCore from './player-core'

class EventListener {
  private core: PlayerCore
  private listeners: Array<() => void> = []
  private lastWaitingQosAt = 0
  constructor(core: PlayerCore) {
    this.core = core
  }

  bindlisteners() {
    this.destroy()
    this.listeners = [
      this.listenErrorEvent(),
      this.listenLoadEvent(),
      this.listenPlayEvent(),
      this.listenPipEvent(),
      this.listenSeekEvent(),
      this.listenTimeupdateEvent(),
      this.listenVolumeChangeEvent(),
      this.listenRateChangeEvent(),
      this.listenFullscreenEvent()
    ]
  }

  /**
   * @description: 绑定播放器基础事件
   * @return {void}
   */  
  listenErrorEvent() {
    const target = this.core.getVideoElement()
    const errorCb = (event: Event & any) => {
      this.core.emitter.emit('error', event)
      const { code } = event.target.error
      
      switch(code) {
        case 1:
          console.log('MEDIA_ERR_ABORTED');
          this.core.emitter.emit(EVENT_SEND_QOS, {
            message: 'MEDIA_ERR_ABORTED',
          });
          break
        case 2:
          this.core.message({
            content: 'Network error'
          });
          this.core.emitter.emit(EVENT_SEND_QOS, {
            message: 'NETWORK_ERROR',
          });
          break
        case 3:
          this.core.message({
            content: 'Video decoding error'
          })
          this.core.emitter.emit(EVENT_SEND_QOS, {
            message: 'VIDEO_DECODING_ERROR',
          });
          break
        case 4:
          if(!get(this.core.store.source)) break
          if(!this.core.enableExpandVideo) {
            const source = get(this.core.store.source)!
            void this.core.expandVideo().then(() => {
              this.core.codec?.setVideoSource(source)
            })
          } else {
            this.core.message({
              content: 'The video format is currently not supported'
            })
          }
          this.core.emitter.emit(EVENT_SEND_QOS, {
            message: 'MEDIA_ERR_SRC_NOT_SUPPORTED',
          });
          break
        default:
          this.core.message({
            content: 'An unknown error occurred'
          })
          this.core.emitter.emit(EVENT_SEND_QOS, {
            message: 'An unknown error occurred',
          });
      }
    }
    target?.addEventListener('error', errorCb)

    return () => {
      target?.removeEventListener('error', errorCb)
    }
  }

  // 加载
  listenLoadEvent() {
    const loadedMetaDataCb = (event: Event) => {
      const target = event.target as HTMLVideoElement;
      if (target.duration !== 0) {
        this.core.store.duration.set(target.duration);
      }
      if (target.videoWidth > 0 && target.videoHeight > 0) {
        const prop = target.videoWidth / target.videoHeight
        if (!get(this.core.store.sizeProp)) {
          this.core.store.sizeProp.set(prop)
        }
      }

      this.core.innerEmitter.emit(INNER_EVENT_LOADED_META_DATA)
    }

    const loadedDataCb = () => {
      this.core.innerEmitter.emit(INNER_EVENT_LOADED_DATA)
    }

    const canplayCb = () => {
      this.core.store.isWaiting.set(false)
      this.core.innerEmitter.emit(INNER_EVENT_CAN_PLAY)
    }

    const playingCb = () => {
      this.core.store.isWaiting.set(false)
      if (get(this.core.store.isFirstPlay)) {
        this.core.store.isFirstPlay.set(false)
      }
    }

    const canPlayThroughCb = () => {
      this.core.innerEmitter.emit(INNER_EVENT_CAN_PLAY_THROUGH)
    }

    const waitingCb = () => {
      this.core.store.isWaiting.set(true)
      this.core.innerEmitter.emit(INNER_EVENT_WAITING)

      const now = Date.now()
      if (now - this.lastWaitingQosAt > 5000) {
        this.lastWaitingQosAt = now
        this.core.emitter.emit(EVENT_SEND_QOS, {
          message: 'player waiting',
        });
      }
    }

    const durationChangeCb = (event: Event) => {
      const target = event.target as HTMLVideoElement;
      if (target.duration === 0) {
        return;
      }
      this.core.store.duration.set(target.duration);
    };

    const target = this.core.getVideoElement()
    target?.addEventListener('loadedmetadata', loadedMetaDataCb)
    target?.addEventListener('loadeddata', loadedDataCb)
    target?.addEventListener('canplay', canplayCb)
    target?.addEventListener('canplaythrough', canPlayThroughCb)
    target?.addEventListener('playing', playingCb)
    target?.addEventListener('waiting', waitingCb)
    target?.addEventListener('durationchange', durationChangeCb);
    
    return () => {
      target?.removeEventListener('loadedmetadata', loadedMetaDataCb)
      target?.removeEventListener('loadeddata', loadedDataCb)
      target?.removeEventListener('canplay', canplayCb)
      target?.removeEventListener('canplaythrough', canPlayThroughCb)
      target?.removeEventListener('playing', playingCb)
      target?.removeEventListener('waiting', waitingCb)
      target?.removeEventListener('durationchange', durationChangeCb);
    }
  }

  /**
   * @description: 监听播放暂停事件(需关注this指向问题)
   * @return {Function}
   */
  listenPlayEvent() {
    const target = this.core.getVideoElement()
    const playCb = () => {
      this.core.store.isPaused.set(false)
      this.core.emitter.emit(EVENT_PLAY)
      if (get(this.core.store.isEnded)) {
        this.core.store.isEnded.set(false)
      }
    }
    const pauseCb = () => {
      const videoElem = this.core.getVideoElement();
      const currentTime = videoElem?.currentTime ?? 0;
      if (videoElem && currentTime <= 0.1) {
        this.core.store.isPaused.set(true)
        return;
      }
      this.core.store.isPaused.set(true)
      this.core.emitter.emit(EVENT_PAUSE)
    }
    const endedCb = () => {
      this.core.store.isEnded.set(true)
      this.core.innerEmitter.emit(INNER_EVENT_ENDED)
    }

    target?.addEventListener('play', playCb)
    target?.addEventListener('pause', pauseCb)
    target?.addEventListener('ended', endedCb)

    return () => {
      target?.removeEventListener('play', playCb)
      target?.removeEventListener('pause', pauseCb)
      target?.removeEventListener('ended', endedCb)
    }
  }

  /**
   * @description: 监听音量改变
   * @return {Function}
   */
  listenVolumeChangeEvent() {
    const target = this.core.getVideoElement()
    const volumechangeCb = (event: HTMLVideoElementEventMap['volumechange']) => {
      const elem = event.target as HTMLMediaElement
      const currentVolume = elem.volume ?? 0
      const currentMuted = elem.muted      
      this.core.store.volume.set(currentVolume)
      this.core.store.muted.set(currentMuted)

      if(currentMuted) {
        this.core.store.previewVolume.set(0)
      } else {
        if(currentVolume) {
          this.core.store.previewVolume.set(currentVolume)
        } else {
          this.core.processor.setVolumeCommand(0.1)
        }
      }
      this.core.innerEmitter.emit(INNER_EVENT_VOLUME_CHANGE)
    }

    target?.addEventListener('volumechange', volumechangeCb)

    return () => {
      target?.removeEventListener('volumechange', volumechangeCb)
    }
  }

  /**
   * @description: 监听画中画事件
   * @return {Function}
   */
  listenPipEvent() {
    const target = this.core.getVideoElement()
    const enterPipCb = () => {
      this.core.store.isPictureInPicture.set(true)
    }
    const leavePipCb = () => {
      this.core.store.isPictureInPicture.set(false)
    }

    target?.addEventListener('enterpictureinpicture', enterPipCb)
    target?.addEventListener('leavepictureinpicture', leavePipCb)

    return () => {
      target?.removeEventListener('enterpictureinpicture', enterPipCb)
      target?.removeEventListener('leavepictureinpicture', leavePipCb)
    }
  }

  /**
   * @description: 监听全屏事件
   * @return {Function}
   */
  listenFullscreenEvent() {
    const fullscreenCb = (event: Event) => {
      const elem = event.target
      const fullscreen = elem === this.core.getFullscreenElement()
      if (fullscreen) {
        this.core.store.isFullscreen.update(value => !value)
        this.core.innerEmitter.emit(INNER_EVENT_FULLSCREEN_CHANGE)
      }
    }
    document.addEventListener('fullscreenchange', fullscreenCb)

    return () => {
      document.removeEventListener('fullscreenchange', fullscreenCb)
    }
  }

  // 监听时间更新
  listenTimeupdateEvent() {
    const target = this.core.getVideoElement()
    const timeupdateCb = (event: Event) => {
      const elem = event.target as HTMLMediaElement
      this.core.store.currentTime.set(elem.currentTime ?? 0)
      this.core.innerEmitter.emit(INNER_EVENT_TIME_UPDATE)
    }
    target?.addEventListener('timeupdate', timeupdateCb)

    return () => {
      target?.removeEventListener('timeupdate', timeupdateCb)
    }
  }

  // 监听跳帧
  listenSeekEvent() {
    const target = this.core.getVideoElement()
    const seekedCb = () => {
      this.core.innerEmitter.emit(INNER_EVENT_SEEKED)
    }
    const seekingCb = () => {
      this.core.innerEmitter.emit(INNER_EVENT_SEEKED)
    }
    target?.addEventListener('seeking', seekingCb)
    target?.addEventListener('seeked', seekedCb)

    return () => {
      target?.removeEventListener('seeking', seekingCb)
      target?.removeEventListener('seeked', seekedCb)
    }
  }

  // 监听速率改变
  listenRateChangeEvent() {
    const target = this.core.getVideoElement()
    const ratechangeCb = (event: Event) => {
      const elem = event.target as HTMLMediaElement
      const rate = elem.playbackRate
      this.core.store.playrate.set(rate)
      this.core.innerEmitter.emit(INNER_EVENT_RATE_CHANGE)
    }
    target?.addEventListener('ratechange', ratechangeCb)

    return () => {
      target?.removeEventListener('ratechange', ratechangeCb)
    }
  }

  // 销毁清理所有事件监听
  destroy() {
    this.listeners.forEach(fn => fn())
    this.listeners = []
  }
}

export default EventListener