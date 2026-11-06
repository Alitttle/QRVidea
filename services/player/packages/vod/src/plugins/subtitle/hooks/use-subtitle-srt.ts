import type VodPlayerCore from '@/core/vod-player-core';
import { useWritableSubscribe } from '@/hooks/use-svelte';
import type { SubtitlePlugin } from '../subtitle';

/**
 * 字幕字体文件加载 hook
 */
export const useSubtitleSrt = (vodPlayer: VodPlayerCore, plugin: SubtitlePlugin) => {
  const { currentLanguage } = vodPlayer.store;

  /** 设置字幕文件 */
  async function setupSubtitleSrt() {
    plugin.loadCurrentSrt();
  }

  // 监听当前语言，加载对应语言的字幕文件
  useWritableSubscribe(currentLanguage, setupSubtitleSrt);
};
