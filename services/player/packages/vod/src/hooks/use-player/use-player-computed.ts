import type VodPlayerCore from '@/core/vod-player-core';
import { get } from 'svelte/store';

export const usePlayerComputed = (vodPlayer: VodPlayerCore) => {
  /**
   * 计算视频流底部距离根节点顶部的举例
   */
  function computedResultionBottomDistance() {
    const resultionProp = get(vodPlayer.store.resultionProp);
    const rootWidth = get(vodPlayer.store.rootWidth);
    const rootHeight = get(vodPlayer.store.rootHeight)

    const videoRenderHeight = rootWidth / resultionProp;
    const top = (rootHeight - videoRenderHeight) / 2 + videoRenderHeight;
    return top;
  }

  return {
    computedResultionBottomDistance,
  };
};
