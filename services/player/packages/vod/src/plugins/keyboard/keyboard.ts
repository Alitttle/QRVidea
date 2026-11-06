import type { VodPlayerOptions } from "@/core/options";
import Plugin from "@/core/plugins/plugin";
import type VodPlayerCore from "@/core/vod-player-core";
import { get } from "svelte/store";

export class KeyboardPlugin extends Plugin {
  static name = 'keyboard';

  /** 快进或退后一步秒数 */
  private __timeStep = 10;
  /** 音量增加或减少的步长 */
  private __volumeStep = 0.1;
  /** 视频是否聚焦 */
  private __videoFocus = false;

  private __vodPlayer?: VodPlayerCore;

  private __removeListen?: () => void;

  get keyboardIntercept() {
    if (!this.__vodPlayer) {
      return false;
    }

    // 播放器没有焦点
    if (!this.__videoFocus) {
      return false;
    }

    // 控制栏被锁定
    const { controlBarLocked } = this.__vodPlayer.store;
    if (get(controlBarLocked)) {
      return false;
    }

    // 弹层模式播放，但弹层没显示
    const { popoverPlay, popoverVisible } = this.__vodPlayer.player!.store;
    if (get(popoverPlay) && !get(popoverVisible)) {
      return false;
    }

    return true;
  }

  /**
   * 键盘处理事件处理函数
   */
  private __createKeyboardHandler(vodPlayer: VodPlayerCore): Record<string, (e: KeyboardEvent) => void> {
    return {
      Space: (event: KeyboardEvent) => {
        if(!this.keyboardIntercept) return;

        event.stopPropagation();
        event.preventDefault();
        vodPlayer.player!.togglePlayCommand();
      },

      ArrowLeft: (event: KeyboardEvent) => {
        if(!this.keyboardIntercept) return;

        event.stopPropagation();
        event.preventDefault();

        const currentTime = vodPlayer.currentTime;

        const nextTime = Math.max(currentTime - this.__timeStep, 0);
        if (nextTime < 0) return;
        vodPlayer.currentTime = nextTime;

        if(!vodPlayer.paused) return;
        vodPlayer.play();
      },

      ArrowRight: (event: KeyboardEvent) => {
        if(!this.keyboardIntercept) return;

        event.stopPropagation();
        event.preventDefault();

        const videoDuration = vodPlayer.player!.duration;
        const currentTime = vodPlayer.currentTime;

        const nextTime = Math.min(currentTime + this.__timeStep, videoDuration)
        if (nextTime > videoDuration) return
        vodPlayer.currentTime = nextTime;

        if(!vodPlayer.paused) return;
        vodPlayer.play();
      },

      ArrowUp: (event: KeyboardEvent) => {
        if(!this.keyboardIntercept) return;

        event.stopPropagation();
        event.preventDefault();

        const volume = vodPlayer.player!.volume;
        const nextVolume = Math.min(volume + this.__volumeStep, 1);
        vodPlayer.player!.volume = nextVolume;
      },

      ArrowDown: (event: KeyboardEvent) => {
        if(!this.keyboardIntercept) return;

        event.stopPropagation();
        event.preventDefault();

        const volume = vodPlayer.player!.volume;
        const nextVolume = Math.max(volume - this.__volumeStep, 0);
        vodPlayer.player!.volume = nextVolume;
      }
    }
  }

  /**
   * 绑定键盘事件
   */
  private __bindKeyboardEvents(vodPlayer: VodPlayerCore) {
    if (this.__removeListen) {
      this.__removeListen();
      this.__removeListen = undefined;
    }

    const handlers = this.__createKeyboardHandler(vodPlayer);
    const onKeydown = (event: KeyboardEvent) => {
      handlers[event.code] && handlers[event.code](event)
    }

    const onWindowEvent = (event: MouseEvent) => {
      const { target } = event;
      const rootElem = vodPlayer.getRootElement();
      if(rootElem.contains(target as Node)) {
        this.setFocus(true);
      } else {
        this.setFocus(false);
      }
    };

    const onPlay = () => {
      this.setFocus(true);
    };

    document.addEventListener('keydown', onKeydown);
    window.addEventListener('click', onWindowEvent, true);
    window.addEventListener('mousedown', onWindowEvent, true);
    window.addEventListener('mouseup', onWindowEvent, true);

    vodPlayer.player?.on('play', onPlay);

    return () => {
      document.removeEventListener('keydown', onKeydown);
      window.removeEventListener('click', onWindowEvent, true);
      window.removeEventListener('mousedown', onWindowEvent, true);
      window.removeEventListener('mouseup', onWindowEvent, true);
      vodPlayer.player?.off('play', onPlay);
    }
  }

  public install(vodPlayer: VodPlayerCore, options: VodPlayerOptions): void {
    this.__vodPlayer = vodPlayer;
    const { defaultFocus = true } = options;
    this.setFocus(defaultFocus);

    this.__removeListen = this.__bindKeyboardEvents(vodPlayer);
  }

  public setFocus(isFocus: boolean) {
    this.__videoFocus = isFocus;
    const rootElem = this.__vodPlayer?.getRootElement();
    if (rootElem) {
      rootElem.setAttribute('data-focus', isFocus ? 'true' : 'false');
    }
  }

  public remove(): void {
    this.__removeListen && this.__removeListen();
  }
}
