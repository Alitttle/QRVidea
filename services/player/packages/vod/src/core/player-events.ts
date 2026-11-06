// import type KPlayer from '@packages/player/index'
import { get } from 'svelte/store';
import VodPlayerCore from '@/core/vod-player-core'
import throttle from 'lodash-es/throttle';

class PlayerEvents {
  private listeners: Array<() => void> = []
  // player: KPlayer
  core: VodPlayerCore

  constructor(vodCore: VodPlayerCore) {
    this.core = vodCore
    // this.player = player
    this.bindlisteners()
  }

  bindlisteners() {
    // remark: 是否需要根据配置监听？待考虑，比如不开启全屏功能就不监听
    this.listeners = [
      this.listenPlayEvent()
    ]
  }

  /**
   * @description: 监听播放暂停事件(需关注this指向问题)
   * @return {Function}
   */
  listenPlayEvent() {
    const playCb = () => {
      if(get(this.core.store.isFirstPlay)) {
        this.core.store.isFirstPlay.set(false)
      }
    }

    const sendQosCb = (data: any) => {
      this.core.sendQos(data);
    };

    const onTimeUpdate = throttle(() => {
      if (this.core.playerOptions?.vid) {
        const time = this.core.currentTime;
        if (time) {
          localStorage.setItem(`kingsway-player-time-${this.core.playerOptions.vid}`, `${time}`);
        }
      }
    }, 3000);

    const onLoadedmetadata = () => {
      // 切换语言中，不走历史播放逻辑
      // if (this.core.isSwitchLanguageing) {
      //   return;
      // }
      // const vid = this.core.playerOptions?.vid;
      // if (vid) {
      //   setTimeout(() => {
      //     const timeVal = localStorage.getItem(`kingsway-player-time-${vid}`);
      //     if (timeVal) {
      //       const time = Number(timeVal);
      //       if (time) {
      //         this.core.player!.currentTime = time;
      //         this.core.player!.showToast({
      //           content: 'Resumed from your last watched position',
      //         });
      //       }
      //     }
      //   }, 500);
      // }
    };

    this.core.player!.on('playing', playCb);

    this.core.player!.on('sendQos', sendQosCb);

    this.core.player!.on('timeupdate', onTimeUpdate);

    this.core.player!.on('loadedmetadata', onLoadedmetadata);

    return () => {
      onTimeUpdate.cancel()
      this.core.player?.off('playing', playCb);
      this.core.player?.off('sendQos', sendQosCb);
      this.core.player?.off('timeupdate', onTimeUpdate);
      this.core.player?.off('loadedmetadata', onLoadedmetadata);
    }
  }

  destroy() {
    this.listeners.forEach(fn => fn())
    this.listeners = []
  }
}

export default PlayerEvents