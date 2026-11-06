import Plugin from '@/core/plugins/plugin';
import type VodPlayerCore from '@/core/vod-player-core';
import { get } from 'svelte/store';
import ErrorPanelSvelte from './svelte/error-panel.svelte';

export class ErrorPanelPlugin extends Plugin {
  static name = 'error-panel';

  private __svelte?: ErrorPanelSvelte;

  public install(vodPlayer: VodPlayerCore): void {
    let target: Element = vodPlayer.getRootElement();
    const rootWrap = vodPlayer.rootWrap as HTMLElement | undefined;
    const playerStore = vodPlayer.player?.store;

    // Mobile embed popover keeps player hidden in the background layer.
    // Mount error panel on placeholder so 4006 stays in original card area.
    if (rootWrap && vodPlayer.renderIsMobile && playerStore && get(playerStore.popoverPlay)) {
      const placeholderElem = rootWrap.querySelector('.kplayer-popover-placeholder');
      if (placeholderElem) {
        target = placeholderElem;
      }
    }

    this.__svelte = new ErrorPanelSvelte({
      target,
      props: {
        vodPlayer,
      },
    });
  }

  public remove(): void {
    this.__svelte?.$destroy();
  }
}
