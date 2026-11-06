import type VodPlayerCore from '@/core/vod-player-core';
import { useRootResizeObserver } from '@/hooks/use-player/use-resize-observer';
import { writable } from 'svelte/store';

/**
 * 字幕字体大小 hook
 */
export const useSubtitleFontSize = (vodPlayer: VodPlayerCore) => {
  const fontSize = writable(26);

  /** 计算字体大小 */
  function computedFontSize() {
    const rootElem = vodPlayer.getRootElement();
    const prop = 26 / 1038;
    let size = Number((prop * rootElem.clientWidth).toFixed(0));
    if (size > 26) {
      size = 26;
    }
    if (size < 18) {
      size = 18;
    }
    fontSize.set(size);
  }

  useRootResizeObserver(vodPlayer, computedFontSize);

  return {
    fontSize,
    computedFontSize,
  };
};
