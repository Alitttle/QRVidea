import type VodPlayerCore from '@/core/vod-player-core';
import { usePlayerTrigger } from '@/hooks/use-player/use-player-trigger';
import { useWritableSubscribe } from '@/hooks/use-svelte';
import { get, writable } from 'svelte/store';
import type { SubtitlePlugin } from '../subtitle';

/**
 * 字幕文本 hook
 */
export const useSubtitleText = (vodPlayer: VodPlayerCore, plugin: SubtitlePlugin) => {
  const { subtitleOpened, subtitleList } = plugin.store;

  /** 当前显示的字幕 */
  const currentSubtitle = writable<string>();

  /** 获取当前字幕 */
  function getCurrentSubtitle() {
    if (!get(subtitleOpened)) {
      return;
    }
    const currentTime = vodPlayer.currentTime;

    const currentMs = currentTime * 1000;

    const subtitleData = get(subtitleList).filter((item) => {
      return currentMs >= item.start && currentMs < item.end;
    });

    if (subtitleData.length === 0) {
      currentSubtitle.set('');
    } else {
      currentSubtitle.set(subtitleData[0].text);
    }
  }

  // 监听字幕列表，获取当前字幕文本
  useWritableSubscribe(subtitleList, getCurrentSubtitle);
  useWritableSubscribe(subtitleOpened, getCurrentSubtitle);

  // 监听播放器事件，获取当前字幕文本
  usePlayerTrigger(vodPlayer, {
    event: 'timeupdate',
    triggerEnabled: subtitleOpened,
    callback: getCurrentSubtitle,
  });

  return {
    currentSubtitle,
    getCurrentSubtitle,
  };
};
