import type VodPlayerCore from '@/core/vod-player-core';
import { writable } from 'svelte/store';
import { useRootResizeObserver } from './use-resize-observer';

export const usePlayerSize = (vodPlayer: VodPlayerCore) => {
  /**
   * 是否移动端小尺寸
   */
  const isMobileMini = writable(false);

  function computedMobileMini() {
    const rootElem = vodPlayer.getRootElement();
    const rootWrap = vodPlayer.rootWrap;
    const rootWrapHeight = rootWrap?.clientHeight;

    if (rootElem.clientHeight <= 400 || (rootWrapHeight && rootWrapHeight <= 400)) {
      isMobileMini.set(true);
    } else {
      isMobileMini.set(false);
    }
  }

  const shouldWatchMini = () => vodPlayer.renderIsMobile && vodPlayer.playerOptions?.isEmbed

  if (shouldWatchMini()) {
    computedMobileMini();
    useRootResizeObserver(vodPlayer, () => computedMobileMini());
  }
  vodPlayer.store.layoutIsMobile.subscribe((isMobile) => {
    if (isMobile && vodPlayer.playerOptions?.isEmbed) {
      computedMobileMini();
    } else {
      isMobileMini.set(false);
    }
  });

  return {
    isMobileMini,
  };
};
