import Plugin from '@/core/plugins/plugin';
import type VodPlayerCore from '@/core/vod-player-core';
import FullscreenSvelte from './svelte/fullscreen.svelte';

export class FullscreenPlugin extends Plugin {
  static name = 'fullscreen';

  private __svelte?: FullscreenSvelte;

  public install(vodPlayer: VodPlayerCore): void {
    this.__svelte = new FullscreenSvelte({
      target: vodPlayer.getRootElement(),
      props: {
        vodPlayer,
      },
    });
  }
  
  public remove(): void {
    this.__svelte?.$destroy();
  }
}
