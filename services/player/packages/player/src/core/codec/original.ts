/*
 * @Date: 2024-04-02 11:57:57
 * @Description: 原始的解析器
 */
import type PlayerCore from '@player/core/player-core';
import { get, get as storeGet } from 'svelte/store';
import { EVENT_TRACK_SWITCHED } from '../event-types';
import Codec from './codec';

class OriginalCodec extends Codec {
  public type = 'original';

  core: PlayerCore
  private cleanupDefaultAudioTrack?: () => void

  constructor(core: PlayerCore) {
    super()
    this.core = core
  }

  setVideoSource(path: string) {
    this.core.processor.setVideoSourceCommand(path)
    this.__setupDefaultAudioTrack()
  }

  private __setupDefaultAudioTrack() {
    this.cleanupDefaultAudioTrack?.();
    this.cleanupDefaultAudioTrack = undefined;

    const defaultLanguage = this.core.playerOptions.defaultLanguage;
    if (!defaultLanguage) {
      return;
    }

    const videoElem = this.core.getVideoElement() as HTMLVideoElement & {
      audioTracks?: {
        length: number;
        [index: number]: {
          enabled: boolean;
          id?: string;
          label?: string;
          language?: string;
        };
        addEventListener?: (type: string, listener: EventListener) => void;
        removeEventListener?: (type: string, listener: EventListener) => void;
      };
    };
    if (!videoElem) {
      return;
    }

    const selectTrack = () => {
      const audioTracks = videoElem.audioTracks;
      if (!audioTracks?.length) {
        return;
      }

      for (let i = 0; i < audioTracks.length; i++) {
        const item = audioTracks[i];
        const isDefaultTrack = [item.label, item.language, item.id].some(value => value === defaultLanguage);
        item.enabled = isDefaultTrack;
      }
    };

    const onLoadedmetadata = () => {
      selectTrack();
      this.core.emitter.off('loadedmetadata', onLoadedmetadata);
    };
    const selectTrackListener: EventListener = () => selectTrack();

    this.core.emitter.on('loadedmetadata', onLoadedmetadata);
    videoElem.audioTracks?.addEventListener?.('addtrack', selectTrackListener);
    videoElem.audioTracks?.addEventListener?.('change', selectTrackListener);
    const immediateTimer = window.setTimeout(selectTrack, 0);
    const retryTimer = window.setTimeout(selectTrack, 300);

    this.cleanupDefaultAudioTrack = () => {
      this.core.emitter.off('loadedmetadata', onLoadedmetadata);
      videoElem.audioTracks?.removeEventListener?.('addtrack', selectTrackListener);
      videoElem.audioTracks?.removeEventListener?.('change', selectTrackListener);
      window.clearTimeout(immediateTimer);
      window.clearTimeout(retryTimer);
    };
  }

  private __toSetCurrentTime(time: number) {
    return new Promise<void>((resolve) => {
      const onTimeupdate = () => {
        const currentTime = storeGet(this.core.store.currentTime);
        if (currentTime > 0.1) {
          this.core.emitter.off('timeupdate', onTimeupdate);
          this.core.processor.setCurrentTimeCommand(time);
          resolve();
        }
      };

      this.core.emitter.on('timeupdate', onTimeupdate);
      this.core.processor.playCommand();
    });
  }

  switchTrack(name: string, url: string) {
    // 相同地址则不设置，直接回调切换完成
    if (get(this.core.store.source) === url) {
      this.core.emitter.emit(EVENT_TRACK_SWITCHED);
      return;
    }

    const currentTime = storeGet(this.core.store.currentTime);
    const onLoadedmetadata = async () => {
      // await sleep(300);
      // this.core.processor.setCurrentTimeCommand(currentTime);

      // await sleep(300);
      // this.core.processor.playCommand();
      await this.__toSetCurrentTime(currentTime);

      this.core.emitter.emit(EVENT_TRACK_SWITCHED);
      this.core.emitter.off('loadedmetadata', onLoadedmetadata);
    };
    this.core.emitter.on('loadedmetadata', onLoadedmetadata);

    this.core.processor.pauseCommand();
    setTimeout(() => {
      this.core.processor.setVideoSourceCommand(url);
    }, 100);
  }

  destroy() {
    this.cleanupDefaultAudioTrack?.();
    this.cleanupDefaultAudioTrack = undefined;
  }
}

export default OriginalCodec
