import request from '@packages/utils/js/request';
import { writable } from 'svelte/store';
import { parse } from 'subtitle';
import type { SubtitleStyleConfig } from '../types';

export interface SubtitleItem {
  /** 单位：毫秒 */
  start: number;
  end: number;
  text: string;
}

export function createSubtitleStore() {
  /** 字幕功能开关 */
  const subtitleEnabled = writable(true);
  /** 字幕是否开启 */
  const subtitleOpened = writable(true);
  /** 字幕样式 */
  const subtitleStyle = writable<SubtitleStyleConfig>({ textAlign: 'center' });
  /** 字幕列表 */
  const subtitleList = writable<SubtitleItem[]>([]);

  let subtitlePromises: Record<string, Promise<SubtitleItem[]>> = {};
  
  /**
   * 加载 srt 文件
   * @param url 文件地址
   */
  async function loadSrt(url: string) {
    if (!subtitlePromises[url]) {
      subtitlePromises[url] = new Promise(resolve => {
        (async () => {
          const srtContent = await request.get(url) as string;
          const data = parse(srtContent) as SubtitleItem[];
          resolve(data);
        })();
      });
    }
    return subtitlePromises[url];
  }

  function clearPromise() {
    subtitlePromises = {};
  }

  return {
    subtitleEnabled,
    subtitleOpened,
    subtitleStyle,
    subtitleList,
    loadSrt,
    clearPromise,
  };
}
