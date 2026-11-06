import type VodPlayerCore from '@/core/vod-player-core';
import { onMount } from 'svelte';
import { get } from 'svelte/store';

export const useCheckFullscreenRender = (vodPlayer: VodPlayerCore, getTarget: () => Element) => {
  const { isFullscreen } = vodPlayer.player!.store;

  function checkPopupPosition() {
    const target = getTarget();
    if (!target || !vodPlayer.player) {
      return;
    }

    let parentElem: Element = document.body;
    if (get(isFullscreen) || vodPlayer.playerOptions?.forceMobile) {
      const rootElem = vodPlayer.getRootElement();
      if (rootElem) {
        parentElem = rootElem;
      }
    }

    if (target.parentElement !== parentElem) {
      parentElem.appendChild(target);
    }
  }

  onMount(() => {
    checkPopupPosition();
  });

  return {
    checkPopupPosition,
  };
};
