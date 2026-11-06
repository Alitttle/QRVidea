import type VodPlayerCore from '@/core/vod-player-core';
import type { ControlElement } from '../types';
import { get } from 'svelte/store';

export const useControlElem = (vodPlayer: VodPlayerCore) => {
  const { controlBarElem } = vodPlayer.store;

  /**
   * 能否创建元素
   * @param elemType 元素类型
   */
  function canRenderElem(elemType: ControlElement) {
    const elems = get(controlBarElem);
    if (elems.length === 0) {
      return true;
    }
    return elems.includes(elemType);
  }

  return {
    canRenderElem,
  };
};
